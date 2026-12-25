export type RawPreviewSource =
  | 'raf-header'
  | 'cr3-isobmff'
  | 'tiff-ifd'
  | 'nikon-makernote'
  | 'jpeg-scan'

export interface ExtractedRawPreview {
  bytes: Uint8Array
  mimeType: 'image/jpeg'
  byteLength: number
  source: RawPreviewSource
  orientation: number
}

interface JpegCandidate {
  offset: number
  length: number
  source: RawPreviewSource
}

function isJpegSOI(bytes: Uint8Array, offset: number): boolean {
  return (
    offset >= 0 &&
    offset + 3 < bytes.length &&
    bytes[offset] === 0xff &&
    bytes[offset + 1] === 0xd8 &&
    bytes[offset + 2] === 0xff
  )
}

function readAscii(bytes: Uint8Array, offset: number, length: number): string {
  if (offset < 0 || offset + length > bytes.length) return ''
  let out = ''
  for (let i = 0; i < length; i++) {
    out += String.fromCharCode(bytes[offset + i])
  }
  return out
}

/**
 * Walk a JPEG bitstream starting at `startOffset` (which must be `FF D8 FF`)
 * to find the true End-of-Image (`FF D9`) offset, properly skipping length-prefixed
 * segments (like APP1 EXIF thumbnails that contain their own nested FF D9!).
 */
export function findJpegEndOffset(
  bytes: Uint8Array,
  startOffset: number,
  maxEnd: number = bytes.length,
): number | null {
  if (!isJpegSOI(bytes, startOffset)) return null
  const limit = Math.min(bytes.length, maxEnd)
  let pos = startOffset + 2

  while (pos + 1 < limit) {
    // Skip any 0xFF padding bytes
    while (pos < limit && bytes[pos] === 0xff) pos++
    if (pos >= limit) return null

    const marker = bytes[pos]
    pos++

    // EOI (End of Image)
    if (marker === 0xd9) {
      return pos
    }

    // Standalone markers without payload length: SOI (D8), TEM (01), RST0-RST7 (D0-D7)
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      continue
    }

    // Read 2-byte big-endian segment length (includes the 2 length bytes themselves)
    if (pos + 1 >= limit) return null
    const segLen = (bytes[pos] << 8) | bytes[pos + 1]
    if (segLen < 2 || pos + segLen > limit) {
      return null
    }

    // Start of Scan (SOS, 0xDA): skip header, then scan entropy-coded data until real marker
    if (marker === 0xda) {
      pos += segLen
      while (pos + 1 < limit) {
        if (bytes[pos] === 0xff) {
          const next = bytes[pos + 1]
          // 0x00 is byte-stuffing; 0xFF is fill; D0-D7 are restart markers inside entropy scan
          if (next === 0x00) {
            pos += 2
            continue
          }
          if (next === 0xff) {
            pos++
            continue
          }
          if (next >= 0xd0 && next <= 0xd7) {
            pos += 2
            continue
          }
          if (next === 0xd9) {
            return pos + 2
          }
          // Another marker (e.g. progressive JPEG second SOS or DHT/DQT) -> break back to marker loop
          break
        }
        pos++
      }
      continue
    }

    // Regular marker segment: jump over it
    pos += segLen
  }

  return null
}

/**
 * 1. Fujifilm .RAF parser
 * Magic: "FUJIFILMCCD-RAW " (16 bytes)
 * Offset 84 (0x54): uint32 BE JPEG offset
 * Offset 88 (0x58): uint32 BE JPEG length
 */
function parseRafCandidates(view: DataView, bytes: Uint8Array): JpegCandidate[] {
  if (bytes.length < 96) return []
  if (readAscii(bytes, 0, 16) !== 'FUJIFILMCCD-RAW ') return []

  const jpegOffset = view.getUint32(84, false)
  const jpegLength = view.getUint32(88, false)
  if (
    jpegOffset > 0 &&
    jpegLength > 0 &&
    jpegOffset + jpegLength <= bytes.length &&
    isJpegSOI(bytes, jpegOffset)
  ) {
    return [{ offset: jpegOffset, length: jpegLength, source: 'raf-header' }]
  }
  return []
}

