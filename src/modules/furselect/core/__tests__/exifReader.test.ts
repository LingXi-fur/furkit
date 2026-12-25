import { describe, expect, it } from 'vitest'
import { extractExifMetaFromBuffer, parseExifDateString } from '../exifReader'

/**
 * Build a minimal JPEG containing an APP1 Exif block with Model, Orientation, and ExifIFD DateTimeOriginal.
 */
function buildSyntheticExifJpeg(model: string, dateStr: string): ArrayBuffer {
  const tiffBuf = new ArrayBuffer(256)
  const tb = new Uint8Array(tiffBuf)
  const tv = new DataView(tiffBuf)

  // Little-endian TIFF header
  tb[0] = 0x49
  tb[1] = 0x49
  tv.setUint16(2, 42, true)
  tv.setUint32(4, 8, true)

  // IFD0 at offset 8: 3 entries (Model, Orientation, ExifIFD)
  tv.setUint16(8, 3, true)
  const modelOffset = 80
  const exifIfdOffset = 120
  const dateOffset = 160

  // Entry 0: Model (0x0110)
  tv.setUint16(10, 0x0110, true)
  tv.setUint16(12, 2, true)
  tv.setUint32(14, model.length + 1, true)
  tv.setUint32(18, modelOffset, true)

  // Entry 1: Orientation (0x0112) = 1
  tv.setUint16(22, 0x0112, true)
  tv.setUint16(24, 3, true)
  tv.setUint32(26, 1, true)
  tv.setUint16(30, 1, true)

  // Entry 2: ExifIFD pointer (0x8769)
  tv.setUint16(34, 0x8769, true)
  tv.setUint16(36, 4, true)
  tv.setUint32(38, 1, true)
  tv.setUint32(42, exifIfdOffset, true)

  // Write Model ASCII
  for (let i = 0; i < model.length; i++) tb[modelOffset + i] = model.charCodeAt(i)
  tb[modelOffset + model.length] = 0

  // ExifIFD at 120: 1 entry (DateTimeOriginal 0x9003)
  tv.setUint16(exifIfdOffset, 1, true)
  tv.setUint16(exifIfdOffset + 2, 0x9003, true)
  tv.setUint16(exifIfdOffset + 4, 2, true)
  tv.setUint32(exifIfdOffset + 6, dateStr.length + 1, true)
  tv.setUint32(exifIfdOffset + 10, dateOffset, true)

  for (let i = 0; i < dateStr.length; i++) tb[dateOffset + i] = dateStr.charCodeAt(i)
  tb[dateOffset + dateStr.length] = 0

  // Wrap into JPEG SOI + APP1 ("Exif\0\0" + tiff) + EOI
  const app1Len = 2 + 6 + tb.length
  const jpeg = new Uint8Array(2 + 2 + app1Len + 2)
  jpeg[0] = 0xff
  jpeg[1] = 0xd8
  jpeg[2] = 0xff
  jpeg[3] = 0xe1
  jpeg[4] = (app1Len >> 8) & 0xff
  jpeg[5] = app1Len & 0xff
  jpeg.set([0x45, 0x78, 0x69, 0x66, 0x00, 0x00], 6)
  jpeg.set(tb, 12)
  jpeg[jpeg.length - 2] = 0xff
  jpeg[jpeg.length - 1] = 0xd9
  return jpeg.buffer
}

describe('exifReader (纯前端轻量 EXIF 真实拍摄时间与机型提取)', () => {
  it('parses standard EXIF DateTimeOriginal strings accurately', () => {
    const ts = parseExifDateString('2026:12:25 14:35:20')
    expect(ts).toBeDefined()
    const d = new Date(ts!)
    expect(d.getFullYear()).toBe(2026)
    expect(d.getMonth()).toBe(11)
    expect(d.getDate()).toBe(25)
    expect(d.getHours()).toBe(14)
    expect(d.getMinutes()).toBe(35)
    expect(d.getSeconds()).toBe(20)
  })

  it('extracts camera model, orientation, and DateTimeOriginal from JPEG APP1 EXIF', () => {
    const buf = buildSyntheticExifJpeg('NIKON Z 6_2', '2026:12:25 15:10:05')
    const meta = extractExifMetaFromBuffer(buf)
    expect(meta.cameraModel).toBe('NIKON Z 6_2')
    expect(meta.orientation).toBe(1)
    expect(meta.dateTakenMs).toBe(parseExifDateString('2026:12:25 15:10:05'))
  })
})
