import type { FursuiterGroup, FursuiterStatus, PhotoItem, SocialPlatform } from '../types'

export interface DeliveryRow {
  group: FursuiterGroup
  photoCount: number
  selectedCount: number
  contactSummary: string
  pickedFilenames: string[]
}

export interface DeliverySummary {
  rows: DeliveryRow[]
  totalGroups: number
  deliveredCount: number
  findingCount: number
  progressPct: number
}

import { pickedFor, recipients } from './proofing'

const PLATFORM_LABELS: Record<SocialPlatform, string> = {
  qq: 'QQ',
  xhs: '小红书',
  bilibili: 'B站',
  weibo: '微博',
  douyin: '抖音',
  twitter: 'X/Twitter',
  telegram: 'Telegram',
  other: '其他',
}

const STATUS_CYCLE: FursuiterStatus[] = ['finding', 'selecting', 'editing', 'delivered']

export function nextFursuiterStatus(current: FursuiterStatus): FursuiterStatus {
  const idx = STATUS_CYCLE.indexOf(current)
  return STATUS_CYCLE[(idx + 1) % STATUS_CYCLE.length]
}

export function formatContactSummary(group: FursuiterGroup): string {
  const valid = group.contacts.filter((c) => c.handle.trim())
  if (valid.length === 0) return ''
  return valid.map((c) => `${PLATFORM_LABELS[c.platform] || c.platform}: ${c.handle.trim()}`).join(' / ')
}

export function buildDeliverySummary(
  groups: FursuiterGroup[],
  photos: PhotoItem[],
): DeliverySummary {
  const rows: DeliveryRow[] = groups.map(group => ({
    group, photoCount: 0, selectedCount: 0, pickedFilenames: [], contactSummary: formatContactSummary(group),
  }))
  const byGroup = new Map(rows.map(r => [r.group.id, r]))
  // Walk each photo once. Older projects may repeat a tag on a shared photo.
  for (const p of photos) {
    const { groupIds } = p
    const ids = groupIds.length > 1 ? new Set(groupIds) : groupIds
    for (const id of ids) {
      const row = byGroup.get(id)
      if (!row) continue
      row.photoCount++
      if (pickedFor(p, id)) {
        row.selectedCount++
        row.pickedFilenames.push(p.jpgName || p.rawNames[0] || p.stem)
      }
    }
  }

  const totalGroups = rows.length
  const deliveredCount = rows.filter((r) => r.group.status === 'delivered').length
  const findingCount = rows.filter((r) => r.group.status === 'finding').length
  const progressPct = totalGroups > 0 ? Math.round((deliveredCount / totalGroups) * 100) : 0

  return { rows, totalGroups, deliveredCount, findingCount, progressPct }
}

/** A missing selection must never silently become a promise to deliver the entire group. */
export function initialDeliveryCount(row: DeliveryRow): string {
  return row.selectedCount > 0 ? String(row.selectedCount) : ''
}

export function deliveryCount(input: string, total: number): number | null {
  if (!/^[0-9]+$/.test(input.trim())) return null
  const count = Number(input)
  return Number.isSafeInteger(count) && count > 0 && count <= total ? count : null
}

/**
 * Generate a polite, ready-to-paste return-photo DM tailored for a single fursuiter.
 */
export function buildReturnPhotoDm(
  group: FursuiterGroup,
  photoCount: number,
  eventName: string,
  photographer: string,
  isZh = true,
): string {
  if (!Number.isSafeInteger(photoCount) || photoCount <= 0) return ''
  const nickname = group.name.trim()
  const name = nickname && nickname !== group.fieldCode ? nickname : (isZh ? '毛毛' : 'there')
  const ev = eventName.trim()
  const photog = photographer.trim()

  if (!isZh) {
    const lines = [
      `Hi ${name}! 🐾`,
      ev
        ? `I’m sending you ${photoCount} ${photoCount === 1 ? 'photo' : 'photos'} from ${ev}.`
        : `I’m sending you ${photoCount} ${photoCount === 1 ? 'photo' : 'photos'}.`,
      'Please check with everyone pictured before reposting. Credits:',
      [
        `Fursuiter: ${name}`,
        group.maker.trim() ? `Maker: ${group.maker.trim()}` : '',
        photog ? `Photo: ${photog}` : '',
      ]
        .filter(Boolean)
        .join(' · '),
    ]
    return lines.join('\n')
  }

  const lines = [
    `${name} 老师你好呀！🐾`,
    ev
      ? `【${ev}】这次给你发来 ${photoCount} 张照片，请查收～`
      : `这次给你发来 ${photoCount} 张照片，请查收～`,
    '发动态前请和所有出镜者确认。需要署名时可以复制下面这行。',
    [
      `🐾 出镜：${name}`,
      group.maker.trim() ? `🧵 装师：${group.maker.trim()}` : '',
      photog ? `📸 摄影：${photog}` : '',
    ]
      .filter(Boolean)
      .join(' ｜ '),
  ]
  return lines.join('\n')
}

function escapeCsvCell(text: string): string {
  const flat = text.replace(/[\r\n\t]+/g, ' ')
  const clean = /^\s*[=+\-@]/.test(flat) ? "'" + flat : flat
  if (/[",]/.test(clean)) {
    return `"${clean.replace(/"/g, '""')}"`
  }
  return clean
}

/** The most restrictive note on a group shot applies to every copy. */
export function permissionFor(p: PhotoItem, groups: Map<string, FursuiterGroup>) {
  const notes = p.groupIds.map(id => groups.get(id)?.permission)
  if (notes.includes('private')) return 'private'
  return notes.length && notes.every(v => v === 'public') ? 'public' : 'ask'
}

export function buildPickListCsv(groups: FursuiterGroup[], photos: PhotoItem[]): string {
  const lookup = new Map(groups.map(g => [g.id, g]))
  const labels = { ask: '待确认', private: '仅私发', public: '已记录可公开' }
  const rows = [['现场码', '返给谁', '文件夹', '原文件', '合照人数', '发布备注', '返图状态']]
  for (const p of photos) {
    if (!p.selected) continue
    const to = recipients(p)
    const label = labels[permissionFor(p, lookup)]
    for (const id of to.length ? to : ['']) {
      const g = lookup.get(id)
      rows.push([g?.fieldCode ?? '', g?.name ?? '摄影师自选 · 未指派', p.directory,
        p.jpgName || p.rawNames[0] || p.stem, String(p.groupIds.length), label, g ? STATUS_ZH[g.status] : '待核对'])
    }
  }
  return '\uFEFF' + rows.map(row => row.map(escapeCsvCell).join(',')).join('\r\n')
}

const STATUS_ZH: Record<FursuiterStatus, string> = {
  finding: '找人中',
  selecting: '选片中',
  editing: '修图中',
  delivered: '已返图',
}

/**
 * Export a UTF-8 BOM CSV file of all fursuiters & delivery tracking statuses for Excel/Numbers.
 */
export function buildDeliveryTrackerCsv(rows: DeliveryRow[], eventName = ''): string {
  const header = ['活动名称', '毛毛称呼', '返图状态', '张数', '已选张数', '联系方式', '装师', '备注']
  const lines = [header.map(escapeCsvCell).join(',')]
  for (const r of rows) {
    lines.push(
      [
        eventName,
        r.group.name,
        STATUS_ZH[r.group.status] || r.group.status,
        String(r.photoCount),
        String(r.selectedCount),
        r.contactSummary,
        r.group.maker,
        r.group.notes,
      ]
        .map(escapeCsvCell)
        .join(','),
    )
  }
  return `\uFEFF${lines.join('\r\n')}`
}
