export type ConSlotType = 'fursuit' | 'shoot' | 'group-photo' | 'freebie' | 'panel' | 'rest'

export type ConDay = 'D1' | 'D2' | 'D3'

export interface ConScheduleItem {
  id: string
  day: ConDay
  startTime: string
  endTime: string
  type: ConSlotType
  title: string
  location: string
  partner: string
  openForShoot: boolean
}

export interface ConBudgetInput {
  ticketPrice: number
  transportPrice: number
  hotelPerNight: number
  hotelNights: number
  roommates: number
  foodPerDay: number
  days: number
  freebiesCost: number
  photoShootBudget: number
  miscBudget: number
}

export interface ConBudgetSummary {
  sharedHotelPerPerson: number
  hotelTotal: number
  foodTotal: number
  grandTotal: number
  sharedSavings: number
  items: Array<{ key: string; zh: string; en: string; amount: number }>
}

export interface ConEventProfile {
  startDate?: string
  conName: string
  dateRange: string
  city: string
  ownerName: string
  fursuitName: string
  contactHint: string
  showOpenSlotsBadge: boolean
}

export interface ConPreset {
  id: string
  conName: string
  conNameEn: string
  city: string
  cityEn: string
  dateRange: string
}

export interface FurConBackupPayload {
  version: 1
  exportedAt: string
  profile: ConEventProfile
  items: ConScheduleItem[]
  budget: ConBudgetInput
}

export const CON_DAYS: readonly ConDay[] = ['D1', 'D2', 'D3'] as const

export const CON_DAY_META: Record<ConDay, { zh: string; en: string }> = {
  D1: { zh: 'D1 · 首日开展', en: 'D1 · Opening Day' },
  D2: { zh: 'D2 · 核心高潮日', en: 'D2 · Main Day' },
  D3: { zh: 'D3 · 收官返场日', en: 'D3 · Finale Day' },
}

export const CON_PRESETS: readonly ConPreset[] = [
  {
    id: 'sff-2026',
    conName: '极兽聚 2026 (SFF)',
    conNameEn: 'Super Furry Fusion 2026 (SFF)',
    city: '上海',
    cityEn: 'Shanghai',
    dateRange: '2026.07.31 - 08.02',
  },
  {
    id: 'wff-2026',
    conName: '冬兽聚 2026 (WFF)',
    conNameEn: 'Winter Furry Fusion 2026 (WFF)',
    city: '上海',
    cityEn: 'Shanghai',
    dateRange: '2026.12.25 - 12.27',
  },
  {
    id: 'hifurry-2026',
    conName: '你好兽聚 2026 (Hi Furry)',
    conNameEn: 'Hi Furry 2026',
    city: '广州',
    cityEn: 'Guangzhou',
    dateRange: '2026.05.01 - 05.03',
  },
  {
    id: 'wanshouji',
    conName: '万兽吉',
    conNameEn: 'WanShouJi Furry Con',
    city: '成都',
    cityEn: 'Chengdu',
    dateRange: '2026.10.02 - 10.04',
  },
  {
    id: 'dexian',
    conName: '得闲兽聚',
    conNameEn: 'DeXian Furry Gathering',
    city: '广州',
    cityEn: 'Guangzhou',
    dateRange: '2026.10.01 - 10.03',
  },
  {
    id: 'custom',
    conName: '自定义兽聚',
    conNameEn: 'Custom Furry Con',
    city: '待定城市',
    cityEn: 'TBD City',
    dateRange: '2026.XX.XX - XX.XX',
  },
] as const

export const SLOT_TYPE_META: Record<
  ConSlotType,
  {
    zh: string
    en: string
    emoji: string
    pillBg: string
    pillFg: string
    accentHex: string
    badgeCls: string
  }
