import type { FurPaletteSlot } from './colorMatch'

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null)
      return
    }
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

/**
 * Render a 1600px-wide Faux-Fur Swatch Matching Sheet PNG ready to send to fursuit makers.
 */
export async function renderFurSwatchCardCanvas(
  characterName: string,
  slots: FurPaletteSlot[],
  sourceImageUrl: string | null,
  isZh = true,
): Promise<HTMLCanvasElement> {
  const width = 1600
  const pad = 56
  const headerH = 190
  const rowH = 136
  const rowGap = 18
  const listH = Math.max(240, slots.length * rowH + Math.max(0, slots.length - 1) * rowGap)
  const footerH = 88
  const height = headerH + 40 + listH + footerH

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D context unavailable')

  // Background
  ctx.fillStyle = '#FAF8F4'
  ctx.fillRect(0, 0, width, height)

  // Dark Header Band
  ctx.fillStyle = '#18181B'
  ctx.fillRect(0, 0, width, headerH)

  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#F59E0B'
  ctx.font = '800 22px ui-monospace, SFMono-Regular, Menlo, monospace'
  ctx.fillText(
    isZh ? 'FURKIT · 兽装人造毛料色号匹配卡' : 'FURKIT · FAUX-FUR SWATCH MATCH CARD',
    pad,
    56,
  )

  ctx.fillStyle = '#FFFFFF'
  ctx.font = '800 44px system-ui, -apple-system, "PingFang SC", sans-serif'
  ctx.fillText(
    characterName.trim() || (isZh ? '兽设毛料采购色卡' : 'Fursona Fur Swatches'),
    pad,
    112,
    width - pad * 2 - 220,
  )

  ctx.fillStyle = '#A1A1AA'
  ctx.font = '500 20px system-ui, -apple-system, "PingFang SC", sans-serif'
  ctx.fillText(
    isZh
      ? '基于 CIE Lab 感知色差匹配 · 实际购毛请以自然光实物色卡为准'
      : 'Matched via CIE Lab perceptual distance · Verify physical swatches in daylight',
    pad,
    154,
  )

  // Optional Source Thumbnail on top-right
  const img = sourceImageUrl ? await loadImage(sourceImageUrl) : null
  if (img) {
    const thumbSize = 132
    const tx = width - pad - thumbSize
    const ty = 29
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(tx, ty, thumbSize, thumbSize, 20)
    ctx.clip()
    const scale = Math.max(thumbSize / img.naturalWidth, thumbSize / img.naturalHeight)
    const dw = img.naturalWidth * scale
    const dh = img.naturalHeight * scale
    ctx.drawImage(img, tx + (thumbSize - dw) / 2, ty + (thumbSize - dh) / 2, dw, dh)
    ctx.restore()
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.roundRect(tx, ty, thumbSize, thumbSize, 20)
    ctx.stroke()
  }

  // Swatch Rows
  const startY = headerH + 34
  slots.forEach((slot, idx) => {
    const y = startY + idx * (rowH + rowGap)
    const chosen =
      slot.matches.find((m) => m.swatch.id === slot.selectedSwatchId) ?? slot.matches[0]

    ctx.fillStyle = '#FFFFFF'
    ctx.strokeStyle = '#E7E5E4'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.roundRect(pad, y, width - pad * 2, rowH, 22)
    ctx.fill()
    ctx.stroke()

    // Left: Source Fursona Swatch Chip
    const chipX = pad + 24
    const chipY = y + 22
    const chipW = 140
    const chipH = 92
    ctx.fillStyle = slot.sourceHex
    ctx.beginPath()
    ctx.roundRect(chipX, chipY, chipW, chipH, 16)
    ctx.fill()
    ctx.strokeStyle = 'rgba(0,0,0,0.12)'
    ctx.stroke()

    // Arrow
    ctx.fillStyle = '#A8A29E'
    ctx.font = '800 30px system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('→', chipX + chipW + 34, y + rowH / 2)

    // Matched Faux-Fur Swatch Chip
    const matchX = chipX + chipW + 68
    if (chosen) {
      ctx.fillStyle = chosen.swatch.hex
      ctx.beginPath()
      ctx.roundRect(matchX, chipY, chipW, chipH, 16)
      ctx.fill()
      ctx.strokeStyle = 'rgba(0,0,0,0.12)'
      ctx.stroke()
    }

    // Text Info Block
    const infoX = matchX + chipW + 34
    ctx.textAlign = 'left'
    ctx.fillStyle = '#1C1917'
    ctx.font = '800 28px system-ui, -apple-system, "PingFang SC", sans-serif'
    const mainTitle = chosen
      ? `${slot.roleLabel || `#${idx + 1}`}  ·  ${isZh ? chosen.swatch.zhName : chosen.swatch.enName}`
      : slot.roleLabel
    ctx.fillText(mainTitle, infoX, y + 46, 740)

    ctx.fillStyle = '#57534E'
    ctx.font = '600 21px ui-monospace, SFMono-Regular, Menlo, monospace'
    const subHex = chosen
      ? `${isZh ? '设图原色' : 'Ref'} ${slot.sourceHex}  →  ${chosen.swatch.marketRef} (${chosen.swatch.hex})`
      : slot.sourceHex
    ctx.fillText(subHex, infoX, y + 84, 780)

    if (chosen) {
      ctx.fillStyle = '#78716C'
      ctx.font = '500 18px system-ui, -apple-system, "PingFang SC", sans-serif'
      ctx.fillText(isZh ? chosen.swatch.tipZh : chosen.swatch.tipEn, infoX, y + 114, 780)

      // Match percentage badge on far right
      const badgeColor =
        chosen.tier === 'exact'
          ? { bg: '#D1FAE5', fg: '#047857' }
          : chosen.tier === 'close'
            ? { bg: '#FEF3C7', fg: '#B45309' }
            : { bg: '#F1F5F9', fg: '#475569' }
      const bw = 166
      const bx = width - pad - 24 - bw
      ctx.fillStyle = badgeColor.bg
      ctx.beginPath()
      ctx.roundRect(bx, y + 36, bw, 64, 16)
      ctx.fill()
      ctx.textAlign = 'center'
      ctx.fillStyle = badgeColor.fg
      ctx.font = '800 26px ui-monospace, SFMono-Regular, Menlo, monospace'
      ctx.fillText(`${chosen.matchPercent}%`, bx + bw / 2, y + 58)
      ctx.font = '700 15px system-ui, -apple-system, "PingFang SC", sans-serif'
      ctx.fillText(isZh ? `色差 ΔE ${chosen.deltaE}` : `ΔE ${chosen.deltaE}`, bx + bw / 2, y + 84)
    }
  })

  // Footer
  ctx.textAlign = 'center'
  ctx.fillStyle = '#A8A29E'
  ctx.font = '600 18px system-ui, -apple-system, "PingFang SC", sans-serif'
  ctx.fillText(
    isZh
      ? '🐾 FurKit · 毛毛工具箱本地生成 (lingxi-fur.github.io/furkit) · 免费开源'
      : '🐾 Generated locally by FurKit (lingxi-fur.github.io/furkit) · Open Source',
    width / 2,
    height - 42,
  )

  return canvas
}
