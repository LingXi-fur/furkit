import type { CreditInfo, CreditTemplateId } from '../types'

export interface CreditTemplateMeta {
  id: CreditTemplateId
  labelZh: string
  labelEn: string
  descriptionZh: string
  descriptionEn: string
}

export const CREDIT_TEMPLATES: CreditTemplateMeta[] = [
  {
    id: 'qq-clean',
    labelZh: 'QQ / 微信简洁返图',
    labelEn: 'Clean Chat Delivery',
    descriptionZh: '适合直接发在 QQ/微信返图压缩包旁',
    descriptionEn: 'Concise credit block for chat delivery',
  },
  {
    id: 'xhs-weibo',
    labelZh: '小红书 / 微博带话题',
    labelEn: 'Social + Hashtags',
    descriptionZh: '自动拼接兽圈常用标签，方便毛毛直接复制发帖',
    descriptionEn: 'Formatted with hashtags ready to post',
  },
  {
    id: 'bili-elegant',
    labelZh: 'B站 / 空间精致排版',
    labelEn: 'Decorated Card',
    descriptionZh: '带柔和符号分隔，观感清爽优雅',
    descriptionEn: 'Clean decorative layout for galleries',
  },
  {
    id: 'en-global',
    labelZh: '国际通用英文版 (X / Bluesky)',
    labelEn: 'English (X / Bluesky)',
    descriptionZh: '适合 Twitter / X / Bluesky / Telegram 国际返图',
    descriptionEn: 'Standard international fursuit credit format',
  },
  {
    id: 'furtrack-tags',
    labelZh: 'FurTrack 国际图库规范标签',
    labelEn: 'FurTrack Tagging Format',
    descriptionZh: '自动生成 photographer: / maker: / 活动标签，秒过审核队列',
    descriptionEn: 'Generates photographer:, maker: & event tags for FurTrack uploads',
  },
]

function clean(val: string | undefined): string {
  return (val ?? '').trim()
}

