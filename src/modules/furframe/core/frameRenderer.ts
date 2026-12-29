import { createZip } from '../../zip'
import type { ParsedExifMeta } from '../../furselect/core/exifReader'
import {
  applySubtleProtectionNoise,
  buildFrameCreditLine,
  buildSafeExportFilename,
  computeFrameLayout,
  computeLogoRect,
  formatCameraHeader,
  formatExifDate,
  formatExifSummary,
  type FurFrameOptions,
} from './frameLogic'

export interface FurFramePhotoItem {
  id: string
  fileName: string
  previewUrl: string
  width: number
  height: number
  exif: ParsedExifMeta
  hasExifData: boolean
  isDemo?: boolean
}

export interface RenderedFrameResult {
  canvas: HTMLCanvasElement
  width: number
  height: number
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Failed to load image for FurFrame'))
    img.src = src
  })
}

function drawTiledWatermark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  text: string,
  opacity: number,
  scale: number,
) {
  if (!text.trim()) return
  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y, w, h)
  ctx.clip()

  const baseSize = Math.max(18, Math.round(Math.min(w, h) * 0.036 * scale))
  ctx.font = `700 ${baseSize}px system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  const textWidth = ctx.measureText(text).width
  const stepX = Math.max(textWidth + baseSize * 2.8, baseSize * 9)
  const stepY = Math.max(baseSize * 4.2, 110)

  ctx.translate(x + w / 2, y + h / 2)
  ctx.rotate((-24 * Math.PI) / 180)

  const diag = Math.hypot(w, h)
  for (let py = -diag; py <= diag; py += stepY) {
    const stagger = Math.round(py / stepY) % 2 === 0 ? 0 : stepX * 0.5
    for (let px = -diag; px <= diag; px += stepX) {
      // Subtle dual stroke/fill so watermark remains visible on both pure-white fur & dark suits
      ctx.lineWidth = Math.max(1.5, baseSize * 0.08)
      ctx.strokeStyle = `rgba(12, 10, 9, ${Math.min(0.65, opacity * 0.72)})`
      ctx.strokeText(text, px + stagger, py)
      ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.85, opacity)})`
      ctx.fillText(text, px + stagger, py)
    }
  }
  ctx.restore()
}

function drawCenterRibbonWatermark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  text: string,
  opacity: number,
  scale: number,
) {
  if (!text.trim()) return
  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y, w, h)
  ctx.clip()

  const fontSize = Math.max(22, Math.round(Math.min(w, h) * 0.044 * scale))
  const bandH = Math.round(fontSize * 2.2)
  const cy = y + h * 0.5

  ctx.fillStyle = `rgba(15, 23, 42, ${Math.min(0.6, opacity * 0.85)})`
  ctx.fillRect(x, cy - bandH / 2, w, bandH)

  ctx.font = `700 ${fontSize}px system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif`
  ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.95, opacity + 0.35)})`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x + w / 2, cy)
  ctx.restore()
}

function drawCornerBadgeWatermark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  text: string,
  opacity: number,
  scale: number,
) {
  if (!text.trim()) return
  ctx.save()
  const fontSize = Math.max(14, Math.round(Math.min(w, h) * 0.025 * scale))
  ctx.font = `600 ${fontSize}px system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif`
  const padX = Math.round(fontSize * 0.75)
  const padY = Math.round(fontSize * 0.42)
  const margin = Math.max(16, Math.round(Math.min(w, h) * 0.024))
  const textW = ctx.measureText(text).width
  const pillW = textW + padX * 2
  const pillH = fontSize + padY * 2
  const px = x + w - margin - pillW
  const py = y + h - margin - pillH

  ctx.fillStyle = `rgba(12, 10, 9, ${Math.min(0.65, opacity * 1.15)})`
  ctx.beginPath()
  ctx.roundRect(px, py, pillW, pillH, pillH / 2)
  ctx.fill()

  ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.96, opacity + 0.48)})`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, px + pillW / 2, py + pillH / 2 + 0.5)
  ctx.restore()
}

