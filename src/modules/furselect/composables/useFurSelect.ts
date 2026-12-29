import { computed, reactive, ref, watch } from 'vue'
import {
  computeRecommendedDigits,
  formatPhotoCode,
  pairPhotoFiles,
  parseFileName,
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
import { assignPicks, changeGroups, isManual, issuedPhotos, pickedFor, recipients, setPick } from '../core/proofing'
import { parseSelectionReply } from '../core/replyParser'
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
  ProofSheet,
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

function writeJsonStorage(key: string, value: unknown): boolean {
  if (typeof window === 'undefined') return false
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    return false
  }
  return true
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

export type WorkspaceStep = 1 | 2 | 3 | 4

export function useFurSelect() {
  const savedPrefs = readJsonStorage<Partial<SavedPrefs>>(PREFS_STORAGE_KEY, {})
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
    showNotes: false,
    jpegQuality: 0.9,
  })

  const renderedPages = ref<RenderedPage[]>([])
  const replyInput = ref('')
  const proofs = ref<ProofSheet[]>([])
  const undoLast = ref<(() => void) | null>(null)
  const saveFailed = ref(false)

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
    extraNote: '',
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
      if (isDemoMode.value) return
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
      if (isDemoMode.value) return
      writeJsonStorage(DIRECTORY_STORAGE_KEY, list)
    },
    { deep: true },
  )

  // Auto-save real (non-demo) session snapshot so closing the browser never loses grouping/numbering
  function persistCurrentSession() {
    if (isDemoMode.value || (!photos.value.length && !groups.value.length)) return
    const snapshot = buildSessionSnapshot({
      eventName: creditInfo.eventName,
      photographer: creditInfo.photographer,
      sortMode: sortMode.value,
      numbering: { ...numbering },
      groups: groups.value,
      photos: photos.value,
      proofs: proofs.value,
    })
    savedSession.value = snapshot
    saveFailed.value = !writeJsonStorage(SESSION_STORAGE_KEY, snapshot)
  }

  watch(
    () => [
      groups.value, proofs.value, sortMode.value, numbering, creditInfo.eventName, creditInfo.photographer,
      photos.value.map(p => [p.id, p.groupIds, p.selected, p.pickedBy, p.manualPick]),
    ],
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

  const activeProof = computed(() => proofs.value.find(s => s.scope === activeGroupId.value))
  function scopeFor(id: string) {
    return getScopedPhotos(photos.value, id, numbering, useGroupLocalNumbering.value,
      proofs.value.find(s => s.scope === id))
  }
  const scopedPhotos = computed(() => scopeFor(activeGroupId.value))
  const replyPhotos = computed(() => issuedPhotos(scopedPhotos.value, activeProof.value))
  const newPhotoCount = computed(() => scopedPhotos.value.length - replyPhotos.value.length)
  const requestedCopies = computed(() => photos.value.reduce((n, p) => n + recipients(p).length, 0))

  // Only commit numbers for the exact scope and revision that finished rendering.
  // Deleted rows remain reserved, and subsequent sheets append new numbers.
  function issueNumbers(scope: string, rendered: PhotoItem[]) {
    if (!rendered.length) return false
    const current = scopeFor(scope)
    const byId = new Map(current.map(p => [p.id, p.code]))
    if (current.length !== rendered.length || rendered.some(p => byId.get(p.id) !== p.code)) return false
    const prev = proofs.value.find(s => s.scope === scope)
    const rows = prev?.rows.slice() ?? []
    const seen = new Set(rows.map(row => row[0]))
    const canonical = new Map(photos.value.map(p => [p.id, p]))
    for (const frame of rendered) {
      const p = canonical.get(frame.id)!
      p.proofTag ??= makeUid('frame')
      if (!seen.has(p.proofTag)) rows.push([p.proofTag, frame.index, frame.code])
    }
    const local = !['all', 'multi', 'ungrouped'].includes(scope) && useGroupLocalNumbering.value
    const next = { scope, prefix: numbering.prefix, minDigits: numbering.minDigits, local, ...prev, rows }
    proofs.value = [...proofs.value.filter(p => p.scope !== scope), next]
    return true
  }

  function resetNumbers() {
    proofs.value = proofs.value.filter(s => s.scope !== activeGroupId.value)
    replyInput.value = ''
    if (activeGroup.value) activeGroup.value.replyInput = ''
    revokeRenderedPages()
  }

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

  let generation = 0
  function dispose() {
    cancelDemoRequest()
    revokePreviewUrls(photos.value)
    revokeRenderedPages()
    visualSignatureCache.clear()
  }

  function revokePreviewUrls(items: PhotoItem[]) {
    generation++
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
    undoLast.value = null
    replyInput.value = ''
    if (activeGroupId.value !== groupId) {
      creditInfo.deliveryCode = ''
      creditInfo.deliveryLink = ''
      creditInfo.fursuiter = ''
      creditInfo.characterName = ''
      creditInfo.maker = ''
      contactOptions.title = creditInfo.eventName || 'FurSelect'
    }
    activeGroupId.value = groupId
    revokeRenderedPages()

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
      fieldCode: initial.fieldCode,
      permission: initial.permission ?? 'ask',
      replyInput: initial.replyInput ?? '',
      notes: initial.notes ?? '',
    }
    groups.value.push(group)
    return groups.value[groups.value.length - 1]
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
    undoLast.value = null
    proofs.value = proofs.value.filter(s => s.scope !== groupId)
    groups.value = groups.value.filter((g) => g.id !== groupId)
    for (const p of photos.value) {
      if (p.groupIds.includes(groupId)) {
        changeGroups(p, p.groupIds.filter((id) => id !== groupId))
      }
    }
    if (activeGroupId.value === groupId) {
      setActiveGroup('all')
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
        changeGroups(p, next, targetId)
      }
    }
    deleteGroup(sourceId)
  }

  function assignPhotosToGroup(
    photoIds: string[],
    groupId: string,
    mode: 'replace' | 'add' | 'remove' = 'replace',
  ) {
    undoLast.value = null
    revokeRenderedPages()
    const idSet = new Set(photoIds)
    for (const p of photos.value) {
      if (!idSet.has(p.id)) continue
      if (mode === 'replace') {
        changeGroups(p, [groupId])
      } else if (mode === 'add') {
        if (!p.groupIds.includes(groupId)) {
          changeGroups(p, [...p.groupIds, groupId])
        }
      } else if (mode === 'remove') {
        changeGroups(p, p.groupIds.filter((id) => id !== groupId))
      }
    }
  }

  function clearPhotoGroups(photoIds: string[]) {
    undoLast.value = null
    revokeRenderedPages()
    const idSet = new Set(photoIds)
    for (const p of photos.value) {
      if (idSet.has(p.id)) {
        changeGroups(p, [])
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
      for (const p of photos.value) changeGroups(p, [])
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
      for (const p of photos.value) changeGroups(p, [])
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
      proofs: proofs.value,
    })
    return JSON.stringify(snapshot, null, 2)
  }

  function restoreFromSnapshot(snapshot: FurSelectSessionSnapshot): { matchedLivePhotos: number } {
    cancelDemoRequest()
    if (isDemoMode.value) clearAll()
    revokeRenderedPages()
    setActiveGroup('all')
    proofs.value = snapshot.proofs ?? []
    Object.assign(creditInfo, {
      eventName: snapshot.eventName, photographer: snapshot.photographer,
      deliveryLink: '', deliveryCode: '', fursuiter: '', characterName: '', maker: '',
      editor: '', customTags: '', extraNote: '',
    })
    contactOptions.title = snapshot.eventName ? `${snapshot.eventName} · 选片预览` : '选片预览'
    contactOptions.subtitle = snapshot.photographer ? `摄影 ${snapshot.photographer}` : ''
    findPosterOptions.title = snapshot.eventName ? `🐾 ${snapshot.eventName} · 返图捞毛寻人` : '🐾 兽聚返图捞毛寻人'
    findPosterOptions.photographerHandle = snapshot.photographer
    sortMode.value = snapshot.sortMode
    Object.assign(numbering, snapshot.numbering)
    groups.value = snapshot.groups.map((g) => ({
      ...g,
      permission: g.permission ?? 'ask',
      contacts: g.contacts.map((c) => ({ ...c })),
    }))

    const live = photos.value.filter(p => p.jpgFile || p.rawFiles.length).map(p => ({
      ...p, groupIds: [], selected: false, manualPick: false, pickedBy: [], proofTag: undefined,
    }))
    const { matchedCount, updatedPhotos, unmatched } = reconcileSnapshotWithPhotos(live, snapshot)
    const combined = [...updatedPhotos, ...restoreMetadata(unmatched)]
    photos.value = live.length ? resortAndRenumberPhotos(combined, sortMode.value, numbering) : combined
    stats.value = {
      totalPhotos: combined.length,
      pairedJpgAndRaw: combined.filter(p => p.jpgName && p.rawNames.length).length,
      jpgOnly: combined.filter(p => p.jpgName && !p.rawNames.length).length,
      rawOnly: combined.filter(p => !p.jpgName && p.rawNames.length).length,
      withSidecars: combined.filter(p => p.sidecarFiles.length).length,
      pairedAcrossFolders: combined.filter(p => p.pairedAcrossFolders).length,
      ignoredFiles: 0,
    }
    return { matchedLivePhotos: matchedCount }
  }

  function restoreMetadata(rows: FurSelectSessionSnapshot['photos']): PhotoItem[] {
    return rows.map((sp, idx) => ({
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
      proofTag: sp.proofTag,
      pickedBy: sp.pickedBy && [...sp.pickedBy],
      manualPick: sp.manualPick,
    }))
  }

  function importSessionJson(rawJson: string): { matchedLivePhotos: number; groupCount: number } {
    const snapshot = parseSessionSnapshot(rawJson)
    const res = restoreFromSnapshot(snapshot)
    return { ...res, groupCount: snapshot.groups.length }
  }

  async function hydratePreviews(items: PhotoItem[]) {
    const currentGeneration = generation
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
        if (generation !== currentGeneration) break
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

    const concurrency = 1
    let cursor = 0

    const worker = async () => {
      while (cursor < rawTasks.length && generation === currentGeneration) {
        const current = rawTasks[cursor++]
        const rawFile = current.rawFiles[0]
        try {
          const extracted = await extractRawPreviewBlob(rawFile)
          if (generation !== currentGeneration) break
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
          if (generation === currentGeneration) rawExtractProgress.done++
        }
      }
    }

    await Promise.all(Array.from({ length: Math.min(concurrency, rawTasks.length) }, () => worker()))
  }

  async function importEntries(entries: FileEntryLike[], mode: 'replace' | 'append' = 'replace') {
    const canAttachSidecar = mode === 'append' && !isDemoMode.value && photos.value.some(p => p.jpgFile || p.rawFiles.length)
    if (!entries.some(e => {
      const { kind } = parseFileName(e.name, e.relativePath)
      return kind === 'jpg' || kind === 'raw' || (kind === 'sidecar' && canAttachSidecar)
    })) return false
    cancelDemoRequest()
    if (isDemoMode.value) clearAll()
    undoLast.value = null
    isImporting.value = true
    try {
      // Preserve any existing group assignments / selections by stem when re-importing or appending
      const previousSnapshot =
        groups.value.length > 0 || photos.value.length > 0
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
      }

      let combinedEntries = entries
      if (mode === 'append' && photos.value.length > 0) {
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
        const { updatedPhotos, unmatched } = reconcileSnapshotWithPhotos(result.items, previousSnapshot)
        nextItems = updatedPhotos
        if (mode === 'append' && unmatched.length) {
          nextItems = resortAndRenumberPhotos([...updatedPhotos, ...restoreMetadata(unmatched)], sortMode.value, numbering)
          result.stats.totalPhotos = nextItems.length
        }
      }

      photos.value = nextItems
      stats.value = result.stats
      ignoredFileNames.value = result.ignoredFileNames

      await hydratePreviews(photos.value)
      return true
    } finally {
      isImporting.value = false
    }
  }

  let demoRequest: AbortController | null = null
  let restoreBeforeDemo: (() => void) | undefined

  function cancelDemoRequest() {
    demoRequest?.abort()
    demoRequest = null
  }

  function canStartDemo() {
    return activeStep.value === 1 && !isImporting.value && !isDemoMode.value &&
      !photos.value.length && !groups.value.length
  }

  function startDemo() {
    // Only primitive settings are copied. The real address book is set aside, never mutated.
    const before = {
      directory: savedDirectory.value,
      contact: { ...contactOptions },
      single: { ...singleOptions },
      poster: { ...findPosterOptions },
      credit: { ...creditInfo },
      template: creditTemplate.value,
      numbering: { ...numbering },
      sort: sortMode.value,
      local: useGroupLocalNumbering.value,
    }
    restoreBeforeDemo = () => {
      savedDirectory.value = before.directory
      Object.assign(contactOptions, before.contact)
      Object.assign(singleOptions, before.single)
      Object.assign(findPosterOptions, before.poster)
      Object.assign(creditInfo, before.credit)
      creditTemplate.value = before.template
      Object.assign(numbering, before.numbering)
      sortMode.value = before.sort
      useGroupLocalNumbering.value = before.local
    }
    isDemoMode.value = true
    savedDirectory.value = []
    proofs.value = []
    setActiveGroup('all')
    Object.assign(numbering, { prefix: '', minDigits: 2, startAt: 1 })
    sortMode.value = 'name-asc'
    useGroupLocalNumbering.value = true
    contactOptions.title = '极兽聚 2026 · 演示选片表'
    contactOptions.subtitle = '示例 JPG + NEF 同名配对'
    contactOptions.watermarkText = singleOptions.watermarkText = '演示 · 选片专用'
    Object.assign(findPosterOptions, {
      title: '🐾 极兽聚 2026 · 返图捞毛寻人', subtitle: '演示样例', watermarkText: '演示 · 返图预览',
      photographerHandle: '@星野毛摄', contactHint: '带编号私信领图',
    })
    Object.assign(creditInfo, {
      fursuiter: '@白茶狐', characterName: '雪团', maker: '绒绒星工坊', photographer: '@星野毛摄',
      editor: '', sameEditorAsPhotographer: true, eventName: '极兽聚 2026', shootDate: '2026-01-01',
      customTags: '', extraNote: '', deliveryPlatform: '夸克网盘', deliveryLink: '', deliveryCode: '',
    } satisfies CreditInfo)
  }

  async function loadDemoPhotos(): Promise<'loaded' | 'cancelled' | 'unavailable'> {
    if (demoRequest || !canStartDemo()) return 'cancelled'
    const controller = new AbortController()
    demoRequest = controller
    const { signal } = controller
    const files: File[] = []
    // Stage the entire sample before changing the workspace or allocating any blob URLs.
    try {
      for (const demo of DEMO_PHOTOS) {
        const resp = await fetch(demo.url, { signal })
        if (signal.aborted || !canStartDemo()) return 'cancelled'
        if (!resp.ok) return 'unavailable'
        const blob = await resp.blob()
        if (signal.aborted || !canStartDemo()) return 'cancelled'
        if (!blob.size || blob.type === 'text/html') return 'unavailable'
        files.push(new File([blob], demo.jpgName, { type: 'image/jpeg', lastModified: demo.lastModified }))
      }
    } catch {
      return signal.aborted ? 'cancelled' : 'unavailable'
    } finally {
      if (demoRequest === controller) demoRequest = null
    }

    startDemo()
    const loadedItems = DEMO_PHOTOS.map((demo, i): PhotoItem => {
      const demoFile = files[i]
      const index = i + 1
      return {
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
        previewUrl: URL.createObjectURL(demoFile),
        demoUrl: demo.url,
        previewSource: 'demo',
        previewStatus: 'ready',
        groupIds: [demo.demoGroupId],
        selected: false,
      }
    })

    photos.value = loadedItems
    groups.value = createDemoGroups().map(g => ({ ...g, permission: 'public' }))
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
    return 'loaded'
  }

  function applySortAndNumbering() {
    undoLast.value = null
    if (photos.value.length === 0) return
    photos.value = resortAndRenumberPhotos(photos.value, sortMode.value, { ...numbering })
    revokeRenderedPages()
  }

  const lastParseResult = computed(() => {
    if (!replyInput.value.trim()) return null
    const scope = replyPhotos.value
    const minIndex = scope.reduce((low, p) => Math.min(low, p.index), Infinity)
    const maxIndex = scope.reduce((high, p) => Math.max(high, p.index), 0)
    return parseSelectionReply(replyInput.value, {
      minIndex: Number.isFinite(minIndex) ? minIndex : 1,
      maxIndex,
      codePrefix: activeProof.value?.prefix ?? numbering.prefix,
      photos: scope.map(p => ({
        index: p.index, code: p.code, stem: p.stem,
        filenames: [p.jpgName, ...p.rawNames].filter((x): x is string => Boolean(x)),
      })),
    })
  })

  const replyMatches = computed(() => {
    const indices = new Set(lastParseResult.value?.selected)
    return replyPhotos.value.filter(p => indices.has(p.index))
  })

  function applyParsedReply(mode: 'replace' | 'add' = 'replace') {
    const matches = replyMatches.value
    if (!matches.length) return false
    const scope = replyPhotos.value
    const group = activeGroup.value
    const ids = new Set(matches.map(p => p.id))
    const eligible = new Set(scope.map(p => p.id))
    const before = photos.value.filter(p => eligible.has(p.id))
      .map(p => ({ p, ids: [...recipients(p)], manual: isManual(p) }))
    const oldReply = group?.replyInput ?? ''
    if (!activeProof.value && !issueNumbers(activeGroupId.value, scope)) return false
    if (group) group.replyInput = replyInput.value
    for (const { p } of before) {
      if (mode === 'replace' || ids.has(p.id)) setPick(p, group?.id ?? null, ids.has(p.id))
    }
    undoLast.value = () => {
      for (const entry of before) assignPicks(entry.p, entry.ids, entry.manual)
      if (group) group.replyInput = oldReply
      replyInput.value = oldReply
    }
    return true
  }

  function undoReply() {
    undoLast.value?.()
    undoLast.value = null
  }

  function togglePhotoSelection(id: string) {
    const p = photos.value.find(item => item.id === id)
    if (!p) return
    undoLast.value = null
    const group = activeGroup.value?.id ?? null
    setPick(p, group, !(group ? pickedFor(p, group) : isManual(p)))
  }

  function selectScopedPhotos(value?: boolean) {
    undoLast.value = null
    const ids = new Set(scopedPhotos.value.map(p => p.id))
    const group = activeGroup.value?.id ?? null
    for (const p of photos.value) {
      if (ids.has(p.id)) setPick(p, group, value ?? !(group ? pickedFor(p, group) : isManual(p)))
    }
  }

  function invertScopedSelection() {
    selectScopedPhotos()
  }

  function clearAll() {
    cancelDemoRequest()
    revokePreviewUrls(photos.value)
    revokeRenderedPages()
    visualSignatureCache.clear()
    proofs.value = []
    undoLast.value = null
    photos.value = []
    groups.value = []
    activeGroupId.value = 'all'
    restoreBeforeDemo?.()
    restoreBeforeDemo = undefined
    isDemoMode.value = false
    replyInput.value = ''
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
    replyMatches,
    undoLast,
    undoReply,
    scopeFor,
    issueNumbers,
    resetNumbers,
    activeProof,
    newPhotoCount,
    requestedCopies,
    saveFailed,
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
    cancelDemoRequest,
    applySortAndNumbering,
    applyParsedReply,
    togglePhotoSelection,
    selectAllPhotos: selectScopedPhotos,
    invertSelection: invertScopedSelection,
    revokeRenderedPages,
    dispose,
    clearAll,
  }
}

export type FurSelectStore = ReturnType<typeof useFurSelect>
