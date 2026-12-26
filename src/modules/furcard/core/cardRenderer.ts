import {
  CARD_THEMES,
  getActiveSocialHandles,
  getGroupedBoundaries,
  LAYOUT_DIMENSIONS,
  SOCIAL_PLATFORMS,
  type BoundaryLevel,
  type CardThemeMeta,
  type FurCardProfile,
  type SocialHandleItem,
} from './cardLogic'

const FONT_SANS =
  '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'

const PLATFORM_MAP = new Map(SOCIAL_PLATFORMS.map((p) => [p.id, p]))

function loadImageSafe(src: string | null | undefined): Promise<HTMLImageElement | null> {
  if (!src || !src.trim()) return Promise.resolve(null)
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        resolve(img)
      } else {
        resolve(null)
      }
    }
    img.onerror = () => resolve(null)
    img.src = src
  })
}

function drawPawMark(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string,
) {
  ctx.save()
  ctx.fillStyle = color
  const s = size / 24

  // Main pad
  ctx.beginPath()
  ctx.ellipse(cx, cy + 3.8 * s, 6.2 * s, 4.9 * s, 0, 0, Math.PI * 2)
  ctx.fill()

  // 4 toe beans
  const toes: Array<[number, number, number, number, number]> = [
    [-7.4, -1.6, 2.5, 3.3, -0.35],
    [-2.7, -5.6, 2.6, 3.5, -0.12],
    [2.7, -5.6, 2.6, 3.5, 0.12],
    [7.4, -1.6, 2.5, 3.3, 0.35],
  ]
  for (const [tx, ty, rx, ry, rot] of toes) {
    ctx.beginPath()
    ctx.ellipse(cx + tx * s, cy + ty * s, rx * s, ry * s, rot, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (!text) return ''
  if (ctx.measureText(text).width <= maxWidth) return text
  const ellipsis = '…'
  const chars = Array.from(text)
  let low = 0
  let high = chars.length
  while (low < high) {
    const mid = Math.ceil((low + high) / 2)
    const candidate = chars.slice(0, mid).join('') + ellipsis
    if (ctx.measureText(candidate).width <= maxWidth) {
      low = mid
    } else {
      high = mid - 1
    }
  }
  return low > 0 ? chars.slice(0, low).join('') + ellipsis : ellipsis
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (!clean) return []
  const chars = Array.from(clean)
  const lines: string[] = []
  let current = ''

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i]
    const next = current + ch
    if (ctx.measureText(next).width > maxWidth && current.length > 0) {
      if (lines.length === maxLines - 1) {
        lines.push(fitText(ctx, current + chars.slice(i).join(''), maxWidth))
        return lines
      }
      lines.push(current.trimEnd())
      current = ch === ' ' ? '' : ch
    } else {
      current = next
    }
  }

  if (current.trim().length > 0 && lines.length < maxLines) {
    lines.push(current.trim())
  }
  return lines
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  focalY = 0.34,
) {
  const iw = img.naturalWidth
  const ih = img.naturalHeight
  const scale = Math.max(w / iw, h / ih)
  const drawW = iw * scale
  const drawH = ih * scale
  const dx = x + (w - drawW) / 2
  const dy = y + (h - drawH) * focalY

  ctx.save()
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, radius)
  ctx.clip()
  ctx.drawImage(img, dx, dy, drawW, drawH)
  ctx.restore()
}

function getMonogram(name: string): string {
  const cleaned = name.trim().replace(/^@+/, '')
  if (!cleaned) return '🐾'
  const chars = Array.from(cleaned)
  if (/^[A-Za-z0-9]/.test(chars[0])) {
    const words = cleaned.split(/\s+/).filter(Boolean)
    if (words.length >= 2) {
      return (words[0][0] + words[1][0]).toUpperCase()
    }
    return chars.slice(0, 2).join('').toUpperCase()
  }
  return chars[0]
}

