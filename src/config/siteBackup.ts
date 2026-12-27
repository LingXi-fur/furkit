import { FURKIT_VERSION } from './community'

export const SITE_BACKUP_FORMAT = 'furkit-site-backup'
export const SITE_BACKUP_SCHEMA_VERSION = 1

export interface SiteBackupEntry {
  key: string
  value: string
  bytes: number
}

export interface ParsedSiteBackup {
  appVersion: string
  exportedAt: string
  entries: SiteBackupEntry[]
}

export type StorageReader = Pick<Storage, 'length' | 'key' | 'getItem'>
export type StorageWriter = Pick<Storage, 'length' | 'key' | 'setItem' | 'removeItem'>

const KEY_LABELS: Record<string, { emoji: string; zh: string; en: string }> = {
  'furkit:furselect:directory:v1': {
    emoji: '📇',
    zh: 'FurSelect · 毛毛通讯录与返图渠道',
    en: 'FurSelect · Fursuiter Contact Directory',
  },
  'furkit:furselect:session:v2': {
    emoji: '📸',
    zh: 'FurSelect · 当前毛选片分组工程草稿',
    en: 'FurSelect · Active Grouping Session',
  },
  'furkit:furselect:prefs:v1': {
    emoji: '⚙️',
    zh: 'FurSelect · 摄影署名与导出偏好',
    en: 'FurSelect · Photographer & Export Prefs',
  },
  'furkit:furframe:prefs:v1': {
    emoji: '🖼️',
    zh: 'FurFrame · 画框版式、摄影署名与签名水印',
    en: 'FurFrame · Frame Style, Credits & PNG Logo',
  },
  'furkit-furcomm-v1': {
    emoji: '📋',
    zh: 'FurComm · 约稿排单看板与画师档',
    en: 'FurComm · Commission Queue & Profile',
  },
  'furkit:furcard:profile:v1': {
    emoji: '🪪',
    zh: 'FurCard · 毛毛电子名片 / 返图锁屏卡',
    en: 'FurCard · Fursuiter Card & Lockscreen',
  },
  'furkit-furcon-v1': {
    emoji: '🗓️',
    zh: 'FurCon · 兽聚日程与拼房 AA 预算',
    en: 'FurCon · Con Schedule & Budget',
  },
  'furkit:furref:v1': {
    emoji: '🎨',
    zh: 'FurRef · 兽设说明书草稿与色板',
    en: 'FurRef · Ref Sheet Draft & Palette',
  },
  'furkit:pawtalk:custom:v1': {
    emoji: '🐺',
    zh: 'PawTalk · 毛爪大字板自定义短语',
    en: 'PawTalk · Custom Phrases',
  },
  'furkit:pawtalk:badge:v1': {
    emoji: '🏷️',
    zh: 'PawTalk · 全屏返图名片信息',
    en: 'PawTalk · Fullscreen Badge Card',
  },
  'furkit:furpack:v1': {
    emoji: '🧳',
    zh: 'FurPack · 出毛行李检查清单',
    en: 'FurPack · Suiting Packing Checklist',
  },
  'furkit:furcare:logs:v1': {
    emoji: '🧼',
    zh: 'FurCare · 兽装穿戴与清洗保养日记',
    en: 'FurCare · Suit Wear & Wash Logs',
  },
  'furkit:locale': {
    emoji: '🌐',
    zh: 'FurKit · 界面语言偏好',
    en: 'FurKit · Language Preference',
  },
}

/**
 * Only allow legitimate FurKit-namespaced localStorage keys.
 */
export function isFurKitStorageKey(key: string): boolean {
  if (!key || key === '__proto__' || key === 'constructor' || key === 'prototype') {
    return false
  }
  return /^furkit[:\-]/i.test(key)
}

export function describeBackupKey(key: string, isZh = true): { emoji: string; label: string } {
  const hit = KEY_LABELS[key]
  if (hit) {
    return { emoji: hit.emoji, label: isZh ? hit.zh : hit.en }
  }
  return {
    emoji: '🐾',
    label: isZh ? `其他 FurKit 数据 (${key})` : `Other FurKit Data (${key})`,
  }
}

export function utf8ByteLength(text: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(text).length
  }
  return text.length * 2
}

export function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function collectFurKitStorageEntries(storage: StorageReader): SiteBackupEntry[] {
  const entries: SiteBackupEntry[] = []
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i)
    if (!key || !isFurKitStorageKey(key)) continue
    const value = storage.getItem(key)
    if (typeof value !== 'string') continue
    entries.push({
      key,
      value,
      bytes: utf8ByteLength(value),
    })
  }
  entries.sort((a, b) => a.key.localeCompare(b.key))
  return entries
}

export function serializeSiteBackup(
  entries: SiteBackupEntry[],
  appVersion = FURKIT_VERSION,
): string {
  const data: Record<string, string> = {}
  for (const item of entries) {
    if (isFurKitStorageKey(item.key)) {
      data[item.key] = item.value
    }
  }
  return JSON.stringify(
    {
      format: SITE_BACKUP_FORMAT,
      schemaVersion: SITE_BACKUP_SCHEMA_VERSION,
      appVersion,
      exportedAt: new Date().toISOString(),
      entryCount: Object.keys(data).length,
      data,
    },
    null,
    2,
  )
}

export function parseSiteBackupJson(raw: string): ParsedSiteBackup | null {
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
    const obj = parsed as Record<string, unknown>
    if (obj.format !== SITE_BACKUP_FORMAT) return null
    if (!obj.data || typeof obj.data !== 'object' || Array.isArray(obj.data)) return null

    const rawData = obj.data as Record<string, unknown>
    const entries: SiteBackupEntry[] = []
    for (const key of Object.keys(rawData)) {
      if (!isFurKitStorageKey(key)) continue
      const val = rawData[key]
      if (typeof val !== 'string') continue
      entries.push({
        key,
        value: val,
        bytes: utf8ByteLength(val),
      })
    }
    entries.sort((a, b) => a.key.localeCompare(b.key))

    return {
      appVersion: typeof obj.appVersion === 'string' ? obj.appVersion : 'unknown',
      exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : '',
      entries,
    }
  } catch {
    return null
  }
}

export function applySiteBackup(
  storage: StorageWriter,
  backup: ParsedSiteBackup,
  mode: 'merge' | 'replace' = 'merge',
): number {
  if (mode === 'replace') {
    const existingKeys: string[] = []
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i)
      if (k && isFurKitStorageKey(k)) {
        existingKeys.push(k)
      }
    }
    for (const k of existingKeys) {
      storage.removeItem(k)
    }
  }

  let applied = 0
  for (const item of backup.entries) {
    if (!isFurKitStorageKey(item.key)) continue
    storage.setItem(item.key, item.value)
    applied++
  }
  return applied
}
