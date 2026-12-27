import type { ParsedExifMeta } from '../../furselect/core/exifReader'

export type FrameStyle =
  | 'gallery-white'
  | 'darkroom-black'
  | 'polaroid'
  | 'minimal-bar'
  | 'none'

export type WatermarkMode = 'none' | 'tiled-diagonal' | 'center-ribbon' | 'corner-badge'

export type LogoPosition = 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left' | 'center'

export type ProtectionStrength = 0 | 1 | 2 | 3

export interface FurFrameCredits {
  title: string
  fursuiter: string
  maker: string
  photographer: string
  cameraOverride: string
  exifOverride: string
  dateLabel: string
}

export interface FurFrameOptions {
  style: FrameStyle
  showExif: boolean
  showAccentDot: boolean
  watermarkMode: WatermarkMode
  watermarkText: string
  watermarkOpacity: number // 0.06 .. 0.55
  watermarkScale: number // 0.7 .. 1.6
  logoDataUrl?: string
  logoPosition?: LogoPosition
  logoOpacity?: number // 0.15 .. 1.0
  logoScale?: number // 0.08 .. 0.35
  protectionStrength: ProtectionStrength
  outputFormat: 'image/jpeg' | 'image/png'
  jpegQuality: number // 0.8 .. 0.96
  maxLongEdge: 0 | 2400 | 1600
  credits: FurFrameCredits
}

export interface FrameLayoutMetrics {
  photoX: number
  photoY: number
  photoW: number
  photoH: number
  canvasW: number
  canvasH: number
  footerH: number
  borderSide: number
  borderTop: number
}

export const DEFAULT_FURFRAME_OPTIONS: FurFrameOptions = {
  style: 'gallery-white',
  showExif: true,
  showAccentDot: true,
  watermarkMode: 'corner-badge',
  watermarkText: 'FurKit · 仅限返图展示 禁止二次商用',
  watermarkOpacity: 0.22,
  watermarkScale: 1,
  logoDataUrl: '',
  logoPosition: 'bottom-right',
  logoOpacity: 0.85,
  logoScale: 0.16,
  protectionStrength: 0,
  outputFormat: 'image/jpeg',
  jpegQuality: 0.93,
  maxLongEdge: 2400,
  credits: {
    title: '极兽聚 2026 · Fursuit Gallery',
    fursuiter: '@白茶狐',
    maker: '雪境毛装工坊',
    photographer: '@灵汐摄影',
    cameraOverride: '',
    exifOverride: '',
    dateLabel: '',
  },
}

/**
 * Compute proportional gallery frame metrics for any photo aspect ratio.
 */
export function computeFrameLayout(
  photoW: number,
  photoH: number,
  style: FrameStyle,
): FrameLayoutMetrics {
  const safeW = Math.max(64, Math.round(photoW))
  const safeH = Math.max(64, Math.round(photoH))
  const baseUnit = Math.round(Math.min(safeW, safeH))

  if (style === 'none') {
    return {
      photoX: 0,
      photoY: 0,
      photoW: safeW,
      photoH: safeH,
      canvasW: safeW,
      canvasH: safeH,
      footerH: 0,
      borderSide: 0,
      borderTop: 0,
    }
  }

  if (style === 'minimal-bar') {
    const footerH = Math.max(76, Math.round(baseUnit * 0.115))
    return {
      photoX: 0,
      photoY: 0,
      photoW: safeW,
      photoH: safeH,
      canvasW: safeW,
      canvasH: safeH + footerH,
      footerH,
      borderSide: 0,
      borderTop: 0,
    }
  }

  if (style === 'polaroid') {
    const borderSide = Math.max(28, Math.round(baseUnit * 0.055))
    const borderTop = borderSide
    const footerH = Math.max(130, Math.round(baseUnit * 0.21))
    return {
      photoX: borderSide,
      photoY: borderTop,
      photoW: safeW,
      photoH: safeH,
      canvasW: safeW + borderSide * 2,
      canvasH: safeH + borderTop + footerH,
      footerH,
      borderSide,
      borderTop,
    }
  }

  // gallery-white & darkroom-black
  const borderSide = Math.max(24, Math.round(baseUnit * 0.042))
  const borderTop = borderSide
  const footerH = Math.max(96, Math.round(baseUnit * 0.14))
  return {
    photoX: borderSide,
    photoY: borderTop,
    photoW: safeW,
    photoH: safeH,
    canvasW: safeW + borderSide * 2,
    canvasH: safeH + borderTop + footerH,
    footerH,
    borderSide,
    borderTop,
  }
}

/**
 * Format EXIF exposure settings into a clean photography strip like "85mm · f/1.8 · 1/500s · ISO 400".
 */
export function formatExifSummary(meta?: ParsedExifMeta): string {
  if (!meta) return ''
  const parts: string[] = []
  if (meta.focalLengthMm) parts.push(`${meta.focalLengthMm}mm`)
  if (meta.fNumber) parts.push(`f/${meta.fNumber}`)
  if (meta.exposureTimeStr) parts.push(meta.exposureTimeStr)
  if (meta.iso) parts.push(`ISO ${meta.iso}`)
  return parts.join(' · ')
}

/**
 * Format camera header cleanly (e.g. "NIKON Z 6_2" without duplicating "NIKON NIKON").
 */