/**
 * 2. Canon .CR3 (ISO Base Media File Format) parser
 * Looks inside `moov` -> Canon `uuid` (85c0b687-820f-11e0-8111-f4ce462b6a48) -> `PRVW` / `THMB`
 * and also checks top-level boxes for embedded JPEGs.
 */
const CANON_CR3_UUID = [
  0x85, 0xc0, 0xb6, 0x87, 0x82, 0x0f, 0x11, 0xe0, 0x81, 0x11, 0xf4, 0xce, 0x46, 0x2b, 0x6a, 0x48,
]

function matchesUuid(bytes: Uint8Array, offset: number, uuid: number[]): boolean {
  if (offset + 16 > bytes.length) return false
  for (let i = 0; i < 16; i++) {
    if (bytes[offset + i] !== uuid[i]) return false
  }
  return true
}

function parseCr3Candidates(view: DataView, bytes: Uint8Array): JpegCandidate[] {
  if (bytes.length < 24) return []
  if (readAscii(bytes, 4, 4) !== 'ftyp') return []
  const brand = readAscii(bytes, 8, 4)
  if (brand !== 'crx ' && brand !== 'cr3 ') return []

  const candidates: JpegCandidate[] = []

  function walkBoxes(start: number, end: number, depth: number): void {
    if (depth > 8) return
    let pos = start
    while (pos + 8 <= end) {
      let boxSize = view.getUint32(pos, false)
      const boxType = readAscii(bytes, pos + 4, 4)
      let headerSize = 8

      if (boxSize === 1) {
        if (pos + 16 > end) break
        const hi = view.getUint32(pos + 8, false)
        const lo = view.getUint32(pos + 12, false)
        boxSize = hi * 0x100000000 + lo
        headerSize = 16
      } else if (boxSize === 0) {
        boxSize = end - pos
      }

      if (boxSize < headerSize || pos + boxSize > end) break

      const payloadStart = pos + headerSize
      const boxEnd = pos + boxSize

      if (boxType === 'moov' || boxType === 'trak' || boxType === 'mdia') {
        walkBoxes(payloadStart, boxEnd, depth + 1)
      } else if (boxType === 'uuid') {
        if (matchesUuid(bytes, payloadStart, CANON_CR3_UUID)) {
          walkBoxes(payloadStart + 16, boxEnd, depth + 1)
        } else {
          // Some CR3 uuid boxes store PRVW directly
          walkBoxes(payloadStart + 16, boxEnd, depth + 1)
        }
      } else if (boxType === 'PRVW' || boxType === 'THMB') {
        // Locate JPEG SOI within the first 48 bytes of PRVW/THMB box payload
        const searchEnd = Math.min(boxEnd - 3, payloadStart + 48)
        for (let i = payloadStart; i <= searchEnd; i++) {
          if (isJpegSOI(bytes, i)) {
            const jpegEnd = findJpegEndOffset(bytes, i, boxEnd)
            if (jpegEnd && jpegEnd > i) {
              candidates.push({
                offset: i,
                length: jpegEnd - i,
                source: 'cr3-isobmff',
              })
            }
            break
          }
        }
      }

      pos = boxEnd
    }
  }

  walkBoxes(0, bytes.length, 0)
  return candidates
}

/**
 * 3. TIFF / EXIF / NEF / ARW / CR2 / DNG / RW2 / ORF / PEF / SRW parser
 */
