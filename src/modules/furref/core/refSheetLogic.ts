export interface RefColorSwatch {
  id: string
  label: string
  hex: string
}

export interface RefAnnotationPin {
  id: string
  /** Normalized image coordinates 0..1 */
  x: number
  y: number
  label: string
  /** Highlight as asymmetric / easy-to-mirror warning */
  asymmetricWarning: boolean
}

export type RefSheetTheme = 'warm-studio' | 'darkroom' | 'clean-white'
export type RefSheetOrientation = 'landscape' | 'portrait'

export interface FursonaRefData {
  version: 1
  name: string
  englishName: string
  species: string
  gender: string
  heightBuild: string
  personalityTags: string[]
  asymmetryNotes: string
  mustKeepDetails: string
  doNotDraw: string
  usageRules: string[]
  ownerHandle: string
  designerCredit: string
  swatches: RefColorSwatch[]
  pins: RefAnnotationPin[]
  theme: RefSheetTheme
  orientation: RefSheetOrientation
}

export const DEFAULT_USAGE_RULES = [
  '欢迎同人二创',
  '禁止 AI 喂图/炼丹',
  '禁止商用与盗设',
  '禁止血腥/R18',
]

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)))
  return `#${clamp(r).toString(16).padStart(2, '0')}${clamp(g).toString(16).padStart(2, '0')}${clamp(b).toString(16).padStart(2, '0')}`.toUpperCase()
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace(/^#/, '').trim()
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) || 0,
      parseInt(clean[1] + clean[1], 16) || 0,
      parseInt(clean[2] + clean[2], 16) || 0,
    ]
  }
  return [
    parseInt(clean.slice(0, 2), 16) || 0,
    parseInt(clean.slice(2, 4), 16) || 0,
    parseInt(clean.slice(4, 6), 16) || 0,
  ]
}

export function isLightHex(hex: string): boolean {
  const [r, g, b] = hexToRgb(hex)
  return 0.299 * r + 0.587 * g + 0.114 * b > 160
}

/**
 * Extract top-K distinct dominant subject colors from an RGBA image buffer
 * (center-weighted so backgrounds don't overwhelm fursona fur & eye colors).
 */
export function extractPaletteFromRgba(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  maxColors = 6,
): RefColorSwatch[] {
  if (width === 0 || height === 0) return []

  const binCount = 6 * 6 * 6
  const weights = new Float32Array(binCount)
  const sumR = new Float32Array(binCount)
  const sumG = new Float32Array(binCount)
  const sumB = new Float32Array(binCount)

  for (let y = 0; y < height; y++) {
    const ny = y / height
    for (let x = 0; x < width; x++) {
      const nx = x / width
      const idx = (y * width + x) * 4
      if (rgba[idx + 3] < 128) continue

      const r = rgba[idx]
      const g = rgba[idx + 1]
      const b = rgba[idx + 2]

      const dx = (nx - 0.5) / 0.42
      const dy = (ny - 0.48) / 0.45
      const centerW = Math.exp(-(dx * dx + dy * dy) * 0.7)
      const maxC = Math.max(r, g, b)
      const minC = Math.min(r, g, b)
      const sat = maxC > 0 ? (maxC - minC) / maxC : 0
      const w = (0.25 + centerW) * (1 + sat * 0.65)

      const rb = Math.min(5, Math.floor((r / 256) * 6))
      const gb = Math.min(5, Math.floor((g / 256) * 6))
      const bb = Math.min(5, Math.floor((b / 256) * 6))
      const bi = rb * 36 + gb * 6 + bb

      weights[bi] += w
      sumR[bi] += r * w
      sumG[bi] += g * w
      sumB[bi] += b * w
    }
  }

  const ranked = Array.from({ length: binCount }, (_, i) => i)
    .filter((i) => weights[i] > 0)
    .sort((a, b) => weights[b] - weights[a])

  const picked: Array<[number, number, number]> = []
  for (const bi of ranked) {
    const w = weights[bi]
    const cr = sumR[bi] / w
    const cg = sumG[bi] / w
    const cb = sumB[bi] / w

    const tooClose = picked.some(
      ([pr, pg, pb]) => Math.hypot(cr - pr, cg - pg, cb - pb) < 46,
    )
    if (!tooClose) {
      picked.push([cr, cg, cb])
    }
    if (picked.length >= maxColors) break
  }

  const defaultLabels = ['主毛色', '副毛色', '点缀色', '瞳色/配饰', '肉垫/内耳', '阴影/深色']
  return picked.map(([r, g, b], idx) => ({
    id: `auto-${idx}-${Date.now()}`,
    label: defaultLabels[idx] || `色卡 ${idx + 1}`,
    hex: rgbToHex(r, g, b),
  }))
}

