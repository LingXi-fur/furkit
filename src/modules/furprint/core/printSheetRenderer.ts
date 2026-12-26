import {
  assignDesignsToSlots,
  computeA4Layout,
  mmToPx,
  PRINT_DPI,
  type FreebiePreset,
  type ImposedA4Layout,
} from './printLayout'

export interface PrintDesignItem {
  id: string
  name: string
  src: string
}

export interface PrintRenderOptions {
  preset: FreebiePreset
  dpi?: number
  showBleedGuide: boolean
  showCropMarks: boolean
  showCalibrationRuler: boolean
  mirrorForBackSide: boolean
  /** Fit mode inside bleed box: cover fills edge-to-edge bleed; contain keeps full ears with white/color pad */
  imageFit: 'cover' | 'contain'
  padColor: string
  /** Optional text overlay on bottom bar (super handy for quick calling cards / name badges!) */
  cardNameOverlay: string
  cardHandleOverlay: string
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`无法加载无料素材: ${src}`))
    img.src = src
  })
}

function drawCropMark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dx: number,
  dy: number,
  len: number,
  offset: number,
): void {
  ctx.beginPath()
  ctx.moveTo(x + dx * offset, y + dy * offset)
  ctx.lineTo(x + dx * (offset + len), y + dy * (offset + len))
  ctx.stroke()
}

/**
 * Render an exact millimeter-scaled A4 freebie print sheet on Canvas (default 300 DPI = 2480x3508px).
 */