> = {
  fursuit: {
    zh: '出毛巡游',
    en: 'Fursuiting',
    emoji: '🐾',
    pillBg: '#FEF3C7',
    pillFg: '#B45309',
    accentHex: '#F59E0B',
    badgeCls: 'bg-amber-100 text-amber-900',
  },
  shoot: {
    zh: '约拍/外景',
    en: 'Photo Shoot',
    emoji: '📸',
    pillBg: '#E0F2FE',
    pillFg: '#0369A1',
    accentHex: '#0EA5E9',
    badgeCls: 'bg-sky-100 text-sky-900',
  },
  'group-photo': {
    zh: '大合照',
    en: 'Group Photo',
    emoji: '🎉',
    pillBg: '#EDE9FE',
    pillFg: '#6D28D9',
    accentHex: '#8B5CF6',
    badgeCls: 'bg-violet-100 text-violet-900',
  },
  freebie: {
    zh: '换无料',
    en: 'Freebie Swap',
    emoji: '🎁',
    pillBg: '#FCE7F3',
    pillFg: '#BE185D',
    accentHex: '#EC4899',
    badgeCls: 'bg-pink-100 text-pink-900',
  },
  panel: {
    zh: '舞台/摊位',
    en: 'Panel / Stage',
    emoji: '🎤',
    pillBg: '#E0E7FF',
    pillFg: '#3730A3',
    accentHex: '#6366F1',
    badgeCls: 'bg-indigo-100 text-indigo-900',
  },
  rest: {
    zh: '回血休息',
    en: 'Hydration & Rest',
    emoji: '🧃',
    pillBg: '#F1F5F9',
    pillFg: '#475569',
    accentHex: '#64748B',
    badgeCls: 'bg-stone-200/80 text-stone-700',
  },
}

const DAY_ORDER: Record<ConDay, number> = {
  D1: 0,
  D2: 1,
  D3: 2,
}

function parseTimeToMinutes(raw: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(raw.trim())
  if (!match) return Number.MAX_SAFE_INTEGER
  const hh = Number(match[1])
  const mm = Number(match[2])
  return hh * 60 + mm
}

function nonNegativeNumber(value: unknown, fallback = 0): number {
  const num = Number(value)
  if (!Number.isFinite(num) || num < 0) return fallback
  return num
}

/**
 * Pure helper: sort schedule items by day (D1 < D2 < D3) and startTime ascending (HH:MM).
 */
export function sortScheduleItems(items: ConScheduleItem[]): ConScheduleItem[] {
  return [...items].sort((a, b) => {
    const dayDiff = (DAY_ORDER[a.day] ?? 99) - (DAY_ORDER[b.day] ?? 99)
    if (dayDiff !== 0) return dayDiff

    const startDiff = parseTimeToMinutes(a.startTime) - parseTimeToMinutes(b.startTime)
    if (startDiff !== 0) return startDiff

    const startStrDiff = a.startTime.localeCompare(b.startTime)
    if (startStrDiff !== 0) return startStrDiff

    const endDiff = parseTimeToMinutes(a.endTime) - parseTimeToMinutes(b.endTime)
    if (endDiff !== 0) return endDiff

    return a.id.localeCompare(b.id)
  })
}

/**
 * Pure helper: calculate per-person convention budget, shared hotel split, and roommate savings.
 */
export function calculateConBudget(input: ConBudgetInput): ConBudgetSummary {
  const ticketPrice = Math.round(nonNegativeNumber(input.ticketPrice))
  const transportPrice = Math.round(nonNegativeNumber(input.transportPrice))
  const hotelPerNight = nonNegativeNumber(input.hotelPerNight)
  const hotelNights = Math.round(nonNegativeNumber(input.hotelNights))
  const roommates = Math.max(1, Math.floor(nonNegativeNumber(input.roommates, 1) || 1))
  const foodPerDay = nonNegativeNumber(input.foodPerDay)
  const days = Math.round(nonNegativeNumber(input.days))
  const freebiesCost = Math.round(nonNegativeNumber(input.freebiesCost))
  const photoShootBudget = Math.round(nonNegativeNumber(input.photoShootBudget))
  const miscBudget = Math.round(nonNegativeNumber(input.miscBudget))

  const hotelTotal = Math.round(hotelPerNight * hotelNights)
  const sharedHotelPerPerson = Math.round(hotelTotal / roommates)
  const sharedSavings = Math.max(0, hotelTotal - sharedHotelPerPerson)
  const foodTotal = Math.round(foodPerDay * days)

  const items: Array<{ key: string; zh: string; en: string; amount: number }> = [
    { key: 'ticket', zh: '门票 / 通行证', en: 'Con Ticket', amount: ticketPrice },
    { key: 'transport', zh: '往返交通 / 机票高铁', en: 'Transport', amount: transportPrice },
    { key: 'hotel', zh: '拼房住宿分摊', en: 'Shared Hotel', amount: sharedHotelPerPerson },
    { key: 'food', zh: '每日餐饮 & 补水', en: 'Food & Hydration', amount: foodTotal },
    { key: 'freebies', zh: '无料印制 / 吧唧贴纸', en: 'Freebies & Swag', amount: freebiesCost },
    { key: 'shoot', zh: '约拍 / 场照精修预算', en: 'Photo Shoot', amount: photoShootBudget },
    { key: 'misc', zh: '周边采购 / 快递应急', en: 'Merch & Misc', amount: miscBudget },
  ]

  const grandTotal = items.reduce((sum, item) => sum + item.amount, 0)

  return {
    sharedHotelPerPerson,
    hotelTotal,
    foodTotal,
    grandTotal,
    sharedSavings,
    items,
  }
}

