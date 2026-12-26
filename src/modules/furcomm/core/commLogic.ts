export type CommissionStage = 'queued' | 'sketching' | 'polishing' | 'delivered'

export type PaymentStatus = 'unpaid' | 'deposit' | 'paid'

export type QueueOpenStatus = 'open' | 'waitlist' | 'closed'

export type CommissionCategory =
  | 'photo-con'
  | 'photo-outdoor'
  | 'retouch'
  | 'art-avatar'
  | 'art-half'
  | 'art-refsheet'
  | 'suit-head'
  | 'suit-full'

export interface CommissionOrder {
  id: string
  clientName: string
  category: CommissionCategory
  title: string
  stage: CommissionStage
  paymentStatus: PaymentStatus
  totalPrice: number
  depositAmount: number
  dueDate: string
  platform: string
  contact: string
  notes: string
  createdAt: number
}

export interface StudioProfile {
  creatorName: string
  contactHint: string
  openStatus: QueueOpenStatus
  notice: string
  maskClientNames: boolean
  includeDeliveredInPoster: boolean
}

export interface CommissionQuoteInput {
  category: CommissionCategory
  basePrice: number
  extraCharacters: number
  extraCharacterRate: number // e.g. 0.7 (70% per extra character)
  complexityAddOn: number // complex markings, wings, armor, props
  rushMultiplier: number // 1.0, 1.3, 1.5, 2.0
  usageMultiplier: number // 1.0 personal, 1.5 small freebie/print, 2.0 commercial/buyout
  depositRatio: number // 0.3 or 0.5
}

export interface CommissionQuoteBreakdown {
  baseSubtotal: number
  extraCharCost: number
  complexityAddOn: number
  preMultiplierTotal: number
  rushFee: number
  usageFee: number
  finalTotal: number
  depositAmount: number
  balanceAmount: number
}

export interface QueueFinanceSummary {
  totalCount: number
  activeCount: number
  queuedCount: number
  sketchingCount: number
  polishingCount: number
  deliveredCount: number
  totalOrderValue: number
  collectedAmount: number
  remainingAmount: number
}

export interface BookingTermsInput {
  creatorName: string
  clientName: string
  projectSummary: string
  scheduleOrDeadline: string
  freeRevisions: number
  allowPublicDisplay: boolean
  usageScopeZh: string
  usageScopeEn: string
  extraNote: string
}

export interface FurCommBackupPayload {
  version: 1
  exportedAt: string
  profile: StudioProfile
  orders: CommissionOrder[]
}

export const CATEGORY_PRESETS: Record<
  CommissionCategory,
  { zh: string; en: string; suggestedPrice: number; stageLabelsZh: [string, string, string, string] }
> = {
  'photo-con': {
    zh: '兽聚场照约拍',
    en: 'Con Fursuit Shoot',
    suggestedPrice: 260,
    stageLabelsZh: ['已约档期', '待选片', '精修调色中', '已返图交付'],
  },
  'photo-outdoor': {
    zh: '外景正片约拍',
    en: 'Outdoor Shoot',
    suggestedPrice: 520,
    stageLabelsZh: ['已定档期', '拍摄/初选', '精修合成中', '已成片交付'],
  },
  retouch: {
    zh: '毛片后期精修',
    en: 'Photo Retouching',
    suggestedPrice: 120,
    stageLabelsZh: ['排队中', '调色定调', '液化精修中', '已交付'],
  },
  'art-avatar': {
    zh: '兽设头像/Q版',
    en: 'Icon / Chibi Art',
    suggestedPrice: 180,
    stageLabelsZh: ['排队中', '草稿确认中', '线稿上色中', '已成图交付'],
  },
  'art-half': {
    zh: '半身/全身插画',
    en: 'Half/Full Illustration',
    suggestedPrice: 480,
    stageLabelsZh: ['排队中', '构图草稿中', '细化成图中', '已成图交付'],
  },
  'art-refsheet': {
    zh: '兽设三视图/设卡',
    en: 'Fursona Ref Sheet',
    suggestedPrice: 680,
    stageLabelsZh: ['排队中', '设定草稿中', '色块细化中', '已交付'],
  },
  'suit-head': {
    zh: '兽头/半装定制',
    en: 'Fursuit Head/Partial',
    suggestedPrice: 3800,
    stageLabelsZh: ['排单中', '头骨打版中', '贴毛造型中', '已顺丰发货'],
  },
  'suit-full': {
    zh: '全套兽装定制',
    en: 'Full Fursuit Commission',
    suggestedPrice: 9800,
    stageLabelsZh: ['排单中', 'DTD量体打版', '缝制细节中', '已验收发货'],
  },
}

