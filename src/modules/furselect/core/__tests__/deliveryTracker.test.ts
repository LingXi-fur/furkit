import { describe, expect, it } from 'vitest'
import type { FursuiterGroup, PhotoItem } from '../../types'
import {
  buildDeliverySummary,
  buildDeliveryTrackerCsv,
  buildReturnPhotoDm,
  deliveryCount,
  initialDeliveryCount,
  nextFursuiterStatus,
} from '../deliveryTracker'

const mockGroups: FursuiterGroup[] = [
  {
    id: 'g1',
    name: '白茶狐',
    characterName: '白茶',
    maker: '雪境工坊',
    color: '#f59e0b',
    status: 'delivered',
    contacts: [{ platform: 'xhs', handle: '@白茶狐' }],
    replyInput: '',
    notes: '蓝色围巾',
  },
  {
    id: 'g2',
    name: '星云狼',
    characterName: '星云',
    maker: '',
    color: '#6366f1',
    status: 'finding',
    contacts: [{ platform: 'qq', handle: '123456' }],
    replyInput: '',
    notes: 'A区门口',
  },
]

const mockPhotos: PhotoItem[] = [
  {
    id: 'p1',
    index: 1,
    code: '01',
    stem: 'DSC_0001',
    directory: '',
    jpgName: 'DSC_0001.JPG',
    rawFiles: [],
    rawNames: [],
    rawRelativePaths: [],
    rawFormats: [],
    sidecarFiles: [],
    sidecarNames: [],
    pairedAcrossFolders: false,
    lastModified: 0,
    previewSource: 'jpg',
    previewStatus: 'ready',
    selected: true,
    groupIds: ['g1'],
  },
  {
    id: 'p2',
    index: 2,
    code: '02',
    stem: 'DSC_0002',
    directory: '',
    jpgName: 'DSC_0002.JPG',
    rawFiles: [],
    rawNames: [],
    rawRelativePaths: [],
    rawFormats: [],
    sidecarFiles: [],
    sidecarNames: [],
    pairedAcrossFolders: false,
    lastModified: 0,
    previewSource: 'jpg',
    previewStatus: 'ready',
    selected: false,
    groupIds: ['g1', 'g2'],
  },
]

describe('FurSelect deliveryTracker', () => {
  it('computes per-fursuiter counts and delivery percentage accurately', () => {
    const summary = buildDeliverySummary(mockGroups, mockPhotos)
    expect(summary.totalGroups).toBe(2)
    expect(summary.deliveredCount).toBe(1)
    expect(summary.findingCount).toBe(1)
    expect(summary.progressPct).toBe(50)
    expect(summary.rows[0].photoCount).toBe(2)
    expect(summary.rows[0].selectedCount).toBe(1)
    expect(summary.rows[0].contactSummary).toBe('小红书: @白茶狐')
    expect(summary.rows[1].photoCount).toBe(1)
  })

  it('cycles statuses cleanly and builds personalized return-photo DMs & UTF-8 BOM CSV', () => {
    expect(nextFursuiterStatus('finding')).toBe('selecting')
    expect(nextFursuiterStatus('delivered')).toBe('finding')

    const dm = buildReturnPhotoDm(mockGroups[0], 5, '极兽聚 2026', '@灵汐摄影', true)
    expect(dm).toContain('白茶狐')
    expect(dm).toContain('极兽聚 2026')
    expect(dm).toContain('5 张')
    expect(dm).toContain('雪境工坊')
    expect(dm).toContain('@灵汐摄影')

    const summary = buildDeliverySummary(mockGroups, mockPhotos)
    const csv = buildDeliveryTrackerCsv(summary.rows, '极兽聚 2026')
    expect(csv.startsWith('\uFEFF')).toBe(true)
    expect(csv).toContain('白茶狐,已返图,2,1,小红书: @白茶狐,雪境工坊')
  })
})

describe('draft a DM without changing picks', () => {
  it('defaults only to this person’s picks, including a shared shot once', () => {
    const shared = { ...mockPhotos[0], groupIds: ['g1', 'g2', 'g2'], pickedBy: ['g1'], selected: true }
    const [a, b] = buildDeliverySummary(mockGroups, [shared]).rows
    expect(a.pickedFilenames).toEqual([shared.jpgName])
    expect(initialDeliveryCount(a)).toBe('1')
    expect(b.photoCount).toBe(1)
    expect(b.pickedFilenames).toEqual([])
    expect(initialDeliveryCount(b)).toBe('')
    expect(deliveryCount(initialDeliveryCount(b), b.photoCount)).toBeNull()
  })

  it('supports explicit partial and full delivery without changing selections', () => {
    const [a] = buildDeliverySummary(mockGroups, mockPhotos).rows
    expect(deliveryCount('01', a.photoCount)).toBe(1)
    expect(deliveryCount('2', a.photoCount)).toBe(2)
    expect(initialDeliveryCount(a)).toBe('1')
    for (const text of ['3', '', '0', '1.1', '-1', '1e0', '0x1', '1 张']) {
      expect(deliveryCount(text, a.photoCount)).toBeNull()
    }
    expect(deliveryCount('1', 0)).toBeNull()
  })

  it('excludes private contacts, notes and filenames and never claims zero photos', () => {
    const dm = buildReturnPhotoDm(mockGroups[1], 1, 'show', 'photo', false)
    expect(dm).toContain('1 photo from show')
    expect(dm).not.toMatch(/123456|A区门口|DSC_|QQ/)
    expect(buildReturnPhotoDm({ ...mockGroups[1], name: 'AB23', fieldCode: 'AB23' }, 1, '', '')).not.toContain('AB23')
    expect(buildReturnPhotoDm(mockGroups[1], 0, '', '')).toBe('')
    expect(buildReturnPhotoDm(mockGroups[1], 1.5, '', '')).toBe('')
  })
})