/**
 * Pure helper: generate copy-pasteable schedule text for QQ Zone / Xiaohongshu / Weibo.
 */
export function buildScheduleShareText(
  profile: ConEventProfile,
  items: ConScheduleItem[],
  isZh = true,
): string {
  const sorted = sortScheduleItems(items)
  const conName = profile.conName.trim() || (isZh ? '兽聚行程排程表' : 'Furry Con Schedule')
  const owner = profile.ownerName.trim() || (isZh ? '参展毛毛' : 'Attendee')
  const fursuit = profile.fursuitName.trim()
  const metaLine = [profile.city.trim(), profile.dateRange.trim()].filter(Boolean).join(' · ')
  const openCount = sorted.filter((item) => item.openForShoot).length

  const lines: string[] = []

  if (isZh) {
    lines.push(`【🐾 ${conName} · 出毛/约拍档期表】`)
    if (metaLine) lines.push(`📅 时间地点：${metaLine}`)
    lines.push(`🦊 参展 CN：${owner}${fursuit ? `（出毛：${fursuit}）` : ''}`)
    if (profile.showOpenSlotsBadge && openCount > 0) {
      lines.push(`✨ 本次共 ${openCount} 个 [可约拍/可抓] 空档，欢迎来贴贴换无料！`)
    }
    lines.push('——————————————')

    if (sorted.length === 0) {
      lines.push('（暂未安排具体时段，欢迎直接私信约档！）')
    } else {
      for (const day of CON_DAYS) {
        const dayItems = sorted.filter((i) => i.day === day)
        if (dayItems.length === 0) continue
        lines.push(`📌 ${CON_DAY_META[day].zh}`)
        for (const slot of dayItems) {
          const meta = SLOT_TYPE_META[slot.type]
          const timeRange = `${slot.startTime}-${slot.endTime}`
          const openTag = profile.showOpenSlotsBadge && slot.openForShoot ? ' [可约拍/可抓]' : ''
          const detailParts = [
            slot.location.trim() ? `@${slot.location.trim()}` : '',
            slot.partner.trim() ? `同行/摄影：${slot.partner.trim()}` : '',
          ].filter(Boolean)
          const suffix = detailParts.length > 0 ? `（${detailParts.join(' · ')}）` : ''
          lines.push(`  · ${timeRange} ${meta.emoji} [${meta.zh}] ${slot.title}${suffix}${openTag}`)
        }
      }
    }

    lines.push('——————————————')
    if (profile.contactHint.trim()) {
      lines.push(`💬 抓毛 / 约拍联系：${profile.contactHint.trim()}`)
    }
    lines.push('🐾 由 FurKit · 毛毛工具箱生成，欢迎扩列互换无料！')
    return lines.join('\n')
  }

  lines.push(`[🐾 ${conName} · Fursuit & Shoot Schedule]`)
  if (metaLine) lines.push(`📅 When & Where: ${metaLine}`)
  lines.push(`🦊 Attendee: ${owner}${fursuit ? ` (Fursuit: ${fursuit})` : ''}`)
  if (profile.showOpenSlotsBadge && openCount > 0) {
    lines.push(`✨ ${openCount} open slot(s) marked [Open for Shoot / Meet] — feel free to say hi!`)
  }
  lines.push('------------------------------')

  if (sorted.length === 0) {
    lines.push('(No time slots scheduled yet — DM to plan a meetup!)')
  } else {
    for (const day of CON_DAYS) {
      const dayItems = sorted.filter((i) => i.day === day)
      if (dayItems.length === 0) continue
      lines.push(`📌 ${CON_DAY_META[day].en}`)
      for (const slot of dayItems) {
        const meta = SLOT_TYPE_META[slot.type]
        const timeRange = `${slot.startTime}-${slot.endTime}`
        const openTag =
          profile.showOpenSlotsBadge && slot.openForShoot ? ' [Open for Shoot / Meet]' : ''
        const detailParts = [
          slot.location.trim() ? `@ ${slot.location.trim()}` : '',
          slot.partner.trim() ? `w/ ${slot.partner.trim()}` : '',
        ].filter(Boolean)
        const suffix = detailParts.length > 0 ? ` (${detailParts.join(' · ')})` : ''
        lines.push(`  - ${timeRange} ${meta.emoji} [${meta.en}] ${slot.title}${suffix}${openTag}`)
      }
    }
  }

  lines.push('------------------------------')
  if (profile.contactHint.trim()) {
    lines.push(`💬 Contact / DM: ${profile.contactHint.trim()}`)
  }
  lines.push('🐾 Generated with FurKit · FurCon Planner')
  return lines.join('\n')
}