export function stageProgressPercent(stage: CommissionStage): number {
  switch (stage) {
    case 'queued':
      return 15
    case 'sketching':
      return 45
    case 'polishing':
      return 80
    case 'delivered':
      return 100
  }
}

export function nextCommissionStage(stage: CommissionStage): CommissionStage {
  switch (stage) {
    case 'queued':
      return 'sketching'
    case 'sketching':
      return 'polishing'
    case 'polishing':
      return 'delivered'
    case 'delivered':
      return 'queued'
  }
}

/**
 * Privacy-mask client name for public queue posters (e.g. "@白茶狐" -> "@白*狐").
 */
export function maskClientName(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return '***'
  const hasAt = trimmed.startsWith('@')
  const core = hasAt ? trimmed.slice(1) : trimmed
  const chars = Array.from(core)
  if (chars.length <= 1) return `${hasAt ? '@' : ''}${chars[0]}*`
  if (chars.length === 2) return `${hasAt ? '@' : ''}${chars[0]}*`
  const middleMask = '*'.repeat(Math.min(3, chars.length - 2))
  return `${hasAt ? '@' : ''}${chars[0]}${middleMask}${chars[chars.length - 1]}`
}

/**
 * Calculate itemized commission/photography quote with rush, usage, and deposit split.
 */
export function calculateCommissionQuote(input: CommissionQuoteInput): CommissionQuoteBreakdown {
  const baseSubtotal = Math.max(0, Math.round(input.basePrice))
  const extraCount = Math.max(0, Math.floor(input.extraCharacters))
  const extraRate = Math.max(0, input.extraCharacterRate)
  const extraCharCost = Math.round(baseSubtotal * extraCount * extraRate)
  const complexityAddOn = Math.max(0, Math.round(input.complexityAddOn))

  const preMultiplierTotal = baseSubtotal + extraCharCost + complexityAddOn
  const safeRush = Math.max(1, input.rushMultiplier)
  const safeUsage = Math.max(1, input.usageMultiplier)

  const rushFee = Math.round(preMultiplierTotal * (safeRush - 1))
  const afterRush = preMultiplierTotal + rushFee
  const usageFee = Math.round(afterRush * (safeUsage - 1))
  const finalTotal = afterRush + usageFee

  const ratio = Math.max(0, Math.min(1, input.depositRatio))
  const depositAmount = Math.round(finalTotal * ratio)
  const balanceAmount = Math.max(0, finalTotal - depositAmount)

  return {
    baseSubtotal,
    extraCharCost,
    complexityAddOn,
    preMultiplierTotal,
    rushFee,
    usageFee,
    finalTotal,
    depositAmount,
    balanceAmount,
  }
}

/**
 * Compute queue counts and cash-flow summary across all orders.
 */
export function summarizeQueueFinance(orders: CommissionOrder[]): QueueFinanceSummary {
  let queuedCount = 0
  let sketchingCount = 0
  let polishingCount = 0
  let deliveredCount = 0
  let totalOrderValue = 0
  let collectedAmount = 0

  for (const o of orders) {
    if (o.stage === 'queued') queuedCount++
    else if (o.stage === 'sketching') sketchingCount++
    else if (o.stage === 'polishing') polishingCount++
    else deliveredCount++

    const price = Math.max(0, Number(o.totalPrice) || 0)
    const deposit = Math.max(0, Math.min(price, Number(o.depositAmount) || 0))
    totalOrderValue += price

    if (o.paymentStatus === 'paid') collectedAmount += price
    else if (o.paymentStatus === 'deposit') collectedAmount += deposit
  }

  return {
    totalCount: orders.length,
    activeCount: queuedCount + sketchingCount + polishingCount,
    queuedCount,
    sketchingCount,
    polishingCount,
    deliveredCount,
    totalOrderValue,
    collectedAmount,
    remainingAmount: Math.max(0, totalOrderValue - collectedAmount),
  }
}

