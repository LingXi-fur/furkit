import { describe, expect, it } from 'vitest'
import {
  buildScheduleShareText,
  calculateConBudget,
  CON_PRESETS,
  createDefaultConBudget,
  createDefaultConProfile,
  createSampleConSchedule,
  parseFurConBackupJson,
  serializeFurConBackup,
  sortScheduleItems,
  type ConBudgetInput,
  type ConEventProfile,
  type ConScheduleItem,
} from '../conLogic'

describe('FurCon core logic (兽聚日程排序 / 拼房预算 / 行程文案 / JSON备份)', () => {
  it('sorts schedule items by day (D1 < D2 < D3) and startTime ascending without mutating input', () => {
    const unsorted: ConScheduleItem[] = [
      {
        id: '3',
        day: 'D3',
        startTime: '14:00',
        endTime: '15:30',
        type: 'freebie',
        title: 'D3 无料互换',
        location: '大厅',
        partner: '',
        openForShoot: true,
      },
      {
        id: '1b',
        day: 'D1',
        startTime: '15:00',
        endTime: '16:30',
        type: 'shoot',
        title: 'D1 下午约拍',
        location: '连廊',
        partner: '@灵汐',
        openForShoot: false,
      },
      {
        id: '2',
        day: 'D2',
        startTime: '10:00',
        endTime: '11:30',
        type: 'group-photo',
        title: 'D2 大合照',
        location: '主舞台',
        partner: '',
        openForShoot: true,
      },
      {
        id: '1a',
        day: 'D1',
        startTime: '09:30',
        endTime: '11:00',
        type: 'fursuit',
        title: 'D1 上午出毛',
        location: '中庭',
        partner: '',
        openForShoot: true,
      },
      {
        id: '2b',
        day: 'D2',
        startTime: '09:00',
        endTime: '09:45',
        type: 'rest',
        title: 'D2 早餐整理',
        location: '酒店',
        partner: '',
        openForShoot: false,
      },
    ]

    const snapshot = unsorted.map((i) => i.id)
    const sorted = sortScheduleItems(unsorted)

    expect(sorted.map((i) => i.id)).toEqual(['1a', '1b', '2b', '2', '3'])
    // Original array remains untouched
    expect(unsorted.map((i) => i.id)).toEqual(snapshot)
  })

  it('calculates single-room vs multi-roommate hotel split and total convention budget accurately', () => {
    const base: ConBudgetInput = {
      ticketPrice: 360,
      transportPrice: 600,
      hotelPerNight: 600,
      hotelNights: 3,
      roommates: 1,
      foodPerDay: 120,
      days: 3,
      freebiesCost: 180,
      photoShootBudget: 300,
      miscBudget: 200,
    }

    const solo = calculateConBudget(base)
    expect(solo.hotelTotal).toBe(1800)
    expect(solo.sharedHotelPerPerson).toBe(1800)
    expect(solo.sharedSavings).toBe(0)
    expect(solo.foodTotal).toBe(360)
    expect(solo.grandTotal).toBe(360 + 600 + 1800 + 360 + 180 + 300 + 200)
    expect(solo.items.reduce((s, item) => s + item.amount, 0)).toBe(solo.grandTotal)

    const duo = calculateConBudget({ ...base, roommates: 2 })
    expect(duo.hotelTotal).toBe(1800)
    expect(duo.sharedHotelPerPerson).toBe(900)
    expect(duo.sharedSavings).toBe(900)
    expect(duo.grandTotal).toBe(solo.grandTotal - 900)
    expect(duo.items.reduce((s, item) => s + item.amount, 0)).toBe(duo.grandTotal)

    const trio = calculateConBudget({ ...base, roommates: 3 })
    expect(trio.hotelTotal).toBe(1800)
    expect(trio.sharedHotelPerPerson).toBe(600)
    expect(trio.sharedSavings).toBe(1200)
    expect(trio.grandTotal).toBe(solo.grandTotal - 1200)

    // Invalid roommate count (0 or negative) safely clamps to 1
    const safeClamp = calculateConBudget({ ...base, roommates: 0, miscBudget: -50 })
    expect(safeClamp.sharedHotelPerPerson).toBe(1800)
    expect(safeClamp.sharedSavings).toBe(0)
    expect(safeClamp.items.find((i) => i.key === 'misc')?.amount).toBe(0)
  })

  it('builds copy-pasteable schedule share text in Chinese and English with open slot highlights', () => {
    const profile: ConEventProfile = {
      conName: '极兽聚 2026 (SFF)',
      dateRange: '2026.07.31 - 08.02',
      city: '上海',
      ownerName: '@白茶狐',
      fursuitName: '白茶',
      contactHint: 'QQ 10086 滴滴抓毛',
      showOpenSlotsBadge: true,
    }
    const items: ConScheduleItem[] = [
      {
        id: 'b',
        day: 'D2',
        startTime: '15:00',
        endTime: '16:30',
        type: 'rest',
        title: '午休吹风扇',
        location: '酒店',
        partner: '',
        openForShoot: false,
      },
      {
        id: 'a',
        day: 'D1',
        startTime: '10:30',
        endTime: '12:00',
        type: 'fursuit',
        title: '大厅出毛巡游',
        location: '主会场中庭',
        partner: '@糯米',
        openForShoot: true,
      },
    ]

    const zh = buildScheduleShareText(profile, items, true)
    expect(zh).toContain('极兽聚 2026 (SFF)')
    expect(zh).toContain('@白茶狐')
    expect(zh).toContain('D1 · 首日开展')
    expect(zh).toContain('D2 · 核心高潮日')
    expect(zh).toContain('[可约拍/可抓]')
    expect(zh).toContain('QQ 10086 滴滴抓毛')
    // D1 should appear before D2 even though input was reversed
    expect(zh.indexOf('D1 · 首日开展')).toBeLessThan(zh.indexOf('D2 · 核心高潮日'))
    // Closed rest slot should not carry the open tag
    const restLine = zh.split('\n').find((line) => line.includes('午休吹风扇'))
    expect(restLine).toBeDefined()
    expect(restLine).not.toContain('[可约拍/可抓]')

    const en = buildScheduleShareText(profile, items, false)
    expect(en).toContain('Fursuit & Shoot Schedule')
    expect(en).toContain('D1 · Opening Day')
    expect(en).toContain('[Open for Shoot / Meet]')
    expect(en).toContain('QQ 10086 滴滴抓毛')

    const hiddenBadge = buildScheduleShareText(
      { ...profile, showOpenSlotsBadge: false },
      items,
      true,
    )
    expect(hiddenBadge).not.toContain('[可约拍/可抓]')
  })

  it('round-trips JSON backup safely and rejects invalid or malformed JSON', () => {
    const profile = createDefaultConProfile()
    const items = createSampleConSchedule()
    const budget = { ...createDefaultConBudget(), roommates: 3, hotelPerNight: 750 }

    const serialized = serializeFurConBackup(profile, items, budget)
    const parsed = parseFurConBackupJson(serialized)

    expect(parsed).not.toBeNull()
    expect(parsed!.version).toBe(1)
    expect(parsed!.profile.conName).toBe(profile.conName)
    expect(parsed!.profile.ownerName).toBe(profile.ownerName)
    expect(parsed!.items.length).toBe(items.length)
    expect(parsed!.items[0].title).toBe(items[0].title)
    expect(parsed!.budget.roommates).toBe(3)
    expect(parsed!.budget.hotelPerNight).toBe(750)

    expect(parseFurConBackupJson('{not valid json')).toBeNull()
    expect(parseFurConBackupJson('null')).toBeNull()
    expect(parseFurConBackupJson('{"foo": 123}')).toBeNull()
    expect(parseFurConBackupJson('{"items": []}')).toBeNull()
  })

  it('provides active 2026 Chinese furry con presets and realistic 3-day sample schedule', () => {
    const presetNames = CON_PRESETS.map((p) => p.conName)
    expect(presetNames).toEqual([
      '极兽聚 2026 (SFF)',
      '冬兽聚 2026 (WFF)',
      '你好兽聚 2026 (Hi Furry)',
      '万兽吉',
      '得闲兽聚',
      '自定义兽聚',
    ])

    const sample = createSampleConSchedule()
    const days = new Set(sample.map((s) => s.day))
    const types = new Set(sample.map((s) => s.type))
    expect(days).toEqual(new Set(['D1', 'D2', 'D3']))
    expect(types.has('fursuit')).toBe(true)
    expect(types.has('shoot')).toBe(true)
    expect(types.has('group-photo')).toBe(true)
    expect(types.has('freebie')).toBe(true)
    expect(types.has('rest')).toBe(true)
  })
})
