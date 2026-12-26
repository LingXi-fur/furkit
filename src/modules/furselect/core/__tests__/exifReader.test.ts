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

  it('extracts camera make, focal length, aperture, shutter speed, and ISO from ExifIFD', () => {
    const tiffBuf = new ArrayBuffer(320)
    const tb = new Uint8Array(tiffBuf)
    const tv = new DataView(tiffBuf)
    tb[0] = 0x49
    tb[1] = 0x49
    tv.setUint16(2, 42, true)
    tv.setUint32(4, 8, true)

    // IFD0 at 8: 2 entries (Make 0x010F, ExifIFD 0x8769)
    tv.setUint16(8, 2, true)
    const makeOffset = 60
    const exifOffset = 80
    tv.setUint16(10, 0x010f, true)
    tv.setUint16(12, 2, true)
    tv.setUint32(14, 5, true)
    tv.setUint32(18, makeOffset, true)

    tv.setUint16(22, 0x8769, true)
    tv.setUint16(24, 4, true)
    tv.setUint32(26, 1, true)
    tv.setUint32(30, exifOffset, true)

    const make = 'SONY'
    for (let i = 0; i < make.length; i++) tb[makeOffset + i] = make.charCodeAt(i)
    tb[makeOffset + make.length] = 0

    // ExifIFD at 80: 4 entries (ExposureTime, FNumber, ISO, FocalLength)
    tv.setUint16(exifOffset, 4, true)
    const expRat = 180
    const fRat = 192
    const flRat = 204

    // ExposureTime 1/500
    tv.setUint16(exifOffset + 2, 0x829a, true)
    tv.setUint16(exifOffset + 4, 5, true)
    tv.setUint32(exifOffset + 6, 1, true)
    tv.setUint32(exifOffset + 10, expRat, true)
    tv.setUint32(expRat, 1, true)
    tv.setUint32(expRat + 4, 500, true)

    // FNumber 18/10 = f/1.8
    tv.setUint16(exifOffset + 14, 0x829d, true)
    tv.setUint16(exifOffset + 16, 5, true)
    tv.setUint32(exifOffset + 18, 1, true)
    tv.setUint32(exifOffset + 22, fRat, true)
    tv.setUint32(fRat, 18, true)
    tv.setUint32(fRat + 4, 10, true)

    // ISO 400
    tv.setUint16(exifOffset + 26, 0x8827, true)
    tv.setUint16(exifOffset + 28, 3, true)
    tv.setUint32(exifOffset + 30, 1, true)
    tv.setUint16(exifOffset + 34, 400, true)

    // FocalLength 85/1
    tv.setUint16(exifOffset + 38, 0x920a, true)
    tv.setUint16(exifOffset + 40, 5, true)
    tv.setUint32(exifOffset + 42, 1, true)
    tv.setUint32(exifOffset + 46, flRat, true)
    tv.setUint32(flRat, 85, true)
    tv.setUint32(flRat + 4, 1, true)

    const meta = extractExifMetaFromBuffer(tiffBuf)
    expect(meta.cameraMake).toBe('SONY')
    expect(meta.exposureTimeStr).toBe('1/500s')
    expect(meta.fNumber).toBe(1.8)
    expect(meta.iso).toBe(400)
    expect(meta.focalLengthMm).toBe(85)
  })
})
