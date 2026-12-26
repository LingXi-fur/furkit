export const FURKIT_VERSION = 'v1.4.1'
export const GITHUB_REPO_SLUG = 'LingXi-fur/furkit'
export const GITHUB_REPO_URL = `https://github.com/${GITHUB_REPO_SLUG}`
export const GITHUB_DISCUSSIONS_URL = `${GITHUB_REPO_URL}/discussions`
export const GITHUB_RELEASES_URL = `${GITHUB_REPO_URL}/releases`
export const LIVE_SITE_URL = 'https://lingxi-fur.github.io/furkit/'
export const PORTAL_HUB_URL = 'https://lingxi-fur.github.io/'

export interface FeedbackContext {
  activeToolId: string
  activeToolLabel: string
  version?: string
  userAgent?: string
  viewport?: string
}

/**
 * Build a pre-filled GitHub Bug / RAW Compatibility Issue URL with tool & browser diagnostics.
 */
export function buildBugReportUrl(ctx: FeedbackContext, summary = ''): string {
  const version = ctx.version || FURKIT_VERSION
  const title = summary.trim()
    ? `[Bug][${ctx.activeToolLabel}] ${summary.trim()}`
    : `[Bug][${ctx.activeToolLabel}] `

  const body = [
    '### 问题发生在哪个工具？',
    `- 当前所在模块：\`${ctx.activeToolLabel}\` (\`#${ctx.activeToolId}\`)`,
    `- FurKit 版本：\`${version}\``,
    '',
    '### 复现步骤与现象',
    '1. ',
    '2. ',
    '',
    '### 设备与浏览器信息（自动填充，可修改）',
    `- 浏览器/系统：\`${ctx.userAgent || 'Unknown'}\``,
    `- 窗口分辨率：\`${ctx.viewport || 'Unknown'}\``,
    '- 若涉及相机 RAW 预览或 EXIF，请补充相机型号与后缀（如 Nikon Z8 `.NEF` / Sony A7M4 `.ARW`）：',
  ].join('\n')

  const params = new URLSearchParams({
    template: 'bug_report.md',
    labels: 'bug',
    title,
    body,
  })
  return `${GITHUB_REPO_URL}/issues/new?${params.toString()}`
}

/**
 * Build a pre-filled GitHub Feature Request / New Tool Wishlist Issue URL.
 */
export function buildFeatureRequestUrl(ctx: FeedbackContext, idea = ''): string {
  const title = idea.trim()
    ? `[许愿] ${idea.trim()}`
    : `[许愿][${ctx.activeToolLabel}] `

  const body = [
    '### 你想要的新功能 / 新工具 / 兽聚预设',
    idea.trim() ? idea.trim() : '（简单说说你在拍毛、约稿、出毛或去兽聚时遇到的麻烦~）',
    '',
    '### 期望的使用场景',
    `- 关联模块：\`${ctx.activeToolLabel}\`（版本 \`${ctx.version || FURKIT_VERSION}\`）`,
    '- 期望效果：',
  ].join('\n')

  const params = new URLSearchParams({
    template: 'feature_request.md',
    labels: 'enhancement',
    title,
    body,
  })
  return `${GITHUB_REPO_URL}/issues/new?${params.toString()}`
}

/**
 * Build a concise Chinese/English feedback template that users WITHOUT a GitHub account
 * can copy in 1 click and paste into QQ groups, Xiaohongshu, Bilibili, or Weibo DMs.
 */
export function buildQuickFeedbackText(
  ctx: FeedbackContext,
  category: 'bug' | 'idea' | 'raw',
  note: string,
  isZh = true,
): string {
  const version = ctx.version || FURKIT_VERSION
  if (isZh) {
    const tag =
      category === 'bug'
        ? '🐛 问题反馈'
        : category === 'raw'
          ? '📷 相机 RAW 兼容报告'
          : '💡 新功能/新工具许愿'
    return [
      `【FurKit ${version} · ${tag}】`,
      `所在工具：${ctx.activeToolLabel} (#${ctx.activeToolId})`,
      `反馈内容：${note.trim() || '（请在此补充遇到的问题或建议）'}`,
      `设备环境：${ctx.userAgent || '未检测'} (${ctx.viewport || '-'})`,
      `项目主页：${LIVE_SITE_URL}`,
    ].join('\n')
  }

  const tag =
    category === 'bug'
      ? '🐛 Bug Report'
      : category === 'raw'
        ? '📷 RAW Compatibility'
        : '💡 Feature Idea'
  return [
    `[FurKit ${version} · ${tag}]`,
    `Tool: ${ctx.activeToolLabel} (#${ctx.activeToolId})`,
    `Details: ${note.trim() || '(Describe your issue or idea here)'}`,
    `Env: ${ctx.userAgent || 'Unknown'} (${ctx.viewport || '-'})`,
    `Site: ${LIVE_SITE_URL}`,
  ].join('\n')
}