/**
 * Render a framed, watermarked, privacy-scrubbed photo onto a fresh HTMLCanvasElement.
 * Because pixels are redrawn onto Canvas and encoded fresh, all original EXIF/GPS metadata is stripped.
 */
export async function renderFramedPhoto(
  item: FurFramePhotoItem,
  options: FurFrameOptions,
  isZh = true,
  previewMaxEdge?: number,
): Promise<RenderedFrameResult> {
  const img = await loadImageElement(item.previewUrl)
  const srcW = img.naturalWidth || item.width || 1200
  const srcH = img.naturalHeight || item.height || 800

  const effectiveLimit =
    previewMaxEdge && previewMaxEdge > 0
      ? previewMaxEdge
      : options.maxLongEdge > 0
        ? options.maxLongEdge
        : 0

  let targetPhotoW = srcW
  let targetPhotoH = srcH
  if (effectiveLimit > 0 && Math.max(srcW, srcH) > effectiveLimit) {
    const ratio = effectiveLimit / Math.max(srcW, srcH)
    targetPhotoW = Math.max(64, Math.round(srcW * ratio))
    targetPhotoH = Math.max(64, Math.round(srcH * ratio))
  }

  const layout = computeFrameLayout(targetPhotoW, targetPhotoH, options.style)
  const canvas = document.createElement('canvas')
  canvas.width = layout.canvasW
  canvas.height = layout.canvasH
  const ctx = canvas.getContext('2d', { willReadFrequently: options.protectionStrength > 0 })
  if (!ctx) throw new Error('Canvas 2D context unavailable')

  // 1. Frame background
  const isDark = options.style === 'darkroom-black'
  const isPolaroid = options.style === 'polaroid'
  ctx.fillStyle = isDark ? '#141416' : isPolaroid ? '#FAF6EE' : '#FFFFFF'
  ctx.fillRect(0, 0, layout.canvasW, layout.canvasH)

  // Subtle inner frame hairline for gallery / polaroid polish
  if (options.style !== 'none' && options.style !== 'minimal-bar') {
    ctx.save()
    ctx.shadowColor = isDark ? 'rgba(0,0,0,0.45)' : 'rgba(28,25,23,0.12)'
    ctx.shadowBlur = Math.max(6, Math.round(layout.borderSide * 0.35))
    ctx.shadowOffsetY = Math.max(2, Math.round(layout.borderSide * 0.1))
    ctx.fillStyle = isDark ? '#09090b' : '#f5f5f4'
    ctx.fillRect(layout.photoX, layout.photoY, layout.photoW, layout.photoH)
    ctx.restore()
  }

  // 2. Draw photo
  ctx.drawImage(img, layout.photoX, layout.photoY, layout.photoW, layout.photoH)

  // 3. Optional anti-AI subtle pixel perturbation ONLY on photo area
  if (options.protectionStrength > 0) {
    const imgData = ctx.getImageData(layout.photoX, layout.photoY, layout.photoW, layout.photoH)
    applySubtleProtectionNoise(
      imgData.data,
      layout.photoW,
      layout.photoH,
      options.protectionStrength,
    )
    ctx.putImageData(imgData, layout.photoX, layout.photoY)
  }

  // 4. Optional anti-steal watermark clipped to photo area
  if (options.watermarkMode === 'tiled-diagonal') {
    drawTiledWatermark(
      ctx,
      layout.photoX,
      layout.photoY,
      layout.photoW,
      layout.photoH,
      options.watermarkText,
      options.watermarkOpacity,
      options.watermarkScale,
    )
  } else if (options.watermarkMode === 'center-ribbon') {
    drawCenterRibbonWatermark(
      ctx,
      layout.photoX,
      layout.photoY,
      layout.photoW,
      layout.photoH,
      options.watermarkText,
      options.watermarkOpacity,
      options.watermarkScale,
    )
  } else if (options.watermarkMode === 'corner-badge') {
    drawCornerBadgeWatermark(
      ctx,
      layout.photoX,
      layout.photoY,
      layout.photoW,
      layout.photoH,
      options.watermarkText,
      options.watermarkOpacity,
      options.watermarkScale,
    )
  }

  // 4.5 Optional custom transparent PNG signature / studio logo stamp
  if (options.logoDataUrl) {
    try {
      const logoImg = await loadImageElement(options.logoDataUrl)
      const rect = computeLogoRect(
        layout.photoX,
        layout.photoY,
        layout.photoW,
        layout.photoH,
        logoImg.naturalWidth || 200,
        logoImg.naturalHeight || 200,
        options.logoPosition || 'bottom-right',
        options.logoScale ?? 0.16,
      )
      ctx.save()
      ctx.globalAlpha = Math.max(0.1, Math.min(1, options.logoOpacity ?? 0.85))
      ctx.drawImage(logoImg, rect.x, rect.y, rect.w, rect.h)
      ctx.restore()
    } catch {
      // Ignore invalid logo image gracefully
    }
  }

  // 5. Crisp gallery footer typography
  if (layout.footerH > 0) {
    const padX = Math.max(layout.borderSide, Math.round(layout.canvasW * 0.042))
    const footerTop = layout.photoY + layout.photoH
    const footerCenterY = footerTop + layout.footerH * 0.52

    const primaryColor = isDark ? '#F5F5F4' : '#1C1917'
    const secondaryColor = isDark ? '#A1A1AA' : '#57534E'
    const dividerColor = isDark ? 'rgba(255,255,255,0.14)' : 'rgba(28,25,23,0.12)'

    const titleText = options.credits.title.trim()
    const creditLine = buildFrameCreditLine(options.credits, isZh)
    const cameraText =
      options.credits.cameraOverride.trim() || formatCameraHeader(item.exif) || 'FURKIT STUDIO'
    const exifText =
      options.credits.exifOverride.trim() ||
      formatExifSummary(item.exif) ||
      options.credits.dateLabel.trim() ||
      formatExifDate(item.exif)

    if (isPolaroid) {
      // Centered handwritten-feel / warm caption layout
      const titleSize = Math.max(20, Math.round(layout.footerH * 0.22))
      const subSize = Math.max(14, Math.round(layout.footerH * 0.135))

      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = primaryColor
      ctx.font = `800 ${titleSize}px "PingFang SC", "Hiragino Sans GB", system-ui, sans-serif`
      ctx.fillText(
        titleText || creditLine || item.fileName,
        layout.canvasW / 2,
        footerTop + layout.footerH * 0.38,
        layout.canvasW - padX * 2,
      )

      const subLine = [titleText ? creditLine : '', options.showExif ? exifText : '']
        .filter(Boolean)
        .join('   |   ')
      if (subLine) {
        ctx.fillStyle = secondaryColor
        ctx.font = `500 ${subSize}px ui-monospace, SFMono-Regular, Menlo, monospace`
        ctx.fillText(
          subLine,
          layout.canvasW / 2,
          footerTop + layout.footerH * 0.68,
          layout.canvasW - padX * 2,
        )
      }
    } else {
      // Leica / Exhibition split bar: Left = Title + Fursuit Credits, Right = Camera + EXIF
      const titleSize = Math.max(18, Math.round(layout.footerH * 0.255))
      const subSize = Math.max(13, Math.round(layout.footerH * 0.17))

      const hasRightBlock = options.showExif && (cameraText || exifText)
      const leftMaxW = hasRightBlock
        ? Math.round((layout.canvasW - padX * 2) * 0.56)
        : layout.canvasW - padX * 2

      // Left block
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      const leftMain = titleText || creditLine || 'FurKit Gallery'
      const leftSub = titleText ? creditLine : options.credits.dateLabel.trim() || formatExifDate(item.exif)

      ctx.fillStyle = primaryColor
      ctx.font = `800 ${titleSize}px system-ui, -apple-system, "PingFang SC", sans-serif`
      ctx.fillText(
        leftMain,
        padX,
        leftSub ? footerCenterY - subSize * 0.72 : footerCenterY,
        leftMaxW,
      )

      if (leftSub) {
        ctx.fillStyle = secondaryColor
        ctx.font = `600 ${subSize}px system-ui, -apple-system, "PingFang SC", sans-serif`
        ctx.fillText(leftSub, padX, footerCenterY + titleSize * 0.62, leftMaxW)
      }

      // Right EXIF / Camera block
      if (hasRightBlock) {
        const rightMaxW = Math.round((layout.canvasW - padX * 2) * 0.38)
        const rightX = layout.canvasW - padX

        // Optional vertical subtle divider + Leica-inspired amber/crimson dot
        const dotR = Math.max(5, Math.round(layout.footerH * 0.085))
        ctx.textAlign = 'right'

        ctx.fillStyle = primaryColor
        ctx.font = `800 ${Math.round(titleSize * 0.88)}px ui-sans-serif, system-ui, sans-serif`
        const camY = exifText ? footerCenterY - subSize * 0.72 : footerCenterY
        ctx.fillText(cameraText, rightX, camY, rightMaxW)

        if (exifText) {
          ctx.fillStyle = secondaryColor
          ctx.font = `600 ${Math.round(subSize * 0.96)}px ui-monospace, SFMono-Regular, Menlo, monospace`
          ctx.fillText(exifText, rightX, footerCenterY + titleSize * 0.62, rightMaxW)
        }

        if (options.showAccentDot) {
          const camW = Math.min(rightMaxW, ctx.measureText(cameraText).width)
          const exifW = exifText ? Math.min(rightMaxW, ctx.measureText(exifText).width) : 0
          const blockW = Math.max(camW, exifW)
          const dividerX = rightX - blockW - Math.max(16, Math.round(layout.footerH * 0.22))

          if (dividerX > padX + leftMaxW * 0.65) {
            ctx.strokeStyle = dividerColor
            ctx.lineWidth = Math.max(1, Math.round(layout.footerH * 0.014))
            ctx.beginPath()
            ctx.moveTo(dividerX, footerCenterY - layout.footerH * 0.24)
            ctx.lineTo(dividerX, footerCenterY + layout.footerH * 0.24)
            ctx.stroke()

            ctx.fillStyle = isDark ? '#F59E0B' : '#DC2626'
            ctx.beginPath()
            ctx.arc(dividerX - dotR * 2.2, footerCenterY, dotR, 0, Math.PI * 2)
            ctx.fill()
          }
        }
      }
    }
  }

  return {
    canvas,
    width: canvas.width,
    height: canvas.height,
  }
}

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: 'image/jpeg' | 'image/png',
  quality: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob)
        else reject(new Error('Failed to encode framed image blob'))
      },
      mimeType,
      mimeType === 'image/jpeg' ? quality : undefined,
    )
  })
}

export async function exportFramedBatchZip(
  items: FurFramePhotoItem[],
  options: FurFrameOptions,
  isZh = true,
  onProgress?: (done: number, total: number) => void,
): Promise<Blob> {
  const zip = await createZip()
  const ext = options.outputFormat === 'image/png' ? 'png' : 'jpg'
  const suffix =
    options.style === 'none'
      ? 'protected'
      : options.style === 'polaroid'
        ? 'polaroid'
        : 'framed'

  const usedNames = new Set<string>()
  for (let i = 0; i < items.length; i++) {
    const item = items[i]
    const rendered = await renderFramedPhoto(item, options, isZh)
    const blob = await canvasToBlob(rendered.canvas, options.outputFormat, options.jpegQuality)
    let fileName = buildSafeExportFilename(item.fileName, suffix, ext)
    if (usedNames.has(fileName)) {
      fileName = buildSafeExportFilename(`${item.fileName}_${i + 1}`, suffix, ext)
    }
    usedNames.add(fileName)
    zip.file(fileName, blob)
    onProgress?.(i + 1, items.length)
  }

  return zip.generateAsync({ type: 'blob' })
}
