import {
  CON_DAY_META,
  CON_DAYS,
  SLOT_TYPE_META,
  sortScheduleItems,
  type ConDay,
  type ConEventProfile,
  type ConScheduleItem,
  type ConSlotType,
} from './conLogic'

const FONT_SANS = 'system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif'
const FONT_MONO = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace'

/**
 * Render a crisp 1080px-wide Furry Con Schedule Poster PNG grouped by D1 / D2 / D3
 * with color-coded timeline pills and glowing green open-for-shoot badges.
 */
export function renderConSchedulePoster(
  profile: ConEventProfile,
  items: ConScheduleItem[],
  isZh = true,
): HTMLCanvasElement {
  const sorted = sortScheduleItems(items)
  const dayGroups: Array<{ day: ConDay; items: ConScheduleItem[] }> = CON_DAYS.map((day) => ({
    day,
    items: sorted.filter((item) => item.day === day),
  })).filter((g) => g.items.length > 0)

  const openSlotsCount = sorted.filter((item) => item.openForShoot).length

  const width = 1080
  const padX = 56
  const contentW = width - padX * 2
  const headerH = 278
  const legendTopGap = 22
  const legendH = 50
  const dayHeaderH = 50
  const dayHeaderGap = 14
  const daySectionGap = 28
  const rowH = 118
  const rowGap = 14
  const footerH = 92

  let bodyH = 0
  if (dayGroups.length === 0) {
    bodyH = 180
  } else {
    dayGroups.forEach((group, idx) => {
      if (idx > 0) bodyH += daySectionGap
      bodyH += dayHeaderH + dayHeaderGap
      bodyH += group.items.length * rowH + Math.max(0, group.items.length - 1) * rowGap
    })
  }

  const bodyStartY = headerH + legendTopGap + legendH + 24
  const height = bodyStartY + bodyH + footerH

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D context unavailable')

  // Warm stone background
  ctx.fillStyle = '#FAF8F4'
  ctx.fillRect(0, 0, width, height)

  // Header dark hero card
  ctx.fillStyle = '#18181B'
  ctx.fillRect(0, 0, width, headerH)

  // Warm amber & subtle emerald radial accents
  const amberGlow = ctx.createRadialGradient(width - 130, 48, 12, width - 130, 48, 320)
  amberGlow.addColorStop(0, 'rgba(245, 158, 11, 0.30)')
  amberGlow.addColorStop(1, 'rgba(245, 158, 11, 0)')
  ctx.fillStyle = amberGlow
  ctx.fillRect(0, 0, width, headerH)

  const emeraldGlow = ctx.createRadialGradient(140, headerH - 20, 8, 140, headerH - 20, 260)
  emeraldGlow.addColorStop(0, 'rgba(16, 185, 129, 0.16)')
  emeraldGlow.addColorStop(1, 'rgba(16, 185, 129, 0)')
  ctx.fillStyle = emeraldGlow
  ctx.fillRect(0, 0, width, headerH)

  // Top-left date & city pill
  const cityDateText =
    [profile.city.trim(), profile.dateRange.trim()].filter(Boolean).join(' · ') ||
    (isZh ? '2026 兽聚行程' : '2026 Furry Con')
  const topPillText = `🗓️ ${cityDateText}`
  ctx.font = `700 20px ${FONT_SANS}`
  const topPillW = Math.min(540, Math.max(180, ctx.measureText(topPillText).width + 38))
  ctx.fillStyle = 'rgba(245, 158, 11, 0.18)'
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.roundRect(padX, 38, topPillW, 38, 19)
  ctx.fill()
  ctx.stroke()

  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#FCD34D'
  ctx.fillText(topPillText, padX + 19, 58, topPillW - 32)

  // Top-right glowing open-slot summary badge
  if (profile.showOpenSlotsBadge && openSlotsCount > 0) {
    const openBadgeText = isZh
      ? `✨ ${openSlotsCount} 个可约拍/可抓空档`
      : `✨ ${openSlotsCount} Open Shoot/Meet Slots`
    ctx.font = `800 19px ${FONT_SANS}`
    const badgeW = Math.min(360, Math.max(200, ctx.measureText(openBadgeText).width + 36))
    const badgeX = width - padX - badgeW

    ctx.save()
    ctx.shadowColor = 'rgba(16, 185, 129, 0.55)'
    ctx.shadowBlur = 18
    ctx.shadowOffsetY = 2
    const badgeGrad = ctx.createLinearGradient(badgeX, 38, badgeX + badgeW, 76)
    badgeGrad.addColorStop(0, '#10B981')
    badgeGrad.addColorStop(1, '#059669')
    ctx.fillStyle = badgeGrad
    ctx.beginPath()
    ctx.roundRect(badgeX, 38, badgeW, 38, 19)
    ctx.fill()
    ctx.restore()

    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#FFFFFF'
    ctx.fillText(openBadgeText, badgeX + badgeW / 2, 58, badgeW - 24)
  } else {
    const now = new Date()
    const stamp = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`
    ctx.textAlign = 'right'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#A1A1AA'
    ctx.font = `600 19px ${FONT_MONO}`
    ctx.fillText(`${isZh ? '更新于' : 'UPDATED'} ${stamp}`, width - padX, 58)
  }

  // Con main title
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#FFFFFF'
  ctx.font = `800 44px ${FONT_SANS}`
  ctx.fillText(
    profile.conName.trim() || (isZh ? '兽聚出毛与约拍档期表' : 'Furry Con Schedule'),
    padX,
    126,
    contentW,
  )

  // Attendee & fursuit identity subtitle
  const ownerStr = profile.ownerName.trim() || (isZh ? '参展毛毛' : 'Attendee')
  const fursuitStr = profile.fursuitName.trim()
  const identityLine = fursuitStr
    ? isZh
      ? `🐾 参展 CN：${ownerStr}   ·   出毛角色：${fursuitStr}`
      : `🐾 Attendee: ${ownerStr}   ·   Fursuit: ${fursuitStr}`
    : isZh
      ? `🐾 参展 CN：${ownerStr}`
      : `🐾 Attendee: ${ownerStr}`

  ctx.fillStyle = '#E4E4E7'
  ctx.font = `600 23px ${FONT_SANS}`
  ctx.fillText(identityLine, padX, 180, contentW)

  // Contact strip inside header
  const contactText =
    profile.contactHint.trim() ||
    (isZh ? '现场偶遇欢迎贴贴合影 / 换无料！' : 'Say hi for photos & freebie swaps!')
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)'
  ctx.beginPath()
  ctx.roundRect(padX, 212, contentW, 42, 12)
  ctx.fill()

  ctx.fillStyle = '#FDE68A'
  ctx.font = `600 19px ${FONT_SANS}`
  ctx.fillText(`💬 ${contactText}`, padX + 16, 234, contentW - 32)

  // Color-coded legend bar
  const legendY = headerH + legendTopGap
  ctx.fillStyle = '#FFFFFF'
  ctx.strokeStyle = '#E7E5E4'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.roundRect(padX, legendY, contentW, legendH, 16)
  ctx.fill()
  ctx.stroke()

  const slotTypes: ConSlotType[] = ['fursuit', 'shoot', 'group-photo', 'freebie', 'panel', 'rest']
  const legendInnerPad = 14
  const legendGap = 8
  const chipW = (contentW - legendInnerPad * 2 - legendGap * (slotTypes.length - 1)) / slotTypes.length

  slotTypes.forEach((slotType, idx) => {
    const meta = SLOT_TYPE_META[slotType]
    const cx = padX + legendInnerPad + idx * (chipW + legendGap)
    const cy = legendY + 10
    ctx.fillStyle = meta.pillBg
    ctx.beginPath()
    ctx.roundRect(cx, cy, chipW, 30, 15)
    ctx.fill()

    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = meta.pillFg
    ctx.font = `700 16px ${FONT_SANS}`
    ctx.fillText(`${meta.emoji} ${isZh ? meta.zh : meta.en}`, cx + chipW / 2, cy + 16, chipW - 10)
  })

  // Timeline body
  if (dayGroups.length === 0) {
    ctx.fillStyle = '#FFFFFF'
    ctx.strokeStyle = '#E7E5E4'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.roundRect(padX, bodyStartY, contentW, 156, 22)
    ctx.fill()
    ctx.stroke()

    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#78716C'
    ctx.font = `700 24px ${FONT_SANS}`
    ctx.fillText(
      isZh ? '🗓️ 暂未安排具体日程，欢迎直接滴滴约拍/抓毛！' : '🗓️ No slots scheduled yet — DM to plan a shoot!',
      width / 2,
      bodyStartY + 78,
    )
  } else {
    let cursorY = bodyStartY

    dayGroups.forEach((group, groupIdx) => {
      if (groupIdx > 0) cursorY += daySectionGap

      const dayOpenCount = group.items.filter((i) => i.openForShoot).length

      // Day Header Bar
      ctx.fillStyle = '#18181B'
      ctx.beginPath()
      ctx.roundRect(padX, cursorY, 74, dayHeaderH - 8, 14)
      ctx.fill()

      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = '#FBBF24'
      ctx.font = `800 23px ${FONT_MONO}`
      ctx.fillText(group.day, padX + 37, cursorY + 22)

      ctx.textAlign = 'left'
      ctx.fillStyle = '#1C1917'
      ctx.font = `800 25px ${FONT_SANS}`
      const dayTitle = isZh
        ? CON_DAY_META[group.day].zh.replace(`${group.day} · `, '')
        : CON_DAY_META[group.day].en.replace(`${group.day} · `, '')
      ctx.fillText(dayTitle, padX + 90, cursorY + 22)

      // Day slot summary right-aligned
      ctx.textAlign = 'right'
      ctx.fillStyle = '#78716C'
      ctx.font = `700 18px ${FONT_SANS}`
      const summaryText =
        profile.showOpenSlotsBadge && dayOpenCount > 0
          ? isZh
            ? `${group.items.length} 项日程 · ${dayOpenCount} 个可约拍/可抓`
            : `${group.items.length} slots · ${dayOpenCount} open`
          : isZh
            ? `${group.items.length} 项日程`
            : `${group.items.length} slots`
      ctx.fillText(summaryText, width - padX - 4, cursorY + 22)

      // Subtle divider line under day header
      ctx.strokeStyle = '#E7E5E4'
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(padX, cursorY + dayHeaderH - 1)
      ctx.lineTo(width - padX, cursorY + dayHeaderH - 1)
      ctx.stroke()

      cursorY += dayHeaderH + dayHeaderGap

      // Vertical timeline spine along the left gutter of this day
      const spineX = padX + 14
      const cardX = padX + 36
      const cardW = contentW - 36

      if (group.items.length > 1) {
        const firstDotY = cursorY + rowH / 2
        const lastDotY = cursorY + (group.items.length - 1) * (rowH + rowGap) + rowH / 2
        ctx.strokeStyle = '#D6D3D1'
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.moveTo(spineX, firstDotY)
        ctx.lineTo(spineX, lastDotY)
        ctx.stroke()
      }

      group.items.forEach((slot) => {
        const meta = SLOT_TYPE_META[slot.type]
        const showOpenBadge = profile.showOpenSlotsBadge && slot.openForShoot
        const dotY = cursorY + rowH / 2

        // Timeline dot on spine
        ctx.fillStyle = showOpenBadge ? '#10B981' : meta.accentHex
        ctx.beginPath()
        ctx.arc(spineX, dotY, 7, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = '#FAF8F4'
        ctx.lineWidth = 3
        ctx.stroke()

        // Slot Card
        ctx.fillStyle = '#FFFFFF'
        ctx.strokeStyle = showOpenBadge ? '#6EE7B7' : '#E7E5E4'
        ctx.lineWidth = showOpenBadge ? 2.2 : 1.8
        ctx.beginPath()
        ctx.roundRect(cardX, cursorY, cardW, rowH, 20)
        ctx.fill()
        ctx.stroke()

        // Left colored accent bar
        ctx.fillStyle = meta.accentHex
        ctx.beginPath()
        ctx.roundRect(cardX + 12, cursorY + 16, 6, rowH - 32, 3)
        ctx.fill()

        // Time block
        ctx.textAlign = 'left'
        ctx.textBaseline = 'middle'
        ctx.fillStyle = '#1C1917'
        ctx.font = `800 24px ${FONT_MONO}`
        ctx.fillText(slot.startTime, cardX + 30, cursorY + 44, 102)

        ctx.fillStyle = '#78716C'
        ctx.font = `600 18px ${FONT_MONO}`
        ctx.fillText(`~ ${slot.endTime}`, cardX + 30, cursorY + 76, 102)

        // Vertical divider between time and content
        ctx.strokeStyle = '#F5F5F4'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(cardX + 142, cursorY + 18)
        ctx.lineTo(cardX + 142, cursorY + rowH - 18)
        ctx.stroke()

        const infoX = cardX + 162
        const infoRightEdge = cardX + cardW - 20

        // Color-coded type pill
        const typeLabel = `${meta.emoji} ${isZh ? meta.zh : meta.en}`
        ctx.font = `700 17px ${FONT_SANS}`
        const typePillW = Math.max(108, ctx.measureText(typeLabel).width + 26)
        ctx.fillStyle = meta.pillBg
        ctx.beginPath()
        ctx.roundRect(infoX, cursorY + 14, typePillW, 30, 15)
        ctx.fill()

        ctx.textAlign = 'center'
        ctx.fillStyle = meta.pillFg
        ctx.fillText(typeLabel, infoX + typePillW / 2, cursorY + 30)

        // Glowing green open-for-shoot badge
        if (showOpenBadge) {
          const openText = isZh ? '✨ 可约拍/可抓' : '✨ Open / Shoot'
          ctx.font = `800 17px ${FONT_SANS}`
          const openW = Math.max(150, ctx.measureText(openText).width + 30)
          const openX = infoRightEdge - openW

          ctx.save()
          ctx.shadowColor = 'rgba(16, 185, 129, 0.48)'
          ctx.shadowBlur = 14
          ctx.shadowOffsetY = 2
          const pillGrad = ctx.createLinearGradient(openX, cursorY + 13, openX + openW, cursorY + 45)
          pillGrad.addColorStop(0, '#10B981')
          pillGrad.addColorStop(1, '#059669')
          ctx.fillStyle = pillGrad
          ctx.beginPath()
          ctx.roundRect(openX, cursorY + 13, openW, 32, 16)
          ctx.fill()
          ctx.restore()

          ctx.textAlign = 'center'
          ctx.fillStyle = '#FFFFFF'
          ctx.fillText(openText, openX + openW / 2, cursorY + 30)
        }

        // Slot Title
        ctx.textAlign = 'left'
        ctx.fillStyle = '#1C1917'
        ctx.font = `800 23px ${FONT_SANS}`
        ctx.fillText(slot.title, infoX, cursorY + 67, infoRightEdge - infoX)

        // Location + Partner metadata
        const metaParts = [
          slot.location.trim() ? `📍 ${slot.location.trim()}` : '',
          slot.partner.trim() ? `🤝 ${slot.partner.trim()}` : '',
        ].filter(Boolean)
        const metaLine =
          metaParts.join('   ·   ') ||
          (isZh ? '📍 具体地点见现场私信通知' : '📍 Exact spot via DM')

        ctx.fillStyle = '#78716C'
        ctx.font = `600 17px ${FONT_SANS}`
        ctx.fillText(metaLine, infoX, cursorY + 97, infoRightEdge - infoX)

        cursorY += rowH + rowGap
      })
    })
  }

  // Local privacy footer
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#A8A29E'
  ctx.font = `600 18px ${FONT_SANS}`
  ctx.fillText(
    isZh
      ? '🐾 由 FurKit · 毛毛工具箱纯本地生成 · 兽聚档期排程表 (FurCon)'
      : '🐾 Generated locally by FurKit · Furry Con Schedule Poster (FurCon)',
    width / 2,
    height - 44,
  )

  return canvas
}
