export interface PhotoLookupEntry {
  index: number
  code?: string
  stem?: string
  filenames?: string[]
}

export interface ParseReplyOptions {
  /** Maximum valid 1-based photo index (optional; when provided, out-of-range checks and select-all work) */
  maxIndex?: number
  /** Starting index offset (default 1) */
  minIndex?: number
  /** Custom code prefix configured on previews, e.g. "A" for "A01" */
  codePrefix?: string
  /** Optional photo lookup entries to support pasting original filenames/stems like DSC_0042 */
  photos?: PhotoLookupEntry[]
}

export interface ParsedReplyClause {
  raw: string
  action: 'include' | 'exclude' | 'select-all'
  indices: number[]
}

export interface ParseReplyResult {
  /** Final sorted, deduplicated 1-based photo indices */
  selected: number[]
  /** Indices explicitly excluded by the fursuiter */
  excluded: number[]
  /** Indices mentioned that are outside [minIndex, maxIndex] */
  outOfRange: number[]
  /** Indices mentioned more than once as inclusions */
  duplicates: number[]
  /** Whether a "select all" phrase (e.g. 全都要 / 全选 / all) was matched */
  usedSelectAll: boolean
  /** Human-readable warnings (localized keys or messages) */
  warnings: string[]
  /** Breakdown per parsed clause for debugging/transparency */
  clauses: ParsedReplyClause[]
}

const FULLWIDTH_DIGIT_MAP: Record<string, string> = {
  '０': '0',
  '１': '1',
  '２': '2',
  '３': '3',
  '４': '4',
  '５': '5',
  '６': '6',
  '７': '7',
  '８': '8',
  '９': '9',
}

const CN_DIGIT_MAP: Record<string, number> = {
  零: 0,
  〇: 0,
  一: 1,
  二: 2,
  两: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9,
}

/**
 * Convert simple Chinese numerals (1-99) to an integer.
 */
function parseSimpleChineseNumeral(text: string): number | null {
  const trimmed = text.trim()
  if (!trimmed) return null
  if (trimmed === '十') return 10
  if (/^[一二两三四五六七八九]$/.test(trimmed)) {
    return CN_DIGIT_MAP[trimmed] ?? null
  }
  const tenMatch = trimmed.match(/^([一二三四五六七八九]?)十([一二三四五六七八九]?)$/)
  if (tenMatch) {
    const tens = tenMatch[1] ? (CN_DIGIT_MAP[tenMatch[1]] ?? 0) : 1
    const ones = tenMatch[2] ? (CN_DIGIT_MAP[tenMatch[2]] ?? 0) : 0
    return tens * 10 + ones
  }
  return null
}

