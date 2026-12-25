export type Locale = 'zh-CN' | 'en'

export type RawFormat =
  | 'NEF'
  | 'NRW'
  | 'CR2'
  | 'CR3'
  | 'CRW'
  | 'ARW'
  | 'SRF'
  | 'SR2'
  | 'RAF'
  | 'DNG'
  | 'RW2'
  | 'ORF'
  | 'PEF'
  | 'SRW'
  | '3FR'
  | 'IIQ'
  | 'RWL'

export interface FileEntryLike {
  name: string
  /** Optional relative path from folder drag/drop or webkitRelativePath */
  relativePath?: string
  size: number
  lastModified: number
  file?: File
}

export interface PhotoItem {
  /** Stable unique ID */
  id: string
  /** 1-based sequence index */
  index: number
  /** Display code such as "01", "001", "A01" */
  code: string
  /** Filename without extension, preserving original casing */
  stem: string
  /** Directory path (normalized with forward slashes, empty string if root) */
  directory: string
  /** Previewable image file (JPG/PNG/WEBP/AVIF) if present */
  jpgFile?: File
  jpgName?: string
  jpgRelativePath?: string
  /** Associated RAW files (usually 1, e.g. .NEF/.ARW/.CR3) */
  rawFiles: File[]
  rawNames: string[]
  rawRelativePaths: string[]
  rawFormats: string[]
  /** Sidecar files such as .xmp */
  sidecarFiles: File[]
  sidecarNames: string[]
  /** Whether JPG and RAW were paired across different subdirectories (e.g. JPG/ + RAW/) */
  pairedAcrossFolders: boolean
  /** Timestamp used for chronological sorting */
  lastModified: number
  /** Preview state */
  previewUrl?: string
  previewSource: 'jpg' | 'raw-embedded' | 'demo' | 'none'
  previewStatus: 'idle' | 'loading' | 'ready' | 'error'
  previewError?: string
  orientation?: number
  width?: number
  height?: number
  /** Demo photo URL when using built-in sample fursuit photos */
  demoUrl?: string
  /** Whether selected by photographer / parsed from fursuiter reply */
  selected: boolean
}

export interface PairingStats {
  totalPhotos: number
  pairedJpgAndRaw: number
  jpgOnly: number
  rawOnly: number
  withSidecars: number
  pairedAcrossFolders: number
  ignoredFiles: number
}

export interface PairingResult {
  items: PhotoItem[]
  stats: PairingStats
  ignoredFileNames: string[]
}

export type SortMode = 'name-asc' | 'name-desc' | 'time-asc' | 'time-desc'

export interface NumberingOptions {
  prefix: string
  minDigits: number
  startAt: number
}

export interface ContactSheetOptions {
  columns: number
  rowsPerPage: number
  cellWidth: number
  theme: 'darkroom' | 'warm-paper' | 'pure-white'
  title: string
  subtitle: string
  watermarkText: string
  watermarkOpacity: number
  watermarkStyle: 'diagonal' | 'corner' | 'tiled' | 'none'
  badgePosition: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'
  badgeColor: string
  showFilename: boolean
  showHeaderHint: boolean
  jpegQuality: number
}

export interface SinglePreviewOptions {
  maxEdge: number
  watermarkText: string
  watermarkOpacity: number
  watermarkStyle: 'diagonal' | 'corner' | 'tiled' | 'none'
  badgePosition: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'
  badgeColor: string
  showFilename: boolean
  jpegQuality: number
}

export interface CreditInfo {
  fursuiter: string
  characterName: string
  maker: string
  photographer: string
  editor: string
  sameEditorAsPhotographer: boolean
  eventName: string
  shootDate: string
  selectedCount?: number
  customTags: string
  extraNote: string
}

export type CreditTemplateId = 'qq-clean' | 'xhs-weibo' | 'bili-elegant' | 'en-global'