export function formatCameraHeader(meta?: ParsedExifMeta): string {
  if (!meta) return ''
  const model = (meta.cameraModel || '').trim()
  const make = (meta.cameraMake || '').trim()
  if (model) {
    if (make && !model.toLowerCase().includes(make.split(/\s+/)[0].toLowerCase())) {
      return `${make.split(/\s+/)[0]} ${model}`
    }
    return model
  }
  return make
}

/**
 * Format date string from EXIF timestamp (YYYY.MM.DD).
 */
export function formatExifDate(meta?: ParsedExifMeta): string {
  if (!meta?.dateTakenMs) return ''
  const d = new Date(meta.dateTakenMs)
  if (Number.isNaN(d.getTime())) return ''
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${yyyy}.${mm}.${dd}`
}

/**
 * Build single-line credit string for gallery frames.
 */
export function buildFrameCreditLine(credits: FurFrameCredits, isZh = true): string {
  const parts: string[] = []
  if (credits.fursuiter.trim()) {
    parts.push(`${isZh ? '毛毛' : 'Suiter'} ${credits.fursuiter.trim()}`)
  }
  if (credits.maker.trim()) {
    parts.push(`${isZh ? '装师' : 'Maker'} ${credits.maker.trim()}`)
  }
  if (credits.photographer.trim()) {
    parts.push(`${isZh ? '摄影' : 'Photo'} ${credits.photographer.trim()}`)
  }
  return parts.join('  ·  ')
}

/**
 * Sanitize an original photo filename into a clean export filename.
 */
export function buildSafeExportFilename(
  originalName: string,
  suffix: string,
  ext: 'jpg' | 'png',
): string {
  const base = originalName
    .replace(/\.[^.]+$/, '')
    .replace(/[\\/:*?"<>|]+/g, '_')
    .trim()
  const safeBase = base || 'furkit-photo'
  const safeSuffix = suffix ? `_${suffix}` : ''
  return `${safeBase}${safeSuffix}.${ext}`
}

/**
 * Compute proportional placement rectangle for an optional custom transparent PNG logo/signature.
 */
export function computeLogoRect(
  photoX: number,
  photoY: number,
  photoW: number,
  photoH: number,
  logoNatW: number,
  logoNatH: number,
  position: LogoPosition = 'bottom-right',
  scale = 0.16,
): { x: number; y: number; w: number; h: number } {
  const safeNatW = Math.max(1, logoNatW)
  const safeNatH = Math.max(1, logoNatH)
  const base = Math.min(photoW, photoH)
  const targetMax = Math.max(24, Math.round(base * Math.max(0.06, Math.min(0.45, scale))))
  const ratio = targetMax / Math.max(safeNatW, safeNatH)
  const w = Math.max(12, Math.round(safeNatW * ratio))
  const h = Math.max(12, Math.round(safeNatH * ratio))
  const pad = Math.max(14, Math.round(base * 0.032))

  if (position === 'top-left') return { x: photoX + pad, y: photoY + pad, w, h }
  if (position === 'top-right') return { x: photoX + photoW - pad - w, y: photoY + pad, w, h }
  if (position === 'bottom-left') return { x: photoX + pad, y: photoY + photoH - pad - h, w, h }
  if (position === 'center') {
    return {
      x: photoX + Math.round((photoW - w) / 2),
      y: photoY + Math.round((photoH - h) / 2),
      w,
      h,
    }
  }
  return { x: photoX + photoW - pad - w, y: photoY + photoH - pad - h, w, h }
}

/**
 * Apply deterministic, subtly structured high-frequency pixel perturbation to RGB channels.
 * Designed to disrupt naive AI image-to-image / style-mimicry feature extraction while remaining
 * visually clean to human eyes. Alpha channel is strictly preserved.
 */
export function applySubtleProtectionNoise(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  strength: ProtectionStrength,
  seed = 2026,
): void {
  if (strength <= 0 || width <= 0 || height <= 0) return

  const amplitude = strength === 1 ? 3 : strength === 2 ? 6 : 10
  const maxLen = Math.min(rgba.length, width * height * 4)

  for (let y = 0; y < height; y++) {
    const rowWave = Math.sin(y * 0.47 + seed * 0.13)
    const rowBase = y * width * 4
    for (let x = 0; x < width; x++) {
      const idx = rowBase + x * 4
      if (idx + 2 >= maxLen) break

      // Fast deterministic integer hash + spatial micro-grid
      let h = Math.imul(x + 374761393, 668265263) ^ Math.imul(y + 1274126177, 2246822519) ^ seed
      h = Math.imul(h ^ (h >>> 13), 1274126177)
      const pseudo = ((h ^ (h >>> 16)) & 0xff) / 127.5 - 1 // [-1, 1]

      const checker = ((x + y) & 1) === 0 ? 0.35 : -0.35
      const wave = Math.cos(x * 0.41 - y * 0.29) * 0.35 + rowWave * 0.2
      const combined = Math.max(-1, Math.min(1, pseudo * 0.55 + checker + wave))

      // Opposite slight chrominance shift across R / G / B to disrupt feature extractors
      const dr = Math.round(combined * amplitude)
      const dg = Math.round(-combined * amplitude * 0.65)
      const db = Math.round(((pseudo * 0.7 - checker) * amplitude))

      rgba[idx] = Math.max(0, Math.min(255, rgba[idx] + dr))
      rgba[idx + 1] = Math.max(0, Math.min(255, rgba[idx + 1] + dg))
      rgba[idx + 2] = Math.max(0, Math.min(255, rgba[idx + 2] + db))
      // rgba[idx + 3] alpha untouched
    }
  }
}
