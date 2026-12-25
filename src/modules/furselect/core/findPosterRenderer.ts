import type { FindPosterOptions, FursuiterGroup, PhotoItem } from '../types'
import { resolveGroupCoverPhoto } from './grouping'

export interface FindPosterItem {
  badge: string
  group: FursuiterGroup
  coverPhoto: PhotoItem
  photoCount: number
}

export interface RenderedFindPoster {
  blob: Blob
  dataUrl: string
  width: number
  height: number
  items: FindPosterItem[]
  filename: string
}

const POSTER_THEMES = {
  darkroom: {
    bg: '#141417',
    cardBg: '#222227',
    cardBorder: '#35353d',
    title: '#ffffff',
    subtitle: '#a1a1aa',
    pillBg: '#27272a',
    pillText: '#fbbf24',
    meta: '#d4d4d8',
    note: '#a1a1aa',
    badgeBg: '#f59e0b',
    badgeText: '#18181b',
  },
  'warm-paper': {
    bg: '#f7f3eb',
    cardBg: '#ffffff',
    cardBorder: '#e7dfd1',
    title: '#1c1917',
    subtitle: '#78716c',
    pillBg: '#fef3c7',
    pillText: '#92400e',
    meta: '#292524',
    note: '#78716c',
    badgeBg: '#d97706',
    badgeText: '#ffffff',
  },
  'pure-white': {
    bg: '#ffffff',
    cardBg: '#f8fafc',
    cardBorder: '#e2e8f0',
    title: '#0f172a',
    subtitle: '#64748b',
    pillBg: '#f1f5f9',
    pillText: '#334155',
    meta: '#1e293b',
    note: '#64748b',
    badgeBg: '#0f172a',
    badgeText: '#ffffff',
  },
} as const

/**
 * Convert 0-based index into Excel-style uppercase badge letters (A..Z, AA..AZ).
 */
export function indexToBadgeLetter(idx: number): string {
  let n = idx
  let out = ''
  do {
    out = String.fromCharCode(65 + (n % 26)) + out
    n = Math.floor(n / 26) - 1
  } while (n >= 0)
  return out
}

export function formatFindBadge(idx: number, style: 'letters' | 'numbers'): string {
  if (style === 'numbers') {
    return String(idx + 1).padStart(2, '0')
  }
  return indexToBadgeLetter(idx)
}

/**
 * Build the ordered list of unfound / selected fursuiter groups that have a cover photo.
 */
export function collectFindPosterItems(
  groups: FursuiterGroup[],
  photos: PhotoItem[],
  badgeStyle: 'letters' | 'numbers' = 'letters',
): FindPosterItem[] {
  const items: FindPosterItem[] = []
  for (const group of groups) {
    const cover = resolveGroupCoverPhoto(group, photos)
    if (!cover) continue
    const photoCount = photos.filter((p) => p.groupIds.includes(group.id)).length
    items.push({
      badge: formatFindBadge(items.length, badgeStyle),
      group,
      coverPhoto: cover,
      photoCount,
    })
  }
  return items
}

export type FindPostPlatform = 'xhs-weibo' | 'qq-group' | 'bilibili' | 'en-global'

/**
 * Generate ready-to-post "Looking for Fursuiter (捞毛寻人)" social media captions.
 */
