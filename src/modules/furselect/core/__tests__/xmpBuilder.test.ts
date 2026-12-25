import { describe, expect, it } from 'vitest'
import { buildLightroomXmpXml, buildXmpEntriesForPhotos } from '../xmpBuilder'
import type { FursuiterGroup, PhotoItem } from '../../types'

describe('xmpBuilder (Lightroom Classic .XMP 星标/色标/毛毛关键词侧车生成)', () => {
  it('generates valid Lightroom XMP XML with escaped keywords, rating, and color label', () => {
    const xml = buildLightroomXmpXml({
      rating: 5,
      label: 'Green',
      keywords: ['极兽聚 2026', '白茶狐 & 雪团'],
      description: '毛毛：白茶狐',
    })

    expect(xml).toContain('xmp:Rating="5"')
    expect(xml).toContain('xmp:Label="Green"')
    expect(xml).toContain('<rdf:li>极兽聚 2026</rdf:li>')
    expect(xml).toContain('<rdf:li>白茶狐 &amp; 雪团</rdf:li>')
    expect(xml).toContain('<lr:hierarchicalSubject>')
  })

  it('builds per-photo XMP sidecars matching fursuiter group keywords and selected star ratings', () => {
    const groups: FursuiterGroup[] = [
      {
        id: 'g-fox',
        name: '极地白狐',
        characterName: '雪团',
        maker: '绒绒工坊',
        color: '#d97706',
        status: 'editing',
        contacts: [{ platform: 'qq', handle: '123456' }],
        replyInput: '',
        notes: '',
      },
    ]

    const photos: PhotoItem[] = [
      {
        id: '1',
        index: 1,
        code: '01',
        stem: 'DSC_8012',
        directory: '',
        jpgName: 'DSC_8012.JPG',
        rawFiles: [],
        rawNames: ['DSC_8012.NEF'],
        rawRelativePaths: ['DSC_8012.NEF'],
        rawFormats: ['NEF'],
        sidecarFiles: [],
        sidecarNames: [],
        pairedAcrossFolders: false,
        lastModified: 1000,
        previewSource: 'jpg',
        previewStatus: 'ready',
        groupIds: ['g-fox'],
        selected: true,
      },
      {
        id: '2',
        index: 2,
        code: '02',
        stem: 'DSC_8013',
        directory: '',
        jpgName: 'DSC_8013.JPG',
        rawFiles: [],
        rawNames: ['DSC_8013.NEF'],
        rawRelativePaths: ['DSC_8013.NEF'],
        rawFormats: ['NEF'],
        sidecarFiles: [],
        sidecarNames: [],
        pairedAcrossFolders: false,
        lastModified: 2000,
        previewSource: 'jpg',
        previewStatus: 'ready',
        groupIds: ['g-fox'],
        selected: false,
      },
    ]

    const allGrouped = buildXmpEntriesForPhotos(photos, groups, {
      selectedRating: 5,
      selectedLabel: 'Green',
      includeGroupKeywords: true,
      eventKeyword: '极兽聚2026',
      mode: 'all-grouped',
    })

    expect(allGrouped).toHaveLength(2)
    expect(allGrouped[0].filename).toBe('DSC_8012.xmp')
    expect(allGrouped[0].rating).toBe(5)
    expect(allGrouped[0].keywords).toEqual(['极兽聚2026', '极地白狐', '雪团'])

    // Grouped-but-unselected gets keywords for Lightroom organization without 5-star selected rating
    expect(allGrouped[1].filename).toBe('DSC_8013.xmp')
    expect(allGrouped[1].rating).toBeUndefined()
    expect(allGrouped[1].xml).not.toContain('xmp:Rating=')
    expect(allGrouped[1].xml).toContain('极地白狐')
  })
})
