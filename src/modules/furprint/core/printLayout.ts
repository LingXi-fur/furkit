export type PrintShape = 'circle' | 'rect'

export interface FreebiePreset {
  id: string
  shape: PrintShape
  labelZh: string
  labelEn: string
  descZh: string
  descEn: string
  /** Finished trim width in millimeters */
  trimWidthMm: number
  /** Finished trim height in millimeters */
  trimHeightMm: number
  /** Bleed / badge wrap margin per side in millimeters */
  bleedMm: number
  /** Minimum gap between outer bleed edges in millimeters */
  gapMm: number
  /** Page safety margin in millimeters */
  pageMarginMm: number
}

export const A4_WIDTH_MM = 210
export const A4_HEIGHT_MM = 297
export const PRINT_DPI = 300

export const FREEBIE_PRESETS: FreebiePreset[] = [
  {
    id: 'badge-58',
    shape: 'circle',
    labelZh: '58mm 圆形吧唧 / 徽章',
    labelEn: '58mm Round Pin Badge',
    descZh: '成品 58mm + 6mm 卷边出血（裁切外圈 70mm），直接裁好压机',
    descEn: '58mm trim + 6mm wrap bleed (70mm cut circle)',
    trimWidthMm: 58,
    trimHeightMm: 58,
    bleedMm: 6,
    gapMm: 4,
    pageMarginMm: 8,
  },
  {
    id: 'badge-75',
    shape: 'circle',
    labelZh: '75mm 大圆形吧唧',
    labelEn: '75mm Large Pin Badge',
    descZh: '成品 75mm + 6mm 卷边出血（裁切外圈 87mm）',
    descEn: '75mm trim + 6mm wrap bleed (87mm cut circle)',
    trimWidthMm: 75,
    trimHeightMm: 75,
    bleedMm: 6,
    gapMm: 4,
    pageMarginMm: 8,
  },
  {
    id: 'badge-44',
    shape: 'circle',
    labelZh: '44mm 小圆形吧唧',
    labelEn: '44mm Mini Pin Badge',
    descZh: '成品 44mm + 5mm 卷边出血（裁切外圈 54mm），高密度省纸',
    descEn: '44mm trim + 5mm wrap bleed (54mm cut circle)',
    trimWidthMm: 44,
    trimHeightMm: 44,
    bleedMm: 5,
    gapMm: 3,
    pageMarginMm: 8,
  },
  {
    id: 'card-90x54',
    shape: 'rect',
    labelZh: '90×54mm 兽聚交换名片',
    labelEn: '90×54mm Con Calling Card',
    descZh: '标准名片尺寸 + 1.5mm 出血，单张 A4 精准满排 10 张带四角裁切线',
    descEn: 'Standard calling card + 1.5mm bleed (10 per A4)',
    trimWidthMm: 90,
    trimHeightMm: 54,
    bleedMm: 1.5,
    gapMm: 0.5,
    pageMarginMm: 2,
  },
  {
    id: 'furdex-63x88',
    shape: 'rect',
    labelZh: '63×88mm FurDex 闪卡',
    labelEn: '63×88mm FurDex card',
    descZh: 'A4 竖版 9 张，四周预留 1.5mm。默认保留整张卡面，建议先按实际尺寸试印。',
    descEn: '9 per portrait A4 with 1.5mm padding. Fits the whole card by default. Test at actual size.',
    trimWidthMm: 63,
    trimHeightMm: 88,
    bleedMm: 1.5,
    gapMm: 1,
    pageMarginMm: 5,
  },
  {
    id: 'photocard-54x86',
    shape: 'rect',
    labelZh: '54×86mm 竖版小卡 / 透卡',
    labelEn: '54×86mm Trading Photocard',
    descZh: '标准卡套尺寸 + 2mm 出血，单张 A4 精准满排 9 张',
    descEn: 'Standard sleeve size + 2mm bleed (9 per A4)',
    trimWidthMm: 54,
    trimHeightMm: 86,
    bleedMm: 2,
    gapMm: 2,
    pageMarginMm: 6,
  },
  {
    id: 'postcard-140x95',
    shape: 'rect',
    labelZh: '140×95mm 无料明信片',
    labelEn: '140×95mm Con Postcard',
    descZh: '便携明信片 + 1.5mm 满出血，横版 A4 精准满排 4 张不浪费纸',
    descEn: 'Compact postcard + 1.5mm bleed (4 per A4)',
    trimWidthMm: 140,
    trimHeightMm: 95,
    bleedMm: 1.5,
    gapMm: 2,
    pageMarginMm: 3,
  },
  {
    id: 'sticker-55',
    shape: 'circle',
    labelZh: '55mm 圆形无料贴纸',
    labelEn: '55mm Round Sticker',
    descZh: '成品 55mm + 2.5mm 出血，单张 A4 精准排 12 枚',
    descEn: '55mm trim + 2.5mm bleed (12 per A4)',
    trimWidthMm: 55,
    trimHeightMm: 55,
    bleedMm: 2.5,
    gapMm: 4,
    pageMarginMm: 8,
  },
]

