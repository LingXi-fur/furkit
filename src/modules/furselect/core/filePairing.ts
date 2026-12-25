import type {
  FileEntryLike,
  NumberingOptions,
  PairingResult,
  PhotoItem,
  SortMode,
} from '../types'

export const PREVIEW_IMAGE_EXTENSIONS = new Set([
  'jpg',
  'jpeg',
  'png',
  'webp',
  'avif',
])

export const RAW_EXTENSIONS = new Set([
  'nef', // Nikon
  'nrw', // Nikon Coolpix
  'cr2', // Canon
  'cr3', // Canon EOS R/M
  'crw', // Canon legacy
  'arw', // Sony
  'srf', // Sony legacy
  'sr2', // Sony legacy
  'raf', // Fujifilm
  'dng', // Adobe / Leica / Phone RAW
  'rw2', // Panasonic Lumix
  'orf', // Olympus / OM System
  'pef', // Pentax
  'srw', // Samsung
  '3fr', // Hasselblad
  'iiq', // Phase One
  'rwl', // Leica
])

export const SIDECAR_EXTENSIONS = new Set(['xmp'])

export type ClassifiedFileKind = 'jpg' | 'raw' | 'sidecar' | 'ignored'

export interface ParsedFileName {
  directory: string
  baseName: string
  stem: string
  extension: string
  kind: ClassifiedFileKind
}

/**
 * Ignore macOS resource forks (._DSC_0001.JPG), .DS_Store, Thumbs.db, and hidden dotfiles.
 */
export function isHiddenOrSystemJunk(name: string): boolean {
  const base = name.split(/[/\\]/).pop() ?? name
  return (
    base.startsWith('.') ||
    base.startsWith('._') ||
    base.toLowerCase() === 'thumbs.db' ||
    base.toLowerCase() === 'desktop.ini'
  )
}

export function parseFileName(name: string, relativePath?: string): ParsedFileName {
  const normalizedPath = (relativePath || name).replace(/\\/g, '/').replace(/^\/+/, '')
  const lastSlash = normalizedPath.lastIndexOf('/')
  const directory = lastSlash >= 0 ? normalizedPath.slice(0, lastSlash) : ''
  const baseName = lastSlash >= 0 ? normalizedPath.slice(lastSlash + 1) : normalizedPath

  if (isHiddenOrSystemJunk(baseName)) {
    return { directory, baseName, stem: baseName, extension: '', kind: 'ignored' }
  }

  const lastDot = baseName.lastIndexOf('.')
  if (lastDot <= 0) {
    return { directory, baseName, stem: baseName, extension: '', kind: 'ignored' }
  }

  const stem = baseName.slice(0, lastDot)
  const extension = baseName.slice(lastDot + 1).toLowerCase()

  let kind: ClassifiedFileKind = 'ignored'
  if (PREVIEW_IMAGE_EXTENSIONS.has(extension)) {
    kind = 'jpg'
  } else if (RAW_EXTENSIONS.has(extension)) {
    kind = 'raw'
  } else if (SIDECAR_EXTENSIONS.has(extension)) {
    kind = 'sidecar'
  }

  return { directory, baseName, stem, extension, kind }
}

const naturalCollator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: 'base',
})

export function compareNaturally(a: string, b: string): number {
  return naturalCollator.compare(a, b)
}

export function formatPhotoCode(index: number, options: NumberingOptions): string {
  const digits = Math.max(1, options.minDigits)
  const padded = String(index).padStart(digits, '0')
  return `${options.prefix}${padded}`
}

export function computeRecommendedDigits(totalCount: number): number {
  if (totalCount >= 1000) return 4
  if (totalCount >= 100) return 3
  return 2
}

interface InternalGroup {
  key: string
  directory: string
  stem: string
  stemLower: string
  jpg?: { entry: FileEntryLike; parsed: ParsedFileName }
  raws: Array<{ entry: FileEntryLike; parsed: ParsedFileName }>
  sidecars: Array<{ entry: FileEntryLike; parsed: ParsedFileName }>
  pairedAcrossFolders: boolean
}

/**
 * Pair JPG/preview images with matching RAW files (NEF, ARW, CR2, CR3, RAF, DNG, RW2, ORF...)
 * and XMP sidecars.
 *
 * Pairing strategy:
 * 1. Exact directory + case-insensitive stem pairing (highest precision, avoids cross-day collisions).
 * 2. Smart cross-folder pairing for remaining unpaired JPG-only and RAW-only groups that share
 *    a unique stem (supports dual-card / `JPG/` + `RAW/` folder layouts!).
 * 3. Attach remaining XMP sidecars by exact dir+stem first, then unique stem fallback.
 */