function normalizeFullwidth(input: string): string {
  return input
    .replace(/[０-９]/g, (ch) => FULLWIDTH_DIGIT_MAP[ch] ?? ch)
    .replace(/[Ａ-Ｚａ-ｚ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/＃/g, '#')
    .replace(/－/g, '-')
    .replace(/～/g, '~')
    .replace(/—|–|−/g, '-')
}

/**
 * Strip noisy chat-log metadata (QQ/WeChat/Telegram timestamps, dates, QQ IDs, counts, prices)
 * so numbers inside headers or count summaries don't masquerade as photo indices.
 */
function stripChatNoise(input: string): string {
  let text = input
    .replace(/https?:\/\/[^\s，。；]+/gi, ' ')
    .replace(/(?:QQ|UID|手机|电话|微信号)\s*[:：]?\s*[a-z0-9_-]{5,}/gi, ' ')
    .replace(/\b\d{6,}\b/g, ' ')

  // QQ / WeChat / Telegram full date + time headers, e.g. "2026/12/25 14:20:33" or "[2026-12-25 14:20]"
  text = text.replace(
    /\[?\b\d{4}[/-]\d{1,2}[/-]\d{1,2}(?:[T\s]+\d{1,2}:\d{2}(?::\d{2})?)?\b\]?/g,
    ' ',
  )

  // Standalone HH:MM or HH:MM:SS timestamps
  text = text.replace(/\[?\b\d{1,2}:\d{2}(?::\d{2})?\b\]?/g, ' ')

  // Chinese date/time phrases: 2026年12月25日, 12月25号, 14点30分
  text = text.replace(/\d{4}\s*年\s*\d{1,2}\s*月(?:\s*\d{1,2}\s*[日号])?/g, ' ')
  text = text.replace(/\d{1,2}\s*月\s*\d{1,2}\s*[日号]/g, ' ')
  text = text.replace(/\d{1,2}\s*点(?:\s*\d{1,2}\s*分?)?/g, ' ')

  // QQ IDs or UIDs wrapped in parentheses / angle brackets after nicknames, e.g. 白茶(12345678)
  text = text.replace(/[（(<【]\s*\d{5,13}\s*[）)>】]/g, ' ')

  // Summary count phrases: "一共5张", "共12张", "这3张", "选了6张", "精修4张"
  // Keep ordinal "第3张"!
  text = text.replace(
    /(?:一共|总共|共计|共|合计|总计|选了|挑了|要了|买了|修|精修|这|那|以上|上面|下面|前面|后面|大概|大约|差不多)\s*\d+\s*[张幅份枚pP]/g,
    ' ',
  )

  // Prices, percentages, resolutions, common camera/unit numbers
  text = text.replace(/\d+(?:\.\d+)?\s*(?:元|块|毛|rmb|RMB|%|％|px|PX|MB|GB|KB|mm|MM)/g, ' ')

  // Replace Chinese ordinals like "第一张", "图三", "第十二号" into numeric tokens
  text = text.replace(
    /(?:第|图)\s*([一二两三四五六七八九十]{1,3})\s*(?:张|号|图)?/g,
    (_m, cn: string) => {
      const val = parseSimpleChineseNumeral(cn)
      return val !== null ? ` #${val} ` : ' '
    },
  )

  return text
}

const SELECT_ALL_REGEX =
  /(?:全部都要|全都要|全部要|全部选|全选|全收|全部|(?:其他|其余|剩下的?|剩余|别的)都要|^都要|全要|all\s+photos|\ball\b)/i

const PREFIX_EXCLUDE_KEYWORDS =
  /(?:除了|除去|除开|除|不要|不选|不用|去掉|去除|剔除|删掉|删除|排除|取消|划掉|减掉|减去|别要|没选|不想要|except\s+for|except|exclude|excluding|without|remove|skip|omit|not\s+including)/i

const POSTFIX_EXCLUDE_KEYWORDS =
  /(?:不要了|不要|不用了|不用|不选了|不选|删掉|去掉|除外|以外|之外|外|算了|取消|pass|skip|闭眼了不要|糊了不要)/i

const RE_INCLUDE_KEYWORDS =
  /(?:再加个|再加上|再加|加上|再补|补充|还有|以及|再要|还是要|都要|我要|想要|选|挑|要|保留|留下|plus|add|also|and\s+add|keep)/i

interface ExtractedNumbers {
  indices: number[]
  warnings: string[]
}

/**
 * Extract photo numbers and ranges from a single clause.
 */
function extractNumbersFromClause(
  clause: string,
  options: {
    codePrefix: string
    minIndex: number
    maxIndex?: number
    stemToIndex: Map<string, number | null>
  },
): ExtractedNumbers {
  const indices: number[] = []
  const warnings: string[] = []
  let working = clause

  // 1. Match explicit original filenames / stems first (e.g., DSC_0042.NEF or DSC_0042)
  if (options.stemToIndex.size > 0) {
    // Resolve filenames before parsing digits. Unknown files and ambiguous stems
    // must never fall through to a numeric suffix such as 0001.
    working = working.replace(/\b[\w-]+\.[a-zA-Z0-9]{2,5}\b|\b[A-Za-z_][\w-]{2,}\b/g, (token) => {
      const lower = token.toLowerCase()
      if (options.stemToIndex.has(lower)) {
        const matched = options.stemToIndex.get(lower)
        if (matched == null) warnings.push('同名文件对应多张照片，请改用选片编号 ' + token)
        else indices.push(matched)
        return ' '
      }
      if (/\d/.test(token) && (/_|\.[a-zA-Z]{2,}/.test(token) || /^[a-z]{3,}\d+/i.test(token))
          && !(options.codePrefix && lower.startsWith(options.codePrefix.toLowerCase()))
          && !/^no\./i.test(token)) {
        warnings.push('未找到原文件，请核对 ' + token)
        return ' '
      }
      return token
    })
  }

  // Build optional prefix pattern (e.g. "A" or "F" or "#" / "P" / "No." / "图" / "第")
  const escapedCustomPrefix = options.codePrefix
    ? options.codePrefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    : ''

  const tokenPrefix = escapedCustomPrefix
    ? `(?:${escapedCustomPrefix}|#|No\\.?|NO\\.?|P|p|图|第)?`
    : `(?:[A-Za-z]{1,2}(?=\\d)|#|No\\.?|NO\\.?|P|p|图|第)?`

  const tokenSuffix = `(?:号|张|图)?`

  // 2. Match ranges first: e.g. "12-15", "03~07", "12号到15号", "P01-P05", "A01-A04"
  const rangeRegex = new RegExp(
    `${tokenPrefix}\\s*(\\d{1,5})\\s*${tokenSuffix}\\s*(?:-|~|到|至|to)\\s*${tokenPrefix}\\s*(\\d{1,5})\\s*${tokenSuffix}`,
    'gi',
  )

  working = working.replace(rangeRegex, (_match, rawStart: string, rawEnd: string) => {
    const start = parseInt(rawStart, 10)
    const end = parseInt(rawEnd, 10)
    if (Number.isNaN(start) || Number.isNaN(end)) return ' '

    const low = Math.min(start, end)
    const high = Math.max(start, end)
    if (start > end) {
      warnings.push(`检测到倒序范围 ${start}-${end}，已按 ${low}-${high} 处理`)
    }

    const effectiveCap = options.maxIndex ? Math.max(options.maxIndex, low) : low + 500
    if (high - low > 500 && (!options.maxIndex || high > options.maxIndex)) {
      const clampedHigh = Math.min(high, effectiveCap)
      warnings.push(`范围 ${low}-${high} 过大，已截断至 ${clampedHigh}`)
      for (let i = low; i <= clampedHigh; i++) indices.push(i)
    } else {
      for (let i = low; i <= high; i++) indices.push(i)
    }
    return ' '
  })

  // 3. Match standalone numbers (ignoring negative sign if handled at clause level, but supporting `-14` explicitly)
  const singleRegex = new RegExp(`${tokenPrefix}\\s*(\\d{1,5})\\s*${tokenSuffix}`, 'gi')
  let match: RegExpExecArray | null
  while ((match = singleRegex.exec(working)) !== null) {
    const num = parseInt(match[1], 10)
    if (!Number.isNaN(num)) {
      indices.push(num)
    }
  }

  return { indices, warnings }
}

/**
 * Split normalized text into directional clauses so mixed replies like:
 * "除了 3、14 以外全都要" or "我要 1-10，不要 4 和 6，再加 15"
 * are parsed accurately in chronological & grammatical order.
 */
function splitIntoClauses(text: string): string[] {
  // Insert delimiters before strong transition / exclusion / re-include cues
  let segmented = text
    // Split on newlines and major sentence punctuation
    .replace(/[\r\n]+|[。！？!?;；]/g, '\n')
    .replace(/(除(?:了|开|去)?[^\n]*?\d(?:号|张)?)\s*(全都要|全部都要|全要|都要)/g, '$1\n全都要')
    // Split after "以外/之外" so "除了3、14以外全都要" becomes ["除了3、14以外", "全都要"]
    .replace(/(以外|之外)/g, '$1\n')
    // Split before transition conjunctions
    .replace(/(?:,|，|\s)+(但是|不过|但|再加个|再加上|再加|加上|再补|补充|另外|顺便|还有|除了|除去|除开|不要|不选|不用|去掉|去除|剔除|删掉|删除|排除|取消|划掉|减掉|减去|except|exclude|without|remove|skip|plus|also)/gi, '\n$1')
    // Also split when exclusion keyword immediately follows digits/comma without space, e.g. "1-10不要3"
    .replace(/(\d\s*(?:号|张)?)\s*(不要|不选|不用|去掉|排除|删掉|取消|除了)(?!了?\s*$)/g, '$1\n$2')

  // Split comma-separated segments ONLY when a sub-segment has a postfix exclusion cue like "14号闭眼了不要"
  const rawLines = segmented
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)

  const finalClauses: string[] = []
  for (const line of rawLines) {
    const commaParts = line.split(/[，,]/).map((s) => s.trim()).filter(Boolean)
    if (commaParts.length <= 1 || (PREFIX_EXCLUDE_KEYWORDS.test(commaParts[0])
      && commaParts.slice(1).every(part => !SELECT_ALL_REGEX.test(part) && !RE_INCLUDE_KEYWORDS.test(part)))) {
      finalClauses.push(line)
      continue
    }

    // Merge consecutive plain number parts together, but isolate parts that carry verbs/keywords
    let buffer = ''
    for (const part of commaParts) {
      const hasSemanticCue =
        SELECT_ALL_REGEX.test(part) ||
        PREFIX_EXCLUDE_KEYWORDS.test(part) ||
        POSTFIX_EXCLUDE_KEYWORDS.test(part) ||
        RE_INCLUDE_KEYWORDS.test(part)

      if (hasSemanticCue) {
        if (buffer) {
          finalClauses.push(buffer)
          buffer = ''
        }
        finalClauses.push(part)
      } else {
        buffer = buffer ? `${buffer}, ${part}` : part
      }
    }
    if (buffer) finalClauses.push(buffer)
  }

  return finalClauses
}

