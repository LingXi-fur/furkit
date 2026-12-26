import { describe, expect, it } from 'vitest'
import {
  buildLightroomFilters,
  collectTargetFilenames,
  generatePosixCopyScript,
  generatePowerShellCopyScript,
} from '../exportHelper'
import { buildCreditText } from '../creditBuilder'
import type { PhotoItem } from '../../types'

const samplePhotos: PhotoItem[] = [
  {
    id: '1',
    index: 3,
    code: '03',
    stem: 'DSC_0042',
    directory: '',
    jpgName: 'DSC_0042.JPG',
    rawFiles: [],
    rawNames: ['DSC_0042.NEF'],
    rawRelativePaths: ['DSC_0042.NEF'],
    rawFormats: ['NEF'],
    sidecarFiles: [],
    sidecarNames: ['DSC_0042.xmp'],
    pairedAcrossFolders: false,
    lastModified: 1000,
    previewSource: 'jpg',
    previewStatus: 'ready',
    groupIds: ['g1'],
    selected: true,
  },
  {
    id: '2',
    index: 17,
    code: '17',
    stem: 'DSC_0089',
    directory: '',
    jpgName: 'DSC_0089.JPG',
    rawFiles: [],
    rawNames: [],
    rawRelativePaths: [],
    rawFormats: [],
    sidecarFiles: [],
    sidecarNames: [],
    pairedAcrossFolders: false,
    lastModified: 2000,
    previewSource: 'jpg',
    previewStatus: 'ready',
    groupIds: ['g1'],
    selected: true,
  },
]

describe('exportHelper (选片原片导出与脚本生成)', () => {
  it('collects JPG, paired RAW, extra matching RAW extensions, and XMP sidecars without duplicates', () => {
    const names = collectTargetFilenames(samplePhotos, {
      scope: 'all',
      includeSidecars: true,
      extraRawExtensions: ['NEF'],
    })
    expect(names).toEqual([
      'DSC_0042.JPG',
      'DSC_0042.NEF',
      'DSC_0042.xmp',
      'DSC_0089.JPG',
      'DSC_0089.NEF',
    ])
  })

  it('builds Lightroom / Capture One filter strings', () => {
    const filters = buildLightroomFilters(samplePhotos, ['NEF'])
    expect(filters.stemsComma).toBe('DSC_0042, DSC_0089')
    expect(filters.rawFilenamesComma).toBe('DSC_0042.NEF, DSC_0089.NEF')
  })

  it('generates safe POSIX and PowerShell copy scripts containing all matched targets', () => {
    const posix = generatePosixCopyScript(samplePhotos, {
      scope: 'raw-only',
      includeSidecars: false,
      extraRawExtensions: ['NEF'],
      targetFolderName: '选片精修',
    })
    expect(posix).toContain("OUT_DIR='选片精修'")
    expect(posix).toContain("copy_match 'DSC_0042.NEF'")
    expect(posix).toContain("copy_match 'DSC_0089.NEF'")

    const ps = generatePowerShellCopyScript(samplePhotos, {
      scope: 'raw-only',
      includeSidecars: false,
      extraRawExtensions: ['NEF'],
      targetFolderName: '选片精修',
    })
    expect(ps).toContain("'DSC_0042.NEF'")
    expect(ps).toContain("'DSC_0089.NEF'")
  })
})

describe('creditBuilder (返图署名信息生成)', () => {
  const baseInfo = {
    fursuiter: '@白茶狐',
    characterName: '雪团',
    maker: '绒绒工坊',
    photographer: '@星野毛摄',
    editor: '@后期小狼',
    sameEditorAsPhotographer: false,
    eventName: '极兽聚 2026',
    shootDate: '2026-12-25',
    selectedCount: 12,
    customTags: '',
    extraNote: '返图可自由发动态，欢迎艾特我~',
  }

  it('builds clean QQ/WeChat credit block', () => {
    const text = buildCreditText(baseInfo, 'qq-clean')
    expect(text).toContain('极兽聚 2026')
    expect(text).toContain('毛毛：@白茶狐（雪团）')
    expect(text).toContain('装师：绒绒工坊')
    expect(text).toContain('摄影：@星野毛摄')
    expect(text).toContain('后期：@后期小狼')
    expect(text).toContain('共 12 张')
  })

  it('merges photographer and editor when sameEditorAsPhotographer is true', () => {
    const text = buildCreditText({ ...baseInfo, sameEditorAsPhotographer: true }, 'qq-clean')
    expect(text).toContain('摄影/后期：@星野毛摄')
    expect(text).not.toContain('@后期小狼')
  })

  it('builds English global credit block with hashtags', () => {
    const text = buildCreditText({ ...baseInfo, sameEditorAsPhotographer: true }, 'en-global')
    expect(text).toContain('Fursuiter: @白茶狐（雪团）')
    expect(text).toContain('Maker: 绒绒工坊')
    expect(text).toContain('Photo & Edit: @星野毛摄')
    expect(text).toContain('#Fursuit')
  })

  it('includes cloud netdisk delivery link & code and generates FurTrack upload tags', () => {
    const withLink = buildCreditText(
      {
        ...baseInfo,
        deliveryPlatform: '夸克网盘',
        deliveryLink: 'https://pan.quark.cn/s/example123',
        deliveryCode: 'FUR8',
      },
      'qq-clean',
    )
    expect(withLink).toContain('夸克网盘')
    expect(withLink).toContain('https://pan.quark.cn/s/example123')
    expect(withLink).toContain('提取码：FUR8')

    const ft = buildCreditText(
      {
        ...baseInfo,
        photographer: '@HoshinoPhoto',
        maker: 'Fluffy Studio',
        eventName: 'Super Furry Fusion 2026',
      },
      'furtrack-tags',
    )
    expect(ft).toContain('photographer:hoshinophoto')
    expect(ft).toContain('maker:fluffy_studio')
    expect(ft).toContain('super_furry_fusion_2026')
  })
})