export function pairPhotoFiles(
  entries: FileEntryLike[],
  options: {
    sortMode?: SortMode
    numbering?: Partial<NumberingOptions>
  } = {},
): PairingResult {
  const sortMode = options.sortMode ?? 'name-asc'
  const groupsByDirStem = new Map<string, InternalGroup>()
  const looseSidecars: Array<{ entry: FileEntryLike; parsed: ParsedFileName }> = []
  const ignoredFileNames: string[] = []

  for (const entry of entries) {
    const parsed = parseFileName(entry.name, entry.relativePath)
    if (parsed.kind === 'ignored') {
      ignoredFileNames.push(entry.name)
      continue
    }

    if (parsed.kind === 'sidecar') {
      looseSidecars.push({ entry, parsed })
      continue
    }

    const dirLower = parsed.directory.toLowerCase()
    const stemLower = parsed.stem.toLowerCase()
    const key = `${dirLower}::${stemLower}`

    let group = groupsByDirStem.get(key)
    if (!group) {
      group = {
        key,
        directory: parsed.directory,
        stem: parsed.stem,
        stemLower,
        raws: [],
        sidecars: [],
        pairedAcrossFolders: false,
      }
      groupsByDirStem.set(key, group)
    }

    if (parsed.kind === 'jpg') {
      // If both JPG and PNG share the exact same dir+stem, prefer JPG/JPEG as primary preview
      if (
        !group.jpg ||
        (group.jpg.parsed.extension !== 'jpg' &&
          group.jpg.parsed.extension !== 'jpeg' &&
          (parsed.extension === 'jpg' || parsed.extension === 'jpeg'))
      ) {
        group.jpg = { entry, parsed }
      }
    } else if (parsed.kind === 'raw') {
      // Avoid duplicate exact file entries
      const alreadyHas = group.raws.some(
        (r) =>
          r.parsed.baseName.toLowerCase() === parsed.baseName.toLowerCase() &&
          r.parsed.directory.toLowerCase() === dirLower,
      )
      if (!alreadyHas) {
        group.raws.push({ entry, parsed })
      }
    }
  }

  // Pass 2: Cross-folder pairing (e.g. "JPG/DSC_0001.JPG" + "RAW/DSC_0001.NEF")
  const jpgOnlyByStem = new Map<string, InternalGroup[]>()
  const rawOnlyByStem = new Map<string, InternalGroup[]>()

  for (const group of groupsByDirStem.values()) {
    if (group.jpg && group.raws.length === 0) {
      const list = jpgOnlyByStem.get(group.stemLower) ?? []
      list.push(group)
      jpgOnlyByStem.set(group.stemLower, list)
    } else if (!group.jpg && group.raws.length > 0) {
      const list = rawOnlyByStem.get(group.stemLower) ?? []
      list.push(group)
      rawOnlyByStem.set(group.stemLower, list)
    }
  }

  for (const [stemLower, jpgGroups] of jpgOnlyByStem.entries()) {
    const rawGroups = rawOnlyByStem.get(stemLower)
    if (!rawGroups) continue

    // Only auto-pair across folders when stem is unambiguous (1 unpaired JPG group <-> 1 unpaired RAW group)
    if (jpgGroups.length === 1 && rawGroups.length === 1) {
      const targetJpgGroup = jpgGroups[0]
      const sourceRawGroup = rawGroups[0]
      targetJpgGroup.raws.push(...sourceRawGroup.raws)
      targetJpgGroup.pairedAcrossFolders = true
      groupsByDirStem.delete(sourceRawGroup.key)
    }
  }

  // Pass 3: Attach XMP sidecars
  const groupsByStem = new Map<string, InternalGroup[]>()
  for (const group of groupsByDirStem.values()) {
    const list = groupsByStem.get(group.stemLower) ?? []
    list.push(group)
    groupsByStem.set(group.stemLower, list)
  }

  for (const sc of looseSidecars) {
    const dirLower = sc.parsed.directory.toLowerCase()
    const stemLower = sc.parsed.stem.toLowerCase()
    const exact = groupsByDirStem.get(`${dirLower}::${stemLower}`)
    if (exact) {
      exact.sidecars.push(sc)
      continue
    }
    const stemMatches = groupsByStem.get(stemLower)
    if (stemMatches && stemMatches.length === 1) {
      stemMatches[0].sidecars.push(sc)
    } else {
      ignoredFileNames.push(sc.entry.name)
    }
  }

  // Build sortable list
  const allGroups = Array.from(groupsByDirStem.values())

  allGroups.sort((a, b) => {
    const timeA = a.jpg?.entry.lastModified ?? a.raws[0]?.entry.lastModified ?? 0
    const timeB = b.jpg?.entry.lastModified ?? b.raws[0]?.entry.lastModified ?? 0

    switch (sortMode) {
      case 'name-desc': {
        const cmp = compareNaturally(b.stem, a.stem)
        return cmp !== 0 ? cmp : compareNaturally(b.directory, a.directory)
      }
      case 'time-asc': {
        if (timeA !== timeB) return timeA - timeB
        return compareNaturally(a.stem, b.stem)
      }
      case 'time-desc': {
        if (timeA !== timeB) return timeB - timeA
        return compareNaturally(b.stem, a.stem)
      }
      case 'name-asc':
      default: {
        const cmp = compareNaturally(a.stem, b.stem)
        return cmp !== 0 ? cmp : compareNaturally(a.directory, b.directory)
      }
    }
  })

  const startAt = options.numbering?.startAt ?? 1
  const minDigits =
    options.numbering?.minDigits ?? computeRecommendedDigits(allGroups.length + startAt - 1)
  const prefix = options.numbering?.prefix ?? ''

  let pairedJpgAndRaw = 0
  let jpgOnly = 0
  let rawOnly = 0
  let withSidecars = 0
  let pairedAcrossFoldersCount = 0

  const items: PhotoItem[] = allGroups.map((group, idx) => {
    const index = startAt + idx
    const hasJpg = Boolean(group.jpg)
    const hasRaw = group.raws.length > 0

    if (hasJpg && hasRaw) pairedJpgAndRaw++
    else if (hasJpg) jpgOnly++
    else rawOnly++

    if (group.sidecars.length > 0) withSidecars++
    if (group.pairedAcrossFolders) pairedAcrossFoldersCount++

    const rawFiles = group.raws
      .map((r) => r.entry.file)
      .filter((f): f is File => Boolean(f))
    const sidecarFiles = group.sidecars
      .map((s) => s.entry.file)
      .filter((f): f is File => Boolean(f))

    return {
      id: `${group.directory}::${group.stem}::${idx}`,
      index,
      code: formatPhotoCode(index, { prefix, minDigits, startAt }),
      stem: group.stem,
      directory: group.directory,
      jpgFile: group.jpg?.entry.file,
      jpgName: group.jpg?.parsed.baseName,
      jpgRelativePath: group.jpg?.entry.relativePath || group.jpg?.parsed.baseName,
      rawFiles,
      rawNames: group.raws.map((r) => r.parsed.baseName),
      rawRelativePaths: group.raws.map(
        (r) => r.entry.relativePath || r.parsed.baseName,
      ),
      rawFormats: Array.from(new Set(group.raws.map((r) => r.parsed.extension.toUpperCase()))),
      sidecarFiles,
      sidecarNames: group.sidecars.map((s) => s.parsed.baseName),
      pairedAcrossFolders: group.pairedAcrossFolders,
      lastModified: group.jpg?.entry.lastModified ?? group.raws[0]?.entry.lastModified ?? 0,
      previewSource: hasJpg ? 'jpg' : hasRaw ? 'raw-embedded' : 'none',
      previewStatus: 'idle',
      groupIds: [],
      selected: false,
    }
  })

  return {
    items,
    stats: {
      totalPhotos: items.length,
      pairedJpgAndRaw,
      jpgOnly,
      rawOnly,
      withSidecars,
      pairedAcrossFolders: pairedAcrossFoldersCount,
      ignoredFiles: ignoredFileNames.length,
    },
    ignoredFileNames,
  }
}

/**
 * Re-apply sorting and numbering to an existing PhotoItem list without losing preview URLs or selections.
 */
export function resortAndRenumberPhotos(
  items: PhotoItem[],
  sortMode: SortMode,
  numbering: NumberingOptions,
): PhotoItem[] {
  const sorted = [...items].sort((a, b) => {
    switch (sortMode) {
      case 'name-desc': {
        const cmp = compareNaturally(b.stem, a.stem)
        return cmp !== 0 ? cmp : compareNaturally(b.directory, a.directory)
      }
      case 'time-asc':
        return a.lastModified !== b.lastModified
          ? a.lastModified - b.lastModified
          : compareNaturally(a.stem, b.stem)
      case 'time-desc':
        return a.lastModified !== b.lastModified
          ? b.lastModified - a.lastModified
          : compareNaturally(b.stem, a.stem)
      case 'name-asc':
      default: {
        const cmp = compareNaturally(a.stem, b.stem)
        return cmp !== 0 ? cmp : compareNaturally(a.directory, b.directory)
      }
    }
  })

  return sorted.map((item, idx) => {
    const index = numbering.startAt + idx
    return {
      ...item,
      index,
      code: formatPhotoCode(index, numbering),
    }
  })
}