/**
 * Generate a copy-ready commission brief text for QQ / 米画师 / 画加 / Twitter.
 */
export function buildCommissionBriefText(data: FursonaRefData, isZh = true): string {
  if (!isZh) {
    const lines: string[] = [
      `🎨 Fursona Reference Brief — ${data.name || 'Unnamed'}${data.englishName ? ` (${data.englishName})` : ''}`,
      '',
    ]
    if (data.species) lines.push(`• Species: ${data.species}`)
    if (data.gender) lines.push(`• Pronouns/Gender: ${data.gender}`)
    if (data.heightBuild) lines.push(`• Height/Build: ${data.heightBuild}`)
    if (data.personalityTags.length) lines.push(`• Vibe: ${data.personalityTags.join(' / ')}`)
    if (data.swatches.length) {
      lines.push('', '🎨 Color Palette:')
      for (const sw of data.swatches) {
        lines.push(`  - ${sw.label}: ${sw.hex}`)
      }
    }
    if (data.asymmetryNotes.trim()) {
      lines.push('', `⚠️ Asymmetry / Left-Right Notes:\n${data.asymmetryNotes.trim()}`)
    }
    if (data.mustKeepDetails.trim()) {
      lines.push('', `✨ Must-Keep Details:\n${data.mustKeepDetails.trim()}`)
    }
    if (data.pins.length) {
      lines.push('', '📍 Annotated Details:')
      data.pins.forEach((p, idx) => {
        const warn = p.asymmetricWarning ? ' [⚠️ Asymmetric!]' : ''
        lines.push(`  ${idx + 1}. ${p.label}${warn}`)
      })
    }
    if (data.doNotDraw.trim()) {
      lines.push('', `🚫 Do Not Draw:\n${data.doNotDraw.trim()}`)
    }
    if (data.usageRules.length) {
      lines.push('', `📜 Permissions: ${data.usageRules.join(' · ')}`)
    }
    if (data.ownerHandle || data.designerCredit) {
      lines.push(
        '',
        [
          data.ownerHandle ? `Owner: ${data.ownerHandle}` : '',
          data.designerCredit ? `Design/Suit: ${data.designerCredit}` : '',
        ]
          .filter(Boolean)
          .join(' | '),
      )
    }
    return lines.join('\n')
  }

  const lines: string[] = [
    `【兽设约稿说明书｜${data.name || '未命名设子'}${data.englishName ? ` / ${data.englishName}` : ''}】`,
    '',
  ]
  if (data.species) lines.push(`🐾 物种：${data.species}`)
  if (data.gender) lines.push(`✨ 性别/称呼：${data.gender}`)
  if (data.heightBuild) lines.push(`📏 身高/体型：${data.heightBuild}`)
  if (data.personalityTags.length) lines.push(`💬 性格关键词：${data.personalityTags.join(' · ')}`)

  if (data.swatches.length) {
    lines.push('', '🎨 精确色卡（可直接吸色 / 复制 HEX）：')
    for (const sw of data.swatches) {
      lines.push(`  • ${sw.label}：${sw.hex}`)
    }
  }

  if (data.asymmetryNotes.trim()) {
    lines.push('', `⚠️ 易画反 / 左右不对称特别提醒：\n${data.asymmetryNotes.trim()}`)
  }

  if (data.mustKeepDetails.trim()) {
    lines.push('', `🌟 不可省略的特征细节：\n${data.mustKeepDetails.trim()}`)
  }

  if (data.pins.length) {
    lines.push('', '📍 设图标注点说明：')
    data.pins.forEach((p, idx) => {
      const warn = p.asymmetricWarning ? '【⚠️注意左右/别画反】' : ''
      lines.push(`  ${idx + 1}. ${p.label}${warn}`)
    })
  }

  if (data.doNotDraw.trim()) {
    lines.push('', `🚫 约稿雷点 / 请勿绘制：\n${data.doNotDraw.trim()}`)
  }

  if (data.usageRules.length) {
    lines.push('', `📜 授权与规范：${data.usageRules.join(' ｜ ')}`)
  }

  if (data.ownerHandle || data.designerCredit) {
    lines.push(
      '',
      [
        data.ownerHandle ? `设主：${data.ownerHandle}` : '',
        data.designerCredit ? `设师/装师：${data.designerCredit}` : '',
      ]
        .filter(Boolean)
        .join(' · '),
    )
  }

  return lines.join('\n')
}

