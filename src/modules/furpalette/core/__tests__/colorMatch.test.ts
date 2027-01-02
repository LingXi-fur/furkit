import { describe, expect, it } from 'vitest'
import {
  analyzeFursonaContrast,
  buildMakerSwatchListText,
  decodeStudioPaletteToken,
  extractDominantColorsFromRgba,
  findNearestFurSwatches,
  hexToRgb,
  normalizeHex,
  rgbToLab,
} from '../colorMatch'
import { FAUX_FUR_SWATCHES } from '../furSwatchData'

describe('FurPalette colorMatch (CIE Lab 毛料色号匹配 / 主色提取 / 对比度体检)', () => {
  it('normalizes 3-digit and 6-digit hex strings and converts RGB to CIE Lab cleanly', () => {
    expect(normalizeHex('fff')).toBe('#FFFFFF')
    expect(normalizeHex('#abc')).toBe('#AABBCC')
    expect(hexToRgb('#FF8000')).toEqual({ r: 255, g: 128, b: 0 })

    const whiteLab = rgbToLab({ r: 255, g: 255, b: 255 })
    expect(whiteLab.l).toBeGreaterThan(99)
    const blackLab = rgbToLab({ r: 0, g: 0, b: 0 })
    expect(blackLab.l).toBeLessThan(1)
  })

  it('matches pure white, fox orange, and jet black to accurate faux-fur swatches', () => {
    expect(FAUX_FUR_SWATCHES.length).toBeGreaterThanOrEqual(40)

    const whiteMatches = findNearestFurSwatches('#FFFFFF', 3)
    expect(whiteMatches[0].swatch.id).toBe('snow-white')
    expect(whiteMatches[0].matchPercent).toBeGreaterThanOrEqual(95)
    expect(whiteMatches[0].tier).toBe('exact')

    const foxMatches = findNearestFurSwatches('#D6622A', 3)
    expect(foxMatches[0].swatch.id).toBe('fox-rust')
    expect(foxMatches[0].deltaE).toBeLessThan(5)

    const blackMatches = findNearestFurSwatches('#121215', 3)
    expect(blackMatches[0].swatch.id).toBe('obsidian-black')
  })

  it('extracts distinct dominant colors from an RGBA image buffer while skipping transparency', () => {
    const w = 20
    const h = 20
    const rgba = new Uint8ClampedArray(w * h * 4)
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4
        if (x < 10) {
          // Arctic white
          rgba[i] = 245
          rgba[i + 1] = 246
          rgba[i + 2] = 250
          rgba[i + 3] = 255
        } else if (y < 10) {
          // Ice blue
          rgba[i] = 170
          rgba[i + 1] = 218
          rgba[i + 2] = 245
          rgba[i + 3] = 255
        } else {
          // Transparent corner (ignored)
          rgba[i] = 255
          rgba[i + 1] = 0
          rgba[i + 2] = 0
          rgba[i + 3] = 0
        }
      }
    }

    const dominant = extractDominantColorsFromRgba(rgba, w, h, 4)
    expect(dominant.length).toBe(2)
  })

  it('detects low-contrast fursona palettes and formats maker swatch lists', () => {
    const low = analyzeFursonaContrast(['#EAE0CC', '#DFC9A8'])
    expect(low.lowContrastWarning).toBe(true)

    const high = analyzeFursonaContrast(['#F7F8FA', '#1C294A'])
    expect(high.lowContrastWarning).toBe(false)
    expect(high.maxPairContrast).toBeGreaterThan(10)

    const matches = findNearestFurSwatches('#AEDBF5', 3)
    const textZh = buildMakerSwatchListText(
      [
        {
          id: 's1',
          sourceHex: '#AEDBF5',
          roleLabel: '主毛色',
          selectedSwatchId: matches[0].swatch.id,
          matches,
        },
      ],
      '白茶狐',
      true,
    )
    expect(textZh).toContain('白茶狐')
    expect(textZh).toContain('冰蓝')
    expect(textZh).toContain('匹配度')
  })

  it('decodes Fursona Studio handoff tokens cleanly for matching and heterochromia eyes', () => {
    const toTok = (obj: unknown) => {
      const bytes = new TextEncoder().encode(JSON.stringify(obj))
      let bin = ''
      for (const b of bytes) bin += String.fromCharCode(b)
      return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
    }

    const sameEye = decodeStudioPaletteToken(
      toTok({ n: '凌浠', c: ['#40c6c6', '#fff7ef', '#1273dd', '#1273dd', '#f37d9f'] }),
    )
    expect(sameEye).not.toBeNull()
    expect(sameEye!.name).toBe('凌浠')
    expect(sameEye!.slots).toHaveLength(4)
    expect(sameEye!.slots[0].hex).toBe('#40C6C6')
    expect(sameEye!.slots[3].hex).toBe('#1273DD')

    const hetero = decodeStudioPaletteToken(
      toTok({ n: '初雪', c: ['#cbd7e3', '#fefbff', '#0d789e', '#8972c6', '#85aadb'] }),
    )
    expect(hetero).not.toBeNull()
    expect(hetero!.slots).toHaveLength(5)
    expect(hetero!.slots[3].hex).toBe('#0D789E')
    expect(hetero!.slots[4].hex).toBe('#8972C6')

    expect(decodeStudioPaletteToken('broken!!!')).toBeNull()
    expect(decodeStudioPaletteToken(toTok({ c: ['#111111', 'bad', '#333333', '#444444', '#555555'] }))).toBeNull()
  })
})
