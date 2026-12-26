import { describe, expect, it } from 'vitest'
import {
  BOUNDARY_PRESETS,
  buildFurCardCreditSnippet,
  buildSafeCardFilename,
  CARD_THEMES,
  createDefaultFurCardProfile,
  getActiveSocialHandles,
  getGroupedBoundaries,
  LAYOUT_DIMENSIONS,
  parseFurCardJson,
  serializeFurCardJson,
  type FurCardProfile,
  type FurCardTheme,
} from '../cardLogic'

describe('FurCard core logic (毛毛电子名片 & 兽聚返图认领卡)', () => {
  it('generates photographer-ready return-photo claim snippets in zh and en', () => {
    const profile = createDefaultFurCardProfile()

    const zh = buildFurCardCreditSnippet(profile, true)
    expect(zh).toContain('🐾 毛毛：@白茶狐（北极狐 / Arctic Fox）')
    expect(zh).toContain('🧵 装师：雪境毛装工坊')
    expect(zh).toContain('🎪 常驻：极兽聚 · 上海')
    expect(zh).toContain('返图联系：')
    expect(zh).toContain('QQ 1029384756')
    expect(zh).toContain('小红书 @白茶狐Fur')
    expect(zh).toContain('B站 白茶狐Official')
    expect(zh).toContain('X / Twitter @BaichaFox')
    expect(zh).toContain('FurTrack baichafox')
    expect(zh).toContain('返图欢迎艾特我')

    const en = buildFurCardCreditSnippet(profile, false)
    expect(en).toContain('🐾 Suiter: @白茶狐 (北极狐 / Arctic Fox)')
    expect(en).toContain('🧵 Maker: 雪境毛装工坊')
    expect(en).toContain('🎪 Home Con: 极兽聚 · 上海')
    expect(en).toContain('Photo Credit / Contact:')
    expect(en).toContain('RedNote @白茶狐Fur')
    expect(en).toContain('tag me in con photos')
  })

  it('deduplicates leading @ and omits empty fields cleanly in credit snippet', () => {
    const minimal: FurCardProfile = {
      ...createDefaultFurCardProfile(),
      name: '@雪团',
      species: '',
      maker: '   ',
      homeCon: '',
      socials: { qq: '998877', weibo: '   ' },
      selectedBoundaryIds: ['yes-photo'],
    }

    const snippet = buildFurCardCreditSnippet(minimal, true)
    expect(snippet).toContain('🐾 毛毛：@雪团')
    expect(snippet).not.toContain('@@')
    expect(snippet).not.toContain('装师')
    expect(snippet).not.toContain('常驻')
    expect(snippet).not.toContain('（）')
    expect(snippet).toContain('📩 返图联系：QQ 998877')
    expect(snippet).not.toContain('艾特我')
  })

  it('groups interaction boundaries by level (yes / ask / no) and filters unknown ids', () => {
    expect(BOUNDARY_PRESETS).toHaveLength(10)

    const grouped = getGroupedBoundaries([
      'no-flash',
      'yes-hug',
      'unknown-tag',
      'ask-loud',
      'yes-photo',
      'no-headpat',
      'ask-touch',
      'no-tail',
    ])

    expect(grouped.yes.map((b) => b.id)).toEqual(['yes-photo', 'yes-hug'])
    expect(grouped.ask.map((b) => b.id)).toEqual(['ask-touch', 'ask-loud'])
    expect(grouped.no.map((b) => b.id)).toEqual(['no-headpat', 'no-tail', 'no-flash'])
    expect(grouped.all.map((b) => b.level)).toEqual([
      'yes',
      'yes',
      'ask',
      'ask',
      'no',
      'no',
      'no',
    ])
  })

  it('defines complete palettes for all 4 card themes and exact layout dimensions', () => {
    const expectedThemes: FurCardTheme[] = [
      'neon-night',
      'cream-studio',
      'cyber-ice',
      'sakura-plush',
    ]

    for (const id of expectedThemes) {
      const theme = CARD_THEMES[id]
      expect(theme).toBeDefined()
      expect(theme.id).toBe(id)
      expect(theme.zh.length).toBeGreaterThan(0)
      expect(theme.en.length).toBeGreaterThan(0)
      expect(theme.swatch).toHaveLength(3)
      expect(theme.pills.yes.text).toBeTruthy()
      expect(theme.pills.ask.text).toBeTruthy()
      expect(theme.pills.no.text).toBeTruthy()
    }

    expect(CARD_THEMES['neon-night'].isDark).toBe(true)
    expect(CARD_THEMES['cream-studio'].isDark).toBe(false)
    expect(CARD_THEMES['cyber-ice'].isDark).toBe(true)
    expect(CARD_THEMES['sakura-plush'].isDark).toBe(false)

    expect(LAYOUT_DIMENSIONS['portrait-lockscreen']).toEqual({ width: 1080, height: 1520 })
    expect(LAYOUT_DIMENSIONS['landscape-badge']).toEqual({ width: 1200, height: 750 })
  })

  it('round-trips FurCard profile JSON cleanly and supports bare profile objects', () => {
    const original: FurCardProfile = {
      name: '冰糖雪豹',
      species: '雪豹 / Snow Leopard',
      maker: '星尘工坊',
      homeCon: '兽夏祭 · 广州',
      bio: '超长尾巴可拍照，欢迎交换无料贴纸！',
      layout: 'landscape-badge',
      theme: 'cyber-ice',
      socials: {
        qq: '88866655',
        xiaohongshu: '@冰糖豹豹',
        weibo: '@冰糖雪豹',
        bilibili: '冰糖雪豹Leo',
        twitter: '@SugarSnowLeopard',
        telegram: '@sugar_leopard',
        furtrack: 'sugarleopard',
      },
      selectedBoundaryIds: ['yes-photo', 'yes-swag', 'ask-loud', 'no-tail'],
      customBoundaryText: '头套视野窄，招手请举高一点',
      qrCaption: '扫码返图 / 换无料',
    }

    const serialized = serializeFurCardJson(original)
    const restored = parseFurCardJson(serialized)
    expect(restored).toEqual(original)

    // Also accepts bare profile JSON without wrapper envelope
    const bareRestored = parseFurCardJson(JSON.stringify(original))
    expect(bareRestored).toEqual(original)

    // Unknown boundary IDs inside imported JSON are safely stripped
    const withUnknownBoundary = parseFurCardJson(
      JSON.stringify({
        ...original,
        selectedBoundaryIds: ['yes-photo', 'does-not-exist', 'yes-photo'],
      }),
    )
    expect(withUnknownBoundary?.selectedBoundaryIds).toEqual(['yes-photo'])
  })

  it('rejects malformed or invalid JSON backups safely without throwing', () => {
    expect(parseFurCardJson('')).toBeNull()
    expect(parseFurCardJson('{broken json')).toBeNull()
    expect(parseFurCardJson('null')).toBeNull()
    expect(parseFurCardJson('[]')).toBeNull()
    expect(parseFurCardJson('"hello"')).toBeNull()
    expect(parseFurCardJson('{"foo":"bar"}')).toBeNull()
    expect(parseFurCardJson(JSON.stringify({ name: '狐狸', layout: 'huge-poster' }))).toBeNull()
    expect(parseFurCardJson(JSON.stringify({ name: '狐狸', theme: 'rainbow-999' }))).toBeNull()
    expect(parseFurCardJson(JSON.stringify({ name: '狐狸', socials: 'invalid' }))).toBeNull()
    expect(
      parseFurCardJson(JSON.stringify({ name: '狐狸', selectedBoundaryIds: 'yes-photo' })),
    ).toBeNull()
  })

  it('returns active social handles in canonical order and builds safe export filenames', () => {
    const active = getActiveSocialHandles({
      furtrack: '  baichafox  ',
      qq: ' 12345 ',
      weibo: '   ',
    })
    expect(active).toEqual([
      { platform: 'qq', handle: '12345' },
      { platform: 'furtrack', handle: 'baichafox' },
    ])

    expect(buildSafeCardFilename('@白茶狐', 'portrait-lockscreen')).toBe(
      'FurCard_白茶狐_lockscreen.png',
    )
    expect(buildSafeCardFilename('Snow/Fox:01', 'landscape-badge')).toBe(
      'FurCard_Snow_Fox_01_badge.png',
    )
    expect(buildSafeCardFilename('   ', 'portrait-lockscreen')).toBe('FurCard_FurCard_lockscreen.png')
  })
})
