import { describe, expect, it } from 'vitest'
import {
  applySiteBackup,
  collectFurKitStorageEntries,
  describeBackupKey,
  formatByteSize,
  isFurKitStorageKey,
  parseSiteBackupJson,
  serializeSiteBackup,
} from '../siteBackup'

function createMemoryStorage(initial: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(initial))
  return {
    get length() {
      return map.size
    },
    key(idx: number) {
      return Array.from(map.keys())[idx] ?? null
    },
    getItem(k: string) {
      return map.get(k) ?? null
    },
    setItem(k: string, v: string) {
      map.set(k, v)
    },
    removeItem(k: string) {
      map.delete(k)
    },
    dump() {
      return Object.fromEntries(map.entries())
    },
  }
}

describe('siteBackup', () => {
  it('filters only valid furkit storage keys', () => {
    expect(isFurKitStorageKey('furkit:furselect:directory:v1')).toBe(true)
    expect(isFurKitStorageKey('furkit-furcomm-v1')).toBe(true)
    expect(isFurKitStorageKey('furkit-furcon-v1')).toBe(true)
    expect(isFurKitStorageKey('other-app-key')).toBe(false)
    expect(isFurKitStorageKey('__proto__')).toBe(false)
    expect(isFurKitStorageKey('')).toBe(false)
  })

  it('collects only furkit keys and round-trips serialize -> parse -> apply', () => {
    const src = createMemoryStorage({
      'furkit:furselect:directory:v1': JSON.stringify([{ name: '小白狐' }]),
      'furkit-furcomm-v1': JSON.stringify({ orders: [1, 2] }),
      unrelated_key: 'should-not-be-exported',
    })

    const collected = collectFurKitStorageEntries(src)
    expect(collected.map((e) => e.key)).toEqual([
      'furkit-furcomm-v1',
      'furkit:furselect:directory:v1',
    ])

    const json = serializeSiteBackup(collected, 'v1.4.1')
    const parsed = parseSiteBackupJson(json)
    expect(parsed).not.toBeNull()
    expect(parsed?.appVersion).toBe('v1.4.1')
    expect(parsed?.entries.length).toBe(2)

    const dst = createMemoryStorage({
      'furkit:furpack:v1': '{"checked":true}',
      keep_me: 'untouched',
    })

    // Merge preserves existing non-conflicting furkit keys & unrelated keys
    const mergedCount = applySiteBackup(dst, parsed!, 'merge')
    expect(mergedCount).toBe(2)
    expect(dst.getItem('furkit:furpack:v1')).toBe('{"checked":true}')
    expect(dst.getItem('furkit-furcomm-v1')).toBe(JSON.stringify({ orders: [1, 2] }))
    expect(dst.getItem('keep_me')).toBe('untouched')

    // Replace clears stale furkit keys while keeping unrelated browser keys safe
    const replacedCount = applySiteBackup(dst, parsed!, 'replace')
    expect(replacedCount).toBe(2)
    expect(dst.getItem('furkit:furpack:v1')).toBeNull()
    expect(dst.getItem('keep_me')).toBe('untouched')
  })

  it('rejects malformed JSON and strips unsafe non-furkit keys on parse', () => {
    expect(parseSiteBackupJson('not json')).toBeNull()
    expect(parseSiteBackupJson(JSON.stringify({ format: 'wrong', data: {} }))).toBeNull()

    const payload = JSON.stringify({
      format: 'furkit-site-backup',
      schemaVersion: 1,
      appVersion: 'v1.4.1',
      exportedAt: '2026-12-26T00:00:00Z',
      data: {
        'furkit:locale': 'zh',
        evil_other_key: 'hacked',
        'furkit:bad_type': 12345,
      },
    })
    const parsed = parseSiteBackupJson(payload)
    expect(parsed?.entries.map((e) => e.key)).toEqual(['furkit:locale'])
  })

  it('provides human-friendly bilingual labels and byte size formatting', () => {
    expect(describeBackupKey('furkit:furselect:directory:v1', true).label).toContain('毛毛通讯录')
    expect(describeBackupKey('furkit:furselect:directory:v1', false).label).toContain('Directory')
    expect(describeBackupKey('furkit:future:v1', true).label).toContain('furkit:future:v1')
    expect(formatByteSize(512)).toBe('512 B')
    expect(formatByteSize(2048)).toBe('2.0 KB')
  })
})
