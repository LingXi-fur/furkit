import { isLightHex, type FursonaRefData } from './refSheetLogic'

const REF_THEMES = {
  'warm-studio': {
    bg: '#f8f4ec',
    panelBg: '#ffffff',
    panelBorder: '#e5ddd0',
    imageBg: '#efe9dd',
    ink: '#1c1917',
    muted: '#78716c',
    accent: '#d97706',
    accentSoft: '#fef3c7',
    accentText: '#92400e',
    warnBg: '#fff1f2',
    warnBorder: '#fecdd3',
    warnText: '#9f1239',
    chipBg: '#f5f0e6',
    chipText: '#44403c',
  },
  darkroom: {
    bg: '#131316',
    panelBg: '#1e1e23',
    panelBorder: '#32323b',
    imageBg: '#0c0c0f',
    ink: '#fafafa',
    muted: '#a1a1aa',
    accent: '#f59e0b',
    accentSoft: '#3b2b0d',
    accentText: '#fcd34d',
    warnBg: '#2e1218',
    warnBorder: '#7f1d1d',
    warnText: '#fda4af',
    chipBg: '#27272e',
    chipText: '#e4e4e7',
  },
  'clean-white': {
    bg: '#ffffff',
    panelBg: '#f8fafc',
    panelBorder: '#cbd5e1',
    imageBg: '#f1f5f9',
    ink: '#0f172a',
    muted: '#64748b',
    accent: '#0284c7',
    accentSoft: '#e0f2fe',
    accentText: '#075985',
    warnBg: '#fef2f2',
    warnBorder: '#fecaca',
    warnText: '#991b1b',
    chipBg: '#e2e8f0',
    chipText: '#1e293b',
  },
} as const

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rad, y)
  ctx.arcTo(x + w, y, x + w, y + h, rad)
  ctx.arcTo(x + w, y + h, x, y + h, rad)
  ctx.arcTo(x, y + h, x, y, rad)
  ctx.arcTo(x, y, x + w, y, rad)
  ctx.closePath()
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 6,
): string[] {
  const paragraphs = text.split(/\r?\n/)
  const out: string[] = []
  for (const para of paragraphs) {
    let line = ''
    for (const ch of para) {
      const test = line + ch
      if (ctx.measureText(test).width > maxWidth && line) {
        out.push(line)
        line = ch
        if (out.length >= maxLines) return out
      } else {
        line = test
      }
    }
    if (line) out.push(line)
    if (out.length >= maxLines) return out
  }
  return out
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('无法加载兽设参考图'))
    img.src = src
  })
}

/**
 * Render an artist-ready Fursona Reference Sheet PNG (2400x1600 landscape or 1600x2250 portrait).
 */
