import { createZip } from '../../zip'
import { safeSegment } from './outputNames'
import type { ContactSheetOptions, PhotoItem, SinglePreviewOptions } from '../types'

export interface RenderedPage {
  pageNumber: number
  totalPages: number
  blob: Blob
  dataUrl: string
  width: number
  height: number
  photoCount: number
  rangeLabel: string
  filename: string
}

const THEMES = {
  darkroom: {
    bg: '#18181b',
    cardBg: '#27272a',
    cardBorder: '#3f3f46',
    titleColor: '#fafafa',
    subtitleColor: '#a1a1aa',
    filenameColor: '#d4d4d8',
    hintBg: '#27272a',
    hintColor: '#fbbf24',
  },
  'warm-paper': {
    bg: '#f7f3eb',
    cardBg: '#ffffff',
    cardBorder: '#e7dfd1',
    titleColor: '#292524',
    subtitleColor: '#78716c',
    filenameColor: '#57534e',
    hintBg: '#fef3c7',
    hintColor: '#92400e',
  },
  'pure-white': {
    bg: '#ffffff',
    cardBg: '#f8fafc',
    cardBorder: '#e2e8f0',
    titleColor: '#0f172a',
    subtitleColor: '#64748b',
    filenameColor: '#475569',
    hintBg: '#f1f5f9',
    hintColor: '#334155',
  },
} as const

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`无法加载图片: ${src}`))
    img.src = src
  })
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

function drawWatermarkOnRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  text: string,
  style: 'diagonal' | 'corner' | 'tiled' | 'none',
  opacity: number,
): void {
  const trimmed = text.trim()
  if (!trimmed || style === 'none' || opacity <= 0) return

  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y, w, h)
  ctx.clip()

  const clampedOpacity = Math.max(0.05, Math.min(0.95, opacity))
  ctx.textBaseline = 'middle'

  if (style === 'diagonal') {
    const fontSize = Math.max(14, Math.round(Math.min(w, h) * 0.09))
    ctx.font = `700 ${fontSize}px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`
    ctx.textAlign = 'center'
    ctx.translate(x + w / 2, y + h / 2)
    ctx.rotate(-Math.PI / 6)

    // Subtle shadow for legibility on both bright fur and dark backgrounds
    ctx.fillStyle = `rgba(0, 0, 0, ${clampedOpacity * 0.55})`
    ctx.fillText(trimmed, 2, 2)
    ctx.fillStyle = `rgba(255, 255, 255, ${clampedOpacity})`
    ctx.fillText(trimmed, 0, 0)
  } else if (style === 'tiled') {
    const fontSize = Math.max(12, Math.round(Math.min(w, h) * 0.062))
    ctx.font = `600 ${fontSize}px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`
    ctx.textAlign = 'center'
    const textWidth = ctx.measureText(trimmed).width
    const stepX = Math.max(textWidth + fontSize * 2.5, w * 0.42)
    const stepY = Math.max(fontSize * 3.8, h * 0.34)

    ctx.translate(x + w / 2, y + h / 2)
    ctx.rotate(-Math.PI / 6)
    const diag = Math.hypot(w, h)

    for (let gy = -diag / 2; gy <= diag / 2; gy += stepY) {
      for (let gx = -diag / 2; gx <= diag / 2; gx += stepX) {
        ctx.fillStyle = `rgba(0, 0, 0, ${clampedOpacity * 0.45})`
        ctx.fillText(trimmed, gx + 1.5, gy + 1.5)
        ctx.fillStyle = `rgba(255, 255, 255, ${clampedOpacity})`
        ctx.fillText(trimmed, gx, gy)
      }
    }
  } else if (style === 'corner') {
    const fontSize = Math.max(12, Math.round(Math.min(w, h) * 0.05))
    ctx.font = `600 ${fontSize}px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`
    ctx.textAlign = 'right'
    const pad = Math.max(10, Math.round(w * 0.03))
    ctx.fillStyle = `rgba(0, 0, 0, ${clampedOpacity * 0.65})`
    ctx.fillText(trimmed, x + w - pad + 1.5, y + h - pad - fontSize * 0.4 + 1.5)
    ctx.fillStyle = `rgba(255, 255, 255, ${clampedOpacity})`
    ctx.fillText(trimmed, x + w - pad, y + h - pad - fontSize * 0.4)
  }

  ctx.restore()
}

function drawBadgeOnRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  code: string,
  position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right',
  badgeColor: string,
): void {
  ctx.save()
  const fontSize = Math.max(18, Math.round(Math.min(w, h) * 0.115))
  ctx.font = `800 ${fontSize}px ui-monospace, "SFMono-Regular", Menlo, Monaco, Consolas, monospace`
  const metrics = ctx.measureText(code)
  const padX = Math.round(fontSize * 0.55)
  const padY = Math.round(fontSize * 0.32)
  const pillW = Math.ceil(metrics.width + padX * 2)
  const pillH = Math.ceil(fontSize + padY * 2)
  const margin = Math.max(8, Math.round(Math.min(w, h) * 0.035))

  let bx = x + margin
  let by = y + margin
  if (position === 'top-right') {
    bx = x + w - pillW - margin
    by = y + margin
  } else if (position === 'bottom-left') {
    bx = x + margin
    by = y + h - pillH - margin
  } else if (position === 'bottom-right') {
    bx = x + w - pillW - margin
    by = y + h - pillH - margin
  }

  // Drop shadow for instant readability
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)'
  ctx.shadowBlur = 10
  ctx.shadowOffsetY = 3
  drawRoundedRect(ctx, bx, by, pillW, pillH, Math.round(pillH * 0.34))
  ctx.fillStyle = badgeColor
  ctx.fill()

  // Crisp subtle white rim
  ctx.shadowColor = 'transparent'
  ctx.lineWidth = Math.max(1.5, fontSize * 0.07)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)'
  ctx.stroke()

  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(code, bx + pillW / 2, by + pillH / 2 + 1)
  ctx.restore()
}

function drawImageContained(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
): { drawX: number; drawY: number; drawW: number; drawH: number } {
  const scale = Math.min(w / img.naturalWidth, h / img.naturalHeight)
  const drawW = img.naturalWidth * scale
  const drawH = img.naturalHeight * scale
  const drawX = x + (w - drawW) / 2
  const drawY = y + (h - drawH) / 2
  ctx.drawImage(img, drawX, drawY, drawW, drawH)
  return { drawX, drawY, drawW, drawH }
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  quality: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob)
        else reject(new Error('Canvas 导出图片失败'))
      },
      'image/jpeg',
      Math.max(0.4, Math.min(0.98, quality)),
    )
  })
}

/**
 * Render paginated high-resolution Contact Sheets (选片拼图联系表).
 */