function parseTiffCandidates(
  view: DataView,
  bytes: Uint8Array,
  baseOffset = 0,
  sourceTag: RawPreviewSource = 'tiff-ifd',
): { candidates: JpegCandidate[]; orientation: number } {
  const candidates: JpegCandidate[] = []
  let orientation = 1

  if (baseOffset + 8 > bytes.length) {
    return { candidates, orientation }
  }

  const b0 = bytes[baseOffset]
  const b1 = bytes[baseOffset + 1]
  let littleEndian: boolean
  if (b0 === 0x49 && b1 === 0x49) {
    littleEndian = true
  } else if (b0 === 0x4d && b1 === 0x4d) {
    littleEndian = false
  } else {
    return { candidates, orientation }
  }

  const magic = view.getUint16(baseOffset + 2, littleEndian)
  // 42 = standard TIFF/NEF/ARW/CR2/DNG/PEF/SRW, 0x4F52/0x5352 = Olympus ORF, 0x0055 = Panasonic RW2
  if (magic !== 42 && magic !== 0x4f52 && magic !== 0x5352 && magic !== 0x0055) {
    return { candidates, orientation }
  }

  const firstIfdOffset = view.getUint32(baseOffset + 4, littleEndian)
  const visitedIfds = new Set<number>()

  function readUintArray(type: number, count: number, valueFieldOffset: number): number[] {
    const out: number[] = []
    if (count <= 0 || count > 64) return out

    if (type === 3) {
      // SHORT (2 bytes)
      const dataOffset =
        count <= 2 ? valueFieldOffset : baseOffset + view.getUint32(valueFieldOffset, littleEndian)
      if (dataOffset < 0 || dataOffset + count * 2 > bytes.length) return out
      for (let i = 0; i < count; i++) {
        out.push(view.getUint16(dataOffset + i * 2, littleEndian))
      }
    } else if (type === 4 || type === 13) {
      // LONG or IFD (4 bytes)
      const dataOffset =
        count === 1 ? valueFieldOffset : baseOffset + view.getUint32(valueFieldOffset, littleEndian)
      if (dataOffset < 0 || dataOffset + count * 4 > bytes.length) return out
      for (let i = 0; i < count; i++) {
        out.push(view.getUint32(dataOffset + i * 4, littleEndian))
      }
    }
    return out
  }

  function parseIfd(relOffset: number, depth: number, isRootIfd: boolean): void {
    if (depth > 8 || relOffset === 0) return
    const absOffset = baseOffset + relOffset
    if (absOffset < baseOffset || absOffset + 2 > bytes.length) return
    if (visitedIfds.has(absOffset)) return
    visitedIfds.add(absOffset)

    const entryCount = view.getUint16(absOffset, littleEndian)
    if (entryCount === 0 || entryCount > 512) return
    const entriesEnd = absOffset + 2 + entryCount * 12
    if (entriesEnd > bytes.length) return

    let jpegOffset = 0
    let jpegLength = 0
    let stripOffsets: number[] = []
    let stripByteCounts: number[] = []
    let compression = 0
    const childIfdOffsets: number[] = []

    for (let i = 0; i < entryCount; i++) {
      const entryPos = absOffset + 2 + i * 12
      const tag = view.getUint16(entryPos, littleEndian)
      const type = view.getUint16(entryPos + 2, littleEndian)
      const count = view.getUint32(entryPos + 4, littleEndian)
      const valuePos = entryPos + 8

      switch (tag) {
        case 0x0112: {
          // Orientation
          if (isRootIfd) {
            const vals = readUintArray(type, Math.min(count, 1), valuePos)
            if (vals[0] >= 1 && vals[0] <= 8) {
              orientation = vals[0]
            }
          }
          break
        }
        case 0x0103: {
          // Compression
          const vals = readUintArray(type, Math.min(count, 1), valuePos)
          if (vals[0] !== undefined) compression = vals[0]
          break
        }
        case 0x0201: {
          // JPEGInterchangeFormat
          const vals = readUintArray(type, Math.min(count, 1), valuePos)
          if (vals[0] !== undefined) jpegOffset = vals[0]
          break
        }
        case 0x0202: {
          // JPEGInterchangeFormatLength
          const vals = readUintArray(type, Math.min(count, 1), valuePos)
          if (vals[0] !== undefined) jpegLength = vals[0]
          break
        }
        case 0x0111: {
          // StripOffsets
          stripOffsets = readUintArray(type, count, valuePos)
          break
        }
        case 0x0117: {
          // StripByteCounts
          stripByteCounts = readUintArray(type, count, valuePos)
          break
        }
        case 0x014a: // SubIFDs (Nikon NEF, Sony ARW, DNG)
        case 0x8769: // ExifIFD
        case 0x0011: {
          // Nikon Makernote PreviewIFD
          if (tag === 0x0011 && sourceTag !== 'nikon-makernote') break
          const offsets = readUintArray(type, count, valuePos)
          childIfdOffsets.push(...offsets)
          break
        }
        case 0x002e: {
          // Panasonic RW2 JpgFromRaw
          if (magic === 0x0055 && count > 100) {
            const dataOffset = baseOffset + view.getUint32(valuePos, littleEndian)
            if (dataOffset + count <= bytes.length && isJpegSOI(bytes, dataOffset)) {
              candidates.push({ offset: dataOffset, length: count, source: sourceTag })
            }
          }
          break
        }
        case 0x927c: {
          // Exif Makernote — check Nikon Type 3 header ("Nikon\0\x02...")
          if (sourceTag === 'tiff-ifd' && count > 24) {
            const mnOffset = baseOffset + view.getUint32(valuePos, littleEndian)
            if (
              mnOffset + 18 < bytes.length &&
              readAscii(bytes, mnOffset, 6) === 'Nikon\0' &&
              (bytes[mnOffset + 10] === 0x49 || bytes[mnOffset + 10] === 0x4d)
            ) {
              const nested = parseTiffCandidates(view, bytes, mnOffset + 10, 'nikon-makernote')
              candidates.push(...nested.candidates)
            }
          }
          break
        }
        default:
          break
      }
    }

    // Record JPEGInterchangeFormat candidate
    if (jpegOffset > 0) {
      const absJpeg = baseOffset + jpegOffset
      if (isJpegSOI(bytes, absJpeg)) {
        if (jpegLength > 0 && absJpeg + jpegLength <= bytes.length) {
          candidates.push({ offset: absJpeg, length: jpegLength, source: sourceTag })
        } else {
          const end = findJpegEndOffset(bytes, absJpeg)
          if (end && end > absJpeg) {
            candidates.push({ offset: absJpeg, length: end - absJpeg, source: sourceTag })
          }
        }
      }
    }

    // Record single-strip JPEG candidate (common in DNG / CR2 / ARW previews)
    if (stripOffsets.length === 1 && stripByteCounts.length === 1) {
      const absStrip = baseOffset + stripOffsets[0]
      const len = stripByteCounts[0]
      if (
        len > 0 &&
        absStrip + len <= bytes.length &&
        (compression === 6 || compression === 7 || compression === 0) &&
        isJpegSOI(bytes, absStrip)
      ) {
        candidates.push({ offset: absStrip, length: len, source: sourceTag })
      }
    }

    for (const childOffset of childIfdOffsets) {
      parseIfd(childOffset, depth + 1, false)
    }

    // Follow Next IFD chain (IFD0 -> IFD1 -> IFD2 -> IFD3...)
    if (entriesEnd + 4 <= bytes.length) {
      const nextIfd = view.getUint32(entriesEnd, littleEndian)
      if (nextIfd > 0) {
        parseIfd(nextIfd, depth + 1, false)
      }
    }
  }

  parseIfd(firstIfdOffset, 0, true)
  return { candidates, orientation }
}