/**
 * Determine whether a clause represents an inclusion, exclusion, or select-all directive.
 */
function classifyClause(clause: string): {
  action: 'include' | 'exclude' | 'select-all'
  hasStandaloneMinusNumbers: boolean
} {
  const hasPrefixExclude = PREFIX_EXCLUDE_KEYWORDS.test(clause)
  const hasPostfixExclude = POSTFIX_EXCLUDE_KEYWORDS.test(clause)
  const hasSelectAll = SELECT_ALL_REGEX.test(clause)
  const hasReInclude = RE_INCLUDE_KEYWORDS.test(clause)

  // "全都要" without exclusion
  if (hasSelectAll && !hasPrefixExclude) {
    return { action: 'select-all', hasStandaloneMinusNumbers: false }
  }

  // "除了3、5" or "不要 14"
  if (hasPrefixExclude) {
    return { action: 'exclude', hasStandaloneMinusNumbers: false }
  }

  // "14号闭眼了不要", "3、5除外" (unless clearly overridden by "还是要")
  if (hasPostfixExclude && !/还是要|也要|全都要|都要/.test(clause)) {
    return { action: 'exclude', hasStandaloneMinusNumbers: false }
  }

  // Explicit shorthand "-14" at start of clause
  if (/^-\s*\d/.test(clause) && !hasReInclude) {
    return { action: 'exclude', hasStandaloneMinusNumbers: true }
  }

  return { action: 'include', hasStandaloneMinusNumbers: false }
}

