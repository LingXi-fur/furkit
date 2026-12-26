import { computed, reactive, ref, watch } from 'vue'
import {
  computeRecommendedDigits,
  formatPhotoCode,
  pairPhotoFiles,
  resortAndRenumberPhotos,
} from '../core/filePairing'
import {
  autoClusterByTimeGap,
  buildSessionSnapshot,
  getScopedPhotos,
  parseSessionSnapshot,
  pickGroupColor,
  reconcileSnapshotWithPhotos,
} from '../core/grouping'
import {
  extractFurVisualSignatureFromUrl,
  findSimilarFursuitPhotos,
  type FurVisualSignature,
  type SimilarPhotoMatch,
} from '../core/visualFurClusterer'
import { extractRawPreviewBlob } from '../core/rawPreview'
import { readExifMetaFromFile } from '../core/exifReader'
import { parseSelectionReply, type ParseReplyResult } from '../core/replyParser'
import type { RenderedPage } from '../core/previewRenderer'
import { createDemoGroups, DEMO_PHOTOS } from '../demoData'
import type {
  ContactSheetOptions,
  CreditInfo,
  CreditTemplateId,
  FileEntryLike,
  FindPosterOptions,
  FurSelectSessionSnapshot,
  FursuiterGroup,
  FursuiterStatus,
  NumberingOptions,
  PairingStats,
  PhotoItem,
  SavedFursuiterProfile,
  SinglePreviewOptions,
  SortMode,
} from '../types'

const PREFS_STORAGE_KEY = 'furkit:furselect:prefs:v1'
const DIRECTORY_STORAGE_KEY = 'furkit:furselect:directory:v1'
const SESSION_STORAGE_KEY = 'furkit:furselect:session:v2'

interface SavedPrefs {
  photographer: string
  watermarkText: string
  eventName: string
  creditTemplate: CreditTemplateId
}

function readJsonStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function writeJsonStorage(key: string, value: unknown): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Ignore quota errors
  }
}

/**
 * Recursively collect File entries from DataTransferItemList (handles dragged folders with >100 files).
 */
