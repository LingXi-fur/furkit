import { describe, expect, it } from 'vitest'
import { conDate, findOverlaps, makeCalendar, validSlot } from '../conCalendar'
import { createDefaultConBudget, createDefaultConProfile, parseFurConBackupJson, serializeFurConBackup, type ConScheduleItem } from '../conLogic'

const slot: ConScheduleItem = {
  id: 'abc', day: 'D2', startTime: '09:30', endTime: '10:00', type: 'shoot',
  location: '2F, 中庭;A', partner: '私密姓名', title: '合影🐾'.repeat(23) + '\n再见', openForShoot: false,
}

describe('portable con schedules', () => {
  it('rolls dates over year and leap boundaries without relying on the local UTC offset', () => {
    expect(conDate('2026-12-31', 'D2')).toBe('2027-01-01')
    expect(conDate('2028-02-28', 'D3')).toBe('2028-03-01')
    expect(conDate('2027-02-29', 'D1')).toBe('')
    const json = serializeFurConBackup({ ...createDefaultConProfile(), startDate: '2027-06-01' }, [], createDefaultConBudget())
    expect(parseFurConBackupJson(json)?.profile.startDate).toBe('2027-06-01')
  })
  it('flags nested overlaps, ignores adjacent times and other days', () => {
    expect(validSlot({ ...slot, endTime: '09:30' })).toBe(false)
    expect(validSlot({ ...slot, startTime: '23:30' })).toBe(false)
    const ids = findOverlaps([slot, { ...slot, id: 'b', startTime: '09:45', endTime: '09:51' },
      { ...slot, id: 'c', day: 'D1' }, { ...slot, id: 'd', startTime: '10:00', endTime: '10:30' },
      { ...slot, id: 'e', startTime: '09:55' }])
    expect([...ids].sort()).toEqual(['abc', 'b', 'e'])
  })
  it('folds Chinese text at 75 UTF-8 bytes, escapes locations, and keeps partner private', () => {
    const ics = makeCalendar('2026-12-31', [slot])
    expect(ics).toContain('DTSTART:20270101T093000\r\nDTEND:20270101T100000')
    expect(ics).not.toContain(slot.partner)
    expect(ics).toContain('2F\\, 中庭\\;A')
    expect(ics.replace(/\r\n /g, '')).toContain(slot.title.replace('\n', '\\n'))
    for (const line of ics.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75)
  })
})