export function buildFindPostCaption(
  items: FindPosterItem[],
  options: {
    eventName: string
    photographerHandle: string
    contactHint: string
    platform: FindPostPlatform
  },
): string {
  const event = options.eventName.trim() || '兽聚'
  const photographer = options.photographerHandle.trim()
  const contact = options.contactHint.trim() || '评论区艾特或带编号私信我'

  if (options.platform === 'en-global') {
    const lines: string[] = [
      `🐾 ${event} Fursuit Photo Delivery — Help me find these fursuiters!`,
      `If you know anyone pictured below, please tag them or DM me with the letter/number badge to claim full-res photos!`,
      '',
    ]
    for (const item of items) {
      const note = item.group.notes.trim() ? ` — ${item.group.notes.trim()}` : ''
      lines.push(`[${item.badge}] ${item.photoCount} photo(s)${note}`)
    }
    if (photographer) {
      lines.push('', `📸 Photo: ${photographer}`)
    }
    lines.push('', '#Fursuit #Furry #FursuitPhotography #FurCon')
    return lines.join('\n')
  }

  if (options.platform === 'qq-group') {
    const lines: string[] = [
      `【${event} 返图捞毛】一共还有 ${items.length} 位毛毛没找到账号～`,
      `认识图里毛毛的老师麻烦群里喊一下，或者带编号加我/私信领高清返图（${contact}）！`,
      '',
    ]
    for (const item of items) {
      const note = item.group.notes.trim() ? `（${item.group.notes.trim()}）` : ''
      lines.push(`• ${item.badge} 号毛毛：拍了 ${item.photoCount} 张${note}`)
    }
    if (photographer) {
      lines.push('', `📸 摄影：${photographer}`)
    }
    return lines.join('\n')
  }

  if (options.platform === 'bilibili') {
    const lines: string[] = [
      `🐾 ${event} 返图捞毛贴！还有 ${items.length} 位可爱的毛毛没找到联系方式～`,
      `如果你就是图里的毛毛，或者认出是哪位老师，欢迎在评论区艾特或带编号私信领取无水印高清返图！（${contact}）`,
      '',
    ]
    for (const item of items) {
      const note = item.group.notes.trim() ? `｜${item.group.notes.trim()}` : ''
      lines.push(`【${item.badge}】共 ${item.photoCount} 张${note}`)
    }
    if (photographer) {
      lines.push('', `摄影：${photographer}`)
    }
    lines.push('', `#furry #兽装 #兽聚返图 #捞毛 #${event.replace(/\s+/g, '')}`)
    return lines.join('\n')
  }

  // Default: xhs-weibo
  const lines: string[] = [
    `🐾 ${event} 返图捞毛！！请问有认识图里毛毛的吗？`,
    `照片都已经整理好啦，${contact}领取高清返图！路过帮忙扩扩万分感谢🙏`,
    '',
  ]
  for (const item of items) {
    const note = item.group.notes.trim() ? ` · ${item.group.notes.trim()}` : ''
    lines.push(`🔸 编号 ${item.badge}（共 ${item.photoCount} 张${note}）`)
  }
  if (photographer) {
    lines.push('', `📸 摄影：${photographer}`)
  }
  lines.push(
    '',
    `#furry #兽装 #兽聚捞毛 #兽聚返图 #福瑞 #${event.replace(/\s+/g, '')}`,
  )
  return lines.join('\n')
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`图片加载失败: ${src}`))
    img.src = src
  })
}