export function createDefaultConProfile(): ConEventProfile {
  return {
    conName: '',
    startDate: '',
    dateRange: '',
    city: '',
    ownerName: '',
    fursuitName: '',
    contactHint: '',
    showOpenSlotsBadge: true,
  }
}

export function createDefaultConBudget(): ConBudgetInput {
  return {
    ticketPrice: 360,
    transportPrice: 680,
    hotelPerNight: 620,
    hotelNights: 3,
    roommates: 2,
    foodPerDay: 120,
    days: 3,
    freebiesCost: 180,
    photoShootBudget: 300,
    miscBudget: 200,
  }
}

export function createSampleConSchedule(): ConScheduleItem[] {
  return [
    {
      id: 'con-d1-1',
      day: 'D1',
      startTime: '10:30',
      endTime: '12:00',
      type: 'fursuit',
      title: '首日大厅出毛巡游 & 自由贴贴',
      location: '主会场中庭 / 签到处旁',
      partner: '领毛 @糯米',
      openForShoot: true,
    },
    {
      id: 'con-d1-2',
      day: 'D1',
      startTime: '12:30',
      endTime: '14:00',
      type: 'rest',
      title: '午休卸头补充电解质水 & 吹风扇',
      location: '更衣室 / 酒店房间',
      partner: '',
      openForShoot: false,
    },
    {
      id: 'con-d1-3',
      day: 'D1',
      startTime: '14:30',
      endTime: '16:00',
      type: 'shoot',
      title: '酒店连廊光影场照约拍',
      location: '2F 落地窗连廊',
      partner: '毛摄 @灵汐',
      openForShoot: false,
    },
    {
      id: 'con-d1-4',
      day: 'D1',
      startTime: '16:30',
      endTime: '18:00',
      type: 'freebie',
      title: '无料吧唧 & 亚克力挂件互换面基',
      location: '摊位区 B 通道休息区',
      partner: '',
      openForShoot: true,
    },
    {
      id: 'con-d2-1',
      day: 'D2',
      startTime: '10:00',
      endTime: '11:30',
      type: 'group-photo',
      title: '全场毛毛大合照 & 同物种小分队合影',
      location: '主舞台前方广场',
      partner: '狐科小分队',
      openForShoot: true,
    },
    {
      id: 'con-d2-2',
      day: 'D2',
      startTime: '13:00',
      endTime: '14:15',
      type: 'rest',
      title: '午饭回血 & 兽头内衬除湿整理',
      location: '酒店房间',
      partner: '拼房搭子',
      openForShoot: false,
    },
    {
      id: 'con-d2-3',
      day: 'D2',
      startTime: '15:00',
      endTime: '16:30',
      type: 'shoot',
      title: '黄昏花园外景机动约拍档（可拼摄）',
      location: '室外草坪水池边',
      partner: '欢迎摄影滴档',
      openForShoot: true,
    },
    {
      id: 'con-d2-4',
      day: 'D2',
      startTime: '19:30',
      endTime: '21:00',
      type: 'panel',
      title: '夜场舞会 / 舞台打 Call 应援',
      location: '主舞台宴会厅',
      partner: '',
      openForShoot: false,
    },
    {
      id: 'con-d3-1',
      day: 'D3',
      startTime: '11:00',
      endTime: '12:30',
      type: 'fursuit',
      title: '收官日返场出毛抓拍 & 补拍合照',
      location: '主会场电梯厅 & 打卡墙',
      partner: '',
      openForShoot: true,
    },
    {
      id: 'con-d3-2',
      day: 'D3',
      startTime: '14:00',
      endTime: '15:30',
      type: 'freebie',
      title: '最后一批无料派发 & 顺丰寄毛装箱',
      location: '快递代收点附近',
      partner: '',
      openForShoot: true,
    },
  ]
}