/**
 * Generate a clear, polite, anti-flaking booking/commission confirmation message for QQ/WeChat/Weibo.
 */
export function buildBookingConfirmationText(
  terms: BookingTermsInput,
  quote: CommissionQuoteBreakdown,
  isZh = true,
): string {
  const creator = terms.creatorName.trim() || (isZh ? '（接单方）' : '(Creator)')
  const client = terms.clientName.trim() || (isZh ? '（约单毛毛/金主）' : '(Client)')
  const project = terms.projectSummary.trim() || (isZh ? '约拍/约稿定制' : 'Commission')
  const schedule = terms.scheduleOrDeadline.trim() || (isZh ? '待双方确认排期' : 'TBD upon deposit')

  if (isZh) {
    const lines = [
      `【🐾 约单确认函 · ${creator}】`,
      `接单方：${creator}`,
      `委托方：${client}`,
      `约单项目：${project}`,
      `档期 / 预计交付：${schedule}`,
      `——————————————`,
      `💰 费用明细：总价 ¥${quote.finalTotal}（定金 ¥${quote.depositAmount} / 尾款 ¥${quote.balanceAmount}）`,
      quote.rushFee > 0 ? `  · 含加急费：¥${quote.rushFee}` : '',
      quote.usageFee > 0 ? `  · 含授权/商用加价：¥${quote.usageFee}` : '',
      `📌 使用授权：${terms.usageScopeZh}`,
      `✏️ 修改约定：确认草稿/初选方向后，支持免费小改 ${terms.freeRevisions} 次；大改或推翻重来需按进度另计。`,
      `🛡️ 展示与防鸽约定：`,
      `  1. 支付定金后正式锁单排期；因委托方单方面退单/爽约，定金不予退还；若因接单方原因无法履约，全额退还定金。`,
      `  2. 成品结清尾款后交付无水印高清原图；发布返图/展示请保留署名，禁止喂图 AI 炼丹或未授权二改商用。`,
      `  3. 公开展示：${terms.allowPublicDisplay ? '允许接单方打水印用于作品集/主页展示（如需厚码或延后公开请提前告知）' : '默认私密不公开展示'}。`,
      terms.extraNote.trim() ? `📎 补充备注：${terms.extraNote.trim()}` : '',
      `——————————————`,
      `如确认以上条款无误，请回复「确认」并安排定金，感谢信任与约单！`,
    ]
    return lines.filter(Boolean).join('\n')
  }

  const lines = [
    `[🐾 Commission / Shoot Confirmation · ${creator}]`,
    `Creator: ${creator}`,
    `Client: ${client}`,
    `Project: ${project}`,
    `Schedule / Est. Delivery: ${schedule}`,
    `------------------------------`,
    `Total: ¥${quote.finalTotal} (Deposit: ¥${quote.depositAmount} / Balance: ¥${quote.balanceAmount})`,
    `Usage Rights: ${terms.usageScopeEn}`,
    `Revisions: Up to ${terms.freeRevisions} minor revision(s) included after draft/selection approval.`,
    `Terms:`,
    `1. Slot is locked once deposit is received. Deposit is non-refundable upon client cancellation; 100% refunded if creator cannot fulfill.`,
    `2. Full-resolution watermark-free files are delivered upon final balance payment. Credit appreciated; strictly no AI training or unauthorized resale.`,
    `3. Portfolio display: ${terms.allowPublicDisplay ? 'Allowed with watermark (notify in advance for delayed reveal)' : 'Private — do not post publicly'}.`,
    terms.extraNote.trim() ? `Notes: ${terms.extraNote.trim()}` : '',
    `------------------------------`,
    `Please reply "Confirmed" if everything looks good. Thank you!`,
  ]
  return lines.filter(Boolean).join('\n')
}

export function serializeCommBackup(
  profile: StudioProfile,
  orders: CommissionOrder[],
): string {
  const payload: FurCommBackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    profile,
    orders,
  }
  return JSON.stringify(payload, null, 2)
}