function drawMonogramAvatar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  profile: FurCardProfile,
  theme: CardThemeMeta,
) {
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, radius)
  ctx.clip()

  const grad = ctx.createLinearGradient(x, y, x + w, y + h)
  if (theme.isDark) {
    grad.addColorStop(0, theme.accent)
    grad.addColorStop(0.55, '#312e81')
    grad.addColorStop(1, theme.bgEnd)
  } else {
    grad.addColorStop(0, theme.accent)
    grad.addColorStop(0.6, theme.accentSecondary)
    grad.addColorStop(1, theme.bgEnd)
  }
  ctx.fillStyle = grad
  ctx.fillRect(x, y, w, h)

  // Soft decorative circles
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)'
  ctx.beginPath()
  ctx.arc(x + w * 0.84, y + h * 0.18, Math.min(w, h) * 0.34, 0, Math.PI * 2)
  ctx.fill()

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)'
  ctx.lineWidth = 2.5
  ctx.beginPath()
  ctx.arc(x + w * 0.5, y + h * 0.48, Math.min(w, h) * 0.36, 0, Math.PI * 2)
  ctx.stroke()

  // Subtle paw watermark
  drawPawMark(ctx, x + w * 0.2, y + h * 0.82, Math.min(w, h) * 0.26, 'rgba(255, 255, 255, 0.14)')

  // Monogram letter
  const mono = getMonogram(profile.name)
  const monoSize = Math.round(Math.min(w, h) * 0.36)
  ctx.fillStyle = '#ffffff'
  ctx.font = `800 ${monoSize}px ${FONT_SANS}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.shadowColor = 'rgba(0, 0, 0, 0.25)'
  ctx.shadowBlur = 16
  ctx.fillText(mono, x + w / 2, y + h * 0.47)

  ctx.shadowBlur = 0
  if (profile.species.trim()) {
    const capSize = Math.max(16, Math.round(Math.min(w, h) * 0.065))
    ctx.font = `600 ${capSize}px ${FONT_SANS}`
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)'
    ctx.fillText(fitText(ctx, profile.species.trim(), w * 0.8), x + w / 2, y + h * 0.72)
  }

  ctx.restore()
}

function drawBlurredHeroHeader(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  w: number,
  h: number,
  theme: CardThemeMeta,
) {
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, w, h)
  ctx.clip()

  if (img) {
    const pad = 48
    const iw = img.naturalWidth
    const ih = img.naturalHeight
    const scale = Math.max((w + pad * 2) / iw, (h + pad * 2) / ih)
    const drawW = iw * scale
    const drawH = ih * scale
    const dx = (w - drawW) / 2
    const dy = (h - drawH) * 0.32

    ctx.save()
    ctx.filter = 'blur(26px) saturate(1.28)'
    ctx.globalAlpha = theme.isDark ? 0.58 : 0.42
    ctx.drawImage(img, dx, dy, drawW, drawH)
    ctx.restore()
  } else {
    const mesh = ctx.createLinearGradient(0, 0, w, h)
    mesh.addColorStop(0, theme.accent)
    mesh.addColorStop(0.55, theme.accentSecondary)
    mesh.addColorStop(1, theme.bgStart)
    ctx.globalAlpha = theme.isDark ? 0.34 : 0.26
    ctx.fillStyle = mesh
    ctx.fillRect(0, 0, w, h)
    ctx.globalAlpha = 1
  }

  // Smooth fade into card background
  const fade = ctx.createLinearGradient(0, 0, 0, h)
  if (theme.isDark) {
    fade.addColorStop(0, 'rgba(10, 10, 22, 0.25)')
    fade.addColorStop(0.65, 'rgba(12, 11, 22, 0.72)')
    fade.addColorStop(1, theme.bgStart)
  } else {
    fade.addColorStop(0, 'rgba(255, 255, 255, 0.08)')
    fade.addColorStop(0.68, 'rgba(251, 247, 240, 0.72)')
    fade.addColorStop(1, theme.bgStart)
  }
  ctx.fillStyle = fade
  ctx.fillRect(0, 0, w, h)

  ctx.restore()
}

function drawCanvasBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  theme: CardThemeMeta,
) {
  const bg = ctx.createLinearGradient(0, 0, w * 0.35, h)
  bg.addColorStop(0, theme.bgStart)
  bg.addColorStop(1, theme.bgEnd)
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)

  // Soft corner accent glow
  const glow1 = ctx.createRadialGradient(w * 0.88, h * 0.14, 20, w * 0.88, h * 0.14, w * 0.48)
  glow1.addColorStop(0, theme.accentSoft)
  glow1.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = glow1
  ctx.fillRect(0, 0, w, h)

  const glow2 = ctx.createRadialGradient(w * 0.12, h * 0.88, 20, w * 0.12, h * 0.88, w * 0.5)
  glow2.addColorStop(0, theme.accentSoft)
  glow2.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = glow2
  ctx.fillRect(0, 0, w, h)
}

interface PillRenderItem {
  label: string
  level: BoundaryLevel | 'custom'
}

function buildBoundaryRenderItems(profile: FurCardProfile, isZh: boolean): PillRenderItem[] {
  const grouped = getGroupedBoundaries(profile.selectedBoundaryIds)
  const items: PillRenderItem[] = grouped.all.map((tag) => ({
    label: `${tag.emoji} ${isZh ? tag.zh : tag.en}`,
    level: tag.level,
  }))

  const custom = profile.customBoundaryText.trim()
  if (custom) {
    items.push({
      label: `💬 ${custom}`,
      level: 'custom',
    })
  }
  return items
}

function drawBoundaryPillsFlow(
  ctx: CanvasRenderingContext2D,
  items: PillRenderItem[],
  x: number,
  y: number,
  maxWidth: number,
  pillH: number,
  fontSize: number,
  gapX: number,
  gapY: number,
  maxRows: number,
  theme: CardThemeMeta,
  emptyLabel: string,
) {
  if (items.length === 0) {
    ctx.save()
    ctx.font = `500 ${fontSize}px ${FONT_SANS}`
    ctx.fillStyle = theme.textMuted
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText(emptyLabel, x, y + pillH / 2)
    ctx.restore()
    return
  }

  ctx.save()
  ctx.font = `700 ${fontSize}px ${FONT_SANS}`
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'

  const padX = Math.round(pillH * 0.42)
  let curX = x
  let curY = y
  let row = 0

  for (let i = 0; i < items.length; i++) {
    const item = items[i]
    const rawW = ctx.measureText(item.label).width + padX * 2
    const pillW = Math.min(rawW, maxWidth)

    if (curX > x && curX + pillW > x + maxWidth) {
      row += 1
      if (row >= maxRows) break
      curX = x
      curY += pillH + gapY
    }

    const palette =
      item.level === 'custom'
        ? {
            bg: theme.accentSoft,
            border: theme.accent,
            text: theme.textPrimary,
          }
        : theme.pills[item.level]

    ctx.fillStyle = palette.bg
    ctx.strokeStyle = palette.border
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.roundRect(curX, curY, pillW, pillH, pillH / 2)
    ctx.fill()
    ctx.stroke()

    ctx.fillStyle = palette.text
    const labelToDraw = fitText(ctx, item.label, pillW - padX * 2)
    ctx.fillText(labelToDraw, curX + padX, curY + pillH / 2 + 1)

    curX += pillW + gapX
  }
  ctx.restore()
}

function drawSocialGrid(
  ctx: CanvasRenderingContext2D,
  handles: SocialHandleItem[],
  x: number,
  y: number,
  w: number,
  h: number,
  cols: number,
  theme: CardThemeMeta,
  isZh: boolean,
  compact: boolean,
) {
  if (handles.length === 0) {
    ctx.save()
    ctx.font = `500 ${compact ? 18 : 22}px ${FONT_SANS}`
    ctx.fillStyle = theme.textMuted
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText(
      isZh ? '暂未填写社媒账号（可在右侧添加）' : 'No social handles added yet',
      x,
      y + Math.min(48, h / 2),
    )
    ctx.restore()
    return
  }

  const gapX = compact ? 12 : 16
  const gapY = compact ? 10 : 14
  const maxRows = compact ? 3 : 4
  const maxVisible = cols * maxRows
  const visible = handles.slice(0, maxVisible)
  const cellW = (w - gapX * (cols - 1)) / cols
  const cellH = compact ? 42 : 66
  const radius = compact ? 12 : 16

  ctx.save()
  for (let idx = 0; idx < visible.length; idx++) {
    const item = visible[idx]
    const meta = PLATFORM_MAP.get(item.platform)
    const col = idx % cols
    const row = Math.floor(idx / cols)
    const cx = x + col * (cellW + gapX)
    const cy = y + row * (cellH + gapY)

    if (cy + cellH > y + h + 4) break

    ctx.fillStyle = theme.cardItemBg
    ctx.strokeStyle = theme.cardItemBorder
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.roundRect(cx, cy, cellW, cellH, radius)
    ctx.fill()
    ctx.stroke()

    const dotColor = meta?.dotColor ?? theme.accent
    const platformLabel = meta ? (isZh ? meta.zh : meta.en) : item.platform

    if (compact) {
      // Single-row compact layout for landscape badge
      ctx.fillStyle = dotColor
      ctx.beginPath()
      ctx.arc(cx + 16, cy + cellH / 2, 5, 0, Math.PI * 2)
      ctx.fill()

      ctx.font = `700 15px ${FONT_SANS}`
      ctx.fillStyle = theme.textMuted
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      const labelText = meta?.shortLabel ?? platformLabel
      ctx.fillText(labelText, cx + 28, cy + cellH / 2 + 0.5)
      const labelW = ctx.measureText(labelText).width

      ctx.font = `700 17px ${FONT_SANS}`
      ctx.fillStyle = theme.textPrimary
      const handleX = cx + 36 + labelW
      const availW = Math.max(40, cx + cellW - handleX - 12)
      ctx.fillText(fitText(ctx, item.handle, availW), handleX, cy + cellH / 2 + 0.5)
    } else {
      // Two-line spacious layout for portrait lockscreen card
      ctx.fillStyle = dotColor
      ctx.beginPath()
      ctx.arc(cx + 20, cy + 21, 5.5, 0, Math.PI * 2)
      ctx.fill()

      ctx.font = `700 17px ${FONT_SANS}`
      ctx.fillStyle = theme.textMuted
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.fillText(platformLabel, cx + 34, cy + 21)

      ctx.font = `800 22px ${FONT_SANS}`
      ctx.fillStyle = theme.textPrimary
      ctx.fillText(fitText(ctx, item.handle, cellW - 36), cx + 18, cy + 46)
    }
  }
  ctx.restore()
}

function drawQrQuietZoneCard(
  ctx: CanvasRenderingContext2D,
  qrImg: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  caption: string,
  isZh: boolean,
  compact: boolean,
) {
  ctx.save()
  // Pure white quiet-zone box for reliable scanning even on dark cards
  ctx.shadowColor = 'rgba(0, 0, 0, 0.22)'
  ctx.shadowBlur = 18
  ctx.shadowOffsetY = 6
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, compact ? 18 : 24)
  ctx.fill()
  ctx.shadowBlur = 0
  ctx.shadowOffsetY = 0

  ctx.strokeStyle = 'rgba(28, 25, 23, 0.1)'
  ctx.lineWidth = 1.5
  ctx.stroke()

  const pad = compact ? 12 : 18
  const captionSpace = compact ? 28 : 44
  const maxQrSize = Math.min(w - pad * 2, h - pad * 2 - captionSpace)
  const qrSize = Math.max(64, maxQrSize)
  const qx = x + (w - qrSize) / 2
  const qy = y + pad + Math.max(0, (h - pad * 2 - captionSpace - qrSize) / 2)

  // Draw QR keeping aspect ratio without cropping
  const iw = qrImg.naturalWidth
  const ih = qrImg.naturalHeight
  const scale = Math.min(qrSize / iw, qrSize / ih)
  const dw = iw * scale
  const dh = ih * scale
  ctx.drawImage(qrImg, qx + (qrSize - dw) / 2, qy + (qrSize - dh) / 2, dw, dh)

  // Caption text inside bottom of white card
  const cap = caption.trim() || (isZh ? '扫码加好友' : 'Scan QR')
  ctx.font = `700 ${compact ? 14 : 18}px ${FONT_SANS}`
  ctx.fillStyle = '#292524'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(fitText(ctx, cap, w - 20), x + w / 2, y + h - captionSpace / 2 - (compact ? 2 : 4))
  ctx.restore()
}

function drawBoundaryLegendDots(
  ctx: CanvasRenderingContext2D,
  rightX: number,
  cy: number,
  theme: CardThemeMeta,
  isZh: boolean,
  fontSize: number,
) {
  const entries: Array<{ color: string; label: string }> = [
    { color: '#10b981', label: isZh ? '欢迎' : 'OK' },
    { color: '#f59e0b', label: isZh ? '先问' : 'Ask' },
    { color: '#f43f5e', label: isZh ? '勿碰' : 'No' },
  ]
  ctx.save()
  ctx.font = `700 ${fontSize}px ${FONT_SANS}`
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'

  let totalW = 0
  const widths = entries.map((e) => 12 + 6 + ctx.measureText(e.label).width)
  for (let i = 0; i < widths.length; i++) {
    totalW += widths[i] + (i > 0 ? 16 : 0)
  }

  let curX = rightX - totalW
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i]
    ctx.fillStyle = e.color
    ctx.beginPath()
    ctx.arc(curX + 5, cy, 5, 0, Math.PI * 2)
    ctx.fill()

    ctx.fillStyle = theme.textMuted
    ctx.fillText(e.label, curX + 15, cy + 0.5)
    curX += widths[i] + 16
  }
  ctx.restore()
}

function renderPortraitLockscreen(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  profile: FurCardProfile,
  avatarImg: HTMLImageElement | null,
  qrImg: HTMLImageElement | null,
  theme: CardThemeMeta,
  isZh: boolean,
) {
  drawCanvasBackdrop(ctx, w, h, theme)
  drawBlurredHeroHeader(ctx, avatarImg, w, 400, theme)

  const padX = 64
  const contentW = w - padX * 2

  // Top Header Strip
  ctx.save()
  const badgeText = isZh ? 'FURCARD · 毛毛电子名片' : 'FURCARD · FURSUITER ID'
  ctx.font = `800 18px ${FONT_SANS}`
  const badgeW = ctx.measureText(badgeText).width + 38
  ctx.fillStyle = theme.isDark ? 'rgba(15, 14, 28, 0.56)' : 'rgba(255, 255, 255, 0.78)'
  ctx.strokeStyle = theme.surfaceBorder
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.roundRect(padX, 42, badgeW, 42, 21)
  ctx.fill()
  ctx.stroke()

  ctx.fillStyle = theme.accent
  ctx.beginPath()
  ctx.arc(padX + 18, 63, 5, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = theme.textPrimary
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(badgeText, padX + 31, 64)

  // Right Home Con Pill
  const homeCon = profile.homeCon.trim()
  if (homeCon) {
    const conLabel = `🎪 ${homeCon}`
    const conW = Math.min(360, ctx.measureText(conLabel).width + 34)
    const cx = w - padX - conW
    ctx.fillStyle = theme.isDark ? 'rgba(15, 14, 28, 0.56)' : 'rgba(255, 255, 255, 0.78)'
    ctx.strokeStyle = theme.surfaceBorder
    ctx.beginPath()
    ctx.roundRect(cx, 42, conW, 42, 21)
    ctx.fill()
    ctx.stroke()

    ctx.fillStyle = theme.textPrimary
    ctx.textAlign = 'center'
    ctx.fillText(fitText(ctx, conLabel, conW - 26), cx + conW / 2, 64)
  }
  ctx.restore()

  // Center Rounded-Square Fursuit Portrait
  const avSize = 304
  const avX = Math.round((w - avSize) / 2)
  const avY = 112
  const avRadius = 46

  ctx.save()
  ctx.shadowColor = theme.isDark ? 'rgba(0, 0, 0, 0.52)' : 'rgba(28, 25, 23, 0.18)'
  ctx.shadowBlur = 32
  ctx.shadowOffsetY = 12
  ctx.fillStyle = theme.bgStart
  ctx.beginPath()
  ctx.roundRect(avX - 6, avY - 6, avSize + 12, avSize + 12, avRadius + 4)
  ctx.fill()
  ctx.restore()

  if (avatarImg) {
    drawCoverImage(ctx, avatarImg, avX, avY, avSize, avSize, avRadius, 0.32)
  } else {
    drawMonogramAvatar(ctx, avX, avY, avSize, avSize, avRadius, profile, theme)
  }

  // Crisp glowing ring around portrait
  ctx.save()
  const ringGrad = ctx.createLinearGradient(avX, avY, avX + avSize, avY + avSize)
  ringGrad.addColorStop(0, theme.accent)
  ringGrad.addColorStop(1, theme.accentSecondary)
  ctx.strokeStyle = ringGrad
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.roundRect(avX - 3, avY - 3, avSize + 6, avSize + 6, avRadius + 2)
  ctx.stroke()
  ctx.restore()

  // Fursuiter Name
  const displayName = profile.name.trim() || (isZh ? '未命名毛毛' : 'Unnamed Fursuiter')
  ctx.save()
  ctx.font = `900 54px ${FONT_SANS}`
  ctx.fillStyle = theme.textPrimary
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  ctx.fillText(fitText(ctx, displayName, contentW), w / 2, 444)
  ctx.restore()

  // Species & Maker Pill Chips Row
  const metaChips: string[] = []
  if (profile.species.trim()) metaChips.push(`🐾 ${profile.species.trim()}`)
  if (profile.maker.trim()) {
    metaChips.push(
      isZh ? `🧵 装师 · ${profile.maker.trim()}` : `🧵 Maker · ${profile.maker.trim()}`,
    )
  }

  if (metaChips.length > 0) {
    ctx.save()
    ctx.font = `700 22px ${FONT_SANS}`
    const chipH = 44
    const chipGap = 14
    const chipWidths = metaChips.map((c) => Math.min(460, ctx.measureText(c).width + 38))
    const totalChipW = chipWidths.reduce((a, b) => a + b, 0) + chipGap * (metaChips.length - 1)
    let curX = (w - Math.min(totalChipW, contentW)) / 2
    const chipY = 516

    for (let i = 0; i < metaChips.length; i++) {
      const cw = chipWidths[i]
      if (curX + cw > w - padX + 4 && i > 0) break
      ctx.fillStyle = i === 0 ? theme.accentSoft : theme.surfaceBg
      ctx.strokeStyle = i === 0 ? theme.accent : theme.surfaceBorder
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.roundRect(curX, chipY, cw, chipH, chipH / 2)
      ctx.fill()
      ctx.stroke()

      ctx.fillStyle = theme.textPrimary
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(fitText(ctx, metaChips[i], cw - 28), curX + cw / 2, chipY + chipH / 2 + 1)
      curX += cw + chipGap
    }
    ctx.restore()
  }

  // Bio (up to 2 centered lines)
  const bio = profile.bio.trim()
  if (bio) {
    ctx.save()
    ctx.font = `500 23px ${FONT_SANS}`
    ctx.fillStyle = theme.textSecondary
    ctx.textAlign = 'center'
    ctx.textBaseline = 'top'
    const bioLines = wrapTextLines(ctx, bio, contentW - 40, 2)
    bioLines.forEach((line, idx) => {
      ctx.fillText(line, w / 2, 582 + idx * 34)
    })
    ctx.restore()
  }

  // Section 1: Interaction Boundaries Card
  const bCardX = padX
  const bCardY = 674
  const bCardW = contentW
  const bCardH = 310

  ctx.save()
  ctx.fillStyle = theme.surfaceBg
  ctx.strokeStyle = theme.surfaceBorder
  ctx.lineWidth = 1.8
  ctx.beginPath()
  ctx.roundRect(bCardX, bCardY, bCardW, bCardH, 28)
  ctx.fill()
  ctx.stroke()

  ctx.font = `800 22px ${FONT_SANS}`
  ctx.fillStyle = theme.textPrimary
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(
    isZh ? '互动边界 · INTERACTION BOUNDARIES' : 'INTERACTION BOUNDARIES',
    bCardX + 28,
    bCardY + 38,
  )
  drawBoundaryLegendDots(ctx, bCardX + bCardW - 28, bCardY + 38, theme, isZh, 17)
  ctx.restore()

  const boundaryItems = buildBoundaryRenderItems(profile, isZh)
  drawBoundaryPillsFlow(
    ctx,
    boundaryItems,
    bCardX + 28,
    bCardY + 74,
    bCardW - 56,
    46,
    21,
    12,
    12,
    4,
    theme,
    isZh ? '未勾选边界标签，可在右侧点击添加' : 'No interaction tags selected yet',
  )

  // Section 2: Social Handles + Optional QR Code
  const sRowY = 1010
  const sRowH = 404
  const qrGap = 24
  const qrBoxW = qrImg ? 286 : 0
  const sCardW = qrImg ? contentW - qrBoxW - qrGap : contentW

  ctx.save()
  ctx.fillStyle = theme.surfaceBg
  ctx.strokeStyle = theme.surfaceBorder
  ctx.lineWidth = 1.8
  ctx.beginPath()
  ctx.roundRect(padX, sRowY, sCardW, sRowH, 28)
  ctx.fill()
  ctx.stroke()

  ctx.font = `800 22px ${FONT_SANS}`
  ctx.fillStyle = theme.textPrimary
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(
    isZh ? '返图认领 · FIND ME' : 'FIND ME · PHOTO CREDITS',
    padX + 28,
    sRowY + 38,
  )
  ctx.restore()

  const activeSocials = getActiveSocialHandles(profile.socials)
  drawSocialGrid(
    ctx,
    activeSocials,
    padX + 28,
    sRowY + 72,
    sCardW - 56,
    sRowH - 94,
    2,
    theme,
    isZh,
    false,
  )

  if (qrImg) {
    drawQrQuietZoneCard(
      ctx,
      qrImg,
      padX + sCardW + qrGap,
      sRowY,
      qrBoxW,
      sRowH,
      profile.qrCaption,
      isZh,
      false,
    )
  }

  // Subtle FurKit Footer
  const footerY = 1446
  ctx.save()
  ctx.strokeStyle = theme.surfaceBorder
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(padX, footerY - 12)
  ctx.lineTo(w - padX, footerY - 12)
  ctx.stroke()

  drawPawMark(ctx, padX + 12, footerY + 18, 22, theme.accent)
  ctx.font = `800 19px ${FONT_SANS}`
  ctx.fillStyle = theme.textMuted
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText('FurKit · FurCard', padX + 34, footerY + 19)

  ctx.font = `600 18px ${FONT_SANS}`
  ctx.fillStyle = theme.textMuted
  ctx.textAlign = 'right'
  ctx.fillText(
    isZh ? '返图请艾特或私信 · 感谢毛摄辛苦出片' : 'Tag me in con photos · Thanks photographers!',
    w - padX,
    footerY + 19,
  )
  ctx.restore()
}

function renderLandscapeBadge(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  profile: FurCardProfile,
  avatarImg: HTMLImageElement | null,
  qrImg: HTMLImageElement | null,
  theme: CardThemeMeta,
  isZh: boolean,
) {
  drawCanvasBackdrop(ctx, w, h, theme)

  // Subtle PVC card inner perimeter frame
  ctx.save()
  ctx.strokeStyle = theme.surfaceBorder
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.roundRect(14, 14, w - 28, h - 28, 28)
  ctx.stroke()

  // Subtle top-center lanyard punch guide
  ctx.fillStyle = theme.isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(28, 25, 23, 0.08)'
  ctx.strokeStyle = theme.surfaceBorder
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.roundRect(w / 2 - 58, 22, 116, 16, 8)
  ctx.fill()
  ctx.stroke()
  ctx.restore()

  // Left Vertical Portrait Panel
  const photoX = 42
  const photoY = 52
  const photoW = 394
  const photoH = 646
  const photoR = 26

  ctx.save()
  ctx.shadowColor = theme.isDark ? 'rgba(0, 0, 0, 0.45)' : 'rgba(28, 25, 23, 0.16)'
  ctx.shadowBlur = 24
  ctx.shadowOffsetY = 8
  ctx.fillStyle = theme.bgEnd
  ctx.beginPath()
  ctx.roundRect(photoX, photoY, photoW, photoH, photoR)
  ctx.fill()
  ctx.restore()

  if (avatarImg) {
    drawCoverImage(ctx, avatarImg, photoX, photoY, photoW, photoH, photoR, 0.3)
  } else {
    drawMonogramAvatar(ctx, photoX, photoY, photoW, photoH, photoR, profile, theme)
  }

  // Bottom scrim inside photo panel for homeCon + badge stamp
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(photoX, photoY, photoW, photoH, photoR)
  ctx.clip()

  const scrim = ctx.createLinearGradient(0, photoY + photoH - 160, 0, photoY + photoH)
  scrim.addColorStop(0, 'rgba(0, 0, 0, 0)')
  scrim.addColorStop(1, 'rgba(9, 9, 18, 0.78)')
  ctx.fillStyle = scrim
  ctx.fillRect(photoX, photoY + photoH - 160, photoW, 160)

  ctx.font = `800 15px ${FONT_SANS}`
  ctx.fillStyle = 'rgba(255, 255, 255, 0.8)'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'bottom'
  ctx.fillText('FURSUIT CON BADGE', photoX + 22, photoY + photoH - 44)

  if (profile.homeCon.trim()) {
    ctx.font = `700 20px ${FONT_SANS}`
    ctx.fillStyle = '#ffffff'
    ctx.fillText(
      fitText(ctx, `🎪 ${profile.homeCon.trim()}`, photoW - 44),
      photoX + 22,
      photoY + photoH - 18,
    )
  }
  ctx.restore()

  // Crisp accent border around photo panel
  ctx.save()
  const borderGrad = ctx.createLinearGradient(photoX, photoY, photoX + photoW, photoY + photoH)
  borderGrad.addColorStop(0, theme.accent)
  borderGrad.addColorStop(1, theme.accentSecondary)
  ctx.strokeStyle = borderGrad
  ctx.lineWidth = 3.5
  ctx.beginPath()
  ctx.roundRect(photoX, photoY, photoW, photoH, photoR)
  ctx.stroke()
  ctx.restore()

  // Right Content Column
  const rightX = 468
  const rightW = w - rightX - 42

  // Top label + Species badge
  ctx.save()
  ctx.font = `800 16px ${FONT_SANS}`
  ctx.fillStyle = theme.accent
  ctx.textAlign = 'left'
  ctx.textBaseline = 'top'
  ctx.fillText(isZh ? 'FURCARD · 兽聚电子挂牌' : 'FURCARD · CON BADGE', rightX, 56)

  // Bold Name
  const displayName = profile.name.trim() || (isZh ? '未命名毛毛' : 'Unnamed Fursuiter')
  ctx.font = `900 48px ${FONT_SANS}`
  ctx.fillStyle = theme.textPrimary
  ctx.fillText(fitText(ctx, displayName, rightW), rightX, 86)

  // Species & Maker inline chips
  const chips: string[] = []
  if (profile.species.trim()) chips.push(`🐾 ${profile.species.trim()}`)
  if (profile.maker.trim()) {
    chips.push(isZh ? `🧵 ${profile.maker.trim()}` : `🧵 ${profile.maker.trim()}`)
  }

  let chipCursorX = rightX
  const chipY = 148
  const chipH = 36
  ctx.font = `700 18px ${FONT_SANS}`
  for (let i = 0; i < chips.length; i++) {
    const cw = Math.min(rightW * 0.55, ctx.measureText(chips[i]).width + 30)
    if (chipCursorX + cw > rightX + rightW + 2 && i > 0) break
    ctx.fillStyle = i === 0 ? theme.accentSoft : theme.surfaceBg
    ctx.strokeStyle = i === 0 ? theme.accent : theme.surfaceBorder
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.roundRect(chipCursorX, chipY, cw, chipH, chipH / 2)
    ctx.fill()
    ctx.stroke()

    ctx.fillStyle = theme.textPrimary
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(fitText(ctx, chips[i], cw - 22), chipCursorX + cw / 2, chipY + chipH / 2 + 0.5)
    chipCursorX += cw + 10
  }

  // Optional 1-line Bio
  if (profile.bio.trim()) {
    ctx.font = `500 18px ${FONT_SANS}`
    ctx.fillStyle = theme.textSecondary
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.fillText(fitText(ctx, profile.bio.trim(), rightW), rightX, 198)
  }
  ctx.restore()

  // Interaction Boundaries Box
  const bY = 238
  const bH = 212
  ctx.save()
  ctx.fillStyle = theme.surfaceBg
  ctx.strokeStyle = theme.surfaceBorder
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.roundRect(rightX, bY, rightW, bH, 20)
  ctx.fill()
  ctx.stroke()

  ctx.font = `800 17px ${FONT_SANS}`
  ctx.fillStyle = theme.textPrimary
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(isZh ? '互动边界 · BOUNDARIES' : 'INTERACTION BOUNDARIES', rightX + 20, bY + 28)
  drawBoundaryLegendDots(ctx, rightX + rightW - 20, bY + 28, theme, isZh, 14)
  ctx.restore()

  const boundaryItems = buildBoundaryRenderItems(profile, isZh)
  drawBoundaryPillsFlow(
    ctx,
    boundaryItems,
    rightX + 20,
    bY + 54,
    rightW - 40,
    38,
    17,
    9,
    9,
    3,
    theme,
    isZh ? '未勾选互动边界标签' : 'No boundary tags selected',
  )

  // Bottom Row: Social Handles + Optional QR Code
  const sY = 466
  const sH = 198
  const qrGap = 18
  const qrBoxW = qrImg ? 186 : 0
  const sW = qrImg ? rightW - qrBoxW - qrGap : rightW

  ctx.save()
  ctx.fillStyle = theme.surfaceBg
  ctx.strokeStyle = theme.surfaceBorder
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.roundRect(rightX, sY, sW, sH, 20)
  ctx.fill()
  ctx.stroke()

  ctx.font = `800 16px ${FONT_SANS}`
  ctx.fillStyle = theme.textPrimary
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(isZh ? '返图认领 · FIND ME' : 'FIND ME · CREDITS', rightX + 18, sY + 26)
  ctx.restore()

  const activeSocials = getActiveSocialHandles(profile.socials)
  drawSocialGrid(
    ctx,
    activeSocials,
    rightX + 18,
    sY + 46,
    sW - 36,
    sH - 56,
    2,
    theme,
    isZh,
    true,
  )

  if (qrImg) {
    drawQrQuietZoneCard(
      ctx,
      qrImg,
      rightX + sW + qrGap,
      sY,
      qrBoxW,
      sH,
      profile.qrCaption,
      isZh,
      true,
    )
  }

  // Subtle Footer
  const fY = 686
  ctx.save()
  drawPawMark(ctx, rightX + 10, fY, 17, theme.accent)
  ctx.font = `700 15px ${FONT_SANS}`
  ctx.fillStyle = theme.textMuted
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText('FurKit · FurCard', rightX + 28, fY + 0.5)

  ctx.textAlign = 'right'
  ctx.fillText(
    isZh ? '返图请艾特我 · 感谢毛摄出片' : 'Tag me in con photos · Thanks!',
    rightX + rightW,
    fY + 0.5,
  )
  ctx.restore()
}

export async function renderFurCardCanvas(
  profile: FurCardProfile,
  avatarSrc: string | null,
  qrSrc: string | null,
  isZh = true,
): Promise<HTMLCanvasElement> {
  const dims = LAYOUT_DIMENSIONS[profile.layout]
  const theme = CARD_THEMES[profile.theme] ?? CARD_THEMES['neon-night']

  const [avatarImg, qrImg] = await Promise.all([loadImageSafe(avatarSrc), loadImageSafe(qrSrc)])

  const canvas = document.createElement('canvas')
  canvas.width = dims.width
  canvas.height = dims.height
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable')
  }

  if (profile.layout === 'portrait-lockscreen') {
    renderPortraitLockscreen(ctx, dims.width, dims.height, profile, avatarImg, qrImg, theme, isZh)
  } else {
    renderLandscapeBadge(ctx, dims.width, dims.height, profile, avatarImg, qrImg, theme, isZh)
  }

  return canvas
}

export function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('Failed to encode FurCard PNG'))
    }, 'image/png')
  })
}
