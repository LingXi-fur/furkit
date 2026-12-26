import { describe, expect, it } from 'vitest'
import { filterToolCatalog, TOOL_CATALOG } from '../toolCatalog'

describe('toolCatalog command palette search', () => {
  it('returns all 14 catalog entries (Home + 12 tools + Feedback) on empty query', () => {
    expect(filterToolCatalog('')).toHaveLength(TOOL_CATALOG.length)
    expect(TOOL_CATALOG.length).toBe(14)
  })

  it('finds tools by furry-fandom pain-point keywords in Chinese and English', () => {
    expect(filterToolCatalog('吧唧')[0]?.id).toBe('furprint')
    expect(filterToolCatalog('防AI')[0]?.id).toBe('furframe')
    expect(filterToolCatalog('拼房')[0]?.id).toBe('furcon')
    expect(filterToolCatalog('锁屏')[0]?.id).toBe('furcard')
    expect(filterToolCatalog('捞毛')[0]?.id).toBe('furselect')
    expect(filterToolCatalog('防鸽')[0]?.id).toBe('furcomm')
    expect(filterToolCatalog('色号')[0]?.id).toBe('furpalette')
    expect(filterToolCatalog('反馈')[0]?.id).toBe('feedback')
    expect(filterToolCatalog('leica')[0]?.id).toBe('furframe')
  })

  it('supports multi-token queries', () => {
    const res = filterToolCatalog('毛毛 名片')
    expect(res.some((item) => item.id === 'furcard')).toBe(true)
  })
})
