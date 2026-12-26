export type FurCardLayout = 'portrait-lockscreen' | 'landscape-badge'

export type FurCardTheme = 'neon-night' | 'cream-studio' | 'cyber-ice' | 'sakura-plush'

export type BoundaryLevel = 'yes' | 'ask' | 'no'

export interface BoundaryTag {
  id: string
  level: BoundaryLevel
  zh: string
  en: string
  emoji: string
}

export type SocialPlatform =
  | 'qq'
  | 'xiaohongshu'
  | 'weibo'
  | 'bilibili'
  | 'twitter'
  | 'telegram'
  | 'furtrack'

export interface SocialHandleItem {
  platform: SocialPlatform
  handle: string
}

export interface FurCardProfile {
  name: string
  species: string
  maker: string
  homeCon: string
  bio: string
  layout: FurCardLayout
  theme: FurCardTheme
  socials: Record<string, string>
  selectedBoundaryIds: string[]
  customBoundaryText: string
  qrCaption: string
}

export interface BoundaryPillPalette {
  bg: string
  border: string
  text: string
}

export interface CardThemeMeta {
  id: FurCardTheme
  zh: string
  en: string
  descZh: string
  descEn: string
  isDark: boolean
  bgStart: string
  bgEnd: string
  surfaceBg: string
  surfaceBorder: string
  cardItemBg: string
  cardItemBorder: string
  accent: string
  accentSecondary: string
  accentSoft: string
  textPrimary: string
  textSecondary: string
  textMuted: string
  swatch: [string, string, string]
  pills: Record<BoundaryLevel, BoundaryPillPalette>
}

export interface SocialPlatformMeta {
  id: SocialPlatform
  zh: string
  en: string
  shortLabel: string
  placeholderZh: string
  placeholderEn: string
  dotColor: string
}

export const LAYOUT_DIMENSIONS: Record<FurCardLayout, { width: number; height: number }> = {
  'portrait-lockscreen': { width: 1080, height: 1520 },
  'landscape-badge': { width: 1200, height: 750 },
}

export const DEMO_AVATAR_URL = './demo/DSC_8012.jpg'

export const BOUNDARY_PRESETS: readonly BoundaryTag[] = [
  { id: 'yes-photo', level: 'yes', emoji: '📸', zh: '欢迎合照', en: 'Photos Welcome' },
  { id: 'yes-hug', level: 'yes', emoji: '🤗', zh: '可以抱抱', en: 'Hugs Welcome' },
  { id: 'yes-video', level: 'yes', emoji: '🎥', zh: '允许拍视频', en: 'Video OK' },
  { id: 'yes-tag', level: 'yes', emoji: '🏷️', zh: '返图请艾特我', en: 'Tag Me in Photos' },
  { id: 'yes-swag', level: 'yes', emoji: '🎁', zh: '欢迎换无料', en: 'Swag / Freebies' },
  { id: 'ask-touch', level: 'ask', emoji: '🖐️', zh: '牵手/贴贴先问', en: 'Ask Before Holding Hands' },
  { id: 'ask-loud', level: 'ask', emoji: '🗣️', zh: '说话请大声点', en: 'Please Speak Louder' },
  { id: 'no-headpat', level: 'no', emoji: '🙅', zh: '请勿拍头/摸脸', en: 'No Head Pats / Face Touch' },
  { id: 'no-tail', level: 'no', emoji: '🚫', zh: '请勿拉扯尾巴', en: 'Do Not Pull Tail' },
  { id: 'no-flash', level: 'no', emoji: '⚡', zh: '勿开闪光灯', en: 'No Camera Flash' },
] as const