export async function renderA4PrintSheet(
  designs: PrintDesignItem[],
  options: PrintRenderOptions,
): Promise<{
  blob: Blob
  dataUrl: string
  width: number
  height: number
  layout: ImposedA4Layout
}> {
  const dpi = options.dpi ?? PRINT_DPI
  const layout = computeA4Layout(options.preset, {
    mirrorForBackSide: options.mirrorForBackSide,
  })

  const px = (mm: number) => mmToPx(mm, dpi)
  const W = px(layout.pageWidthMm)
  const H = px(layout.pageHeightMm)

  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('浏览器不支持 Canvas 2D 渲染')

  // Pure white A4 paper
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, W, H)

  // Preload unique design images
  const imageCache = new Map<string, HTMLImageElement>()
  for (const d of designs) {
    if (!imageCache.has(d.src)) {
      try {
        imageCache.set(d.src, await loadImage(d.src))
      } catch {
        // Skip broken image cleanly
      }
    }
  }

  const slotDesigns = assignDesignsToSlots(designs, layout.totalSlots)
  const isCircle = options.preset.shape === 'circle'

  for (let i = 0; i < layout.slots.length; i++) {
    const slot = layout.slots[i]
    const design = slotDesigns[i]
    const img = design ? imageCache.get(design.src) : undefined

    const bx = px(slot.bleedX)
    const by = px(slot.bleedY)
    const bw = px(slot.bleedW)
    const bh = px(slot.bleedH)
    const tx = px(slot.trimX)
    const ty = px(slot.trimY)
    const tw = px(slot.trimW)
    const th = px(slot.trimH)
    const cx = bx + bw / 2
    const cy = by + bh / 2

    ctx.save()
    if (isCircle) {
      ctx.beginPath()
      ctx.arc(cx, cy, bw / 2, 0, Math.PI * 2)
      ctx.clip()
    } else {
      ctx.beginPath()
      ctx.rect(bx, by, bw, bh)
      ctx.clip()
    }

    // Background fill inside bleed
    ctx.fillStyle = options.padColor || '#ffffff'
    ctx.fillRect(bx, by, bw, bh)

    if (img) {
      const scale =
        options.imageFit === 'cover'
          ? Math.max(bw / img.naturalWidth, bh / img.naturalHeight)
          : Math.min(tw / img.naturalWidth, th / img.naturalHeight)
      const dw = img.naturalWidth * scale
      const dh = img.naturalHeight * scale
      ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh)
    } else {
      ctx.fillStyle = '#f5f5f4'
      ctx.fillRect(bx, by, bw, bh)
      ctx.fillStyle = '#a8a29e'
      ctx.font = `600 ${Math.max(18, Math.round(tw * 0.08))}px system-ui, sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(`#${i + 1}`, cx, cy)
    }

    // Optional calling-card name/handle overlay strip near bottom of trim area
    if (
      !isCircle &&
      (options.cardNameOverlay.trim() || options.cardHandleOverlay.trim())
    ) {
      const stripH = Math.round(th * 0.27)
      const stripY = ty + th - stripH
      ctx.fillStyle = 'rgba(24, 24, 27, 0.78)'
      ctx.fillRect(bx, stripY, bw, stripH + px(options.preset.bleedMm))

      ctx.fillStyle = '#ffffff'
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      const padLeft = tx + Math.round(tw * 0.05)
      const titleFont = Math.max(16, Math.round(stripH * 0.38))
      const subFont = Math.max(13, Math.round(stripH * 0.26))

      if (options.cardNameOverlay.trim()) {
        ctx.font = `800 ${titleFont}px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`
        ctx.fillText(
          options.cardNameOverlay.trim(),
          padLeft,
          stripY + (options.cardHandleOverlay.trim() ? stripH * 0.36 : stripH * 0.5),
        )
      }
      if (options.cardHandleOverlay.trim()) {
        ctx.fillStyle = '#fcd34d'
        ctx.font = `600 ${subFont}px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`
        ctx.fillText(
          options.cardHandleOverlay.trim(),
          padLeft,
          stripY + stripH * 0.72,
        )
      }
    }
    ctx.restore()

    // Draw Guides: Bleed outline + Crop Marks
    const strokeW = Math.max(1, Math.round(dpi / 220))
    if (isCircle) {
      if (options.showCropMarks) {
        // Outer dashed cut/wrap-bleed circle
        ctx.save()
        ctx.strokeStyle = '#71717a'
        ctx.lineWidth = strokeW
        ctx.setLineDash([strokeW * 5, strokeW * 4])
        ctx.beginPath()
        ctx.arc(cx, cy, bw / 2, 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()
      }

      if (options.showBleedGuide) {
        // Inner solid finished visible face circle (e.g. 58mm)
        ctx.save()
        ctx.strokeStyle = 'rgba(217, 119, 6, 0.75)'
        ctx.lineWidth = strokeW
        ctx.setLineDash([strokeW * 3, strokeW * 3])
        ctx.beginPath()
        ctx.arc(cx, cy, tw / 2, 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()
      }
    } else {
      if (options.showCropMarks) {
        const markLen = px(2.6)
        const markGap = px(0.6)
        ctx.save()
        ctx.strokeStyle = '#18181b'
        ctx.lineWidth = strokeW
        // Top-Left trim corner
        drawCropMark(ctx, tx, ty, -1, 0, markLen, markGap)
        drawCropMark(ctx, tx, ty, 0, -1, markLen, markGap)
        // Top-Right trim corner
        drawCropMark(ctx, tx + tw, ty, 1, 0, markLen, markGap)
        drawCropMark(ctx, tx + tw, ty, 0, -1, markLen, markGap)
        // Bottom-Left trim corner
        drawCropMark(ctx, tx, ty + th, -1, 0, markLen, markGap)
        drawCropMark(ctx, tx, ty + th, 0, 1, markLen, markGap)
        // Bottom-Right trim corner
        drawCropMark(ctx, tx + tw, ty + th, 1, 0, markLen, markGap)
        drawCropMark(ctx, tx + tw, ty + th, 0, 1, markLen, markGap)
        ctx.restore()
      }

      if (options.showBleedGuide) {
        ctx.save()
        ctx.strokeStyle = 'rgba(217, 119, 6, 0.65)'
        ctx.lineWidth = strokeW
        ctx.setLineDash([strokeW * 4, strokeW * 4])
        ctx.strokeRect(tx, ty, tw, th)
        ctx.restore()
      }
    }
  }

  // Bottom 50mm Physical 1:1 Calibration Ruler & Spec Footer
  if (options.showCalibrationRuler) {
    const rulerY = H - px(5.5)
    const rulerX = px(10)
    const rulerW = px(50) // Exact 50mm!
    const tickH = px(2.2)

    ctx.save()
    ctx.strokeStyle = '#27272a'
    ctx.fillStyle = '#27272a'
    ctx.lineWidth = Math.max(1, Math.round(dpi / 200))

    ctx.beginPath()
    ctx.moveTo(rulerX, rulerY)
    ctx.lineTo(rulerX + rulerW, rulerY)
    ctx.moveTo(rulerX, rulerY - tickH / 2)
    ctx.lineTo(rulerX, rulerY + tickH / 2)
    ctx.moveTo(rulerX + rulerW / 2, rulerY - tickH * 0.35)
    ctx.lineTo(rulerX + rulerW / 2, rulerY + tickH * 0.35)
    ctx.moveTo(rulerX + rulerW, rulerY - tickH / 2)
    ctx.lineTo(rulerX + rulerW, rulerY + tickH / 2)
    ctx.stroke()

    const fontPx = Math.max(12, Math.round(dpi * 0.095))
    ctx.font = `600 ${fontPx}px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'left'
    ctx.fillText('← 50mm 1:1 实寸校准标尺（打印请选「实际大小 100% / 无缩放」）', rulerX + rulerW + px(3), rulerY)

    ctx.textAlign = 'right'
    ctx.fillStyle = '#71717a'
    const specText = `FurKit FurPrint · A4 ${layout.orientation === 'landscape' ? '横版' : '竖版'} ${dpi}DPI · ${options.preset.labelZh} × ${layout.totalSlots}${options.mirrorForBackSide ? ' [双面镜像]' : ''}`
    ctx.fillText(specText, W - px(10), rulerY)
    ctx.restore()
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('生成 A4 无料拼版失败'))),
      'image/png',
    )
  })

  return {
    blob,
    dataUrl: URL.createObjectURL(blob),
    width: W,
    height: H,
    layout,
  }
}
