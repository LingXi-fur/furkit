import { describe, expect, it } from 'vitest'
import {
  applySubtleProtectionNoise,
  buildFrameCreditLine,
  buildSafeExportFilename,
  computeFrameLayout,
  computeLogoRect,
  DEFAULT_FURFRAME_OPTIONS,
  formatCameraHeader,
  formatExifSummary,
} from '../frameLogic'

describe('FurFrame core logic (摄影画框排版 / EXIF 摘要 / 防AI像素扰动)', () => {
  it('computes balanced layouts across frameless, minimal, gallery, and polaroid styles', () => {
    const none = computeFrameLayout(2000, 1500, 'none')
    expect(none.canvasW).toBe(2000)
    expect(none.canvasH).toBe(1500)
    expect(none.footerH).toBe(0)

    const minimal = computeFrameLayout(2000, 1500, 'minimal-bar')
    expect(minimal.canvasW).toBe(2000)
    expect(minimal.canvasH).toBeGreaterThan(1500)
    expect(minimal.borderSide).toBe(0)

    const gallery = computeFrameLayout(2000, 1500, 'gallery-white')
    expect(gallery.borderSide).toBeGreaterThan(0)
    expect(gallery.canvasW).toBe(2000 + gallery.borderSide * 2)
    expect(gallery.footerH).toBeGreaterThan(gallery.borderTop)

    const polaroid = computeFrameLayout(1500, 2000, 'polaroid')
    expect(polaroid.footerH).toBeGreaterThan(gallery.footerH)
  })

  it('formats EXIF exposure summary and deduplicates camera make/model', () => {
    expect(
      formatExifSummary({
        focalLengthMm: 85,
        fNumber: 1.8,
        exposureTimeStr: '1/500s',
        iso: 400,
      }),
    ).toBe('85mm · f/1.8 · 1/500s · ISO 400')

    expect(
      formatCameraHeader({
        cameraMake: 'NIKON CORPORATION',
        cameraModel: 'NIKON Z 6_2',
      }),
    ).toBe('NIKON Z 6_2')

    expect(
      formatCameraHeader({
        cameraMake: 'SONY',
        cameraModel: 'ILCE-7M4',
      }),
    ).toBe('SONY ILCE-7M4')
  })

  it('builds localized fursuit photography credit lines and safe filenames', () => {
    const lineZh = buildFrameCreditLine(DEFAULT_FURFRAME_OPTIONS.credits, true)
    expect(lineZh).toContain('毛毛 @白茶狐')
    expect(lineZh).toContain('装师 雪境毛装工坊')
    expect(lineZh).toContain('摄影 @灵汐摄影')

    const lineEn = buildFrameCreditLine(DEFAULT_FURFRAME_OPTIONS.credits, false)
    expect(lineEn).toContain('Suiter @白茶狐')
    expect(lineEn).toContain('Photo @灵汐摄影')

    expect(buildSafeExportFilename('DSC_8012.JPG', 'framed', 'jpg')).toBe('DSC_8012_framed.jpg')
    expect(buildSafeExportFilename('白茶:设图/v2.png', 'protected', 'png')).toBe(
      '白茶_设图_v2_protected.png',
    )
  })

  it('applies bounded deterministic anti-AI pixel perturbation while preserving alpha', () => {
    const w = 16
    const h = 16
    const original = new Uint8ClampedArray(w * h * 4)
    for (let i = 0; i < original.length; i += 4) {
      original[i] = 128
      original[i + 1] = 128
      original[i + 2] = 128
      original[i + 3] = 240
    }

    const run1 = new Uint8ClampedArray(original)
    const run2 = new Uint8ClampedArray(original)
    applySubtleProtectionNoise(run1, w, h, 2, 2026)
    applySubtleProtectionNoise(run2, w, h, 2, 2026)

    // Deterministic
    expect(Array.from(run1)).toEqual(Array.from(run2))

    let changedCount = 0
    for (let i = 0; i < run1.length; i += 4) {
      // Alpha untouched
      expect(run1[i + 3]).toBe(240)
      // Bounded subtle shift (strength 2 => amplitude 6)
      expect(Math.abs(run1[i] - 128)).toBeLessThanOrEqual(7)
      expect(Math.abs(run1[i + 1] - 128)).toBeLessThanOrEqual(7)
      expect(Math.abs(run1[i + 2] - 128)).toBeLessThanOrEqual(7)
      if (run1[i] !== 128 || run1[i + 1] !== 128 || run1[i + 2] !== 128) {
        changedCount++
      }
    }
    expect(changedCount).toBeGreaterThan((w * h) / 2)
  })

  it('computes proportional placement for custom transparent PNG watermark logos', () => {
    const br = computeLogoRect(50, 50, 2000, 1000, 400, 200, 'bottom-right', 0.2)
    expect(br.w).toBe(200)
    expect(br.h).toBe(100)
    expect(br.x + br.w).toBeLessThan(2050)
    expect(br.y + br.h).toBeLessThan(1050)

    const ctr = computeLogoRect(0, 0, 1000, 1000, 200, 200, 'center', 0.2)
    expect(ctr).toEqual({ x: 400, y: 400, w: 200, h: 200 })
  })
})
