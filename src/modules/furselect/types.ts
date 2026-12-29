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

export type FursuiterStatus = 'finding' | 'selecting' | 'editing' | 'delivered'

export type SocialPlatform =
  | 'qq'
  | 'xhs'
  | 'bilibili'
  | 'weibo'
  | 'douyin'
  | 'twitter'
  | 'telegram'
  | 'other'

export interface SocialContact {
  platform: SocialPlatform
  handle: string
  url?: string
}

export interface FursuiterGroup {
  id: string
  name: string
  characterName: string
  maker: string
  color: string
  status: FursuiterStatus
  contacts: SocialContact[]
  /** Local field note. A short code is public and never a download credential. */
  fieldCode?: string
  permission?: 'ask' | 'private' | 'public'
  /** Representative photo ID used in "Find This Fursuiter" collages */
  coverPhotoId?: string
  /** Per-fursuiter selection reply text */
  replyInput: string
  /** Distinguishing notes to help identify/find the fursuiter (e.g. scarf, location) */
  notes: string
}

export interface SavedFursuiterProfile {
  id: string
  name: string
  characterName: string
  maker: string
  contacts: SocialContact[]
  notes: string
  updatedAt: number
}

export interface FileEntryLike {
  name: string
  /** Optional relative path from folder drag/drop or webkitRelativePath */
  relativePath?: string
  size: number
  lastModified: number
  file?: File
}

/** A published sheet keeps its old slots even when a photo leaves the group. */
export interface ProofSheet {
  scope: string
  prefix: string
  minDigits: number
  local: boolean
  rows: [tag: string, index: number, code: string][]
}

export interface SelectionState {
  /** Missing on legacy projects. Never attribute an old group shot by guessing. */
  pickedBy?: string[]
  manualPick?: boolean
  proofTag?: string
}

export interface PhotoItem extends SelectionState {
  /** Stable unique ID */
  id: string
  /** 1-based global sequence index */
  index: number
  /** Global display code such as "01", "001", "A01" */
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
  /** Timestamp used for chronological sorting & burst clustering (EXIF DateTimeOriginal preferred) */
  lastModified: number
  /** Camera model from EXIF if available (e.g. NIKON Z 6_2) */
  cameraModel?: string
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
  /** Assigned fursuiter group IDs (empty = ungrouped; multiple = duo/group photo) */
  groupIds: string[]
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

export interface FindPosterOptions {
  title: string
  subtitle: string
  photographerHandle: string
  contactHint: string
  columns: number
  theme: 'darkroom' | 'warm-paper' | 'pure-white'
  badgeStyle: 'letters' | 'numbers'
  watermarkText: string
  showPhotoCount: boolean
  showNotes: boolean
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
  /** Optional cloud delivery info (Quark, Baidu, CowTransfer, Google Drive) */
  deliveryPlatform?: string
  deliveryLink?: string
  deliveryCode?: string
}

export type CreditTemplateId =
  | 'qq-clean'
  | 'xhs-weibo'
  | 'bili-elegant'
  | 'en-global'
  | 'furtrack-tags'

export interface FurSelectSessionSnapshot {
  version: 2
  savedAt: string
  eventName: string
  photographer: string
  sortMode: SortMode
  numbering: NumberingOptions
  groups: FursuiterGroup[]
  proofs?: ProofSheet[]
  photos: Array<SelectionState & {
    stem: string
    directory: string
    jpgName?: string
    rawNames: string[]
    rawFormats: string[]
    index: number
    code: string
    groupIds: string[]
    selected: boolean
    lastModified: number
  }>
}