export const SOCIAL_PLATFORMS: readonly SocialPlatformMeta[] = [
  {
    id: 'qq',
    zh: 'QQ',
    en: 'QQ',
    shortLabel: 'QQ',
    placeholderZh: '例：1029384756',
    placeholderEn: 'e.g. 1029384756',
    dotColor: '#38bdf8',
  },
  {
    id: 'xiaohongshu',
    zh: '小红书',
    en: 'RedNote',
    shortLabel: 'XHS',
    placeholderZh: '例：@白茶狐Fur',
    placeholderEn: 'e.g. @BaichaFox',
    dotColor: '#f43f5e',
  },
  {
    id: 'weibo',
    zh: '微博',
    en: 'Weibo',
    shortLabel: 'WB',
    placeholderZh: '例：@白茶狐-Fox',
    placeholderEn: 'e.g. @BaichaFox',
    dotColor: '#f97316',
  },
  {
    id: 'bilibili',
    zh: 'B站',
    en: 'Bilibili',
    shortLabel: 'BILI',
    placeholderZh: '例：白茶狐Official',
    placeholderEn: 'e.g. BaichaFoxOfficial',
    dotColor: '#fb7185',
  },
  {
    id: 'twitter',
    zh: 'X / Twitter',
    en: 'X / Twitter',
    shortLabel: 'X',
    placeholderZh: '例：@BaichaFox',
    placeholderEn: 'e.g. @BaichaFox',
    dotColor: '#94a3b8',
  },
  {
    id: 'telegram',
    zh: 'Telegram',
    en: 'Telegram',
    shortLabel: 'TG',
    placeholderZh: '例：@baicha_fox',
    placeholderEn: 'e.g. @baicha_fox',
    dotColor: '#0ea5e9',
  },
  {
    id: 'furtrack',
    zh: 'FurTrack',
    en: 'FurTrack',
    shortLabel: 'FT',
    placeholderZh: '例：baichafox',
    placeholderEn: 'e.g. baichafox',
    dotColor: '#a855f7',
  },
] as const