/**
 * Parse natural-language Chinese / English photo selection replies from QQ, WeChat, Telegram, etc.
 */
export function parseSelectionReply(
  input: string,
  options: ParseReplyOptions = {},
): ParseReplyResult {
  const minIndex = options.minIndex ?? 1
  const maxIndex = options.maxIndex
  const codePrefix = (options.codePrefix ?? '').trim()

  const stemToIndex = new Map<string, number | null>()
  function register(name: string, index: number) {
    const key = name.toLowerCase()
    stemToIndex.set(key, stemToIndex.has(key) && stemToIndex.get(key) !== index ? null : index)
  }
  if (options.photos) {
    for (const p of options.photos) {
      if (p.stem) {
        register(p.stem, p.index)
      }
      if (p.filenames) {
        for (const fn of p.filenames) {
          register(fn, p.index)
        }
      }
      if (p.code) {
        register(p.code, p.index)
      }
    }
  }

  const normalized = normalizeFullwidth(input)
  const cleaned = stripChatNoise(normalized)
  const rawClauses = splitIntoClauses(cleaned)

  const selectedSet = new Set<number>()
  const excludedSet = new Set<number>()
  const preSelectAllExcluded = new Set<number>()
  const outOfRangeSet = new Set<number>()
  const seenIncludeSet = new Set<number>()
  const duplicateSet = new Set<number>()
  const warnings: string[] = []
  const clauses: ParsedReplyClause[] = []
  let usedSelectAll = false

  const available = options.photos && new Set(options.photos.map(p => p.index))
  const isInRange = (n: number): boolean => {
    if (available && !available.has(n)) return false
    if (n < minIndex) return false
    if (maxIndex !== undefined && n > maxIndex) return false
    return true
  }

  for (const rawClause of rawClauses) {
    if (/(?:全[部都]?[都]?(?:不|别|没)|都不要|不要全|不全选|not\s+all|none\s+of)/i.test(rawClause)) {
      warnings.push('含否定的整组回复，请核对后手动选择')
      continue
    }
    const { action } = classifyClause(rawClause)

    if (action === 'select-all') {
      usedSelectAll = true
      if (maxIndex !== undefined && maxIndex >= minIndex) {
        const allIndices: number[] = []
        for (let i = minIndex; i <= maxIndex; i++) {
          if (isInRange(i) && !preSelectAllExcluded.has(i)) {
            selectedSet.add(i)
            allIndices.push(i)
          }
        }
        clauses.push({ raw: rawClause, action: 'select-all', indices: allIndices })
      } else {
        warnings.push('检测到「全部都要」，但尚未导入照片以确定总数')
        clauses.push({ raw: rawClause, action: 'select-all', indices: [] })
      }
      continue
    }

    // Strip leading negative sign if clause is shorthand "-14"
    const extractInput = action === 'exclude' ? rawClause.replace(/^-\s*/, '') : rawClause

    const extracted = extractNumbersFromClause(extractInput, {
      codePrefix,
      minIndex,
      maxIndex,
      stemToIndex,
    })

    warnings.push(...extracted.warnings)

    const validIndices: number[] = []
    for (const num of extracted.indices) {
      if (!isInRange(num)) {
        outOfRangeSet.add(num)
        continue
      }
      validIndices.push(num)

      if (action === 'exclude') {
        selectedSet.delete(num)
        excludedSet.add(num)
        if (!usedSelectAll) {
          preSelectAllExcluded.add(num)
        }
      } else {
        if (seenIncludeSet.has(num)) {
          duplicateSet.add(num)
        }
        seenIncludeSet.add(num)
        selectedSet.add(num)
        // Re-including an explicitly excluded number removes it from excluded list
        excludedSet.delete(num)
        preSelectAllExcluded.delete(num)
      }
    }

    if (validIndices.length > 0 || action === 'exclude') {
      clauses.push({
        raw: rawClause,
        action,
        indices: Array.from(new Set(validIndices)).sort((a, b) => a - b),
      })
    }
  }

  // If user ONLY wrote exclusions like "除了 3、5 其他都要" where "其他都要" wasn't phrased as "全都要",
  // handle phrases like "其他都要" / "剩下的都要" / "其余都要"
  if (!usedSelectAll && /(?:其他|其余|剩下|剩余|别的).*(?:都要|全要|要|留)/.test(cleaned)) {
    usedSelectAll = true
    if (maxIndex !== undefined && maxIndex >= minIndex) {
      for (let i = minIndex; i <= maxIndex; i++) {
        if (isInRange(i) && !excludedSet.has(i)) {
          selectedSet.add(i)
        }
      }
    }
  }

  const outOfRange = Array.from(outOfRangeSet).sort((a, b) => a - b)
  if (outOfRange.length > 0 && maxIndex !== undefined) {
    warnings.push(
      `发现超出当前照片范围或不在本组（${minIndex}~${maxIndex}）的编号：${outOfRange.join('、')}`,
    )
  }

  return {
    selected: Array.from(selectedSet).sort((a, b) => a - b),
    excluded: Array.from(excludedSet).sort((a, b) => a - b),
    outOfRange,
    duplicates: Array.from(duplicateSet).sort((a, b) => a - b),
    usedSelectAll,
    warnings: Array.from(new Set(warnings)),
    clauses,
  }
}
