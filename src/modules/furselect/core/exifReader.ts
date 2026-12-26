export interface ParsedExifMeta {
  /** Camera shutter timestamp in ms (from DateTimeOriginal 0x9003 or DateTime 0x0132) */
  dateTakenMs?: number
  /** Camera manufacturer string (e.g. "NIKON CORPORATION", "SONY", "Canon") */
  cameraMake?: string
  /** Camera model string (e.g. "NIKON Z 6_2", "ILCE-7M4") */
  cameraModel?: string
  /** Lens model string (tag 0xA434, e.g. "NIKKOR Z 85mm f/1.8 S") */
  lensModel?: string
  /** Focal length in mm (tag 0x920A, e.g. 85) */
  focalLengthMm?: number
  /** Aperture F-number (tag 0x829D, e.g. 1.8) */
  fNumber?: number
  /** Formatted shutter speed (tag 0x829A, e.g. "1/500s" or "2s") */
  exposureTimeStr?: string
  /** ISO speed rating (tag 0x8827, e.g. 400) */
  iso?: number
  /** EXIF orientation 1..8 */
  orientation?: number
}

function formatExposureTime(num: number, den: number): string | undefined {
  if (num <= 0 || den <= 0) return undefined
  const seconds = num / den
  if (seconds >= 1) {
    const rounded = Math.round(seconds * 10) / 10
    return `${rounded}s`
  }
  const recip = Math.round(den / num)
  if (recip <= 0) return undefined
  return `1/${recip}s`
}

function readAsciiString(bytes: Uint8Array, offset: number, length: number): string {
  if (offset < 0 || offset + length > bytes.length) return ''
  let out = ''
  for (let i = 0; i < length; i++) {
    const ch = bytes[offset + i]
    if (ch === 0) break
    out += String.fromCharCode(ch)
  }
  return out.trim()
}

/**
 * Parse EXIF datetime format "YYYY:MM:DD HH:MM:SS" into epoch milliseconds (local time).
 */
export function parseExifDateString(raw: string): number | undefined {
  const m = raw.trim().match(/^(\d{4})[:-](\d{2})[:-](\d{2})\s+(\d{2}):(\d{2}):(\d{2})/)
  if (!m) return undefined
  const year = parseInt(m[1], 10)
  const month = parseInt(m[2], 10)
  const day = parseInt(m[3], 10)
  const hour = parseInt(m[4], 10)
  const minute = parseInt(m[5], 10)
  const second = parseInt(m[6], 10)
  if (year < 1990 || month < 1 || month > 12 || day < 1 || day > 31) return undefined
  const ts = new Date(year, month - 1, day, hour, minute, second).getTime()
  return Number.isNaN(ts) ? undefined : ts
}

/**
 * Parse basic EXIF fields from a TIFF header starting at `tiffStart` inside `buffer`.
 */
