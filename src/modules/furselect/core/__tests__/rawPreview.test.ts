import { describe, expect, it } from 'vitest'
import { extractEmbeddedJpegFromBuffer, findJpegEndOffset } from '../rawPreview'

/**
 * Create a structurally valid synthetic JPEG byte stream of controllable payload size.
 * Optionally includes a nested fake APP1 thumbnail containing its own FF D9 to verify
 * that our marker-aware walker does NOT truncate early!
 */
function buildSyntheticJpeg(payloadSize: number, includeNestedApp1Thumb = false): Uint8Array {
  const chunks: number[] = [0xff, 0xd8] // SOI

  if (includeNestedApp1Thumb) {
    // APP1 segment containing an inner tiny thumbnail with FF D8 ... FF D9
    const innerThumb = [0xff, 0xd8, 0xff, 0xdb, 0x00, 0x04, 0x01, 0x02, 0xff, 0xd9]
    const app1Len = 2 + 6 + innerThumb.length
    chunks.push(
      0xff,
      0xe1,
      (app1Len >> 8) & 0xff,
      app1Len & 0xff,
      0x45,
      0x78,
      0x69,
      0x66,
      0x00,
      0x00,
      ...innerThumb,
    )
  }

  // APP0 JFIF segment
  chunks.push(0xff, 0xe0, 0x00, 0x08, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01)

  // SOS (Start of Scan) header (length = 6) + entropy payload (avoid raw 0xFF except stuffed 0xFF 0x00)
  chunks.push(0xff, 0xda, 0x00, 0x06, 0x01, 0x01, 0x00, 0x00)
  for (let i = 0; i < payloadSize; i++) {
    if (i === 5) {
      // Byte-stuffed 0xFF 0x00 inside scan data
      chunks.push(0xff, 0x00)
    } else {
      chunks.push((i % 200) + 1)
    }
  }

  // EOI
  chunks.push(0xff, 0xd9)
  return new Uint8Array(chunks)
}

/**
 * Build a minimal little-endian TIFF / NEF / DNG container with:
 * - IFD0 holding Orientation + SubIFDs pointing to a small thumb IFD and a large preview IFD
 */
function buildSyntheticTiffRaw(smallThumb: Uint8Array, largePreview: Uint8Array): ArrayBuffer {
  const headerSize = 8
  const ifd0Offset = headerSize
  // IFD0: 2 entries (Orientation 0x0112, SubIFDs 0x014A count=2) -> 2 + 2*12 + 4 = 30 bytes
  const subIfdArrayOffset = ifd0Offset + 32
  const subIfd1Offset = subIfdArrayOffset + 8 // 2 * 4B offsets
  // Each SubIFD has 2 entries (0x0201 JPEGInterchangeFormat, 0x0202 JPEGInterchangeFormatLength) -> 30 bytes
  const subIfd2Offset = subIfd1Offset + 32
  const smallJpegOffset = subIfd2Offset + 32
  const largeJpegOffset = smallJpegOffset + smallThumb.length + 16
  const totalSize = largeJpegOffset + largePreview.length + 16

  const buf = new ArrayBuffer(totalSize)
  const bytes = new Uint8Array(buf)
  const view = new DataView(buf)

  // TIFF Header: "II" + 42 + firstIFD offset
  bytes[0] = 0x49
  bytes[1] = 0x49
  view.setUint16(2, 42, true)
  view.setUint32(4, ifd0Offset, true)

  // IFD0
  view.setUint16(ifd0Offset, 2, true)
  // Entry 1: Orientation = 6 (90 deg CW portrait)
  view.setUint16(ifd0Offset + 2, 0x0112, true)
  view.setUint16(ifd0Offset + 4, 3, true) // SHORT
  view.setUint32(ifd0Offset + 6, 1, true)
  view.setUint16(ifd0Offset + 10, 6, true)

  // Entry 2: SubIFDs (count = 2, LONG)
  view.setUint16(ifd0Offset + 14, 0x014a, true)
  view.setUint16(ifd0Offset + 16, 4, true) // LONG
  view.setUint32(ifd0Offset + 18, 2, true)
  view.setUint32(ifd0Offset + 22, subIfdArrayOffset, true)
  // Next IFD = 0
  view.setUint32(ifd0Offset + 26, 0, true)

  // SubIFD offset array
  view.setUint32(subIfdArrayOffset, subIfd1Offset, true)
  view.setUint32(subIfdArrayOffset + 4, subIfd2Offset, true)

  // SubIFD 1 -> small thumb
  view.setUint16(subIfd1Offset, 2, true)
  view.setUint16(subIfd1Offset + 2, 0x0201, true)
  view.setUint16(subIfd1Offset + 4, 4, true)
  view.setUint32(subIfd1Offset + 6, 1, true)
  view.setUint32(subIfd1Offset + 10, smallJpegOffset, true)
  view.setUint16(subIfd1Offset + 14, 0x0202, true)
  view.setUint16(subIfd1Offset + 16, 4, true)
  view.setUint32(subIfd1Offset + 18, 1, true)
  view.setUint32(subIfd1Offset + 22, smallThumb.length, true)

  // SubIFD 2 -> large full-size preview
  view.setUint16(subIfd2Offset, 2, true)
  view.setUint16(subIfd2Offset + 2, 0x0201, true)
  view.setUint16(subIfd2Offset + 4, 4, true)
  view.setUint32(subIfd2Offset + 6, 1, true)
  view.setUint32(subIfd2Offset + 10, largeJpegOffset, true)
  view.setUint16(subIfd2Offset + 14, 0x0202, true)
  view.setUint16(subIfd2Offset + 16, 4, true)
  view.setUint32(subIfd2Offset + 18, 1, true)
  view.setUint32(subIfd2Offset + 22, largePreview.length, true)

  bytes.set(smallThumb, smallJpegOffset)
  bytes.set(largePreview, largeJpegOffset)
  return buf
}