/**
 * 4. Universal marker-aware JPEG scanner fallback.
 * Safely finds all valid embedded JPEG streams in a binary buffer and picks the largest one.
 */
function scanLargestEmbeddedJpeg(bytes: Uint8Array, maxScanBytes = 24 * 1024 * 1024): JpegCandidate[] {
  const candidates: JpegCandidate[] = []
  const scanLimit = Math.min(bytes.length - 4, maxScanBytes)

  let i = 0
  while (i < scanLimit) {
    if (bytes[i] === 0xff && bytes[i + 1] === 0xd8 && bytes[i + 2] === 0xff) {
      const markerAfterSoi = bytes[i + 3]
      // Common first markers after SOI: APP0..APP15 (E0..EF), DQT (DB), DHT (C4), SOF0/2 (C0/C2), COM (FE)
      const looksLikeJpeg =
        (markerAfterSoi >= 0xe0 && markerAfterSoi <= 0xef) ||
        markerAfterSoi === 0xdb ||
        markerAfterSoi === 0xc4 ||
        markerAfterSoi === 0xc0 ||
        markerAfterSoi === 0xc2 ||
        markerAfterSoi === 0xfe

      if (looksLikeJpeg) {
        const end = findJpegEndOffset(bytes, i)
        if (end && end - i >= 256) {
          candidates.push({
            offset: i,
            length: end - i,
            source: 'jpeg-scan',
          })
          // Advance past this JPEG to look for larger ones
          i = end
          continue
        }
      }
    }
    i++
  }

  return candidates
}

