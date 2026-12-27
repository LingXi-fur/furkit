import { describe, expect, it } from 'vitest'
import type { FursuiterGroup, PhotoItem } from '../../types'
import {
  buildDeliverySummary,
  buildDeliveryTrackerCsv,
  buildReturnPhotoDm,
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