export async function renderContactSheets(
  photos: PhotoItem[],
  options: ContactSheetOptions,
  onProgress?: (current: number, total: number) => void,
): Promise<RenderedPage[]> {
  if (photos.length === 0) return []

  const theme = THEMES[options.theme] ?? THEMES.darkroom
  const cols = Math.max(1, Math.min(8, Math.round(options.columns)))
  const rowsPerPage = Math.max(1, Math.min(12, Math.round(options.rowsPerPage)))
  const perPage = cols * rowsPerPage
  const totalPages = Math.ceil(photos.length / perPage)

  const cellW = Math.max(240, Math.min(800, Math.round(options.cellWidth)))
  const cellImageH = Math.round(cellW * 0.78)
  const footerH = options.showFilename ? 34 : 10
  const cellH = cellImageH + footerH
  const gap = Math.round(cellW * 0.045)
  const outerPad = Math.round(cellW * 0.08)
  const headerH = options.title || options.showHeaderHint ? 96 : 24
  const bottomBrandH = 38

  const pages: RenderedPage[] = []
  let processedPhotos = 0

  for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
    const slice = photos.slice(pageIdx * perPage, (pageIdx + 1) * perPage)
    const actualRows = Math.ceil(slice.length / cols)
    const canvasW = outerPad * 2 + cols * cellW + (cols - 1) * gap
    const canvasH = Math.round(
      outerPad + headerH + actualRows * cellH + (actualRows - 1) * gap + bottomBrandH + outerPad * 0.6,
    )

    const canvas = document.createElement('canvas')
    canvas.width = canvasW
    canvas.height = canvasH
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('浏览器不支持 Canvas 2D 渲染')

    // Background
    ctx.fillStyle = theme.bg
    ctx.fillRect(0, 0, canvasW, canvasH)

    // Header
    const firstCode = slice[0].code
    const lastCode = slice[slice.length - 1].code
    const rangeLabel = `${firstCode}~${lastCode}`

    if (options.title || options.showHeaderHint) {
      const titleY = outerPad + 28
      ctx.fillStyle = theme.titleColor
      ctx.font = `800 28px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.fillText(
        options.title.trim() || 'FurSelect · 选片预览表',
        outerPad,
        titleY,
      )

      const metaText = [
        options.subtitle.trim(),
        `编号 ${rangeLabel}（本页 ${slice.length} 张 / 共 ${photos.length} 张）`,
        totalPages > 1 ? `第 ${pageIdx + 1} / ${totalPages} 页` : '',
      ]
        .filter(Boolean)
        .join('  ·  ')

      ctx.fillStyle = theme.subtitleColor
      ctx.font = `500 16px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`
      ctx.fillText(metaText, outerPad, titleY + 34)

      if (options.showHeaderHint) {
        const hintText = '选片请直接回复编号，例：03、08、12-15（不上传云端 · 本地生成）'
        ctx.font = `600 14px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`
        const hintW = ctx.measureText(hintText).width + 28
        const hintH = 32
        const hintX = Math.max(outerPad, canvasW - outerPad - hintW)
        const hintY = outerPad + 12
        if (hintX > outerPad + 320) {
          drawRoundedRect(ctx, hintX, hintY, hintW, hintH, 16)
          ctx.fillStyle = theme.hintBg
          ctx.fill()
          ctx.fillStyle = theme.hintColor
          ctx.textAlign = 'center'
          ctx.fillText(hintText, hintX + hintW / 2, hintY + hintH / 2 + 1)
          ctx.textAlign = 'left'
        }
      }
    }

    // Draw photo cells
    for (let i = 0; i < slice.length; i++) {
      const photo = slice[i]
      const col = i % cols
      const row = Math.floor(i / cols)
      const cx = outerPad + col * (cellW + gap)
      const cy = outerPad + headerH + row * (cellH + gap)

      // Card container
      drawRoundedRect(ctx, cx, cy, cellW, cellH, 14)
      ctx.fillStyle = theme.cardBg
      ctx.fill()
      ctx.lineWidth = 1.5
      ctx.strokeStyle = theme.cardBorder
      ctx.stroke()

      // Image frame area (preserve full aspect ratio — no cropped fursuit ears or tails!)
      const imgPad = 8
      const frameX = cx + imgPad
      const frameY = cy + imgPad
      const frameW = cellW - imgPad * 2
      const frameH = cellImageH - imgPad

      ctx.save()
      drawRoundedRect(ctx, frameX, frameY, frameW, frameH, 10)
      ctx.clip()

      // Dark neutral letterbox inside card for vertical/horizontal mix
      ctx.fillStyle = options.theme === 'darkroom' ? '#121215' : '#ece8df'
      ctx.fillRect(frameX, frameY, frameW, frameH)

      const src = photo.previewUrl || photo.demoUrl
      if (src) {
        try {
          const img = await loadImageElement(src)
          const drawn = drawImageContained(ctx, img, frameX, frameY, frameW, frameH)
          drawWatermarkOnRect(
            ctx,
            drawn.drawX,
            drawn.drawY,
            drawn.drawW,
            drawn.drawH,
            options.watermarkText,
            options.watermarkStyle,
            options.watermarkOpacity,
          )
        } catch {
          ctx.fillStyle = theme.subtitleColor
          ctx.font = '600 15px system-ui, sans-serif'
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText('预览暂不可用', frameX + frameW / 2, frameY + frameH / 2)
        }
      } else {
        ctx.fillStyle = theme.subtitleColor
        ctx.font = '600 15px system-ui, sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText('无内嵌预览', frameX + frameW / 2, frameY + frameH / 2)
      }

      // Draw bold code badge on the frame
      drawBadgeOnRect(
        ctx,
        frameX,
        frameY,
        frameW,
        frameH,
        photo.code,
        options.badgePosition,
        options.badgeColor,
      )
      ctx.restore()

      // Optional filename + RAW tag footer
      if (options.showFilename) {
        ctx.save()
        ctx.fillStyle = theme.filenameColor
        ctx.font = `500 13px ui-monospace, "SFMono-Regular", Menlo, monospace`
        ctx.textAlign = 'left'
        ctx.textBaseline = 'middle'
        const rawBadge = photo.rawFormats.length > 0 ? ` [${photo.rawFormats.join('+')}]` : ''
        let label = `${photo.stem}${rawBadge}`
        const maxTextW = cellW - 24
        while (label.length > 8 && ctx.measureText(label).width > maxTextW) {
          label = `${label.slice(0, -4)}…`
        }
        ctx.fillText(label, cx + 12, cy + cellImageH + footerH / 2)
        ctx.restore()
      }

      processedPhotos++
      onProgress?.(processedPhotos, photos.length)
    }

    // Footer brand signature
    ctx.fillStyle = theme.subtitleColor
    ctx.font = `500 13px "PingFang SC", system-ui, sans-serif`
    ctx.textAlign = 'right'
    ctx.textBaseline = 'middle'
    ctx.fillText(
      'Generated locally by FurKit · 毛选片 FurSelect',
      canvasW - outerPad,
      canvasH - outerPad * 0.6 - 10,
    )

    const blob = await canvasToBlob(canvas, options.jpegQuality)
    const dataUrl = URL.createObjectURL(blob)
    const safeTitle = (options.title.trim() || 'FurSelect')
      .replace(/[\\/:*?"<>|\s]+/g, '_')
      .slice(0, 32)
    const pageSuffix = totalPages > 1 ? `_P${String(pageIdx + 1).padStart(2, '0')}` : ''

    pages.push({
      pageNumber: pageIdx + 1,
      totalPages,
      blob,
      dataUrl,
      width: canvasW,
      height: canvasH,
      photoCount: slice.length,
      rangeLabel,
      filename: `${safeTitle}_${rangeLabel}${pageSuffix}.jpg`,
    })
  }

  return pages
}

/**
 * Render individual numbered & watermarked preview images and bundle them into a ZIP.
 */
export async function renderSinglePreviewsZip(
  photos: PhotoItem[],
  options: SinglePreviewOptions,
  onProgress?: (current: number, total: number) => void,
): Promise<{ blob: Blob; count: number }> {
  const zip = await createZip()
  let count = 0

  for (let i = 0; i < photos.length; i++) {
    const photo = photos[i]
    const src = photo.previewUrl || photo.demoUrl
    if (!src) {
      onProgress?.(i + 1, photos.length)
      continue
    }

    try {
      const img = await loadImageElement(src)
      const longest = Math.max(img.naturalWidth, img.naturalHeight)
      const scale = longest > options.maxEdge ? options.maxEdge / longest : 1
      const w = Math.max(1, Math.round(img.naturalWidth * scale))
      const h = Math.max(1, Math.round(img.naturalHeight * scale))

      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')
      if (!ctx) continue

      ctx.drawImage(img, 0, 0, w, h)
      drawWatermarkOnRect(
        ctx,
        0,
        0,
        w,
        h,
        options.watermarkText,
        options.watermarkStyle,
        options.watermarkOpacity,
      )
      drawBadgeOnRect(
        ctx,
        0,
        0,
        w,
        h,
        photo.code,
        options.badgePosition,
        options.badgeColor,
      )

      if (options.showFilename) {
        const fontSize = Math.max(14, Math.round(Math.min(w, h) * 0.025))
        ctx.font = `600 ${fontSize}px ui-monospace, Menlo, monospace`
        const pad = Math.round(fontSize * 0.8)
        ctx.fillStyle = 'rgba(0, 0, 0, 0.55)'
        const tw = ctx.measureText(photo.stem).width + 16
        drawRoundedRect(ctx, pad, h - fontSize - pad - 8, tw, fontSize + 10, 6)
        ctx.fill()
        ctx.fillStyle = '#ffffff'
        ctx.textAlign = 'left'
        ctx.textBaseline = 'middle'
        ctx.fillText(photo.stem, pad + 8, h - pad - fontSize * 0.5 - 3)
      }

      const blob = await canvasToBlob(canvas, options.jpegQuality)
      zip.file(safeSegment(`${photo.code}_${photo.stem}.jpg`), blob)
      count++
    } catch {
      // Skip unreadable single photo while preserving the rest
    }

    onProgress?.(i + 1, photos.length)
  }

  const zipBlob = await zip.generateAsync({ type: 'blob' })
  return { blob: zipBlob, count }
}

/**
 * Bundle multi-page contact sheet blobs into one ZIP file.
 */
export async function bundleContactSheetsZip(pages: RenderedPage[]): Promise<Blob> {
  const zip = await createZip()
  for (const page of pages) {
    zip.file(safeSegment(page.filename), page.blob)
  }
  return zip.generateAsync({ type: 'blob' })
}