/**
 * Extract the largest embedded JPEG preview from a RAW image buffer.
 * Supports Nikon NEF, Sony ARW, Canon CR2/CR3, Fujifilm RAF, Panasonic RW2,
 * Olympus ORF, Pentax PEF, Samsung SRW, Adobe DNG, and generic container fallback.
 */
export function extractEmbeddedJpegFromBuffer(
  buffer: ArrayBuffer,
): ExtractedRawPreview | null {
  const bytes = new Uint8Array(buffer)
  if (bytes.length < 32) return null
  const view = new DataView(buffer)

  let orientation = 1
  const candidates: JpegCandidate[] = []

  // Fast-path 1: Fujifilm RAF
  candidates.push(...parseRafCandidates(view, bytes))

  // Fast-path 2: Canon CR3 (ISO BMFF)
  if (candidates.length === 0) {
    candidates.push(...parseCr3Candidates(view, bytes))
  }

  // Fast-path 3: TIFF-based RAWs (NEF, ARW, CR2, DNG, ORF, RW2, PEF, SRW)
  if (candidates.length === 0) {
    const tiff = parseTiffCandidates(view, bytes)
    orientation = tiff.orientation
    candidates.push(...tiff.candidates)
  }

  // Fallback: if no candidate found or only a tiny thumbnail (< 20KB), also scan for larger embedded JPEGs
  const bestStructured = candidates.reduce<JpegCandidate | null>(
    (best, cur) => (!best || cur.length > best.length ? cur : best),
    null,
  )

  if (!bestStructured || bestStructured.length < 20 * 1024) {
    const scanned = scanLargestEmbeddedJpeg(bytes)
    candidates.push(...scanned)
  }

  if (candidates.length === 0) return null

  // Pick the largest valid JPEG preview
  const best = candidates.reduce((a, b) => (b.length > a.length ? b : a))
  const slice = bytes.slice(best.offset, best.offset + best.length)

  return {
    bytes: slice,
    mimeType: 'image/jpeg',
    byteLength: slice.byteLength,
    source: best.source,
    orientation,
  }
}

/**
 * Extract an embedded JPEG preview Blob directly from a browser File / Blob.
 * Uses smart partial-header reading for Fujifilm RAF before falling back to full read.
 */
export async function extractRawPreviewBlob(
  file: Blob,
): Promise<{ blob: Blob; source: RawPreviewSource; orientation: number } | null> {
  // Fast partial read for Fujifilm RAF (avoid reading 40MB+ RAW sensor body!)
  if (file.size >= 96) {
    const headerBuf = await file.slice(0, 96).arrayBuffer()
    const headerBytes = new Uint8Array(headerBuf)
    if (readAscii(headerBytes, 0, 16) === 'FUJIFILMCCD-RAW ') {
      const headerView = new DataView(headerBuf)
      const offset = headerView.getUint32(84, false)
      const length = headerView.getUint32(88, false)
      if (offset > 0 && length > 0 && offset + length <= file.size) {
        const jpegBuf = await file.slice(offset, offset + length).arrayBuffer()
        const jpegBytes = new Uint8Array(jpegBuf)
        if (isJpegSOI(jpegBytes, 0)) {
          return {
            blob: new Blob([jpegBytes], { type: 'image/jpeg' }),
            source: 'raf-header',
            orientation: 1,
          }
        }
      }
    }
  }

  // Standard extraction for NEF / ARW / CR2 / CR3 / DNG / RW2 / ORF
  const buffer = await file.arrayBuffer()
  const extracted = extractEmbeddedJpegFromBuffer(buffer)
  if (!extracted) return null

  return {
    blob: new Blob([extracted.bytes], { type: 'image/jpeg' }),
    source: extracted.source,
    orientation: extracted.orientation,
  }
}
