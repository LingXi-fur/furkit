import type { FursuiterGroup } from './types'

export interface DemoPhotoMeta {
  stem: string
  jpgName: string
  rawName: string
  rawFormat: string
  url: string
  captionZh: string
  captionEn: string
  lastModified: number
  demoGroupId: string
}

/**
 * Original AI-generated convention-style demo fursuit photos (no real user/private photos).
 * Timestamps simulate a real convention day with multiple fursuiters separated by walking gaps.
 */
export const DEMO_PHOTOS: DemoPhotoMeta[] = [
  {
    stem: 'DSC_8012',
    jpgName: 'DSC_8012.JPG',
    rawName: 'DSC_8012.NEF',
    rawFormat: 'NEF',
    url: './demo/DSC_8012.jpg',
    captionZh: '极地白狐 · 展馆中庭招手',
    captionEn: 'Arctic Fox · Convention Atrium',
    lastModified: 1766640000000, // 13:20
    demoGroupId: 'demo-fox',
  },
  {
    stem: 'DSC_8019',
    jpgName: 'DSC_8019.JPG',
    rawName: 'DSC_8019.NEF',
    rawFormat: 'NEF',
    url: './demo/DSC_8019.jpg',
    captionZh: '秋日柴狼 · 阳光比耶',
    captionEn: 'Autumn Shiba Wolf · Peace Sign',
    lastModified: 1766640600000, // 13:30 (+10m)
    demoGroupId: 'demo-shiba',
  },
  {
    stem: 'DSC_8025',
    jpgName: 'DSC_8025.JPG',
    rawName: 'DSC_8025.NEF',
    rawFormat: 'NEF',
    url: './demo/DSC_8025.jpg',
    captionZh: '雪豹大尾巴 · 玻璃楼梯回眸',
    captionEn: 'Snow Leopard · Glass Staircase',
    lastModified: 1766641200000, // 13:40 (+10m)
    demoGroupId: 'demo-leopard',
  },
  {
    stem: 'DSC_8031',
    jpgName: 'DSC_8031.JPG',
    rawName: 'DSC_8031.NEF',
    rawFormat: 'NEF',
    url: './demo/DSC_8031.jpg',
    captionZh: '赛博哈士奇 · 霓虹走廊',
    captionEn: 'Cyber Husky · Neon Hallway',
    lastModified: 1766641800000, // 13:50 (+10m)
    demoGroupId: 'demo-husky',
  },
  {
    stem: 'DSC_8038',
    jpgName: 'DSC_8038.JPG',
    rawName: 'DSC_8038.NEF',
    rawFormat: 'NEF',
    url: './demo/DSC_8038.jpg',
    captionZh: '粉白萌兔 · 庭院星辰抱枕',
    captionEn: 'Pastel Bunny · Courtyard Portrait',
    lastModified: 1766642400000, // 14:00 (+10m)
    demoGroupId: 'demo-bunny',
  },
]

export function createDemoGroups(): FursuiterGroup[] {
  return [
    {
      id: 'demo-fox',
      name: '极地白狐',
      characterName: '雪团',
      maker: '绒绒星工坊',
      color: '#d97706',
      status: 'selecting',
      contacts: [
        { platform: 'qq', handle: '284910293' },
        { platform: 'xhs', handle: '@白茶狐' },
      ],
      replyInput: '',
      notes: '展馆中庭 · 蓝白耳朵戴条纹围巾',
    },
    {
      id: 'demo-shiba',
      name: '秋日柴狼（待捞）',
      characterName: '',
      maker: '',
      color: '#059669',
      status: 'finding',
      contacts: [],
      replyInput: '',
      notes: '户外银杏树下 · 穿军绿拼接卫衣',
    },
    {
      id: 'demo-leopard',
      name: '雪豹大尾巴（待捞）',
      characterName: '',
      maker: '',
      color: '#0284c7',
      status: 'finding',
      contacts: [],
      replyInput: '',
      notes: '玻璃楼梯回眸 · 超大斑点毛尾',
    },
    {
      id: 'demo-husky',
      name: '赛博蓝哈（待捞）',
      characterName: '',
      maker: '',
      color: '#7c3aed',
      status: 'finding',
      contacts: [],
      replyInput: '',
      notes: '霓虹走廊 · 穿黑色飞行夹克',
    },
    {
      id: 'demo-bunny',
      name: '粉白星辰兔（待捞）',
      characterName: '',
      maker: '',
      color: '#e11d48',
      status: 'finding',
      contacts: [],
      replyInput: '',
      notes: '户外庭院 · 抱着黄色星星抱枕',
    },
  ]
}

export const DEMO_SAMPLE_REPLY_ZH = `白茶狐(284910293) 2026/12/25 15:20:11
老师拍得太棒啦！！我想要 01、03-05
白茶狐(284910293) 2026/12/25 15:21:05
啊 04号有点偏暗不用了，一共3张，辛苦老师啦！`

export const DEMO_SAMPLE_REPLY_EN = `ArcticFox 2026/12/25 15:20
Love these shots!! I'd like 01, 03-05, except 04 please! Thank you!`