export function serializeFurConBackup(
  profile: ConEventProfile,
  items: ConScheduleItem[],
  budget: ConBudgetInput,
): string {
  const payload: FurConBackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    profile,
    items,
    budget,
  }
  return JSON.stringify(payload, null, 2)
}

export function parseFurConBackupJson(raw: string): FurConBackupPayload | null {
  try {
    const parsed = JSON.parse(raw) as Partial<FurConBackupPayload>
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !Array.isArray(parsed.items) ||
      !parsed.profile ||
      typeof parsed.profile !== 'object'
    ) {
      return null
    }

    const defaultProfile = createDefaultConProfile()
    const p = parsed.profile as Partial<ConEventProfile>
    const profile: ConEventProfile = {
      startDate: typeof p.startDate === 'string' ? p.startDate : '',
      conName: typeof p.conName === 'string' ? p.conName : defaultProfile.conName,
      dateRange: typeof p.dateRange === 'string' ? p.dateRange : defaultProfile.dateRange,
      city: typeof p.city === 'string' ? p.city : defaultProfile.city,
      ownerName: typeof p.ownerName === 'string' ? p.ownerName : defaultProfile.ownerName,
      fursuitName: typeof p.fursuitName === 'string' ? p.fursuitName : defaultProfile.fursuitName,
      contactHint: typeof p.contactHint === 'string' ? p.contactHint : defaultProfile.contactHint,
      showOpenSlotsBadge: Boolean(p.showOpenSlotsBadge ?? true),
    }

    const validSlotTypes = new Set<string>(Object.keys(SLOT_TYPE_META))
    const validDays = new Set<string>(CON_DAYS)

    const items: ConScheduleItem[] = parsed.items
      .filter(
        (item): item is ConScheduleItem =>
          Boolean(item && typeof item === 'object' && typeof item.id === 'string' && typeof item.title === 'string'),
      )
      .map((item) => ({
        id: item.id,
        day: (validDays.has(item.day) ? item.day : 'D1') as ConDay,
        startTime: typeof item.startTime === 'string' && item.startTime.trim() ? item.startTime.trim() : '10:00',
        endTime: typeof item.endTime === 'string' && item.endTime.trim() ? item.endTime.trim() : '11:00',
        type: (validSlotTypes.has(item.type) ? item.type : 'fursuit') as ConSlotType,
        title: String(item.title || ''),
        location: typeof item.location === 'string' ? item.location : '',
        partner: typeof item.partner === 'string' ? item.partner : '',
        openForShoot: Boolean(item.openForShoot),
      }))

    const defaultBudget = createDefaultConBudget()
    const b = (parsed.budget && typeof parsed.budget === 'object' ? parsed.budget : {}) as Partial<ConBudgetInput>
    const budget: ConBudgetInput = {
      ticketPrice: nonNegativeNumber(b.ticketPrice, defaultBudget.ticketPrice),
      transportPrice: nonNegativeNumber(b.transportPrice, defaultBudget.transportPrice),
      hotelPerNight: nonNegativeNumber(b.hotelPerNight, defaultBudget.hotelPerNight),
      hotelNights: nonNegativeNumber(b.hotelNights, defaultBudget.hotelNights),
      roommates: Math.max(1, Math.floor(nonNegativeNumber(b.roommates, defaultBudget.roommates) || 1)),
      foodPerDay: nonNegativeNumber(b.foodPerDay, defaultBudget.foodPerDay),
      days: nonNegativeNumber(b.days, defaultBudget.days),
      freebiesCost: nonNegativeNumber(b.freebiesCost, defaultBudget.freebiesCost),
      photoShootBudget: nonNegativeNumber(b.photoShootBudget, defaultBudget.photoShootBudget),
      miscBudget: nonNegativeNumber(b.miscBudget, defaultBudget.miscBudget),
    }

    return {
      version: 1,
      exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
      profile,
      items,
      budget,
    }
  } catch {
    return null
  }
}