export async function collectDroppedEntries(
  dataTransfer: DataTransfer,
): Promise<FileEntryLike[]> {
  const results: FileEntryLike[] = []
  const items = Array.from(dataTransfer.items ?? [])

  const readAllDirectoryEntries = (
    reader: FileSystemDirectoryReader,
  ): Promise<FileSystemEntry[]> => {
    return new Promise((resolve, reject) => {
      const all: FileSystemEntry[] = []
      const readBatch = () => {
        reader.readEntries(
          (batch) => {
            if (batch.length === 0) {
              resolve(all)
            } else {
              all.push(...batch)
              readBatch()
            }
          },
          (err) => reject(err),
        )
      }
      readBatch()
    })
  }

  const walkEntry = async (entry: FileSystemEntry, parentPath: string): Promise<void> => {
    if (entry.isFile) {
      const fileEntry = entry as FileSystemFileEntry
      const file = await new Promise<File | null>((resolve) => {
        fileEntry.file(
          (f) => resolve(f),
          () => resolve(null),
        )
      })
      if (file) {
        const relativePath = parentPath ? `${parentPath}/${file.name}` : file.name
        results.push({
          name: file.name,
          relativePath,
          size: file.size,
          lastModified: file.lastModified,
          file,
        })
      }
    } else if (entry.isDirectory) {
      const dirEntry = entry as FileSystemDirectoryEntry
      const nextPath = parentPath ? `${parentPath}/${dirEntry.name}` : dirEntry.name
      const children = await readAllDirectoryEntries(dirEntry.createReader())
      for (const child of children) {
        await walkEntry(child, nextPath)
      }
    }
  }

  const webkitEntries = items
    .map((item) => item.webkitGetAsEntry?.())
    .filter((entry): entry is FileSystemEntry => Boolean(entry))

  if (webkitEntries.length > 0) {
    for (const entry of webkitEntries) {
      await walkEntry(entry, '')
    }
    return results
  }

  const files = Array.from(dataTransfer.files ?? [])
  return files.map((file) => ({
    name: file.name,
    relativePath:
      (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name,
    size: file.size,
    lastModified: file.lastModified,
    file,
  }))
}

export function fileListToEntries(fileList: FileList | File[]): FileEntryLike[] {
  return Array.from(fileList).map((file) => ({
    name: file.name,
    relativePath:
      (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name,
    size: file.size,
    lastModified: file.lastModified,
    file,
  }))
}

function makeUid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

const savedPrefs = readJsonStorage<Partial<SavedPrefs>>(PREFS_STORAGE_KEY, {})

export type WorkspaceStep = 1 | 2 | 3 | 4

export function useFurSelect() {
  const activeStep = ref<WorkspaceStep>(1)
  const photos = ref<PhotoItem[]>([])
  const groups = ref<FursuiterGroup[]>([])
  /** Active fursuiter filter across steps: 'all' | 'ungrouped' | group.id */
  const activeGroupId = ref<string>('all')
  /** When viewing a single group, renumber 01..N locally for that fursuiter */
  const useGroupLocalNumbering = ref<boolean>(true)

  const isDemoMode = ref(false)
  const isImporting = ref(false)
  const rawExtractProgress = reactive({ done: 0, total: 0 })
  const visualScanProgress = reactive({ scanning: false, done: 0, total: 0 })
  const visualSignatureCache = new Map<string, FurVisualSignature>()

  const savedDirectory = ref<SavedFursuiterProfile[]>(
    readJsonStorage<SavedFursuiterProfile[]>(DIRECTORY_STORAGE_KEY, []),
  )
  const savedSession = ref<FurSelectSessionSnapshot | null>(
    readJsonStorage<FurSelectSessionSnapshot | null>(SESSION_STORAGE_KEY, null),
  )

  const stats = ref<PairingStats>({
    totalPhotos: 0,
    pairedJpgAndRaw: 0,
    jpgOnly: 0,
    rawOnly: 0,
    withSidecars: 0,
    pairedAcrossFolders: 0,
    ignoredFiles: 0,
  })
  const ignoredFileNames = ref<string[]>([])

  const sortMode = ref<SortMode>('name-asc')
  const numbering = reactive<NumberingOptions>({
    prefix: '',
    minDigits: 2,
    startAt: 1,
  })

  const contactOptions = reactive<ContactSheetOptions>({
    columns: 3,
    rowsPerPage: 4,
    cellWidth: 480,
    theme: 'darkroom',
    title: savedPrefs.eventName ? `${savedPrefs.eventName} · 选片预览` : '极兽聚 · 选片预览',
    subtitle: savedPrefs.photographer ? `摄影 ${savedPrefs.photographer}` : '',
    watermarkText: savedPrefs.watermarkText || '选片专用 · 禁止二传',
    watermarkOpacity: 0.34,
    watermarkStyle: 'diagonal',
    badgePosition: 'top-left',
    badgeColor: '#d97706',
    showFilename: true,
    showHeaderHint: true,
    jpegQuality: 0.86,
  })

  const singleOptions = reactive<SinglePreviewOptions>({
    maxEdge: 1440,
    watermarkText: savedPrefs.watermarkText || '选片专用 · 禁止二传',
    watermarkOpacity: 0.34,
    watermarkStyle: 'diagonal',
    badgePosition: 'top-left',
    badgeColor: '#d97706',
    showFilename: false,
    jpegQuality: 0.85,
  })

  const findPosterOptions = reactive<FindPosterOptions>({
    title: savedPrefs.eventName ? `🐾 ${savedPrefs.eventName} · 返图捞毛寻人` : '🐾 兽聚返图捞毛寻人',
    subtitle: '认识图里毛毛欢迎评论区艾特，或带编号私信领取无水印高清返图！',
    photographerHandle: savedPrefs.photographer || '',
    contactHint: '评论区艾特 / 带编号私信领图',
    columns: 2,
    theme: 'darkroom',
    badgeStyle: 'letters',
    watermarkText: savedPrefs.watermarkText || '返图寻人预览',
    showPhotoCount: true,
    showNotes: true,
    jpegQuality: 0.9,
  })

  const renderedPages = ref<RenderedPage[]>([])
  const replyInput = ref('')
  const lastParseResult = ref<ParseReplyResult | null>(null)

  const creditTemplate = ref<CreditTemplateId>(savedPrefs.creditTemplate ?? 'qq-clean')
  const creditInfo = reactive<CreditInfo>({
    fursuiter: '',
    characterName: '',
    maker: '',
    photographer: savedPrefs.photographer || '',
    editor: '',
    sameEditorAsPhotographer: true,
    eventName: savedPrefs.eventName || '',
    shootDate: new Date().toISOString().slice(0, 10),
    customTags: '',
    extraNote: '返图可自由发动态，欢迎艾特我～',
    deliveryPlatform: '夸克网盘',
    deliveryLink: '',
    deliveryCode: '',
  })

  // Persist reusable photographer defaults
  watch(
    () => [
      creditInfo.photographer,
      contactOptions.watermarkText,
      creditInfo.eventName,
      creditTemplate.value,
    ],
    () => {
      writeJsonStorage(PREFS_STORAGE_KEY, {
        photographer: creditInfo.photographer,
        watermarkText: contactOptions.watermarkText,
        eventName: creditInfo.eventName,
        creditTemplate: creditTemplate.value,
      })
      if (creditInfo.photographer && !findPosterOptions.photographerHandle) {
        findPosterOptions.photographerHandle = creditInfo.photographer
      }
    },
  )

  // Persist local Fursuiter Directory
  watch(
    savedDirectory,
    (list) => {
      writeJsonStorage(DIRECTORY_STORAGE_KEY, list)
    },
    { deep: true },
  )

  // Auto-save real (non-demo) session snapshot so closing the browser never loses grouping/numbering
  function persistCurrentSession() {
    if (isDemoMode.value || photos.value.length === 0) return
    const snapshot = buildSessionSnapshot({
      eventName: creditInfo.eventName,
      photographer: creditInfo.photographer,
      sortMode: sortMode.value,
      numbering: { ...numbering },
      groups: groups.value,
      photos: photos.value,
    })
    savedSession.value = snapshot
    writeJsonStorage(SESSION_STORAGE_KEY, snapshot)
  }

  watch(
    () => [groups.value, photos.value.map((p) => `${p.id}:${p.groupIds.join(',')}:${p.selected}`)],
    () => {
      persistCurrentSession()
    },
    { deep: true },
  )

  const activeGroup = computed<FursuiterGroup | null>(() => {
    if (
      activeGroupId.value === 'all' ||
      activeGroupId.value === 'ungrouped' ||
      activeGroupId.value === 'multi'
    ) {
      return null
    }
    return groups.value.find((g) => g.id === activeGroupId.value) ?? null
  })

  /** Scoped photo view respecting activeGroupId (and group-local 01..N numbering when on a single fursuiter) */
  const scopedPhotos = computed<PhotoItem[]>(() =>
    getScopedPhotos(photos.value, activeGroupId.value, numbering, useGroupLocalNumbering.value),
  )

  const selectedPhotos = computed(() => photos.value.filter((p) => p.selected))
  const scopedSelectedPhotos = computed(() => scopedPhotos.value.filter((p) => p.selected))
  const selectedCount = computed(() => selectedPhotos.value.length)
  const scopedSelectedCount = computed(() => scopedSelectedPhotos.value.length)
  const hasPhotos = computed(() => photos.value.length > 0)

  const ungroupedCount = computed(
    () => photos.value.filter((p) => p.groupIds.length === 0).length,
  )

  const multiGroupCount = computed(
    () => photos.value.filter((p) => p.groupIds.length >= 2).length,
  )

  const unfoundGroups = computed(() => groups.value.filter((g) => g.status === 'finding'))

  const groupPhotoCounts = computed<Record<string, number>>(() => {
    const map: Record<string, number> = {}
    for (const g of groups.value) map[g.id] = 0
    for (const p of photos.value) {
      for (const gid of p.groupIds) {
        if (map[gid] !== undefined) map[gid]++
      }
    }
    return map
  })

  const availableRawFormats = computed(() => {
    const set = new Set<string>()
    for (const p of photos.value) {
      for (const fmt of p.rawFormats) set.add(fmt)
    }
    return Array.from(set)
  })

  function revokePreviewUrls(items: PhotoItem[]) {
    for (const p of items) {
      if (p.previewUrl && p.previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(p.previewUrl)
      }
    }
  }

  function revokeRenderedPages() {
    for (const page of renderedPages.value) {
      if (page.dataUrl.startsWith('blob:')) {
        URL.revokeObjectURL(page.dataUrl)
      }
    }
    renderedPages.value = []
  }

  /**
   * Switch active fursuiter scope and automatically sync group-specific reply text & credit info.
   */
  function setActiveGroup(groupId: string) {
    // Save current reply text back to previous group if applicable
    if (activeGroup.value) {
      activeGroup.value.replyInput = replyInput.value
    }

    activeGroupId.value = groupId
    revokeRenderedPages()
    lastParseResult.value = null

    const nextGroup = groups.value.find((g) => g.id === groupId)
    if (nextGroup) {
      replyInput.value = nextGroup.replyInput || ''
      syncCreditInfoFromGroup(nextGroup)
      if (creditInfo.eventName) {
        contactOptions.title = `${creditInfo.eventName} · ${nextGroup.name} 选片表`
      } else {
        contactOptions.title = `${nextGroup.name} · 选片预览`
      }
    }
  }

  function syncCreditInfoFromGroup(group: FursuiterGroup) {
    const primaryContact = group.contacts[0]?.handle?.trim()
    creditInfo.fursuiter = primaryContact || group.name
    creditInfo.characterName = group.characterName
    creditInfo.maker = group.maker
  }

  function createGroup(initial: Partial<FursuiterGroup> = {}): FursuiterGroup {
    const nextIdx = groups.value.length
    const group: FursuiterGroup = {
      id: initial.id || makeUid('fur'),
      name: initial.name?.trim() || `毛毛 #${nextIdx + 1}`,
      characterName: initial.characterName ?? '',
      maker: initial.maker ?? '',
      color: initial.color || pickGroupColor(nextIdx),
      status: initial.status ?? 'finding',
      contacts: initial.contacts ? initial.contacts.map((c) => ({ ...c })) : [],
      coverPhotoId: initial.coverPhotoId,
      replyInput: initial.replyInput ?? '',
      notes: initial.notes ?? '',
    }
    groups.value.push(group)
    return group
  }

  function updateGroup(groupId: string, patch: Partial<FursuiterGroup>) {
    const target = groups.value.find((g) => g.id === groupId)
    if (!target) return
    Object.assign(target, patch)
    if (activeGroupId.value === groupId) {
      syncCreditInfoFromGroup(target)
    }
  }

  function setGroupStatus(groupId: string, status: FursuiterStatus) {
    updateGroup(groupId, { status })
  }

  function deleteGroup(groupId: string) {
    groups.value = groups.value.filter((g) => g.id !== groupId)
    for (const p of photos.value) {
      if (p.groupIds.includes(groupId)) {
        p.groupIds = p.groupIds.filter((id) => id !== groupId)
      }
    }
    if (activeGroupId.value === groupId) {
      activeGroupId.value = 'all'
    }
  }

  function mergeGroupInto(sourceId: string, targetId: string) {
    if (sourceId === targetId) return
    const target = groups.value.find((g) => g.id === targetId)
    if (!target) return
    for (const p of photos.value) {
      if (p.groupIds.includes(sourceId)) {
        const next = p.groupIds.filter((id) => id !== sourceId)
        if (!next.includes(targetId)) next.push(targetId)
        p.groupIds = next
      }
    }
    deleteGroup(sourceId)
  }

  function assignPhotosToGroup(
    photoIds: string[],
    groupId: string,
    mode: 'replace' | 'add' | 'remove' = 'replace',
  ) {
    const idSet = new Set(photoIds)
    for (const p of photos.value) {
      if (!idSet.has(p.id)) continue
      if (mode === 'replace') {
        p.groupIds = [groupId]
      } else if (mode === 'add') {
        if (!p.groupIds.includes(groupId)) {
          p.groupIds = [...p.groupIds, groupId]
        }
      } else if (mode === 'remove') {
        p.groupIds = p.groupIds.filter((id) => id !== groupId)
      }
    }
  }

  function clearPhotoGroups(photoIds: string[]) {
    const idSet = new Set(photoIds)
    for (const p of photos.value) {
      if (idSet.has(p.id)) {
        p.groupIds = []
      }
    }
  }

  function setGroupCoverPhoto(groupId: string, photoId: string) {
    const target = groups.value.find((g) => g.id === groupId)
    if (target) {
      target.coverPhotoId = photoId
    }
  }

  /**
   * Auto-cluster ungrouped photos (or all photos) by shooting timestamp gap (e.g. >3 min -> new fursuiter).
   */
  function autoClusterPhotos(gapMinutes = 3, onlyUngrouped = true): number {
    const pool = onlyUngrouped
      ? photos.value.filter((p) => p.groupIds.length === 0)
      : photos.value

    if (pool.length === 0) return 0

    if (!onlyUngrouped) {
      groups.value = []
      for (const p of photos.value) p.groupIds = []
      activeGroupId.value = 'all'
    }

    const clusters = autoClusterByTimeGap(pool, gapMinutes)
    for (const cluster of clusters) {
      const group = createGroup({
        name: `待认领毛毛 #${groups.value.length + 1}`,
        status: 'finding',
        coverPhotoId: cluster.photoIds[0],
      })
      assignPhotosToGroup(cluster.photoIds, group.id, 'replace')
    }
    return clusters.length
  }

  /**
   * Extract & cache lightweight 96x96 local visual signatures for target photos,
   * yielding to the event loop every few frames to keep CPU/UI smooth even on 300+ shots.
   */
  async function ensureVisualSignatures(targetPhotos: PhotoItem[]): Promise<FurVisualSignature[]> {
    const sharedCanvas = document.createElement('canvas')
    const missing = targetPhotos.filter(
      (p) => !visualSignatureCache.has(p.id) && Boolean(p.previewUrl || p.demoUrl),
    )

    if (missing.length > 0) {
      visualScanProgress.scanning = true
      visualScanProgress.done = 0
      visualScanProgress.total = missing.length

      try {
        for (let i = 0; i < missing.length; i++) {
          const photo = missing[i]
          const src = photo.previewUrl || photo.demoUrl
          if (src) {
            try {
              const sig = await extractFurVisualSignatureFromUrl(
                src,
                { photoId: photo.id, lastModified: photo.lastModified },
                sharedCanvas,
              )
              visualSignatureCache.set(photo.id, sig)
            } catch {
              // Skip unreadable image cleanly
            }
          }
          visualScanProgress.done = i + 1
          // Yield periodically so Mac UI stays responsive
          if ((i + 1) % 4 === 0) {
            await new Promise((resolve) => setTimeout(resolve, 0))
          }
        }
      } finally {
        visualScanProgress.scanning = false
      }
    }

    return targetPhotos
      .map((p) => visualSignatureCache.get(p.id))
      .filter((s): s is FurVisualSignature => Boolean(s))
  }

  /**
   * Apply confirmed visual fursuit clusters into FurSelect groups.
   */
  function applyVisualClusters(
    clusters: Array<{ name: string; photoIds: string[]; swatches?: string[] }>,
    replaceAllExisting: boolean,
  ): number {
    if (clusters.length === 0) return 0
    if (replaceAllExisting) {
      groups.value = []
      for (const p of photos.value) p.groupIds = []
      activeGroupId.value = 'all'
    }

    let created = 0
    for (const cluster of clusters) {
      if (cluster.photoIds.length === 0) continue
      const group = createGroup({
        name: cluster.name.trim() || `毛毛 #${groups.value.length + 1}`,
        status: 'finding',
        coverPhotoId: cluster.photoIds[0],
        notes: cluster.swatches?.length ? '' : '',
      })
      assignPhotosToGroup(cluster.photoIds, group.id, 'replace')
      created++
    }
    return created
  }

  /**
   * Find all visually similar photos matching a target fursuiter shot across the entire shoot.
   */
  async function findSimilarToPhoto(
    photoId: string,
    minSimilarity = 0.65,
  ): Promise<SimilarPhotoMatch[]> {
    const sigs = await ensureVisualSignatures(photos.value)
    return findSimilarFursuitPhotos(photoId, sigs, minSimilarity)
  }

  // --- Local Fursuiter Directory (毛毛社媒通讯录) ---
  function saveGroupToDirectory(group: FursuiterGroup) {
    const keyName = group.name.trim().toLowerCase()
    const existing = savedDirectory.value.find(
      (p) =>
        p.name.trim().toLowerCase() === keyName ||
        (group.characterName &&
          p.characterName.trim().toLowerCase() === group.characterName.trim().toLowerCase()),
    )

    const payload: SavedFursuiterProfile = {
      id: existing?.id || makeUid('prof'),
      name: group.name.trim(),
      characterName: group.characterName.trim(),
      maker: group.maker.trim(),
      contacts: group.contacts.map((c) => ({ ...c })),
      notes: group.notes.trim(),
      updatedAt: Date.now(),
    }

    if (existing) {
      Object.assign(existing, payload)
    } else {
      savedDirectory.value.unshift(payload)
    }
  }

  function applyProfileToGroup(profileId: string, groupId: string) {
    const profile = savedDirectory.value.find((p) => p.id === profileId)
    if (!profile) return
    updateGroup(groupId, {
      name: profile.name,
      characterName: profile.characterName,
      maker: profile.maker,
      contacts: profile.contacts.map((c) => ({ ...c })),
      notes: profile.notes || undefined,
      status: profile.contacts.length > 0 ? 'selecting' : 'finding',
    })
  }

  function removeProfileFromDirectory(profileId: string) {
    savedDirectory.value = savedDirectory.value.filter((p) => p.id !== profileId)
  }

  function exportDirectoryJson(): string {
    return JSON.stringify(
      { version: 1, exportedAt: new Date().toISOString(), profiles: savedDirectory.value },
      null,
      2,
    )
  }

  function importDirectoryJson(rawJson: string): number {
    const parsed = JSON.parse(rawJson) as { profiles?: SavedFursuiterProfile[] }
    const incoming = Array.isArray(parsed) ? parsed : parsed?.profiles
    if (!Array.isArray(incoming)) {
      throw new Error('无效的毛毛通讯录备份 JSON')
    }
    let added = 0
    for (const item of incoming) {
      if (!item || typeof item.name !== 'string' || !item.name.trim()) continue
      const exists = savedDirectory.value.some(
        (p) => p.name.trim().toLowerCase() === item.name.trim().toLowerCase(),
      )
      if (!exists) {
        savedDirectory.value.push({
          id: item.id || makeUid('prof'),
          name: item.name.trim(),
          characterName: item.characterName || '',
          maker: item.maker || '',
          contacts: Array.isArray(item.contacts) ? item.contacts : [],
          notes: item.notes || '',
          updatedAt: item.updatedAt || Date.now(),
        })
        added++
      }
    }
    return added
  }

  // --- Session Snapshot Export / Import / Restore ---
  function exportSessionJson(): string {
    const snapshot = buildSessionSnapshot({
      eventName: creditInfo.eventName,
      photographer: creditInfo.photographer,
      sortMode: sortMode.value,
      numbering: { ...numbering },
      groups: groups.value,
      photos: photos.value,
    })
    return JSON.stringify(snapshot, null, 2)
  }

  function restoreFromSnapshot(snapshot: FurSelectSessionSnapshot): { matchedLivePhotos: number } {
    isDemoMode.value = false
    if (snapshot.eventName) creditInfo.eventName = snapshot.eventName
    if (snapshot.photographer) creditInfo.photographer = snapshot.photographer
    sortMode.value = snapshot.sortMode
    Object.assign(numbering, snapshot.numbering)
    groups.value = snapshot.groups.map((g) => ({
      ...g,
      contacts: g.contacts.map((c) => ({ ...c })),
    }))

    if (photos.value.length > 0) {
      const { matchedCount, updatedPhotos } = reconcileSnapshotWithPhotos(photos.value, snapshot)
      photos.value = updatedPhotos
      return { matchedLivePhotos: matchedCount }
    }

    // Restore metadata-only photo list so user can paste replies & export LR filters without re-dragging files!
    photos.value = snapshot.photos.map((sp, idx) => ({
      id: `restored::${sp.directory}::${sp.stem}::${idx}`,
      index: sp.index,
      code: sp.code,
      stem: sp.stem,
      directory: sp.directory,
      jpgName: sp.jpgName,
      rawFiles: [],
      rawNames: [...sp.rawNames],
      rawRelativePaths: [...sp.rawNames],
      rawFormats: [...sp.rawFormats],
      sidecarFiles: [],
      sidecarNames: [],
      pairedAcrossFolders: false,
      lastModified: sp.lastModified,
      previewSource: 'none',
      previewStatus: 'idle',
      groupIds: [...sp.groupIds],
      selected: sp.selected,
    }))
    stats.value = {
      totalPhotos: photos.value.length,
      pairedJpgAndRaw: photos.value.filter((p) => p.jpgName && p.rawNames.length > 0).length,
      jpgOnly: photos.value.filter((p) => p.jpgName && p.rawNames.length === 0).length,
      rawOnly: photos.value.filter((p) => !p.jpgName && p.rawNames.length > 0).length,
      withSidecars: 0,
      pairedAcrossFolders: 0,
      ignoredFiles: 0,
    }
    return { matchedLivePhotos: 0 }
  }

  function importSessionJson(rawJson: string): { matchedLivePhotos: number; groupCount: number } {
    const snapshot = parseSessionSnapshot(rawJson)
    const res = restoreFromSnapshot(snapshot)
    return { ...res, groupCount: snapshot.groups.length }
  }

  async function hydratePreviews(items: PhotoItem[]) {
    const rawTasks: PhotoItem[] = []
    const exifTasks: PhotoItem[] = []

    for (const item of items) {
      if (item.jpgFile) {
        item.previewUrl = URL.createObjectURL(item.jpgFile)
        item.previewSource = 'jpg'
        item.previewStatus = 'ready'
        exifTasks.push(item)
      } else if (item.rawFiles.length > 0) {
        item.previewStatus = 'loading'
        rawTasks.push(item)
        exifTasks.push(item)
      }
    }

    // Lightly read first 64KB EXIF shutter timestamps & camera models (prevents SD copy/LR export timestamp bugs!)
    void (async () => {
      for (let i = 0; i < exifTasks.length; i++) {
        const item = exifTasks[i]
        const targetBlob = item.jpgFile ?? item.rawFiles[0]
        if (!targetBlob) continue
        const exif = await readExifMetaFromFile(targetBlob)
        if (exif.dateTakenMs) item.lastModified = exif.dateTakenMs
        if (exif.cameraModel) item.cameraModel = exif.cameraModel
        if ((i + 1) % 8 === 0) {
          await new Promise((r) => setTimeout(r, 0))
        }
      }
    })()

    rawExtractProgress.done = 0
    rawExtractProgress.total = rawTasks.length

    if (rawTasks.length === 0) return

    const concurrency = 4
    let cursor = 0

    const worker = async () => {
      while (cursor < rawTasks.length) {
        const current = rawTasks[cursor++]
        const rawFile = current.rawFiles[0]
        try {
          const extracted = await extractRawPreviewBlob(rawFile)
          if (extracted) {
            current.previewUrl = URL.createObjectURL(extracted.blob)
            current.previewSource = 'raw-embedded'
            current.orientation = extracted.orientation
            current.previewStatus = 'ready'
          } else {
            current.previewStatus = 'error'
            current.previewError = '未检测到内嵌 JPEG 预览图'
          }
        } catch (err) {
          current.previewStatus = 'error'
          current.previewError = err instanceof Error ? err.message : '读取 RAW 预览失败'
        } finally {
          rawExtractProgress.done++
        }
      }
    }

    await Promise.all(Array.from({ length: Math.min(concurrency, rawTasks.length) }, () => worker()))
  }

  async function importEntries(entries: FileEntryLike[], mode: 'replace' | 'append' = 'replace') {
    if (entries.length === 0) return
    isImporting.value = true
    try {
      // Preserve any existing group assignments / selections by stem when re-importing or appending
      const previousSnapshot =
        !isDemoMode.value && (groups.value.length > 0 || photos.value.length > 0)
          ? buildSessionSnapshot({
              eventName: creditInfo.eventName,
              photographer: creditInfo.photographer,
              sortMode: sortMode.value,
              numbering: { ...numbering },
              groups: groups.value,
              photos: photos.value,
            })
          : null

      if (mode === 'replace') {
        revokePreviewUrls(photos.value)
        revokeRenderedPages()
        isDemoMode.value = false
      }

      let combinedEntries = entries
      if (mode === 'append' && !isDemoMode.value && photos.value.length > 0) {
        const existingEntries: FileEntryLike[] = []
        for (const p of photos.value) {
          if (p.jpgFile && p.jpgName) {
            existingEntries.push({
              name: p.jpgName,
              relativePath: p.jpgRelativePath || p.jpgName,
              size: p.jpgFile.size,
              lastModified: p.jpgFile.lastModified,
              file: p.jpgFile,
            })
          }
          p.rawFiles.forEach((rf, i) => {
            existingEntries.push({
              name: p.rawNames[i] || rf.name,
              relativePath: p.rawRelativePaths[i] || rf.name,
              size: rf.size,
              lastModified: rf.lastModified,
              file: rf,
            })
          })
          p.sidecarFiles.forEach((sf, i) => {
            existingEntries.push({
              name: p.sidecarNames[i] || sf.name,
              relativePath: p.directory ? `${p.directory}/${sf.name}` : sf.name,
              size: sf.size,
              lastModified: sf.lastModified,
              file: sf,
            })
          })
        }
        revokePreviewUrls(photos.value)
        revokeRenderedPages()
        combinedEntries = [...existingEntries, ...entries]
      } else if (mode === 'append' && isDemoMode.value) {
        revokePreviewUrls(photos.value)
        revokeRenderedPages()
        isDemoMode.value = false
        groups.value = []
        activeGroupId.value = 'all'
      }

      const result = pairPhotoFiles(combinedEntries, {
        sortMode: sortMode.value,
        numbering: {
          prefix: numbering.prefix,
          startAt: numbering.startAt,
          minDigits: computeRecommendedDigits(combinedEntries.length),
        },
      })

      numbering.minDigits = computeRecommendedDigits(result.items.length + numbering.startAt - 1)

      let nextItems = result.items
      if (previousSnapshot) {
        nextItems = reconcileSnapshotWithPhotos(result.items, previousSnapshot).updatedPhotos
      }

      photos.value = nextItems
      stats.value = result.stats
      ignoredFileNames.value = result.ignoredFileNames
      lastParseResult.value = null

      await hydratePreviews(photos.value)
    } finally {
      isImporting.value = false
    }
  }

  async function loadDemoPhotos() {
    revokePreviewUrls(photos.value)
    revokeRenderedPages()
    isDemoMode.value = true
    numbering.prefix = ''
    numbering.minDigits = 2
    numbering.startAt = 1
    activeGroupId.value = 'all'

    const demoGroups = createDemoGroups()
    const loadedItems: PhotoItem[] = []

    for (let i = 0; i < DEMO_PHOTOS.length; i++) {
      const demo = DEMO_PHOTOS[i]
      let demoFile: File | undefined
      try {
        const resp = await fetch(demo.url)
        if (!resp.ok) continue
        const blob = await resp.blob()
        demoFile = new File([blob], demo.jpgName, {
          type: 'image/jpeg',
          lastModified: demo.lastModified,
        })
      } catch {
        continue
      }

      const index = loadedItems.length + 1
      loadedItems.push({
        id: `demo::${demo.stem}`,
        index,
        code: formatPhotoCode(index, numbering),
        stem: demo.stem,
        directory: '极兽聚_Demo',
        jpgFile: demoFile,
        jpgName: demo.jpgName,
        jpgRelativePath: `极兽聚_Demo/${demo.jpgName}`,
        rawFiles: [],
        rawNames: [demo.rawName],
        rawRelativePaths: [`极兽聚_Demo/RAW/${demo.rawName}`],
        rawFormats: [demo.rawFormat],
        sidecarFiles: [],
        sidecarNames: [],
        pairedAcrossFolders: true,
        lastModified: demo.lastModified,
        previewUrl: demoFile ? URL.createObjectURL(demoFile) : demo.url,
        demoUrl: demo.url,
        previewSource: 'demo',
        previewStatus: 'ready',
        groupIds: [demo.demoGroupId],
        selected: false,
      })
    }

    photos.value = loadedItems
    groups.value = demoGroups
    stats.value = {
      totalPhotos: loadedItems.length,
      pairedJpgAndRaw: loadedItems.length,
      jpgOnly: 0,
      rawOnly: 0,
      withSidecars: 0,
      pairedAcrossFolders: loadedItems.length,
      ignoredFiles: 0,
    }
    ignoredFileNames.value = []
    contactOptions.title = '极兽聚 2026 · 演示选片表'
    contactOptions.subtitle = '示例 JPG + NEF 同名配对'
    findPosterOptions.title = '🐾 极兽聚 2026 · 返图捞毛寻人'
    if (!findPosterOptions.photographerHandle) findPosterOptions.photographerHandle = '@星野毛摄'
    if (!creditInfo.fursuiter) creditInfo.fursuiter = '@白茶狐'
    if (!creditInfo.characterName) creditInfo.characterName = '雪团'
    if (!creditInfo.maker) creditInfo.maker = '绒绒星工坊'
    if (!creditInfo.photographer) creditInfo.photographer = '@星野毛摄'
    if (!creditInfo.eventName) creditInfo.eventName = '极兽聚 2026'
  }

  function applySortAndNumbering() {
    if (photos.value.length === 0) return
    photos.value = resortAndRenumberPhotos(photos.value, sortMode.value, { ...numbering })
    revokeRenderedPages()
  }

  function applyParsedReply(rawText?: string): ParseReplyResult {
    if (rawText !== undefined) {
      replyInput.value = rawText
    }
    if (activeGroup.value) {
      activeGroup.value.replyInput = replyInput.value
    }

    const currentScope = scopedPhotos.value
    const maxIdx =
      currentScope.length > 0 ? currentScope[currentScope.length - 1].index : undefined
    const minIdx = currentScope.length > 0 ? currentScope[0].index : 1

    const parsed = parseSelectionReply(replyInput.value, {
      minIndex: minIdx,
      maxIndex: maxIdx,
      codePrefix: numbering.prefix,
      photos: currentScope.map((p) => ({
        index: p.index,
        code: p.code,
        stem: p.stem,
        filenames: [p.jpgName, ...p.rawNames].filter((x): x is string => Boolean(x)),
      })),
    })

    lastParseResult.value = parsed

    // Map scoped local indices back to canonical photo IDs
    const selectedScopeIds = new Set(
      currentScope.filter((p) => parsed.selected.includes(p.index)).map((p) => p.id),
    )
    const scopeIdSet = new Set(currentScope.map((p) => p.id))

    for (const p of photos.value) {
      if (scopeIdSet.has(p.id)) {
        p.selected = selectedScopeIds.has(p.id)
      }
    }
    return parsed
  }

  function togglePhotoSelection(id: string) {
    const target = photos.value.find((p) => p.id === id)
    if (target) {
      target.selected = !target.selected
    }
  }

  function selectScopedPhotos(value: boolean) {
    const scopeIds = new Set(scopedPhotos.value.map((p) => p.id))
    for (const p of photos.value) {
      if (scopeIds.has(p.id)) {
        p.selected = value
      }
    }
  }

  function invertScopedSelection() {
    const scopeIds = new Set(scopedPhotos.value.map((p) => p.id))
    for (const p of photos.value) {
      if (scopeIds.has(p.id)) {
        p.selected = !p.selected
      }
    }
  }

  function clearAll() {
    revokePreviewUrls(photos.value)
    revokeRenderedPages()
    visualSignatureCache.clear()
    photos.value = []
    groups.value = []
    activeGroupId.value = 'all'
    isDemoMode.value = false
    replyInput.value = ''
    lastParseResult.value = null
    stats.value = {
      totalPhotos: 0,
      pairedJpgAndRaw: 0,
      jpgOnly: 0,
      rawOnly: 0,
      withSidecars: 0,
      pairedAcrossFolders: 0,
      ignoredFiles: 0,
    }
    ignoredFileNames.value = []
    activeStep.value = 1
  }

  return {
    activeStep,
    photos,
    groups,
    activeGroupId,
    activeGroup,
    useGroupLocalNumbering,
    scopedPhotos,
    scopedSelectedPhotos,
    scopedSelectedCount,
    ungroupedCount,
    multiGroupCount,
    unfoundGroups,
    groupPhotoCounts,
    savedDirectory,
    savedSession,
    isDemoMode,
    isImporting,
    rawExtractProgress,
    visualScanProgress,
    stats,
    ignoredFileNames,
    sortMode,
    numbering,
    contactOptions,
    singleOptions,
    findPosterOptions,
    renderedPages,
    replyInput,
    lastParseResult,
    creditTemplate,
    creditInfo,
    selectedPhotos,
    selectedCount,
    hasPhotos,
    availableRawFormats,
    setActiveGroup,
    createGroup,
    updateGroup,
    setGroupStatus,
    deleteGroup,
    mergeGroupInto,
    assignPhotosToGroup,
    clearPhotoGroups,
    setGroupCoverPhoto,
    autoClusterPhotos,
    ensureVisualSignatures,
    applyVisualClusters,
    findSimilarToPhoto,
    saveGroupToDirectory,
    applyProfileToGroup,
    removeProfileFromDirectory,
    exportDirectoryJson,
    importDirectoryJson,
    exportSessionJson,
    importSessionJson,
    restoreFromSnapshot,
    importEntries,
    loadDemoPhotos,
    applySortAndNumbering,
    applyParsedReply,
    togglePhotoSelection,
    selectAllPhotos: selectScopedPhotos,
    invertSelection: invertScopedSelection,
    revokeRenderedPages,
    clearAll,
  }
}

export type FurSelectStore = ReturnType<typeof useFurSelect>
