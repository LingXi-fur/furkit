import { describe, expect, it } from 'vitest'
import {
  buildBugReportUrl,
  buildFeatureRequestUrl,
  buildQuickFeedbackText,
  FURKIT_VERSION,
} from '../community'

describe('community feedback URL & diagnostic template helpers', () => {
  const ctx = {
    activeToolId: 'furselect',
    activeToolLabel: 'FurSelect 毛选片',
    userAgent: 'Mozilla/5.0 TestBrowser',
    viewport: '1440x900',
  }

  it('builds a valid pre-filled GitHub Bug Report Issue URL with diagnostics', () => {
    const url = buildBugReportUrl(ctx, 'Nikon Z8 NEF 预览偏暗')
    expect(url).toContain('https://github.com/LingXi-fur/furkit/issues/new?')
    expect(url).toContain('template=bug_report.md')
    const parsed = new URL(url)
    expect(parsed.searchParams.get('title')).toContain('Nikon Z8 NEF 预览偏暗')
    expect(parsed.searchParams.get('body')).toContain(FURKIT_VERSION)
    expect(parsed.searchParams.get('body')).toContain('1440x900')
  })

  it('builds a pre-filled Feature Request Issue URL', () => {
    const url = buildFeatureRequestUrl(ctx, '希望支持批量导出小红书9宫格')
    const parsed = new URL(url)
    expect(parsed.searchParams.get('template')).toBe('feature_request.md')
    expect(parsed.searchParams.get('title')).toContain('希望支持批量导出小红书9宫格')
  })

  it('builds copyable non-GitHub diagnostic feedback text in CN & EN', () => {
    const zh = buildQuickFeedbackText(ctx, 'raw', '富士 X-T5 RAF 无法出图', true)
    expect(zh).toContain('相机 RAW 兼容报告')
    expect(zh).toContain('富士 X-T5 RAF 无法出图')
    expect(zh).toContain('#furselect')

    const en = buildQuickFeedbackText(ctx, 'idea', 'Add dark mode', false)
    expect(en).toContain('Feature Idea')
    expect(en).toContain('Add dark mode')
  })
})
