import { describe, expect, it } from 'vitest'
import {
  buildBookingConfirmationText,
  calculateCommissionQuote,
  createSampleOrders,
  maskClientName,
  nextCommissionStage,
  parseCommBackupJson,
  serializeCommBackup,
  summarizeQueueFinance,
  type StudioProfile,
} from '../commLogic'

describe('FurComm core logic (排单进度 / 智能报价 / 防鸽确认单 / JSON备份)', () => {
  it('masks client handles safely for public queue posters', () => {
    expect(maskClientName('@白茶狐')).toBe('@白*狐')
    expect(maskClientName('@星云雪豹')).toBe('@星**豹')
    expect(maskClientName('小狸')).toBe('小*')
    expect(maskClientName('AlphaWolf')).toBe('A***f')
  })

  it('calculates transparent commission quote with extra characters, rush, and buyout multipliers', () => {
    const q = calculateCommissionQuote({
      category: 'photo-outdoor',
      basePrice: 500,
      extraCharacters: 1,
      extraCharacterRate: 0.6,
      complexityAddOn: 100,
      rushMultiplier: 1.5,
      usageMultiplier: 1.5,
      depositRatio: 0.5,
    })
    // pre = 500 + 300 + 100 = 900; rush = 450 => 1350; usage = 675 => 2025
    expect(q.extraCharCost).toBe(300)
    expect(q.preMultiplierTotal).toBe(900)
    expect(q.rushFee).toBe(450)
    expect(q.usageFee).toBe(675)
    expect(q.finalTotal).toBe(2025)
    expect(q.depositAmount).toBe(1013)
    expect(q.balanceAmount).toBe(1012)
  })

  it('summarizes queue stage counts and collected vs remaining cash flow accurately', () => {
    const samples = createSampleOrders()
    const summary = summarizeQueueFinance(samples)
    expect(summary.totalCount).toBe(4)
    expect(summary.activeCount).toBe(3)
    expect(summary.deliveredCount).toBe(1)
    expect(summary.totalOrderValue).toBe(300 + 780 + 680 + 220)
    // deposit on 3 orders (150+390+200) + paid full on 4th (220) = 960
    expect(summary.collectedAmount).toBe(960)
    expect(summary.remainingAmount).toBe(1980 - 960)

    expect(nextCommissionStage('queued')).toBe('sketching')
    expect(nextCommissionStage('sketching')).toBe('polishing')
    expect(nextCommissionStage('polishing')).toBe('delivered')
    expect(nextCommissionStage('delivered')).toBe('queued')
  })

  it('generates anti-flaking booking confirmation text in Chinese and English', () => {
    const quote = calculateCommissionQuote({
      category: 'photo-con',
      basePrice: 300,
      extraCharacters: 0,
      extraCharacterRate: 0.7,
      complexityAddOn: 0,
      rushMultiplier: 1,
      usageMultiplier: 1,
      depositRatio: 0.5,
    })
    const zh = buildBookingConfirmationText(
      {
        creatorName: '灵汐摄影',
        clientName: '@白茶狐',
        projectSummary: '极兽聚 D1 场照精修 15 张',
        scheduleOrDeadline: '2026-08-22',
        freeRevisions: 2,
        allowPublicDisplay: true,
        usageScopeZh: '个人展示 / 社媒返图（非商用）',
        usageScopeEn: 'Personal display only',
        extraNote: '提供原片选片联系表',
      },
      quote,
      true,
    )
    expect(zh).toContain('总价 ¥300（定金 ¥150 / 尾款 ¥150）')
    expect(zh).toContain('免费小改 2 次')
    expect(zh).toContain('禁止喂图 AI')

    const en = buildBookingConfirmationText(
      {
        creatorName: 'LingXi Photo',
        clientName: '@WhiteFox',
        projectSummary: 'Con Fursuit Set',
        scheduleOrDeadline: '2026-08-22',
        freeRevisions: 2,
        allowPublicDisplay: false,
        usageScopeZh: '非商用',
        usageScopeEn: 'Personal use only',
        extraNote: '',
      },
      quote,
      false,
    )
    expect(en).toContain('Total: ¥300')
    expect(en).toContain('Private — do not post publicly')
  })

  it('round-trips JSON backup safely and rejects malformed input', () => {
    const profile: StudioProfile = {
      creatorName: '白狐毛摄',
      contactHint: 'QQ 12345',
      openStatus: 'waitlist',
      notice: '测试公告',
      maskClientNames: true,
      includeDeliveredInPoster: true,
    }
    const orders = createSampleOrders()
    const raw = serializeCommBackup(profile, orders)
    const parsed = parseCommBackupJson(raw)
    expect(parsed).not.toBeNull()
    expect(parsed!.profile.creatorName).toBe('白狐毛摄')
    expect(parsed!.profile.openStatus).toBe('waitlist')
    expect(parsed!.orders.length).toBe(4)

    expect(parseCommBackupJson('{not valid json')).toBeNull()
    expect(parseCommBackupJson('{"foo": 123}')).toBeNull()
  })
})
