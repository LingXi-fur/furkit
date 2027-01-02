import { FAUX_FUR_SWATCHES, type FauxFurSwatch } from './furSwatchData'

export interface RgbColor {
  r: number
  g: number
  b: number
}

export interface LabColor {
  l: number
  a: number
  b: number
}

export interface SwatchMatchResult {
  swatch: FauxFurSwatch
  deltaE: number
  matchPercent: number
  tier: 'exact' | 'close' | 'approx'
}

export interface FurPaletteSlot {
  id: string
  sourceHex: string
  roleLabel: string
  selectedSwatchId: string
  matches: SwatchMatchResult[]
}

export interface ContrastAdvice {
  minPairContrast: number
  maxPairContrast: number
  lowContrastWarning: boolean
  suggestedEyeHex: string
  suggestedPawpadHex: string
}

export function normalizeHex(raw: string): string {
  const cleaned = raw.trim().replace(/^#/, '')
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    return `#${cleaned[0]}${cleaned[0]}${cleaned[1]}${cleaned[1]}${cleaned[2]}${cleaned[2]}`.toUpperCase()
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned}`.toUpperCase()
  }
  return '#F7F8FA'
}

export function hexToRgb(hex: string): RgbColor {
  const norm = normalizeHex(hex)
  return {
    r: parseInt(norm.slice(1, 3), 16),
    g: parseInt(norm.slice(3, 5), 16),
    b: parseInt(norm.slice(5, 7), 16),
  }
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)))
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  )
}

/**
 * Convert sRGB (0..255) into perceptually uniform CIE Lab (D65 illuminant).
 */
export function rgbToLab(rgb: RgbColor): LabColor {
  const linearize = (v: number) => {
    const s = v / 255
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  }

  const r = linearize(rgb.r)
  const g = linearize(rgb.g)
  const b = linearize(rgb.b)

  const x = (r * 0.4124564 + g * 0.3575761 + b * 0.1804375) / 0.95047
  const y = (r * 0.2126729 + g * 0.7151522 + b * 0.072175) / 1.0
  const z = (r * 0.0193339 + g * 0.119192 + b * 0.9503041) / 1.08883

  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)
  const fx = f(x)
  const fy = f(y)
  const fz = f(z)

  return {
    l: 116 * fy - 16,
    a: 500 * (fx - fy),
    b: 200 * (fy - fz),
  }
}

/**
 * Compute perceptual color distance (CIE Lab Delta-E).
 */
export function deltaE(lab1: LabColor, lab2: LabColor): number {
  const dl = lab1.l - lab2.l
  const da = lab1.a - lab2.a
  const db = lab1.b - lab2.b
  return Math.sqrt(dl * dl + da * da + db * db)
}

const PRECOMPUTED_SWATCH_LABS = FAUX_FUR_SWATCHES.map((swatch) => ({
  swatch,
  lab: rgbToLab(hexToRgb(swatch.hex)),
}))

/**
 * Find the Top-K closest faux-fur swatches for any input HEX color using CIE Lab ΔE.
 */
export function findNearestFurSwatches(hex: string, topK = 3): SwatchMatchResult[] {
  const targetLab = rgbToLab(hexToRgb(hex))
  const scored = PRECOMPUTED_SWATCH_LABS.map(({ swatch, lab }) => {
    const dE = deltaE(targetLab, lab)
    const matchPercent = Math.max(0, Math.min(100, Math.round(100 - dE * 1.45)))
    const tier: SwatchMatchResult['tier'] =
      dE <= 10 ? 'exact' : dE <= 22 ? 'close' : 'approx'
    return {
      swatch,
      deltaE: Math.round(dE * 10) / 10,
      matchPercent,
      tier,
    }
  })

  scored.sort((a, b) => a.deltaE - b.deltaE)
  return scored.slice(0, Math.max(1, topK))
}

/**
 * Extract visually distinct dominant colors from an RGBA image buffer (fast local binning).
 */
export function extractDominantColorsFromRgba(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  maxColors = 6,
): string[] {
  const totalPixels = width * height
  if (totalPixels <= 0) return []

  const step = Math.max(1, Math.floor(Math.sqrt(totalPixels / 2500)))
  const buckets = new Map<string, { rSum: number; gSum: number; bSum: number; count: number }>()

  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const idx = (y * width + x) * 4
      if (idx + 3 >= rgba.length) continue
      if (rgba[idx + 3] < 180) continue // skip transparent background

      const r = rgba[idx]
      const g = rgba[idx + 1]
      const b = rgba[idx + 2]
      const key = `${r >> 4}-${g >> 4}-${b >> 4}`
      const cur = buckets.get(key)
      if (cur) {
        cur.rSum += r
        cur.gSum += g
        cur.bSum += b
        cur.count++
      } else {
        buckets.set(key, { rSum: r, gSum: g, bSum: b, count: 1 })
      }
    }
  }

  const ranked = Array.from(buckets.values())
    .sort((a, b) => b.count - a.count)
    .map((b) => {
      const rgb = {
        r: b.rSum / b.count,
        g: b.gSum / b.count,
        b: b.bSum / b.count,
      }
      return { hex: rgbToHex(rgb.r, rgb.g, rgb.b), lab: rgbToLab(rgb) }
    })

  // Greedily pick distinct hues (minimum Lab ΔE separation of 16)
  const picked: Array<{ hex: string; lab: LabColor }> = []
  for (const cand of ranked) {
    if (picked.every((p) => deltaE(p.lab, cand.lab) >= 16)) {
      picked.push(cand)
      if (picked.length >= maxColors) break
    }
  }

  return picked.map((p) => p.hex)
}

function relativeLuminance(rgb: RgbColor): number {
  const lin = (c: number) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  }
  return 0.2126 * lin(rgb.r) + 0.7152 * lin(rgb.g) + 0.0722 * lin(rgb.b)
}

export function contrastRatio(hex1: string, hex2: string): number {
  const l1 = relativeLuminance(hexToRgb(hex1))
  const l2 = relativeLuminance(hexToRgb(hex2))
  const bright = Math.max(l1, l2)
  const dark = Math.min(l1, l2)
  return Math.round(((bright + 0.05) / (dark + 0.05)) * 100) / 100
}

/**
 * Analyze whether fursona fur colors have enough contrast in fluffy fursuit form,
 * and suggest high-pop eye & pawpad accent colors.
 */
export function analyzeFursonaContrast(hexes: string[]): ContrastAdvice {
  if (hexes.length < 2) {
    return {
      minPairContrast: 1,
      maxPairContrast: 1,
      lowContrastWarning: false,
      suggestedEyeHex: '#2EBAC6',
      suggestedPawpadHex: '#F08A74',
    }
  }

  let minPair = Infinity
  let maxPair = 1
  for (let i = 0; i < hexes.length; i++) {
    for (let j = i + 1; j < hexes.length; j++) {
      const c = contrastRatio(hexes[i], hexes[j])
      if (c < minPair) minPair = c
      if (c > maxPair) maxPair = c
    }
  }

  // Pick a bright vivid eye color & pawpad that stand out against the primary color
  const primary = hexes[0]
  const primaryLab = rgbToLab(hexToRgb(primary))
  const isWarm = primaryLab.a > 8 || primaryLab.b > 12
  const suggestedEyeHex = isWarm ? '#2EBAC6' : '#F0B82F'
  const suggestedPawpadHex = primaryLab.l > 65 ? '#EC84A8' : '#F7C6D4'

  return {
    minPairContrast: minPair === Infinity ? 1 : minPair,
    maxPairContrast: maxPair,
    lowContrastWarning: maxPair < 2.2,
    suggestedEyeHex,
    suggestedPawpadHex,
  }
}

/**
 * Generate a copy-pasteable faux-fur swatch shopping / maker commission list.
 */
export function buildMakerSwatchListText(
  slots: FurPaletteSlot[],
  characterName: string,
  isZh = true,
): string {
  const name = characterName.trim() || (isZh ? '我的兽设' : 'My Fursona')
  if (isZh) {
    const header = `【🧵 ${name} · 兽装毛料选色参考单】`
    const rows = slots.map((slot, i) => {
      const chosen =
        slot.matches.find((m) => m.swatch.id === slot.selectedSwatchId) ?? slot.matches[0]
      if (!chosen) return `${i + 1}. ${slot.roleLabel}：${slot.sourceHex}`
      return `${i + 1}. ${slot.roleLabel || `部位 ${i + 1}`}｜原色 ${slot.sourceHex} → 推荐毛料：${chosen.swatch.zhName}（${chosen.swatch.marketRef} / ${chosen.swatch.hex}，匹配度 ${chosen.matchPercent}%）`
    })
    return [
      header,
      ...rows,
      '备注：不同批次毛料存在轻微色差，建议下单前向毛料店索要实拍自然光色卡确认。',
      '（由 FurKit · 毛毛工具箱本地生成）',
    ].join('\n')
  }

  const header = `[🧵 ${name} · Faux-Fur Swatch Reference List]`
  const rows = slots.map((slot, i) => {
    const chosen =
      slot.matches.find((m) => m.swatch.id === slot.selectedSwatchId) ?? slot.matches[0]
    if (!chosen) return `${i + 1}. ${slot.roleLabel}: ${slot.sourceHex}`
    return `${i + 1}. ${slot.roleLabel || `Zone ${i + 1}`} | Ref ${slot.sourceHex} -> ${chosen.swatch.enName} (${chosen.swatch.hex}, ${chosen.matchPercent}% match)`
  })
  return [
    header,
    ...rows,
    'Note: Always verify physical swatches in daylight before ordering fur.',
    '(Generated locally by FurKit)',
  ].join('\n')
}

export interface StudioPaletteImport {
  name: string
  slots: Array<{ hex: string; roleZh: string; roleEn: string }>
}

/**
 * Decode a Fursona Studio handoff token (`#furpalette?studio=<base64url>`) into clean FurPalette swatch slots.
 */
export function decodeStudioPaletteToken(token: string): StudioPaletteImport | null {
  try {
    if (!token || token.length > 1024) return null
    const padded = token.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (token.length % 4)) % 4)
    const bin = atob(padded)
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    const obj = JSON.parse(new TextDecoder().decode(bytes))
    if (!Array.isArray(obj?.c) || obj.c.length !== 5) return null
    if (!obj.c.every((v: unknown) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v))) return null
    const [p, s, l, r, a] = obj.c.map((h: string) => h.toUpperCase()) as [
      string,
      string,
      string,
      string,
      string,
    ]
    const name =
      typeof obj.n === 'string'
        ? obj.n.replace(/[<>&"'\u0000-\u001f]/g, '').trim().slice(0, 14)
        : ''
    const slots: Array<{ hex: string; roleZh: string; roleEn: string }> = [
      { hex: p, roleZh: '主毛色（头/身）', roleEn: 'Primary Fur' },
      { hex: s, roleZh: '副毛 / 腹毛 / 脸颊', roleEn: 'Secondary / Trim' },
      { hex: a, roleZh: '配饰 / 内耳 / 肉垫', roleEn: 'Accent / Inner Ear' },
    ]
    if (l === r) {
      slots.push({ hex: l, roleZh: '瞳色（眼片参考）', roleEn: 'Eye Color' })
    } else {
      slots.push({ hex: l, roleZh: '左眼（异瞳参考）', roleEn: 'Left Eye' })
      slots.push({ hex: r, roleZh: '右眼（异瞳参考）', roleEn: 'Right Eye' })
    }
    return { name, slots }
  } catch {
    return null
  }
}
