import type { ConDay, ConScheduleItem } from './conLogic'
import { sortScheduleItems } from './conLogic'

const TIME = /^(?:[01]\d|2[0-3]):[0-5]\d$/

export function validSlot(s: Pick<ConScheduleItem, 'startTime' | 'endTime'>) {
  return TIME.test(s.startTime) && TIME.test(s.endTime) && s.startTime < s.endTime
}

export function conDate(start: string, day: ConDay): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) return ''
  const d = new Date(start + 'T00:00:00Z')
  if (!Number.isFinite(d.getTime()) || !d.toISOString().startsWith(start)) return ''
  d.setUTCDate(d.getUTCDate() + Number(day[1]) - 1)
  return d.toISOString().slice(0, 10)
}

export function findOverlaps(items: ConScheduleItem[]) {
  const ids = new Set<string>()
  let latest: ConScheduleItem | undefined
  for (const slot of sortScheduleItems(items.filter(validSlot))) {
    if (latest && latest.day === slot.day && latest.endTime > slot.startTime) {
      ids.add(latest.id)
      ids.add(slot.id)
    }
    if (!latest || latest.day !== slot.day || slot.endTime > latest.endTime) latest = slot
  }
  return ids
}

function escapeValue(value: string) {
  return value.replace(/\\/g, '\\\\').replace(/\r\n|[\r\n]/g, '\\n').replace(/[,;]/g, '\\$&')
}

// Fold on Unicode character boundaries, including the continuation space.
function foldLine(line: string) {
  let count = 0
  let folded = ''
  for (const char of line) {
    const cp = char.codePointAt(0)!
    const n = cp < 128 ? 1 : cp < 2048 ? 2 : cp < 65536 ? 3 : 4
    if (count + n > 75) {
      folded += '\r\n '
      count = 1
    }
    folded += char
    count += n
  }
  return folded
}

/** Floating local times follow the clock at the venue. Private partner fields stay in the project. */
export function makeCalendar(start: string, items: ConScheduleItem[], now = new Date()) {
  if (!conDate(start, 'D1') || !items.length || items.some(i => !validSlot(i))) throw new Error('Invalid calendar period')
  const stamp = now.toISOString().split('.')[0].replace(/[-:]/g, '') + 'Z'
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//FurKit//FurCon//ZH', 'CALSCALE:GREGORIAN']
  for (const slot of sortScheduleItems(items)) {
    const date = conDate(start, slot.day).replace(/-/g, '')
    lines.push('BEGIN:VEVENT', 'UID:' + date + '-' + encodeURIComponent(slot.id) + '@furkit',
      'DTSTAMP:' + stamp,
      'DTSTART:' + date + 'T' + slot.startTime.replace(':', '') + '00',
      'DTEND:' + date + 'T' + slot.endTime.replace(':', '') + '00',
      'SUMMARY:' + escapeValue(slot.title))
    if (slot.location) lines.push('LOCATION:' + escapeValue(slot.location))
    lines.push('END:VEVENT')
  }
  lines.push('END:VCALENDAR')
  return lines.map(foldLine).join('\r\n') + '\r\n'
}