function parseTags(raw: string): string[] {
  return raw
    .split(/[\s,，、#]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => `#${s}`)
}

export function buildCreditText(info: CreditInfo, templateId: CreditTemplateId): string {
  const fursuiter = clean(info.fursuiter)
  const character = clean(info.characterName)
  const maker = clean(info.maker)
  const photographer = clean(info.photographer)
  const editor = info.sameEditorAsPhotographer ? photographer : clean(info.editor)
  const eventName = clean(info.eventName)
  const shootDate = clean(info.shootDate)
  const extraNote = clean(info.extraNote)
  const deliveryPlatform = clean(info.deliveryPlatform) || '网盘'
  const deliveryLink = clean(info.deliveryLink)
  const deliveryCode = clean(info.deliveryCode)

  const formatDeliveryLines = (en = false): string[] => {
    if (!deliveryLink) return []
    if (en) {
      return [
        `📦 Download (${deliveryPlatform}): ${deliveryLink}${deliveryCode ? ` (Code: ${deliveryCode})` : ''}`,
      ]
    }
    return [
      `📦 高清原图领取（${deliveryPlatform}）：${deliveryLink}`,
      ...(deliveryCode ? [`🔑 提取码：${deliveryCode}`] : []),
    ]
  }

  if (templateId === 'furtrack-tags') {
    const slug = (s: string) =>
      s
        .replace(/^@+/, '')
        .trim()
        .toLowerCase()
        .replace(/\s+/g, '_')
    const tags: string[] = []
    if (photographer) tags.push(`photographer:${slug(photographer)}`)
    if (eventName) tags.push(slug(eventName))
    if (character) tags.push(slug(character))
    if (fursuiter && slug(fursuiter) !== slug(character)) tags.push(slug(fursuiter))
    if (maker) tags.push(`maker:${slug(maker)}`)
    if (info.customTags.trim()) {
      for (const extra of info.customTags.split(/[\s,，、#]+/).filter(Boolean)) {
        tags.push(slug(extra))
      }
    }
    return [
      '# FurTrack Upload Tags (paste directly into FurTrack tag bar):',
      tags.filter(Boolean).join(' '),
    ].join('\n')
  }

  const suiterDisplay =
    fursuiter && character
      ? `${fursuiter}（${character}）`
      : fursuiter || character || '待填写'

  if (templateId === 'en-global') {
    const lines: string[] = []
    if (eventName || shootDate) {
      lines.push(`📸 ${[eventName, shootDate].filter(Boolean).join(' · ')}`)
      lines.push('')
    }
    lines.push(`🐾 Fursuiter: ${suiterDisplay}`)
    if (maker) lines.push(`🧵 Maker: ${maker}`)
    if (photographer && editor && photographer === editor) {
      lines.push(`📷 Photo & Edit: ${photographer}`)
    } else {
      if (photographer) lines.push(`📷 Photo: ${photographer}`)
      if (editor) lines.push(`🎨 Edit: ${editor}`)
    }
    if (deliveryLink) {
      lines.push('', ...formatDeliveryLines(true))
    }
    if (extraNote) {
      lines.push('')
      lines.push(extraNote)
    }
    const tags = parseTags(info.customTags || 'Fursuit FursuitFriday Furry')
    if (tags.length > 0) {
      lines.push('')
      lines.push(tags.join(' '))
    }
    return lines.join('\n')
  }

  if (templateId === 'xhs-weibo') {
    const lines: string[] = []
    if (eventName) {
      lines.push(`✨ ${eventName}${shootDate ? ` · ${shootDate}` : ''} 返图来啦！`)
      lines.push('')
    }
    lines.push(`🐾 出镜毛毛：${suiterDisplay}`)
    if (maker) lines.push(`🧵 装师/工作室：${maker}`)
    if (photographer && editor && photographer === editor) {
      lines.push(`📸 摄影/后期：${photographer}`)
    } else {
      if (photographer) lines.push(`📸 摄影：${photographer}`)
      if (editor) lines.push(`🎨 后期：${editor}`)
    }
    if (deliveryLink) {
      lines.push('', ...formatDeliveryLines(false))
    }
    if (extraNote) {
      lines.push('')
      lines.push(`💬 ${extraNote}`)
    }
    const defaultTags = eventName ? `furry 兽装 兽聚返图 ${eventName}` : 'furry 兽装 兽聚返图 福瑞'
    const tags = parseTags(info.customTags || defaultTags)
    if (tags.length > 0) {
      lines.push('')
      lines.push(tags.join(' '))
    }
    return lines.join('\n')
  }

  if (templateId === 'bili-elegant') {
    const lines: string[] = ['「 返图署名信息 」']
    if (eventName || shootDate) {
      lines.push(`🎪 活动｜${[eventName, shootDate].filter(Boolean).join(' · ')}`)
    }
    lines.push(`🐾 毛毛｜${suiterDisplay}`)
    if (maker) lines.push(`🧵 装师｜${maker}`)
    if (photographer && editor && photographer === editor) {
      lines.push(`📷 摄后｜${photographer}`)
    } else {
      if (photographer) lines.push(`📷 摄影｜${photographer}`)
      if (editor) lines.push(`🎨 后期｜${editor}`)
    }
    if (info.selectedCount && info.selectedCount > 0) {
      lines.push(`🗂️ 数量｜本次精选 ${info.selectedCount} 张`)
    }
    if (deliveryLink) {
      lines.push(...formatDeliveryLines(false))
    }
    if (extraNote) {
      lines.push(`📝 备注｜${extraNote}`)
    }
    return lines.join('\n')
  }

  // Default: 'qq-clean'
  const lines: string[] = []
  if (eventName || shootDate) {
    lines.push(`【${[eventName || '返图署名', shootDate].filter(Boolean).join(' · ')}】`)
  }
  lines.push(`毛毛：${suiterDisplay}`)
  if (maker) lines.push(`装师：${maker}`)
  if (photographer && editor && photographer === editor) {
    lines.push(`摄影/后期：${photographer}`)
  } else {
    if (photographer) lines.push(`摄影：${photographer}`)
    if (editor) lines.push(`后期：${editor}`)
  }
  if (info.selectedCount && info.selectedCount > 0) {
    lines.push(`本次返图：共 ${info.selectedCount} 张`)
  }
  if (deliveryLink) {
    lines.push('', ...formatDeliveryLines(false))
  }
  if (extraNote) {
    lines.push(`备注：${extraNote}`)
  }
  return lines.join('\n')
}