export function createDemoFursonaRef(): FursonaRefData {
  return {
    version: 1,
    name: '雪团',
    englishName: 'Snowball',
    species: '日系极地北极狐（Arctic Fox）',
    gender: '男孩子 / 均可',
    heightBuild: '172cm · 蓬松大尾巴',
    personalityTags: ['元气开朗', '爱贴贴', '冬天出没', '围巾控'],
    asymmetryNotes: '左耳内侧天蓝渐变偏浅，围巾短尾垂在身体左侧，画特写时注意不要左右镜像。',
    mustKeepDetails: '眉毛上方有两颗水滴形天蓝色小圆点；蓝白色毛爪肉垫饱满；常戴粉黄紫条纹针织围巾。',
    doNotDraw: '请不要画成写实细长尖嘴，保持圆润萌系日系脸型。',
    usageRules: ['欢迎同人二创', '禁止 AI 喂图/炼丹', '禁止商用与盗设'],
    ownerHandle: '@白茶狐',
    designerCredit: '绒绒星工坊',
    swatches: [
      { id: 'sw1', label: '主毛色（奶白）', hex: '#F3F1EC' },
      { id: 'sw2', label: '耳尖/肉垫（天蓝）', hex: '#88BCE0' },
      { id: 'sw3', label: '瞳色（深海蓝）', hex: '#28569C' },
      { id: 'sw4', label: '围巾粉', hex: '#E6B2BF' },
      { id: 'sw5', label: '围巾奶油黄', hex: '#F2E7C3' },
    ],
    pins: [
      { id: 'pin1', x: 0.44, y: 0.16, label: '尖耳内侧天蓝绒毛', asymmetricWarning: false },
      { id: 'pin2', x: 0.52, y: 0.36, label: '深蓝星空日系大眼 + 天蓝豆豆眉', asymmetricWarning: false },
      { id: 'pin3', x: 0.30, y: 0.45, label: '天蓝色软肉垫', asymmetricWarning: false },
      { id: 'pin4', x: 0.48, y: 0.58, label: '粉黄紫针织条纹围巾（尾端垂在左侧）', asymmetricWarning: true },
    ],
    theme: 'warm-studio',
    orientation: 'landscape',
  }
}

export function parseFursonaRefJson(raw: string): FursonaRefData {
  const parsed = JSON.parse(raw) as Partial<FursonaRefData>
  if (!parsed || typeof parsed !== 'object' || typeof parsed.name !== 'string') {
    throw new Error('无效的 FurRef 兽设工程文件格式')
  }
  return {
    ...createDemoFursonaRef(),
    ...parsed,
    version: 1,
    swatches: Array.isArray(parsed.swatches) ? parsed.swatches : [],
    pins: Array.isArray(parsed.pins) ? parsed.pins : [],
    personalityTags: Array.isArray(parsed.personalityTags) ? parsed.personalityTags : [],
    usageRules: Array.isArray(parsed.usageRules) ? parsed.usageRules : [],
  }
}
