import { describe, expect, it } from 'vitest'
import {
  buildFindPostCaption,
  collectFindPosterItems,
  formatFindBadge,
  indexToBadgeLetter,
} from '../findPosterRenderer'
import type { FursuiterGroup, PhotoItem } from '../../types'

describe('findPosterRenderer (兽聚捞毛寻人拼图与配文生成)', () => {
  it('converts indices to clean A..Z, AA.. badges and padded numbers', () => {
    expect(indexToBadgeLetter(0)).toBe('A')
    expect(indexToBadgeLetter(25)).toBe('Z')
    expect(indexToBadgeLetter(26)).toBe('AA')
    expect(formatFindBadge(0, 'numbers')).toBe('01')
  })

  it('collects cover photos per unfound group and generates ready-to-post social captions', () => {
    const groups: FursuiterGroup[] = [
      {
        id: 'g1',
        name: '极地白狐',
        characterName: '',
        maker: '',
        color: '#d97706',
        status: 'finding',
        contacts: [],
        replyInput: '',
        notes: '中庭戴蓝白围巾',
      },
      {
        id: 'g2',
        name: '赛博哈士奇',
        characterName: '',
        maker: '',
        color: '#0284c7',
        status: 'finding',
        contacts: [],
        replyInput: '',
        notes: '霓虹走廊夹克',
      },
    ]

    const photos: PhotoItem[] = [
      {
        id: 'p1',
        index: 1,
        code: '01',
        stem: 'DSC_8012',
        directory: '',
        rawFiles: [],
        rawNames: [],
        rawRelativePaths: [],
        rawFormats: [],
        sidecarFiles: [],
        sidecarNames: [],
        pairedAcrossFolders: false,
        lastModified: 1000,
        previewSource: 'demo',
        previewStatus: 'ready',
        groupIds: ['g1'],
        selected: false,
      },
      {
        id: 'p2',
        index: 2,
        code: '02',
        stem: 'DSC_8031',
        directory: '',
        rawFiles: [],
        rawNames: [],
        rawRelativePaths: [],
        rawFormats: [],
        sidecarFiles: [],
        sidecarNames: [],
        pairedAcrossFolders: false,
        lastModified: 2000,
        previewSource: 'demo',
        previewStatus: 'ready',
        groupIds: ['g2'],
        selected: false,
      },
    ]

    const items = collectFindPosterItems(groups, photos, 'letters')
    expect(items).toHaveLength(2)
    expect(items[0].badge).toBe('A')
    expect(items[1].badge).toBe('B')

    const xhs = buildFindPostCaption(items, {
      eventName: '极兽聚 2026',
      photographerHandle: '@星野毛摄',
      contactHint: '评论区艾特或私信我',
      platform: 'xhs-weibo',
    })
    expect(xhs).toContain('极兽聚 2026 返图捞毛')
    expect(xhs).toContain('编号 A（共 1 张 · 中庭戴蓝白围巾）')
    expect(xhs).toContain('编号 B（共 1 张 · 霓虹走廊夹克）')
    expect(xhs).toContain('#兽聚捞毛')
  })
})