export const CARD_THEMES: Record<FurCardTheme, CardThemeMeta> = {
  'neon-night': {
    id: 'neon-night',
    zh: '霓虹夜游',
    en: 'Neon Night',
    descZh: '深邃夜色 + 紫金流光',
    descEn: 'Deep midnight + violet & gold',
    isDark: true,
    bgStart: '#0c0b16',
    bgEnd: '#1a1333',
    surfaceBg: 'rgba(255, 255, 255, 0.065)',
    surfaceBorder: 'rgba(196, 181, 253, 0.22)',
    cardItemBg: 'rgba(15, 13, 28, 0.65)',
    cardItemBorder: 'rgba(255, 255, 255, 0.11)',
    accent: '#c084fc',
    accentSecondary: '#fbbf24',
    accentSoft: 'rgba(192, 132, 252, 0.18)',
    textPrimary: '#fafaf9',
    textSecondary: '#e4e4e7',
    textMuted: '#a1a1aa',
    swatch: ['#0c0b16', '#c084fc', '#fbbf24'],
    pills: {
      yes: { bg: 'rgba(16, 185, 129, 0.18)', border: 'rgba(52, 211, 153, 0.55)', text: '#a7f3d0' },
      ask: { bg: 'rgba(245, 158, 11, 0.18)', border: 'rgba(251, 191, 36, 0.55)', text: '#fde68a' },
      no: { bg: 'rgba(244, 63, 94, 0.18)', border: 'rgba(251, 113, 133, 0.55)', text: '#fecdd3' },
    },
  },
  'cream-studio': {
    id: 'cream-studio',
    zh: '奶油影棚',
    en: 'Cream Studio',
    descZh: '暖白胶片 + 琥珀摩卡',
    descEn: 'Warm paper + amber espresso',
    isDark: false,
    bgStart: '#fbf7f0',
    bgEnd: '#f2e8d7',
    surfaceBg: 'rgba(255, 255, 255, 0.86)',
    surfaceBorder: 'rgba(180, 145, 100, 0.28)',
    cardItemBg: 'rgba(250, 245, 236, 0.92)',
    cardItemBorder: 'rgba(214, 196, 172, 0.55)',
    accent: '#d97706',
    accentSecondary: '#b45309',
    accentSoft: 'rgba(217, 119, 6, 0.13)',
    textPrimary: '#1c1917',
    textSecondary: '#44403c',
    textMuted: '#78716c',
    swatch: ['#fbf7f0', '#d97706', '#292524'],
    pills: {
      yes: { bg: '#ecfdf5', border: '#6ee7b7', text: '#065f46' },
      ask: { bg: '#fffbeb', border: '#fcd34d', text: '#92400e' },
      no: { bg: '#fff1f2', border: '#fda4af', text: '#9f1239' },
    },
  },
  'cyber-ice': {
    id: 'cyber-ice',
    zh: '极光冰蓝',
    en: 'Cyber Ice',
    descZh: '寒夜冰川 + 赛博青蓝',
    descEn: 'Glacial navy + cyan aurora',
    isDark: true,
    bgStart: '#07131f',
    bgEnd: '#0d263d',
    surfaceBg: 'rgba(14, 42, 68, 0.58)',
    surfaceBorder: 'rgba(56, 189, 248, 0.28)',
    cardItemBg: 'rgba(7, 22, 36, 0.72)',
    cardItemBorder: 'rgba(56, 189, 248, 0.2)',
    accent: '#22d3ee',
    accentSecondary: '#60a5fa',
    accentSoft: 'rgba(34, 211, 238, 0.16)',
    textPrimary: '#f0f9ff',
    textSecondary: '#bae6fd',
    textMuted: '#7dd3fc',
    swatch: ['#07131f', '#22d3ee', '#60a5fa'],
    pills: {
      yes: { bg: 'rgba(16, 185, 129, 0.18)', border: 'rgba(52, 211, 153, 0.52)', text: '#a7f3d0' },
      ask: { bg: 'rgba(245, 158, 11, 0.18)', border: 'rgba(251, 191, 36, 0.52)', text: '#fde68a' },
      no: { bg: 'rgba(244, 63, 94, 0.2)', border: 'rgba(251, 113, 133, 0.52)', text: '#fecdd3' },
    },
  },
  'sakura-plush': {
    id: 'sakura-plush',
    zh: '樱花绒绒',
    en: 'Sakura Plush',
    descZh: '柔粉花瓣 + 莓果奶霜',
    descEn: 'Blush petals + berry cream',
    isDark: false,
    bgStart: '#fff5f8',
    bgEnd: '#fde6f0',
    surfaceBg: 'rgba(255, 255, 255, 0.88)',
    surfaceBorder: 'rgba(244, 114, 182, 0.3)',
    cardItemBg: 'rgba(255, 245, 249, 0.94)',
    cardItemBorder: 'rgba(249, 168, 212, 0.55)',
    accent: '#db2777',
    accentSecondary: '#f43f5e',
    accentSoft: 'rgba(219, 39, 119, 0.12)',
    textPrimary: '#3b1227',
    textSecondary: '#6b2747',
    textMuted: '#9d5c78',
    swatch: ['#fff5f8', '#ec4899', '#3b1227'],
    pills: {
      yes: { bg: '#ecfdf5', border: '#6ee7b7', text: '#065f46' },
      ask: { bg: '#fffbeb', border: '#fcd34d', text: '#92400e' },
      no: { bg: '#fff1f2', border: '#fda4af', text: '#9f1239' },
    },
  },
}

const VALID_LAYOUTS = new Set<FurCardLayout>(['portrait-lockscreen', 'landscape-badge'])
const VALID_THEMES = new Set<FurCardTheme>([
  'neon-night',
  'cream-studio',
  'cyber-ice',
  'sakura-plush',
])
const VALID_BOUNDARY_IDS = new Set<string>(BOUNDARY_PRESETS.map((b) => b.id))

export function createDefaultFurCardProfile(): FurCardProfile {
  return {
    name: '白茶狐',
    species: '北极狐 / Arctic Fox',
    maker: '雪境毛装工坊',
    homeCon: '极兽聚 · 上海',
    bio: '喜欢拍毛片也爱贴贴的雪地小狐狸，场内偶遇可直接喊名字合照呀！',
    layout: 'portrait-lockscreen',
    theme: 'neon-night',
    socials: {
      qq: '1029384756',
      xiaohongshu: '@白茶狐Fur',
      weibo: '',
      bilibili: '白茶狐Official',
      twitter: '@BaichaFox',
      telegram: '',
      furtrack: 'baichafox',
    },
    selectedBoundaryIds: [
      'yes-photo',
      'yes-hug',
      'yes-tag',
      'yes-swag',
      'ask-touch',
      'ask-loud',
      'no-headpat',
      'no-tail',
      'no-flash',
    ],
    customBoundaryText: '',
    qrCaption: '扫码加好友 / 投喂返图',
  }
}