function roundedRect(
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

/**
 * Render a crisp, social-media-ready "Find This Fursuiter" collage poster locally on Canvas.
 */
export async function renderFindFursuiterPoster(
  groups: FursuiterGroup[],
  photos: PhotoItem[],
  options: FindPosterOptions,
): Promise<RenderedFindPoster | null> {
  const items = collectFindPosterItems(groups, photos, options.badgeStyle)
  if (items.length === 0) return null

  const theme = POSTER_THEMES[options.theme] ?? POSTER_THEMES.darkroom
  const cols = Math.max(1, Math.min(4, Math.min(options.columns, items.length)))
  const rows = Math.ceil(items.length / cols)

  const cellW = cols <= 2 ? 520 : cols === 3 ? 420 : 340
  const imgH = Math.round(cellW * 0.92)
  const footerH = options.showNotes ? 58 : 42
  const cellH = imgH + footerH
  const gap = 22
  const pad = 38
  const headerH = 128
  const bottomH = 44

  const canvasW = pad * 2 + cols * cellW + (cols - 1) * gap
  const canvasH = Math.round(
    pad + headerH + rows * cellH + (rows - 1) * gap + bottomH + pad * 0.5,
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
  ctx.fillStyle = theme.title
  ctx.font = `800 32px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(options.title.trim() || '🐾 兽聚返图捞毛寻人', pad, pad + 26)

  ctx.fillStyle = theme.subtitle
  ctx.font = `500 17px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`
  ctx.fillText(
    options.subtitle.trim() || '认识图里毛毛欢迎评论区艾特，或带编号私信领取高清返图！',
    pad,
    pad + 64,
  )

  // Contact pill
  const pillParts = [
    options.photographerHandle.trim() ? `摄影：${options.photographerHandle.trim()}` : '',
    options.contactHint.trim(),
    `待寻 ${items.length} 位毛毛`,
  ].filter(Boolean)

  if (pillParts.length > 0) {
    const pillText = pillParts.join('  ·  ')
    ctx.font = `600 15px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`
    const pillW = Math.min(canvasW - pad * 2, ctx.measureText(pillText).width + 28)
    const pillH = 32
    roundedRect(ctx, pad, pad + 86, pillW, pillH, 16)
    ctx.fillStyle = theme.pillBg
    ctx.fill()
    ctx.fillStyle = theme.pillText
    ctx.fillText(pillText, pad + 14, pad + 102)
  }

  // Draw each unfound fursuiter card
  for (let i = 0; i < items.length; i++) {
    const item = items[i]
    const col = i % cols
    const row = Math.floor(i / cols)
    const cx = pad + col * (cellW + gap)
    const cy = pad + headerH + row * (cellH + gap)

    // Card shell
    roundedRect(ctx, cx, cy, cellW, cellH, 16)
    ctx.fillStyle = theme.cardBg
    ctx.fill()
    ctx.lineWidth = 1.5
    ctx.strokeStyle = theme.cardBorder
    ctx.stroke()

    const imgPad = 10
    const fx = cx + imgPad
    const fy = cy + imgPad
    const fw = cellW - imgPad * 2
    const fh = imgH - imgPad

    ctx.save()
    roundedRect(ctx, fx, fy, fw, fh, 12)
    ctx.clip()

    ctx.fillStyle = options.theme === 'darkroom' ? '#0d0d10' : '#ece8df'
    ctx.fillRect(fx, fy, fw, fh)

    const src = item.coverPhoto.previewUrl || item.coverPhoto.demoUrl
    if (src) {
      try {
        const img = await loadImage(src)
        // Contain full fursuit so ears, horns, paws, and tails stay completely recognizable!
        const scale = Math.min(fw / img.naturalWidth, fh / img.naturalHeight)
        const dw = img.naturalWidth * scale
        const dh = img.naturalHeight * scale
        const dx = fx + (fw - dw) / 2
        const dy = fy + (fh - dh) / 2
        ctx.drawImage(img, dx, dy, dw, dh)

        // Optional subtle watermark
        const wm = options.watermarkText.trim()
        if (wm) {
          ctx.save()
          ctx.translate(dx + dw / 2, dy + dh / 2)
          ctx.rotate(-Math.PI / 6)
          ctx.font = `700 ${Math.max(15, Math.round(Math.min(dw, dh) * 0.08))}px "PingFang SC", system-ui, sans-serif`
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillStyle = 'rgba(0,0,0,0.28)'
          ctx.fillText(wm, 2, 2)
          ctx.fillStyle = 'rgba(255,255,255,0.38)'
          ctx.fillText(wm, 0, 0)
          ctx.restore()
        }
      } catch {
        ctx.fillStyle = theme.subtitle
        ctx.font = '600 16px system-ui, sans-serif'
        ctx.textAlign = 'center'
        ctx.fillText('预览暂不可用', fx + fw / 2, fy + fh / 2)
      }
    }

    // Big bold letter/number badge
    const badgeSize = 44
    const bx = fx + 12
    const by = fy + 12
    ctx.shadowColor = 'rgba(0,0,0,0.35)'
    ctx.shadowBlur = 10
    ctx.shadowOffsetY = 3
    roundedRect(ctx, bx, by, Math.max(badgeSize, item.badge.length * 22 + 24), badgeSize, 12)
    ctx.fillStyle = theme.badgeBg
    ctx.fill()
    ctx.shadowColor = 'transparent'
    ctx.lineWidth = 2
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'
    ctx.stroke()

    ctx.fillStyle = theme.badgeText
    ctx.font = `900 24px ui-monospace, Menlo, monospace`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(
      item.badge,
      bx + Math.max(badgeSize, item.badge.length * 22 + 24) / 2,
      by + badgeSize / 2 + 1,
    )
    ctx.restore()

    // Footer metadata
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    const countLabel = options.showPhotoCount ? `共 ${item.photoCount} 张原图待领` : ''
    const titleLine = `编号 ${item.badge}${countLabel ? ` · ${countLabel}` : ''}`
    ctx.fillStyle = theme.meta
    ctx.font = `700 16px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`
    ctx.fillText(titleLine, cx + 14, cy + imgH + (options.showNotes ? 20 : 21))

    if (options.showNotes) {
      const noteText = item.group.notes.trim() || item.group.name
      ctx.fillStyle = theme.note
      ctx.font = `500 13px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`
      ctx.fillText(noteText.slice(0, 28), cx + 14, cy + imgH + 42)
    }
  }

  // Brand footer
  ctx.fillStyle = theme.subtitle
  ctx.font = `500 13px "PingFang SC", system-ui, sans-serif`
  ctx.textAlign = 'right'
  ctx.textBaseline = 'middle'
  ctx.fillText(
    'Generated locally by FurKit · 毛选片 FurSelect 捞毛助手',
    canvasW - pad,
    canvasH - pad * 0.5 - 8,
  )

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('导出捞毛拼图失败'))),
      'image/jpeg',
      Math.max(0.5, Math.min(0.96, options.jpegQuality)),
    )
  })

  const safeTitle = (options.title.trim() || 'FurSelect_捞毛').replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 32)
  return {
    blob,
    dataUrl: URL.createObjectURL(blob),
    width: canvasW,
    height: canvasH,
    items,
    filename: `${safeTitle}_${items.length}位毛毛.jpg`,
  }
}