export function parseExifFromTiffSlice(
  view: DataView,
  bytes: Uint8Array,
  tiffStart: number,
): ParsedExifMeta {
  const result: ParsedExifMeta = {}
  if (tiffStart + 8 > bytes.length) return result

  const b0 = bytes[tiffStart]
  const b1 = bytes[tiffStart + 1]
  let le: boolean
  if (b0 === 0x49 && b1 === 0x49) le = true
  else if (b0 === 0x4d && b1 === 0x4d) le = false
  else return result

  const magic = view.getUint16(tiffStart + 2, le)
  if (magic !== 42 && magic !== 0x4f52 && magic !== 0x5352 && magic !== 0x0055) {
    return result
  }

  const ifd0Rel = view.getUint32(tiffStart + 4, le)
  const readAsciiTag = (count: number, valOffset: number): string => {
    if (count <= 0 || count > 128) return ''
    const start = count <= 4 ? valOffset : tiffStart + view.getUint32(valOffset, le)
    return readAsciiString(bytes, start, count)
  }

  const readRational = (valOffset: number): [number, number] | undefined => {
    const rel = view.getUint32(valOffset, le)
    const start = tiffStart + rel
    if (start < tiffStart || start + 8 > bytes.length) return undefined
    const num = view.getUint32(start, le)
    const den = view.getUint32(start + 4, le)
    if (den === 0) return undefined
    return [num, den]
  }

  const parseIfd = (relOffset: number, depth: number) => {
    if (depth > 3 || relOffset === 0) return
    const abs = tiffStart + relOffset
    if (abs < tiffStart || abs + 2 > bytes.length) return
    const count = view.getUint16(abs, le)
    if (count === 0 || count > 256) return
    if (abs + 2 + count * 12 > bytes.length) return

    let exifSubIfd = 0
    for (let i = 0; i < count; i++) {
      const pos = abs + 2 + i * 12
      const tag = view.getUint16(pos, le)
      const type = view.getUint16(pos + 2, le)
      const num = view.getUint32(pos + 4, le)
      const valPos = pos + 8

      if (tag === 0x010f && type === 2) {
        // Make
        const make = readAsciiTag(num, valPos)
        if (make) result.cameraMake = make
      } else if (tag === 0x0110 && type === 2) {
        // Model
        const model = readAsciiTag(num, valPos)
        if (model) result.cameraModel = model
      } else if (tag === 0xa434 && type === 2) {
        // LensModel
        const lens = readAsciiTag(num, valPos)
        if (lens) result.lensModel = lens
      } else if (tag === 0x0112 && type === 3) {
        // Orientation
        const orient = view.getUint16(valPos, le)
        if (orient >= 1 && orient <= 8) result.orientation = orient
      } else if (tag === 0x829a && type === 5) {
        // ExposureTime (RATIONAL)
        const rat = readRational(valPos)
        if (rat) {
          const formatted = formatExposureTime(rat[0], rat[1])
          if (formatted) result.exposureTimeStr = formatted
        }
      } else if (tag === 0x829d && type === 5) {
        // FNumber (RATIONAL)
        const rat = readRational(valPos)
        if (rat && rat[0] > 0) {
          result.fNumber = Math.round((rat[0] / rat[1]) * 10) / 10
        }
      } else if (tag === 0x8827 && type === 3) {
        // ISOSpeedRatings (SHORT)
        const isoVal = view.getUint16(valPos, le)
        if (isoVal > 0) result.iso = isoVal
      } else if (tag === 0x920a && type === 5) {
        // FocalLength (RATIONAL)
        const rat = readRational(valPos)
        if (rat && rat[0] > 0) {
          result.focalLengthMm = Math.round((rat[0] / rat[1]) * 10) / 10
        }
      } else if (tag === 0x9003 && type === 2) {
        // DateTimeOriginal (preferred!)
        const ts = parseExifDateString(readAsciiTag(num, valPos))
        if (ts) result.dateTakenMs = ts
      } else if (tag === 0x0132 && type === 2 && !result.dateTakenMs) {
        // Fallback DateTime
        const ts = parseExifDateString(readAsciiTag(num, valPos))
        if (ts) result.dateTakenMs = ts
      } else if (tag === 0x8769 && (type === 4 || type === 13)) {
        // ExifIFDPointer
        exifSubIfd = view.getUint32(valPos, le)
      }
    }

    if (exifSubIfd > 0) {
      parseIfd(exifSubIfd, depth + 1)
    }
  }

  parseIfd(ifd0Rel, 0)
  return result
}

/**
 * Extract DateTimeOriginal, Camera Model, and Orientation from either a JPEG buffer
 * (via APP1 "Exif\0\0" segment) or a TIFF-based RAW header (NEF/ARW/CR2/DNG/RW2/ORF).
 */
export function extractExifMetaFromBuffer(buffer: ArrayBuffer): ParsedExifMeta {
  const bytes = new Uint8Array(buffer)
  if (bytes.length < 16) return {}
  const view = new DataView(buffer)

  // Case 1: JPEG (FF D8) -> locate APP1 (FF E1) "Exif\0\0"
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    let pos = 2
    while (pos + 4 < bytes.length) {
      if (bytes[pos] !== 0xff) break
      const marker = bytes[pos + 1]
      pos += 2
      if (marker === 0xda || marker === 0xd9) break
      const segLen = view.getUint16(pos, false)
      if (segLen < 2 || pos + segLen > bytes.length) break

      if (
        marker === 0xe1 &&
        segLen > 14 &&
        readAsciiString(bytes, pos + 2, 4) === 'Exif' &&
        bytes[pos + 6] === 0 &&
        bytes[pos + 7] === 0
      ) {
        return parseExifFromTiffSlice(view, bytes, pos + 8)
      }
      pos += segLen
    }
    return {}
  }

  // Case 2: TIFF-based RAW directly at offset 0
  return parseExifFromTiffSlice(view, bytes, 0)
}

/**
 * Ultra-lightweight browser helper: reads ONLY the first 64KB of a File/Blob to grab true EXIF shutter time!
 */
export async function readExifMetaFromFile(file: Blob): Promise<ParsedExifMeta> {
  try {
    const headerSlice = file.slice(0, Math.min(file.size, 65536))
    const buf = await headerSlice.arrayBuffer()
    return extractExifMetaFromBuffer(buf)
  } catch {
    return {}
  }
}
