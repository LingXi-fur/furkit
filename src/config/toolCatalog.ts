import type { AppView } from '../components/AppHeader.vue'

export interface ToolCatalogEntry {
  id: AppView | 'feedback'
  code: string
  emoji: string
  titleZh: string
  titleEn: string
  subtitleZh: string
  subtitleEn: string
  keywords: string[]
}

export const TOOL_CATALOG: ToolCatalogEntry[] = [
  {
    id: 'home',
    code: 'Home',
    emoji: '🏠',
    titleZh: '首页 · 全部 12 大工具与生态导航',
    titleEn: 'Home · All 12 Tools & Furry Directory',
    subtitleZh: '总览工具箱与兽展日历 / FurTrack / WikiFur 导航',
    subtitleEn: 'Overview & convention/community directory',
    keywords: ['首页', '主页', 'home', '导航', '兽展日历', 'furtrack', 'wikifur'],
  },
  {
    id: 'furselect',
    code: 'FurSelect',
    emoji: '📸',
    titleZh: '毛选片 · FurSelect',
    titleEn: 'FurSelect · Proofing & Delivery',
    subtitleZh: '4分区视觉自动分毛、双图挑连拍、捞毛寻人拼图、JPG+RAW 预览、LR .XMP',
    subtitleEn: 'Visual fursuit grouping, 2-up compare, RAW preview, Find collage & LR .XMP',
    keywords: ['选片', '毛摄', '分毛', '分组', '捞毛', '寻人', 'raw', 'nef', 'arw', 'cr3', 'raf', 'lightroom', 'xmp', '联系表', '返图', '署名', '合照', '连拍'],
  },
  {
    id: 'furframe',
    code: 'FurFrame',
    emoji: '🖼️',
    titleZh: '画框防盗工坊 · FurFrame',
    titleEn: 'FurFrame · Gallery Frame & Shield',
    subtitleZh: '自动 EXIF 徕卡/暗房/拍立得画框、防盗斜向水印、防AI扰动、GPS 隐私脱敏',
    subtitleEn: 'Auto-EXIF Leica/polaroid frames, anti-steal watermarks, anti-AI shield & EXIF scrub',
    keywords: ['画框', '徕卡', '拍立得', '暗房', 'exif', '水印', '防盗', '防ai', '炼丹', 'gps', '脱敏', '隐私', '批量', 'zip'],
  },
  {
    id: 'furcomm',
    code: 'FurComm',
    emoji: '📋',
    titleZh: '约拍/约稿排单管家 · FurComm',
    titleEn: 'FurComm · Commission Queue & Quote',
    subtitleZh: '本地排单看板、隐私打码 1080px 进度公示长图、智能报价器、防鸽确认单',
    subtitleEn: 'Local queue board, masked PNG progress poster, quote calculator & booking terms',
    keywords: ['约拍', '约稿', '排单', '进度', '公示图', '报价', '加急', '买断', '商用', '防鸽', '确认单', '定金', '尾款'],
  },
  {
    id: 'furcard',
    code: 'FurCard',
    emoji: '🪪',
    titleZh: '毛毛电子名片 · FurCard',
    titleEn: 'FurCard · Suiter ID & Boundaries',
    subtitleZh: '竖版手机锁屏返图认领卡、横版 PVC 挂牌、互动偏好红绿灯、二维码',
    subtitleEn: 'Phone lockscreen return-photo card, landscape PVC badge, boundaries & QR',
    keywords: ['名片', '电子名片', '锁屏', '挂牌', 'pvc', '认领', '返图', '社媒', '二维码', 'qr', '拍头', '抱抱', '互动偏好', '红绿灯'],
  },
  {
    id: 'furcon',
    code: 'FurCon',
    emoji: '🗓️',
    titleZh: '兽聚日程与拼房预算 · FurCon',
    titleEn: 'FurCon · Con Schedule & Budget',
    subtitleZh: '2026 兽聚预设、带「可约拍/可抓」标记的档期长图 PNG、酒店拼房 AA 计算',
    subtitleEn: 'Multi-day con timetable PNG with open shoot slots & roommate hotel budget split',
    keywords: ['兽聚', '日程', '档期', '时间表', '拼房', '预算', 'aa', '酒店', '极兽聚', '冬兽聚', '你好兽聚', '万兽吉', '得闲兽聚', '可抓'],
  },
  {
    id: 'furpalette',
    code: 'FurPalette',
    emoji: '🧵',
    titleZh: '兽设毛料色号配对 · FurPalette',
    titleEn: 'FurPalette · Faux-Fur Swatch Matcher',
    subtitleZh: '上传兽设吸色/提色，CIE Lab 精准匹配 42 种常见人造毛料色号并导出 1600px 采购色卡',
    subtitleEn: 'Match fursona colors to 42 classic faux-fur swatches via CIE Lab ΔE & export 1600px sheet',
    keywords: ['毛料', '色号', '色卡', '配对', '选毛', '人造毛', '兔毛', '南韩绒', 'howl', 'bigz', '对比度', '吸色', '装师', 'swatch', 'fur'],
  },
  {
    id: 'furref',
    code: 'FurRef',
    emoji: '🎨',
    titleZh: '兽设说明书 · FurRef',
    titleEn: 'FurRef · Fursona Ref Sheet',
    subtitleZh: '点图精准吸色板、异瞳与左右不对称红点图钉、2400px 画师直用约稿图',
    subtitleEn: 'Eyedropper palette, numbered asymmetry pins & 2400px artist-ready PNG',
    keywords: ['兽设', '设卡', '说明书', '吸色', '色板', '异瞳', '不对称', '图钉', '画师', 'oc', 'ref'],
  },
  {
    id: 'pawtalk',
    code: 'PawTalk',
    emoji: '🐺',
    titleZh: '毛爪大字板 · PawTalk',
    titleEn: 'PawTalk · Fursuit Billboard',
    subtitleZh: '戴兽爪大按钮交流板、中英日三语全屏巨幅显示、语音播报、电子兽名牌',
    subtitleEn: 'Oversized CN/EN/JP fullscreen fursuit billboard, TTS & digital badge',
    keywords: ['毛爪', '大字板', '交流板', '合影', '摸头', '休息', '语音', '播报', '日语', '离线', '展馆'],
  },
  {
    id: 'furprint',
    code: 'FurPrint',
    emoji: '🎁',
    titleZh: '无料拼版工坊 · FurPrint',
    titleEn: 'FurPrint · Con Freebie Studio',
    subtitleZh: '58/75/44mm 吧唧含卷边出血、名片/小卡/明信片/贴纸 300 DPI A4 满排打印',
    subtitleEn: '300 DPI A4 imposition for round badges, calling cards, photocards & stickers',
    keywords: ['无料', '吧唧', '徽章', '58mm', '75mm', '出血', '名片', '小卡', '透卡', '明信片', '贴纸', 'a4', 'pdf', '打印', '拼版'],
  },
  {
    id: 'furavatar',
    code: 'FurAvatar',
    emoji: '🖼️',
    titleZh: '护耳头像裁剪器 · FurAvatar',
    titleEn: 'FurAvatar · Ear-Safe Avatar Cropper',
    subtitleZh: '正圆/圆角/挂件安全圈同步预览 + 虚化无缝补边，完整保住高兽耳和龙角',
    subtitleEn: 'Circle/squircle/frame preview with blurred backdrop padding for tall ears & horns',
    keywords: ['头像', '裁剪', '护耳', '耳朵', '龙角', '补边', '虚化', 'qq', 'b站', '微信', '挂件'],
  },
  {
    id: 'furpack',
    code: 'FurPack',
    emoji: '🧳',
    titleZh: '出毛行李检查器 · FurPack',
    titleEn: 'FurPack · Con Packing List',
    subtitleZh: '全装/半装/过夜/毛摄包/毛保包智能打勾清单，出发前防漏带风扇和爪子',
    subtitleEn: 'Smart packing checklist for fullsuit/partial, photo & handler kits',
    keywords: ['行李', '清单', '检查', '出毛', '风扇', '排梳', '消毒', '电池', '毛保', '全装', '半装'],
  },
  {
    id: 'furcare',
    code: 'FurCare',
    emoji: '🧼',
    titleZh: '兽装养护 & 毛料计算 · FurCare',
    titleEn: 'FurCare · Yardage & Care Guide',
    subtitleZh: '人造毛料米数与制作成本估算、海绵/3D头洗护禁忌、出毛保养清洗日记',
    subtitleEn: 'Faux-fur yardage & cost estimator, washing rules & wear/wash maintenance log',
    keywords: ['养护', '清洗', '洗毛', '毛料', '米数', '成本', '装师', '海绵', '3d打印', '日记', '保养'],
  },
  {
    id: 'feedback',
    code: 'Feedback',
    emoji: '💬',
    titleZh: '问题反馈 · RAW 兼容报告 · 新工具许愿池',
    titleEn: 'Feedback · Bug / RAW Report · Wishlist',
    subtitleZh: '一键预填 GitHub Issue、前往 Discussions 交流区，或复制免账号反馈单',
    subtitleEn: 'Open pre-filled GitHub Issues, Discussions forum, or copy text feedback',
    keywords: ['反馈', 'bug', '报错', '建议', '许愿', '联系', 'feedback', 'issue', 'discussions', '求助'],
  },
]

/**
 * Fast, zero-dependency fuzzy/substring filter for the Cmd/Ctrl+K command palette.
 */
export function filterToolCatalog(query: string): ToolCatalogEntry[] {
  const q = query.trim().toLowerCase()
  if (!q) return TOOL_CATALOG
  const tokens = q.split(/\s+/).filter(Boolean)
  return TOOL_CATALOG.filter((entry) => {
    const haystack = [
      entry.code,
      entry.titleZh,
      entry.titleEn,
      entry.subtitleZh,
      entry.subtitleEn,
      ...entry.keywords,
    ]
      .join(' ')
      .toLowerCase()
    return tokens.every((tok) => haystack.includes(tok))
  })
}