export interface ImposedSlot {
  slotIndex: number
  row: number
  col: number
  /** Outer bleed box top-left X in mm */
  bleedX: number
  /** Outer bleed box top-left Y in mm */
  bleedY: number
  /** Outer bleed box width in mm */
  bleedW: number
  /** Outer bleed box height in mm */
  bleedH: number
  /** Inner trim box top-left X in mm */
  trimX: number
  /** Inner trim box top-left Y in mm */
  trimY: number
  trimW: number
  trimH: number
}

export interface ImposedA4Layout {
  preset: FreebiePreset
  pageWidthMm: number
  pageHeightMm: number
  orientation: 'portrait' | 'landscape'
  cols: number
  rows: number
  totalSlots: number
  slots: ImposedSlot[]
}

export function mmToPx(mm: number, dpi = PRINT_DPI): number {
  return Math.round((mm / 25.4) * dpi)
}

/**
 * Compute optimal centered A4 imposition grid (automatically selecting portrait vs landscape
 * to maximize item yield per A4 sheet with zero overlap and guaranteed footer space for calibration ruler).
 */
export function computeA4Layout(
  preset: FreebiePreset,
  options: { mirrorForBackSide?: boolean } = {},
): ImposedA4Layout {
  const outerW = preset.trimWidthMm + preset.bleedMm * 2
  const outerH = preset.trimHeightMm + preset.bleedMm * 2
  const rulerReserveMm = 6 // bottom space for 50mm 1:1 physical ruler

  const evaluate = (pageW: number, pageH: number) => {
    const usableW = pageW - preset.pageMarginMm * 2
    const usableH = pageH - preset.pageMarginMm * 2 - rulerReserveMm
    const cols = Math.max(1, Math.floor((usableW + preset.gapMm) / (outerW + preset.gapMm)))
    const rows = Math.max(1, Math.floor((usableH + preset.gapMm) / (outerH + preset.gapMm)))
    return { cols, rows, total: cols * rows }
  }

  const portrait = evaluate(A4_WIDTH_MM, A4_HEIGHT_MM)
  const landscape = evaluate(A4_HEIGHT_MM, A4_WIDTH_MM)

  const useLandscape = landscape.total > portrait.total
  const pageWidthMm = useLandscape ? A4_HEIGHT_MM : A4_WIDTH_MM
  const pageHeightMm = useLandscape ? A4_WIDTH_MM : A4_HEIGHT_MM
  const { cols, rows } = useLandscape ? landscape : portrait

  const gridW = cols * outerW + (cols - 1) * preset.gapMm
  const gridH = rows * outerH + (rows - 1) * preset.gapMm
  const startX = (pageWidthMm - gridW) / 2
  const startY = (pageHeightMm - rulerReserveMm - gridH) / 2

  const slots: ImposedSlot[] = []
  let idx = 0
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      // For double-sided long-edge flip alignment, mirror column order horizontally!
      const effectiveCol = options.mirrorForBackSide ? cols - 1 - c : c
      const bleedX = startX + effectiveCol * (outerW + preset.gapMm)
      const bleedY = startY + r * (outerH + preset.gapMm)
      slots.push({
        slotIndex: idx++,
        row: r,
        col: effectiveCol,
        bleedX,
        bleedY,
        bleedW: outerW,
        bleedH: outerH,
        trimX: bleedX + preset.bleedMm,
        trimY: bleedY + preset.bleedMm,
        trimW: preset.trimWidthMm,
        trimH: preset.trimHeightMm,
      })
    }
  }

  return {
    preset,
    pageWidthMm,
    pageHeightMm,
    orientation: useLandscape ? 'landscape' : 'portrait',
    cols,
    rows,
    totalSlots: slots.length,
    slots,
  }
}

/**
 * Distribute 1 or more designs evenly across all A4 slots (mixed imposition / 混拼).
 */
export function assignDesignsToSlots<T>(designs: T[], totalSlots: number): Array<T | null> {
  if (designs.length === 0) return Array.from({ length: totalSlots }, () => null)
  return Array.from({ length: totalSlots }, (_, idx) => designs[idx % designs.length])
}