/**
 * Build a minimal Fujifilm .RAF container.
 */
function buildSyntheticRaf(previewJpeg: Uint8Array): ArrayBuffer {
  const jpegOffset = 128
  const buf = new ArrayBuffer(jpegOffset + previewJpeg.length + 32)
  const bytes = new Uint8Array(buf)
  const view = new DataView(buf)
  const magic = 'FUJIFILMCCD-RAW '
  for (let i = 0; i < magic.length; i++) {
    bytes[i] = magic.charCodeAt(i)
  }
  view.setUint32(84, jpegOffset, false)
  view.setUint32(88, previewJpeg.length, false)
  bytes.set(previewJpeg, jpegOffset)
  return buf
}

/**
 * Build a minimal Canon .CR3 ISO BMFF container with ftyp + moov -> uuid -> PRVW box.
 */
function buildSyntheticCr3(previewJpeg: Uint8Array): ArrayBuffer {
  const ftypSize = 24
  const prvwHeader = 24 // 8B box header + 16B Canon PRVW metadata
  const prvwSize = prvwHeader + previewJpeg.length
  const uuidSize = 8 + 16 + prvwSize
  const moovSize = 8 + uuidSize
  const totalSize = ftypSize + moovSize

  const buf = new ArrayBuffer(totalSize)
  const bytes = new Uint8Array(buf)
  const view = new DataView(buf)

  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) bytes[offset + i] = str.charCodeAt(i)
  }

  // ftyp box
  view.setUint32(0, ftypSize, false)
  writeAscii(4, 'ftyp')
  writeAscii(8, 'crx ')

  // moov box
  const moovOffset = ftypSize
  view.setUint32(moovOffset, moovSize, false)
  writeAscii(moovOffset + 4, 'moov')

  // Canon uuid box
  const uuidOffset = moovOffset + 8
  view.setUint32(uuidOffset, uuidSize, false)
  writeAscii(uuidOffset + 4, 'uuid')
  const canonUuid = [
    0x85, 0xc0, 0xb6, 0x87, 0x82, 0x0f, 0x11, 0xe0, 0x81, 0x11, 0xf4, 0xce, 0x46, 0x2b, 0x6a, 0x48,
  ]
  bytes.set(canonUuid, uuidOffset + 8)

  // PRVW box
  const prvwOffset = uuidOffset + 24
  view.setUint32(prvwOffset, prvwSize, false)
  writeAscii(prvwOffset + 4, 'PRVW')
  bytes.set(previewJpeg, prvwOffset + prvwHeader)

  return buf
}

describe('rawPreview (纯前端 RAW 内嵌预览提取)', () => {
  it('walks JPEG markers accurately without truncating at nested APP1 thumbnail EOI', () => {
    const jpeg = buildSyntheticJpeg(500, true)
    const end = findJpegEndOffset(jpeg, 0)
    expect(end).toBe(jpeg.length)
  })

  it('extracts the LARGEST embedded preview and EXIF orientation from TIFF / NEF / ARW / DNG', () => {
    const smallThumb = buildSyntheticJpeg(400)
    const largePreview = buildSyntheticJpeg(25000, true)
    const rawBuf = buildSyntheticTiffRaw(smallThumb, largePreview)

    const result = extractEmbeddedJpegFromBuffer(rawBuf)
    expect(result).not.toBeNull()
    expect(result?.source).toBe('tiff-ifd')
    expect(result?.byteLength).toBe(largePreview.length)
    expect(result?.orientation).toBe(6)
    expect(result?.bytes[0]).toBe(0xff)
    expect(result?.bytes[1]).toBe(0xd8)
    expect(result?.bytes[result.bytes.length - 2]).toBe(0xff)
    expect(result?.bytes[result.bytes.length - 1]).toBe(0xd9)
  })

  it('extracts embedded JPEG preview from Fujifilm .RAF header', () => {
    const jpeg = buildSyntheticJpeg(24000)
    const rafBuf = buildSyntheticRaf(jpeg)

    const result = extractEmbeddedJpegFromBuffer(rafBuf)
    expect(result).not.toBeNull()
    expect(result?.source).toBe('raf-header')
    expect(result?.byteLength).toBe(jpeg.length)
  })

  it('extracts embedded JPEG preview from Canon .CR3 ISOBMFF PRVW box', () => {
    const jpeg = buildSyntheticJpeg(24000)
    const cr3Buf = buildSyntheticCr3(jpeg)

    const result = extractEmbeddedJpegFromBuffer(cr3Buf)
    expect(result).not.toBeNull()
    expect(result?.source).toBe('cr3-isobmff')
    expect(result?.byteLength).toBe(jpeg.length)
  })

  it('falls back to marker-aware binary JPEG scan for unknown vendor containers', () => {
    const jpeg = buildSyntheticJpeg(22000, true)
    const container = new Uint8Array(64 + jpeg.length + 64)
    container.fill(0x42)
    container.set(jpeg, 64)

    const result = extractEmbeddedJpegFromBuffer(container.buffer)
    expect(result).not.toBeNull()
    expect(result?.source).toBe('jpeg-scan')
    expect(result?.byteLength).toBe(jpeg.length)
  })

  it('returns null cleanly for non-RAW random/corrupted data', () => {
    const junk = new Uint8Array(512).fill(0x11)
    expect(extractEmbeddedJpegFromBuffer(junk.buffer)).toBeNull()
  })
})