export interface GroupedBoundaries {
  yes: BoundaryTag[]
  ask: BoundaryTag[]
  no: BoundaryTag[]
  all: BoundaryTag[]
}

export function getGroupedBoundaries(selectedIds: readonly string[]): GroupedBoundaries {
  const picked = new Set(selectedIds)
  const yes: BoundaryTag[] = []
  const ask: BoundaryTag[] = []
  const no: BoundaryTag[] = []

  for (const tag of BOUNDARY_PRESETS) {
    if (!picked.has(tag.id)) continue
    if (tag.level === 'yes') yes.push(tag)
    else if (tag.level === 'ask') ask.push(tag)
    else no.push(tag)
  }

  return {
    yes,
    ask,
    no,
    all: [...yes, ...ask, ...no],
  }
}

export function getActiveSocialHandles(socials: Record<string, string>): SocialHandleItem[] {
  const result: SocialHandleItem[] = []
  for (const meta of SOCIAL_PLATFORMS) {
    const raw = socials[meta.id]
    if (typeof raw === 'string' && raw.trim().length > 0) {
      result.push({
        platform: meta.id,
        handle: raw.trim(),
      })
    }
  }
  return result
}

function normalizeHandleAt(name: string): string {
  const trimmed = name.trim()
  if (!trimmed) return ''
  return trimmed.startsWith('@') ? trimmed : `@${trimmed}`
}

/**
 * Generates a clean photographer-ready return-photo claim snippet
 * for pasting in QQ / Xiaohongshu / Bilibili / X comment sections.
 */
export function buildFurCardCreditSnippet(profile: FurCardProfile, isZh = true): string {
  const name = normalizeHandleAt(profile.name)
  const species = profile.species.trim()
  const maker = profile.maker.trim()
  const homeCon = profile.homeCon.trim()
  const activeSocials = getActiveSocialHandles(profile.socials)

  const headerParts: string[] = []
  if (name) {
    if (species) {
      headerParts.push(
        isZh ? `🐾 毛毛：${name}（${species}）` : `🐾 Suiter: ${name} (${species})`,
      )
    } else {
      headerParts.push(isZh ? `🐾 毛毛：${name}` : `🐾 Suiter: ${name}`)
    }
  } else if (species) {
    headerParts.push(isZh ? `🐾 物种：${species}` : `🐾 Species: ${species}`)
  }

  if (maker) {
    headerParts.push(isZh ? `🧵 装师：${maker}` : `🧵 Maker: ${maker}`)
  }

  if (homeCon) {
    headerParts.push(isZh ? `🎪 常驻：${homeCon}` : `🎪 Home Con: ${homeCon}`)
  }

  const lines: string[] = []
  if (headerParts.length > 0) {
    lines.push(headerParts.join(isZh ? '｜' : ' | '))
  }

  if (activeSocials.length > 0) {
    const platformMap = new Map(SOCIAL_PLATFORMS.map((p) => [p.id, p]))
    const socialText = activeSocials
      .map((item) => {
        const meta = platformMap.get(item.platform)
        const label = meta ? (isZh ? meta.zh : meta.en) : item.platform
        return `${label} ${item.handle}`
      })
      .join(' / ')

    lines.push(isZh ? `📩 返图联系：${socialText}` : `📩 Photo Credit / Contact: ${socialText}`)
  }

  const hasTagMe = profile.selectedBoundaryIds.includes('yes-tag')
  if (lines.length > 0 && hasTagMe) {
    lines.push(
      isZh
        ? '✨ 感谢毛摄辛苦出片！返图欢迎艾特我～'
        : '✨ Huge thanks to the photographer! Please feel free to tag me in con photos!',
    )
  }

  return lines.join('\n')
}

