import { describe, expect, it } from 'vitest'
import {
  buildCommissionBriefText,
  createDemoFursonaRef,
  extractPaletteFromRgba,
  isLightHex,
  parseFursonaRefJson,
  rgbToHex,
} from '../refSheetLogic'

describe('refSheetLogic (兽设说明书色板提取、约稿文案与工程读写)', () => {
  it('converts RGB/HEX and classifies light vs dark colors properly', () => {
    expect(rgbToHex(136, 188, 224)).toBe('#88BCE0')
    expect(isLightHex('#F3F1EC')).toBe(true)
    expect(isLightHex('#28569C')).toBe(false)
  })

  it('extracts distinct subject palette colors while skipping transparent background pixels', () => {
    const w = 20
    const h = 20
    const rgba = new Uint8ClampedArray(w * h * 4)
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4
        if (x < 4) {
          rgba[idx + 3] = 0 // transparent background
        } else if (y < 10) {
          // Sky blue fur
          rgba[idx] = 100
          rgba[idx + 1] = 180
          rgba[idx + 2] = 240
          rgba[idx + 3] = 255
        } else {
          // Soft pink scarf
          rgba[idx] = 240
          rgba[idx + 1] = 150
          rgba[idx + 2] = 185
          rgba[idx + 3] = 255
        }
      }
    }

    const palette = extractPaletteFromRgba(rgba, w, h, 4)
    expect(palette.length).toBeGreaterThanOrEqual(2)
    expect(palette.some((p) => p.hex.startsWith('#6'))).toBe(true)
    expect(palette.some((p) => p.hex.startsWith('#F'))).toBe(true)
  })

  it('builds structured Chinese & English commission briefs with asymmetry warnings and parses JSON cleanly', () => {
    const demo = createDemoFursonaRef()
    const zhBrief = buildCommissionBriefText(demo, true)
    expect(zhBrief).toContain('雪团')
    expect(zhBrief).toContain('#88BCE0')
    expect(zhBrief).toContain('左右不对称')
    expect(zhBrief).toContain('⚠️注意左右/别画反')

    const enBrief = buildCommissionBriefText(demo, false)
    expect(enBrief).toContain('Fursona Reference Brief')
    expect(enBrief).toContain('[⚠️ Asymmetric!]')

    const roundTrip = parseFursonaRefJson(JSON.stringify(demo))
    expect(roundTrip.name).toBe('雪团')
    expect(roundTrip.swatches).toHaveLength(5)
    expect(roundTrip.pins).toHaveLength(4)
  })
})