export function parseCommBackupJson(raw: string): FurCommBackupPayload | null {
  try {
    const parsed = JSON.parse(raw) as Partial<FurCommBackupPayload>
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.orders)) {
      return null
    }
    const validOrders: CommissionOrder[] = parsed.orders
      .filter((o): o is CommissionOrder => Boolean(o && typeof o.id === 'string' && typeof o.clientName === 'string'))
      .map((o) => ({
        id: o.id,
        clientName: String(o.clientName || ''),
        category: (o.category in CATEGORY_PRESETS ? o.category : 'photo-con') as CommissionCategory,
        title: String(o.title || ''),
        stage: (['queued', 'sketching', 'polishing', 'delivered'].includes(o.stage)
          ? o.stage
          : 'queued') as CommissionStage,
        paymentStatus: (['unpaid', 'deposit', 'paid'].includes(o.paymentStatus)
          ? o.paymentStatus
          : 'unpaid') as PaymentStatus,
        totalPrice: Math.max(0, Number(o.totalPrice) || 0),
        depositAmount: Math.max(0, Number(o.depositAmount) || 0),
        dueDate: String(o.dueDate || ''),
        platform: String(o.platform || 'QQ'),
        contact: String(o.contact || ''),
        notes: String(o.notes || ''),
        createdAt: Number(o.createdAt) || Date.now(),
      }))

    const p = parsed.profile
    const profile: StudioProfile = {
      creatorName: typeof p?.creatorName === 'string' ? p.creatorName : '灵汐毛摄 · 接单进度',
      contactHint: typeof p?.contactHint === 'string' ? p.contactHint : '约拍/约稿私信 QQ 或小红书',
      openStatus:
        p?.openStatus === 'open' || p?.openStatus === 'waitlist' || p?.openStatus === 'closed'
          ? p.openStatus
          : 'open',
      notice: typeof p?.notice === 'string' ? p.notice : '按排单顺序依次交付，草稿/选片确认后开始精修',
      maskClientNames: Boolean(p?.maskClientNames ?? true),
      includeDeliveredInPoster: Boolean(p?.includeDeliveredInPoster ?? false),
    }

    return {
      version: 1,
      exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
      profile,
      orders: validOrders,
    }
  } catch {
    return null
  }
}

export function createSampleOrders(): CommissionOrder[] {
  const now = Date.now()
  return [
    {
      id: 'sample-1',
      clientName: '@白茶狐',
      category: 'photo-con',
      title: '极兽聚 D1 场照精修 15张',
      stage: 'polishing',
      paymentStatus: 'deposit',
      totalPrice: 300,
      depositAmount: 150,
      dueDate: '2026-08-22',
      platform: 'QQ',
      contact: 'QQ 1002389xx',
      notes: '偏清冷浅蓝调，注意毛流顺滑',
      createdAt: now - 86400000 * 3,
    },
    {
      id: 'sample-2',
      clientName: '@炽焰柴狼',
      category: 'art-refsheet',
      title: '双面兽设说明书 + 异瞳特写',
      stage: 'sketching',
      paymentStatus: 'deposit',
      totalPrice: 780,
      depositAmount: 390,
      dueDate: '2026-09-05',
      platform: '小红书',
      contact: '@炽焰柴狼',
      notes: '左耳缺口、尾巴末端白色',
      createdAt: now - 86400000 * 2,
    },
    {
      id: 'sample-3',
      clientName: '@星云雪豹',
      category: 'photo-outdoor',
      title: '城市夜景双毛外景正片',
      stage: 'queued',
      paymentStatus: 'deposit',
      totalPrice: 680,
      depositAmount: 200,
      dueDate: '2026-09-12',
      platform: '微信',
      contact: 'wx_snowleopard',
      notes: '带两盏手持补光棒',
      createdAt: now - 86400000,
    },
    {
      id: 'sample-4',
      clientName: '@奶糖兔兔',
      category: 'art-avatar',
      title: '兽聚吧唧用 Q版抱爪头像',
      stage: 'delivered',
      paymentStatus: 'paid',
      totalPrice: 220,
      depositAmount: 110,
      dueDate: '2026-08-18',
      platform: 'B站',
      contact: '@奶糖兔兔',
      notes: '已发高清透明底 PNG',
      createdAt: now - 86400000 * 5,
    },
  ]
}