export interface FurCardBackupEnvelope {
  app: 'FurKit-FurCard'
  version: 1
  profile: FurCardProfile
}

export function serializeFurCardJson(profile: FurCardProfile): string {
  const envelope: FurCardBackupEnvelope = {
    app: 'FurKit-FurCard',
    version: 1,
    profile: {
      name: profile.name,
      species: profile.species,
      maker: profile.maker,
      homeCon: profile.homeCon,
      bio: profile.bio,
      layout: profile.layout,
      theme: profile.theme,
      socials: { ...profile.socials },
      selectedBoundaryIds: [...profile.selectedBoundaryIds],
      customBoundaryText: profile.customBoundaryText,
      qrCaption: profile.qrCaption,
    },
  }
  return JSON.stringify(envelope, null, 2)
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function parseFurCardJson(raw: string): FurCardProfile | null {
  if (typeof raw !== 'string' || !raw.trim()) return null

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }

  if (!isPlainRecord(parsed)) return null

  const candidate: unknown =
    parsed.app === 'FurKit-FurCard' && isPlainRecord(parsed.profile) ? parsed.profile : parsed

  if (!isPlainRecord(candidate)) return null

  // Reject unrelated JSON objects that contain none of the core FurCard keys
  const recognizedKeys = [
    'name',
    'species',
    'maker',
    'homeCon',
    'bio',
    'layout',
    'theme',
    'socials',
    'selectedBoundaryIds',
  ]
  const hasAnyKey = recognizedKeys.some((k) => k in candidate)
  if (!hasAnyKey) return null

  // Validate layout and theme if explicitly provided
  if ('layout' in candidate && (typeof candidate.layout !== 'string' || !VALID_LAYOUTS.has(candidate.layout as FurCardLayout))) {
    return null
  }
  if ('theme' in candidate && (typeof candidate.theme !== 'string' || !VALID_THEMES.has(candidate.theme as FurCardTheme))) {
    return null
  }

  const defaults = createDefaultFurCardProfile()

  const readString = (key: keyof FurCardProfile, fallback: string): string => {
    const v = candidate[key]
    return typeof v === 'string' ? v : fallback
  }

  const socials: Record<string, string> = {}
  for (const meta of SOCIAL_PLATFORMS) {
    socials[meta.id] = ''
  }
  if (isPlainRecord(candidate.socials)) {
    for (const [key, val] of Object.entries(candidate.socials)) {
      if (typeof val === 'string') {
        socials[key] = val
      }
    }
  } else if ('socials' in candidate && candidate.socials !== undefined) {
    return null
  }

  let selectedBoundaryIds: string[] = defaults.selectedBoundaryIds
  if ('selectedBoundaryIds' in candidate) {
    if (!Array.isArray(candidate.selectedBoundaryIds)) return null
    selectedBoundaryIds = Array.from(
      new Set(
        candidate.selectedBoundaryIds.filter(
          (id): id is string => typeof id === 'string' && VALID_BOUNDARY_IDS.has(id),
        ),
      ),
    )
  }

  return {
    name: readString('name', ''),
    species: readString('species', ''),
    maker: readString('maker', ''),
    homeCon: readString('homeCon', ''),
    bio: readString('bio', ''),
    layout: (candidate.layout as FurCardLayout | undefined) ?? defaults.layout,
    theme: (candidate.theme as FurCardTheme | undefined) ?? defaults.theme,
    socials,
    selectedBoundaryIds,
    customBoundaryText: readString('customBoundaryText', ''),
    qrCaption: readString('qrCaption', defaults.qrCaption),
  }
}

export function buildSafeCardFilename(name: string, layout: FurCardLayout): string {
  const cleaned = name
    .trim()
    .replace(/^@+/, '')
    .replace(/[\\/:*?"<>|\s]+/g, '_')
    .replace(/^_+|_+$/g, '')
  const base = cleaned || 'FurCard'
  const suffix = layout === 'portrait-lockscreen' ? 'lockscreen' : 'badge'
  return `FurCard_${base}_${suffix}.png`
}
