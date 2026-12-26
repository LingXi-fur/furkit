import {
  CATEGORY_PRESETS,
  maskClientName,
  stageProgressPercent,
  summarizeQueueFinance,
  type CommissionOrder,
  type StudioProfile,
} from './commLogic'

/**
 * Render a crisp 1080px-wide Queue Progress Public Poster PNG for QQ Zone / Weibo / Xiaohongshu.
 */
export function renderCommQueuePoster(
  profile: StudioProfile,
  orders: CommissionOrder[],
  isZh = true,
): HTMLCanvasElement {
  const visibleOrders = profile.includeDeliveredInPoster
    ? orders
    : orders.filter((o) => o.stage !== 'delivered')

  const width = 1080
  const padX = 56
  const headerH = 236
  const statsH = 112
  const rowH = 124
  const rowGap = 16
  const footerH = 92
  const listAreaH =
    visibleOrders.length > 0
      ? visibleOrders.length * rowH + (visibleOrders.length - 1) * rowGap
      : 160
  const height = headerH + statsH + 40 + listAreaH + footerH

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D context unavailable')

  // Background
  ctx.fillStyle = '#FAF8F4'
  ctx.fillRect(0, 0, width, height)

  // Header Dark Hero Card
  ctx.fillStyle = '#18181B'
  ctx.fillRect(0, 0, width, headerH)

  // Warm accent glow circle
  const grad = ctx.createRadialGradient(width - 140, 40, 10, width - 140, 40, 280)
  grad.addColorStop(0, 'rgba(245, 158, 11, 0.28)')
  grad.addColorStop(1, 'rgba(245, 158, 11, 0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, width, headerH)

  // Status Pill
  const statusMap = {
    open: { bg: '#10B981', text: isZh ? '● 开放接单中' : '● OPEN FOR SLOTS' },
    waitlist: { bg: '#F59E0B', text: isZh ? '● 仅接排期/候补' : '● WAITLIST ONLY' },
    closed: { bg: '#EF4444', text: isZh ? '● 暂时截单闭关' : '● CLOSED' },
  }
  const st = statusMap[profile.openStatus]
  ctx.font = '700 22px system-ui, -apple-system, "PingFang SC", sans-serif'
  const pillW = Math.max(180, ctx.measureText(st.text).width + 44)
  ctx.fillStyle = st.bg
  ctx.beginPath()
  ctx.roundRect(padX, 44, pillW, 40, 20)
  ctx.fill()
  ctx.fillStyle = '#FFFFFF'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(st.text, padX + pillW / 2, 65)

  // Update date top-right
  const now = new Date()
  const dateStr = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`
  ctx.textAlign = 'right'
  ctx.fillStyle = '#A1A1AA'
  ctx.font = '600 20px ui-monospace, SFMono-Regular, Menlo, monospace'
  ctx.fillText(`${isZh ? '更新于' : 'UPDATED'} ${dateStr}`, width - padX, 64)

  // Studio Title
  ctx.textAlign = 'left'
  ctx.fillStyle = '#FFFFFF'
  ctx.font = '800 44px system-ui, -apple-system, "PingFang SC", sans-serif'
  ctx.fillText(
    profile.creatorName.trim() || (isZh ? '排单进度公示板' : 'Commission Queue'),
    padX,
    132,
    width - padX * 2,
  )

  // Contact / Notice subtitle
  ctx.fillStyle = '#D4D4D8'
  ctx.font = '500 22px system-ui, -apple-system, "PingFang SC", sans-serif'
  const sub = [profile.contactHint.trim(), profile.notice.trim()].filter(Boolean).join('  ·  ')
  ctx.fillText(sub, padX, 184, width - padX * 2)

  // Summary Stats Cards
  const summary = summarizeQueueFinance(orders)
  const statBoxes = [
    { label: isZh ? '排队中' : 'Queued', count: summary.queuedCount, accent: '#64748B' },
    { label: isZh ? '草稿/初选' : 'Drafting', count: summary.sketchingCount, accent: '#0284C7' },
    { label: isZh ? '精修/细化' : 'Polishing', count: summary.polishingCount, accent: '#D97706' },
    { label: isZh ? '累计交付' : 'Delivered', count: summary.deliveredCount, accent: '#059669' },
  ]
  const boxGap = 16
  const boxW = (width - padX * 2 - boxGap * 3) / 4
  const statsY = headerH + 24

  statBoxes.forEach((box, idx) => {
    const bx = padX + idx * (boxW + boxGap)
    ctx.fillStyle = '#FFFFFF'
    ctx.strokeStyle = '#E7E5E4'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.roundRect(bx, statsY, boxW, 88, 18)
    ctx.fill()
    ctx.stroke()

    ctx.textAlign = 'left'
    ctx.fillStyle = '#78716C'
    ctx.font = '700 18px system-ui, -apple-system, "PingFang SC", sans-serif'
    ctx.fillText(box.label, bx + 20, statsY + 30)

    ctx.fillStyle = box.accent
    ctx.font = '800 32px ui-monospace, SFMono-Regular, Menlo, monospace'
    ctx.fillText(String(box.count), bx + 20, statsY + 64)
  })

  // Order List
  const listStartY = statsY + statsH + 16
  if (visibleOrders.length === 0) {
    ctx.fillStyle = '#FFFFFF'
    ctx.strokeStyle = '#E7E5E4'
    ctx.beginPath()
    ctx.roundRect(padX, listStartY, width - padX * 2, 140, 20)
    ctx.fill()
    ctx.stroke()

    ctx.textAlign = 'center'
    ctx.fillStyle = '#78716C'
    ctx.font = '700 24px system-ui, -apple-system, "PingFang SC", sans-serif'
    ctx.fillText(
      isZh ? '🎉 当前档期空闲，欢迎带兽设/约拍需求私信滴滴！' : '🎉 Queue is currently open — DM to claim a slot!',
      width / 2,
      listStartY + 72,
    )
  } else {
    visibleOrders.forEach((order, idx) => {
      const y = listStartY + idx * (rowH + rowGap)
      ctx.fillStyle = '#FFFFFF'
      ctx.strokeStyle = '#E7E5E4'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.roundRect(padX, y, width - padX * 2, rowH, 20)
      ctx.fill()
      ctx.stroke()

      // Left Slot Number Badge
      const slotNo = `#${String(idx + 1).padStart(2, '0')}`
      ctx.fillStyle = order.stage === 'delivered' ? '#ECFDF5' : '#FEF3C7'
      ctx.beginPath()
      ctx.roundRect(padX + 20, y + 22, 74, 44, 12)
      ctx.fill()

      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = order.stage === 'delivered' ? '#047857' : '#B45309'
      ctx.font = '800 22px ui-monospace, SFMono-Regular, Menlo, monospace'
      ctx.fillText(slotNo, padX + 57, y + 45)

      // Client Name + Project Title
      const displayName = profile.maskClientNames
        ? maskClientName(order.clientName)
        : order.clientName
      const preset = CATEGORY_PRESETS[order.category]
      const catLabel = isZh ? preset.zh : preset.en

      ctx.textAlign = 'left'
      ctx.fillStyle = '#1C1917'
      ctx.font = '800 24px system-ui, -apple-system, "PingFang SC", sans-serif'
      ctx.fillText(displayName, padX + 112, y + 36, 460)

      ctx.fillStyle = '#57534E'
      ctx.font = '600 19px system-ui, -apple-system, "PingFang SC", sans-serif'
      const subtitle = `${catLabel}${order.title ? ` · ${order.title}` : ''}`
      ctx.fillText(subtitle, padX + 112, y + 66, 560)

      // Right Stage Pill + Due Date
      const stageIdx =
        order.stage === 'queued'
          ? 0
          : order.stage === 'sketching'
            ? 1
            : order.stage === 'polishing'
              ? 2
              : 3
      const stageLabel = isZh
        ? preset.stageLabelsZh[stageIdx]
        : ['Queued', 'Drafting', 'Polishing', 'Delivered'][stageIdx]

      const stageColors = {
        queued: { bg: '#F1F5F9', fg: '#475569', bar: '#94A3B8' },
        sketching: { bg: '#E0F2FE', fg: '#0369A1', bar: '#0EA5E9' },
        polishing: { bg: '#FEF3C7', fg: '#B45309', bar: '#F59E0B' },
        delivered: { bg: '#D1FAE5', fg: '#047857', bar: '#10B981' },
      }[order.stage]

      ctx.font = '700 18px system-ui, -apple-system, "PingFang SC", sans-serif'
      const badgeW = Math.max(120, ctx.measureText(stageLabel).width + 32)
      const badgeX = width - padX - 24 - badgeW
      ctx.fillStyle = stageColors.bg
      ctx.beginPath()
      ctx.roundRect(badgeX, y + 20, badgeW, 34, 17)
      ctx.fill()
      ctx.textAlign = 'center'
      ctx.fillStyle = stageColors.fg
      ctx.fillText(stageLabel, badgeX + badgeW / 2, y + 38)

      if (order.dueDate) {
        ctx.textAlign = 'right'
        ctx.fillStyle = '#78716C'
        ctx.font = '600 16px ui-monospace, SFMono-Regular, Menlo, monospace'
        ctx.fillText(`ETA ${order.dueDate}`, width - padX - 26, y + 72)
      }

      // Bottom Progress Bar
      const pct = stageProgressPercent(order.stage)
      const barX = padX + 20
      const barY = y + rowH - 22
      const barW = width - padX * 2 - 40
      ctx.fillStyle = '#F5F5F4'
      ctx.beginPath()
      ctx.roundRect(barX, barY, barW, 10, 5)
      ctx.fill()

      ctx.fillStyle = stageColors.bar
      ctx.beginPath()
      ctx.roundRect(barX, barY, Math.round((barW * pct) / 100), 10, 5)
      ctx.fill()
    })
  }

  // Footer
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#A8A29E'
  ctx.font = '600 18px system-ui, -apple-system, "PingFang SC", sans-serif'
  ctx.fillText(
    isZh
      ? '🐾 由 FurKit · 毛毛工具箱本地生成 · 隐私打码保护'
      : '🐾 Generated locally by FurKit · Privacy-safe queue board',
    width / 2,
    height - 44,
  )

  return canvas
}