export async function renderFursonaRefSheet(
  data: FursonaRefData,
  imageSrc: string | null,
): Promise<{ blob: Blob; dataUrl: string; width: number; height: number }> {
  const theme = REF_THEMES[data.theme] ?? REF_THEMES['warm-studio']
  const isLandscape = data.orientation === 'landscape'
  const W = isLandscape ? 2400 : 1600
  const H = isLandscape ? 1600 : 2250
  const pad = 64

  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('浏览器不支持 Canvas 2D 渲染')

  ctx.fillStyle = theme.bg
  ctx.fillRect(0, 0, W, H)

  // Header
  const headerH = 128
  ctx.fillStyle = theme.ink
  ctx.font = `900 54px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  const mainTitle = data.name.trim() || '未命名兽设'
  ctx.fillText(mainTitle, pad, pad + 32)

  const titleW = ctx.measureText(mainTitle).width
  if (data.englishName.trim()) {
    ctx.fillStyle = theme.muted
    ctx.font = `700 32px system-ui, sans-serif`
    ctx.fillText(data.englishName.trim(), pad + titleW + 22, pad + 38)
  }

  const subParts = [data.species, data.gender, data.heightBuild].filter((s) => s.trim())
  ctx.fillStyle = theme.muted
  ctx.font = `600 24px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`
  ctx.fillText(subParts.join('  ·  ') || 'FURSONA REFERENCE SHEET', pad, pad + 86)

  const credits = [
    data.ownerHandle.trim() ? `设主 ${data.ownerHandle.trim()}` : '',
    data.designerCredit.trim() ? `设/装师 ${data.designerCredit.trim()}` : '',
  ]
    .filter(Boolean)
    .join('   |   ')
  if (credits) {
    ctx.font = `700 22px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`
    const cw = ctx.measureText(credits).width + 36
    roundRect(ctx, W - pad - cw, pad + 18, cw, 48, 24)
    ctx.fillStyle = theme.accentSoft
    ctx.fill()
    ctx.fillStyle = theme.accentText
    ctx.textAlign = 'center'
    ctx.fillText(credits, W - pad - cw / 2, pad + 43)
    ctx.textAlign = 'left'
  }

  ctx.strokeStyle = theme.panelBorder
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(pad, pad + headerH - 8)
  ctx.lineTo(W - pad, pad + headerH - 8)
  ctx.stroke()

  // Main layout boxes
  const bodyTop = pad + headerH + 22
  const footerH = 66
  const bodyH = H - bodyTop - footerH - Math.round(pad * 0.6)

  const imgBox = isLandscape
    ? { x: pad, y: bodyTop, w: Math.round((W - pad * 2) * 0.56), h: bodyH }
    : { x: pad, y: bodyTop, w: W - pad * 2, h: Math.round(bodyH * 0.5) }

  const infoBox = isLandscape
    ? {
        x: imgBox.x + imgBox.w + 40,
        y: bodyTop,
        w: W - pad - (imgBox.x + imgBox.w + 40),
        h: bodyH,
      }
    : {
        x: pad,
        y: imgBox.y + imgBox.h + 32,
        w: W - pad * 2,
        h: bodyH - imgBox.h - 32,
      }

  // Reference Image Stage + Numbered Pins
  roundRect(ctx, imgBox.x, imgBox.y, imgBox.w, imgBox.h, 24)
  ctx.fillStyle = theme.imageBg
  ctx.fill()
  ctx.lineWidth = 2
  ctx.strokeStyle = theme.panelBorder
  ctx.stroke()

  if (imageSrc) {
    try {
      const img = await loadImage(imageSrc)
      const innerPad = 24
      const availW = imgBox.w - innerPad * 2
      const availH = imgBox.h - innerPad * 2
      const scale = Math.min(availW / img.naturalWidth, availH / img.naturalHeight)
      const dw = img.naturalWidth * scale
      const dh = img.naturalHeight * scale
      const dx = imgBox.x + (imgBox.w - dw) / 2
      const dy = imgBox.y + (imgBox.h - dh) / 2

      ctx.save()
      roundRect(ctx, dx, dy, dw, dh, 14)
      ctx.clip()
      ctx.drawImage(img, dx, dy, dw, dh)
      ctx.restore()

      data.pins.forEach((pin, idx) => {
        const px = dx + pin.x * dw
        const py = dy + pin.y * dh
        ctx.save()
        ctx.shadowColor = 'rgba(0,0,0,0.4)'
        ctx.shadowBlur = 10
        ctx.beginPath()
        ctx.arc(px, py, 22, 0, Math.PI * 2)
        ctx.fillStyle = pin.asymmetricWarning ? '#e11d48' : theme.accent
        ctx.fill()
        ctx.shadowColor = 'transparent'
        ctx.lineWidth = 4
        ctx.strokeStyle = '#ffffff'
        ctx.stroke()

        ctx.fillStyle = '#ffffff'
        ctx.font = `900 22px ui-monospace, Menlo, monospace`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(String(idx + 1), px, py + 1)
        ctx.restore()
      })
    } catch {
      ctx.fillStyle = theme.muted
      ctx.font = `600 26px system-ui, sans-serif`
      ctx.textAlign = 'center'
      ctx.fillText('参考图加载失败', imgBox.x + imgBox.w / 2, imgBox.y + imgBox.h / 2)
      ctx.textAlign = 'left'
    }
  }

  let cursorY = infoBox.y

  // Color Palette Card
  if (data.swatches.length > 0) {
    const swCols = Math.min(data.swatches.length, isLandscape ? 3 : 5)
    const swRows = Math.ceil(data.swatches.length / swCols)
    const swCellH = 92
    const cardPad = 24
    const cardH = 54 + swRows * swCellH + (swRows - 1) * 14 + cardPad

    roundRect(ctx, infoBox.x, cursorY, infoBox.w, cardH, 20)
    ctx.fillStyle = theme.panelBg
    ctx.fill()
    ctx.lineWidth = 2
    ctx.strokeStyle = theme.panelBorder
    ctx.stroke()

    ctx.fillStyle = theme.ink
    ctx.font = `800 24px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`
    ctx.fillText('🎨 精确色卡（画师可直接吸色）', infoBox.x + cardPad, cursorY + 34)

    const swGap = 14
    const swW = (infoBox.w - cardPad * 2 - (swCols - 1) * swGap) / swCols
    data.swatches.forEach((sw, i) => {
      const c = i % swCols
      const r = Math.floor(i / swCols)
      const sx = infoBox.x + cardPad + c * (swW + swGap)
      const sy = cursorY + 58 + r * (swCellH + 14)

      roundRect(ctx, sx, sy, swW, swCellH, 14)
      ctx.fillStyle = sw.hex
      ctx.fill()
      ctx.lineWidth = 2
      ctx.strokeStyle = 'rgba(128,128,128,0.28)'
      ctx.stroke()

      const fg = isLightHex(sw.hex) ? '#18181b' : '#ffffff'
      ctx.fillStyle = fg
      ctx.font = `800 20px "PingFang SC", system-ui, sans-serif`
      ctx.fillText(sw.label.slice(0, 10), sx + 14, sy + 32)
      ctx.font = `700 18px ui-monospace, Menlo, monospace`
      ctx.fillText(sw.hex.toUpperCase(), sx + 14, sy + 64)
    })

    cursorY += cardH + 22
  }

  // Personality Tags
  if (data.personalityTags.length > 0 && cursorY + 72 < infoBox.y + infoBox.h) {
    let tx = infoBox.x
    const ty = cursorY
    ctx.font = `700 20px "PingFang SC", system-ui, sans-serif`
    for (const tag of data.personalityTags) {
      const tw = ctx.measureText(`# ${tag}`).width + 30
      if (tx + tw > infoBox.x + infoBox.w) break
      roundRect(ctx, tx, ty, tw, 42, 21)
      ctx.fillStyle = theme.chipBg
      ctx.fill()
      ctx.fillStyle = theme.chipText
      ctx.textAlign = 'center'
      ctx.fillText(`# ${tag}`, tx + tw / 2, ty + 22)
      ctx.textAlign = 'left'
      tx += tw + 12
    }
    cursorY += 62
  }

  const drawNoteCard = (heading: string, bodyLines: string[], warning = false) => {
    if (bodyLines.length === 0) return
    const lineH = 34
    const cardPad = 24
    const cardH = 52 + bodyLines.length * lineH + cardPad - 6
    if (cursorY + cardH > infoBox.y + infoBox.h) return

    roundRect(ctx, infoBox.x, cursorY, infoBox.w, cardH, 20)
    ctx.fillStyle = warning ? theme.warnBg : theme.panelBg
    ctx.fill()
    ctx.lineWidth = 2
    ctx.strokeStyle = warning ? theme.warnBorder : theme.panelBorder
    ctx.stroke()

    ctx.fillStyle = warning ? theme.warnText : theme.ink
    ctx.font = `800 23px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`
    ctx.fillText(heading, infoBox.x + cardPad, cursorY + 34)

    ctx.fillStyle = warning ? theme.warnText : theme.muted
    ctx.font = `600 21px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`
    bodyLines.forEach((line, i) => {
      ctx.fillText(line, infoBox.x + cardPad, cursorY + 70 + i * lineH)
    })

    cursorY += cardH + 20
  }

  ctx.font = `600 21px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`
  const innerTextW = infoBox.w - 48

  if (data.pins.length > 0) {
    const pinLines = data.pins.map(
      (p, i) => `${i + 1}. ${p.label}${p.asymmetricWarning ? '  [⚠️ 左右不对称]' : ''}`,
    )
    drawNoteCard('📍 特征标注点说明', pinLines.slice(0, 6), false)
  }

  if (data.asymmetryNotes.trim()) {
    drawNoteCard(
      '⚠️ 左右不对称 / 易画反提醒',
      wrapTextLines(ctx, data.asymmetryNotes.trim(), innerTextW, 4),
      true,
    )
  }

  if (data.mustKeepDetails.trim()) {
    drawNoteCard(
      '🌟 不可省略细节',
      wrapTextLines(ctx, data.mustKeepDetails.trim(), innerTextW, 4),
      false,
    )
  }

  if (data.doNotDraw.trim()) {
    drawNoteCard(
      '🚫 约稿注意事项 / 雷点',
      wrapTextLines(ctx, data.doNotDraw.trim(), innerTextW, 3),
      true,
    )
  }

  // Footer
  const footerY = H - Math.round(pad * 0.6) - 18
  if (data.usageRules.length > 0) {
    ctx.fillStyle = theme.muted
    ctx.font = `600 20px "PingFang SC", system-ui, sans-serif`
    ctx.textAlign = 'left'
    ctx.fillText(`📜 规范：${data.usageRules.join('  ·  ')}`, pad, footerY)
  }
  ctx.fillStyle = theme.muted
  ctx.font = `600 18px "PingFang SC", system-ui, sans-serif`
  ctx.textAlign = 'right'
  ctx.fillText('Created locally with FurKit · 兽设说明书 FurRef', W - pad, footerY)

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('导出兽设说明书失败'))),
      'image/png',
    )
  })

  return {
    blob,
    dataUrl: URL.createObjectURL(blob),
    width: W,
    height: H,
  }
}
