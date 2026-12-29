import type { FursuiterGroup } from '../types'

const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
const digits = '23456789'
const validCode = /^[A-HJ-NP-Z]{2}[2-9]{2}$/

export type FieldEntry = { code: string, name: string, permission: 'ask' | 'private' | 'public' }

/** Display in the operator's workspace only. Keep names in credits and messages separate. */
export function fieldLabel(group: Pick<FursuiterGroup, 'name' | 'fieldCode'>): string {
  const name = group.name.trim()
  return group.fieldCode && group.fieldCode !== name
    ? name ? `${name} · ${group.fieldCode}` : group.fieldCode
    : name
}

export function nextFieldCode(groups: FursuiterGroup[], seed = Math.random()) {
  const used = new Set(groups.map(g => g.fieldCode))
  const size = letters.length ** 2 * digits.length ** 2
  const start = Math.floor(seed * size)
  for (let delta = 0; delta < size; delta++) {
    const n = (start + delta) % size
    const code = letters[Math.floor(n / 64 / letters.length)] + letters[Math.floor(n / 64) % letters.length]
      + digits[Math.floor(n / 8) % 8] + digits[n % 8]
    if (!used.has(code)) return code
  }
  throw new Error('请另开场次 / Code space full')
}

/** A portable roster must never inherit social profiles, replies, notes or filenames. */
export function serializeRoster(groups: FursuiterGroup[]) {
  return JSON.stringify({
    format: 'furkit-field-1',
    rows: groups.filter(g => g.fieldCode).map(g => ({
      code: g.fieldCode, name: g.name.slice(0, 64), permission: g.permission ?? 'ask',
    })),
  }, null, 2)
}

export function parseRoster(input: string, groups: FursuiterGroup[]) {
  const data = JSON.parse(input)
  const invalid = '请使用现场名单文件 / Invalid field roster'
  if (data?.format !== 'furkit-field-1' || !Array.isArray(data.rows) || data.rows.length > 5000) {
    throw new Error(invalid)
  }
  const taken = new Set(groups.map(g => g.fieldCode))
  const rows: FieldEntry[] = []
  let skipped = 0
  for (const r of data.rows) {
    if (typeof r?.code !== 'string' || !validCode.test(r.code) || typeof r.name !== 'string'
      || !r.name.trim() || r.name.length > 64 || !['ask', 'private', 'public'].includes(r.permission)) {
      throw new Error(invalid)
    }
    if (taken.has(r.code)) { skipped++; continue }
    taken.add(r.code)
    rows.push({ code: r.code, name: r.name.trim(), permission: r.permission })
  }
  return { rows, skipped }
}
