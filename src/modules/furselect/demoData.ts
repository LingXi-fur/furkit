export interface DemoPhotoMeta {
  stem: string
  jpgName: string
  rawName: string
  rawFormat: string
  url: string
  captionZh: string
  captionEn: string
  lastModified: number
}

/**
 * Original AI-generated convention-style demo fursuit photos (no real user/private photos).
 * Each demo entry simulates a paired JPG + NEF shoot from a furry convention.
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
    lastModified: 1766640000000,
  },
  {
    stem: 'DSC_8019',
    jpgName: 'DSC_8019.JPG',
    rawName: 'DSC_8019.NEF',
    rawFormat: 'NEF',
    url: './demo/DSC_8019.jpg',
    captionZh: '秋日柴狼 · 阳光比耶',
    captionEn: 'Autumn Shiba Wolf · Peace Sign',
    lastModified: 1766640120000,
  },
  {
    stem: 'DSC_8025',
    jpgName: 'DSC_8025.JPG',
    rawName: 'DSC_8025.NEF',
    rawFormat: 'NEF',
    url: './demo/DSC_8025.jpg',
    captionZh: '雪豹大尾巴 · 玻璃楼梯回眸',
    captionEn: 'Snow Leopard · Glass Staircase',
    lastModified: 1766640240000,
  },
  {
    stem: 'DSC_8031',
    jpgName: 'DSC_8031.JPG',
    rawName: 'DSC_8031.NEF',
    rawFormat: 'NEF',
    url: './demo/DSC_8031.jpg',
    captionZh: '赛博哈士奇 · 霓虹走廊',
    captionEn: 'Cyber Husky · Neon Hallway',
    lastModified: 1766640360000,
  },
  {
    stem: 'DSC_8038',
    jpgName: 'DSC_8038.JPG',
    rawName: 'DSC_8038.NEF',
    rawFormat: 'NEF',
    url: './demo/DSC_8038.jpg',
    captionZh: '粉白萌兔 · 庭院星辰抱枕',
    captionEn: 'Pastel Bunny · Courtyard Portrait',
    lastModified: 1766640480000,
  },
]

export const DEMO_SAMPLE_REPLY_ZH = `白茶狐(284910293) 2026/12/25 15:20:11
老师拍得太棒啦！！我想要 01、03-05
白茶狐(284910293) 2026/12/25 15:21:05
啊 04号有点偏暗不用了，一共3张，辛苦老师啦！`

export const DEMO_SAMPLE_REPLY_EN = `ArcticFox 2026/12/25 15:20
Love these shots!! I'd like 01, 03-05, except 04 please! Thank you!`
