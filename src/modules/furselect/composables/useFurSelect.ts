import { computed, reactive, ref, watch } from 'vue'
import {
  computeRecommendedDigits,
  formatPhotoCode,
  pairPhotoFiles,
  resortAndRenumberPhotos,
} from '../core/filePairing'
import { extractRawPreviewBlob } from '../core/rawPreview'
import { parseSelectionReply, type ParseReplyResult } from '../core/replyParser'
import type { RenderedPage } from '../core/previewRenderer'
import { DEMO_PHOTOS } from '../demoData'
import type {
  ContactSheetOptions,
  CreditInfo,
  CreditTemplateId,
  FileEntryLike,
  NumberingOptions,
  PairingStats,
  PhotoItem,
  SinglePreviewOptions,
  SortMode,
} from '../types'

const PREFS_STORAGE_KEY = 'furkit:furselect:prefs:v1'

interface SavedPrefs {
  photographer: string
  watermarkText: string
  eventName: string
  creditTemplate: CreditTemplateId
}

function loadSavedPrefs(): Partial<SavedPrefs> {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY)
    return raw ? (JSON.parse(raw) as Partial<SavedPrefs>) : {}
  } catch {
    return {}
  }
}

function savePrefs(prefs: SavedPrefs) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs))
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Recursively collect File entries from DataTransferItemList (handles dragged folders with >100 files!).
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

  // Fallback for browsers without webkitGetAsEntry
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

const savedPrefs = loadSavedPrefs()

export type WorkspaceStep = 1 | 2 | 3 | 4

export function useFurSelect() {
  const activeStep = ref<WorkspaceStep>(1)
  const photos = ref<PhotoItem[]>([])
  const isDemoMode = ref(false)
  const isImporting = ref(false)
  const rawExtractProgress = reactive({ done: 0, total: 0 })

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
  })

  // Persist reusable photographer defaults automatically
  watch(
    () => [
      creditInfo.photographer,
      contactOptions.watermarkText,
      creditInfo.eventName,
      creditTemplate.value,
    ],
    () => {
      savePrefs({
        photographer: creditInfo.photographer,
        watermarkText: contactOptions.watermarkText,
        eventName: creditInfo.eventName,
        creditTemplate: creditTemplate.value,
      })
    },
  )

  const selectedPhotos = computed(() => photos.value.filter((p) => p.selected))
  const selectedCount = computed(() => selectedPhotos.value.length)
  const hasPhotos = computed(() => photos.value.length > 0)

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
   * Generate preview URLs for newly imported photos using a bounded concurrency queue
   * so 300+ photos (including RAW-only .NEF/.ARW/.CR3/.RAF) stay fast and smooth.
   */
  async function hydratePreviews(items: PhotoItem[]) {
    const rawTasks: PhotoItem[] = []

    for (const item of items) {
      if (item.jpgFile) {
        item.previewUrl = URL.createObjectURL(item.jpgFile)
        item.previewSource = 'jpg'
        item.previewStatus = 'ready'
      } else if (item.rawFiles.length > 0) {
        item.previewStatus = 'loading'
        rawTasks.push(item)
      }
    }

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
      if (mode === 'replace') {
        revokePreviewUrls(photos.value)
        revokeRenderedPages()
        isDemoMode.value = false
      }

      // If appending onto real photos, combine raw FileEntryLike records so pairing works across batches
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
      photos.value = result.items
      stats.value = result.stats
      ignoredFileNames.value = result.ignoredFileNames
      lastParseResult.value = null

      await hydratePreviews(photos.value)
    } finally {
      isImporting.value = false
    }
  }

  /**
   * Load built-in original AI-generated demo fursuit convention photos so anyone can test
   * the entire workflow (contact sheet -> reply parse -> NEF pairing -> credits) immediately.
   */
  async function loadDemoPhotos() {
    revokePreviewUrls(photos.value)
    revokeRenderedPages()
    isDemoMode.value = true
    numbering.prefix = ''
    numbering.minDigits = 2
    numbering.startAt = 1

    const loadedItems: PhotoItem[] = []
    for (let i = 0; i < DEMO_PHOTOS.length; i++) {
      const demo = DEMO_PHOTOS[i]
      // Check if demo image is available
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
        selected: false,
      })
    }

    photos.value = loadedItems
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
    const maxIdx =
      photos.value.length > 0
        ? photos.value[photos.value.length - 1].index
        : undefined
    const minIdx = photos.value.length > 0 ? photos.value[0].index : 1

    const parsed = parseSelectionReply(replyInput.value, {
      minIndex: minIdx,
      maxIndex: maxIdx,
      codePrefix: numbering.prefix,
      photos: photos.value.map((p) => ({
        index: p.index,
        code: p.code,
        stem: p.stem,
        filenames: [p.jpgName, ...p.rawNames].filter((x): x is string => Boolean(x)),
      })),
    })

    lastParseResult.value = parsed

    const selectedSet = new Set(parsed.selected)
    for (const p of photos.value) {
      p.selected = selectedSet.has(p.index)
    }
    return parsed
  }

  function togglePhotoSelection(id: string) {
    const target = photos.value.find((p) => p.id === id)
    if (target) {
      target.selected = !target.selected
    }
  }

  function selectAllPhotos(value: boolean) {
    for (const p of photos.value) {
      p.selected = value
    }
  }

  function invertSelection() {
    for (const p of photos.value) {
      p.selected = !p.selected
    }
  }

  function clearAll() {
    revokePreviewUrls(photos.value)
    revokeRenderedPages()
    photos.value = []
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
    isDemoMode,
    isImporting,
    rawExtractProgress,
    stats,
    ignoredFileNames,
    sortMode,
    numbering,
    contactOptions,
    singleOptions,
    renderedPages,
    replyInput,
    lastParseResult,
    creditTemplate,
    creditInfo,
    selectedPhotos,
    selectedCount,
    hasPhotos,
    availableRawFormats,
    importEntries,
    loadDemoPhotos,
    applySortAndNumbering,
    applyParsedReply,
    togglePhotoSelection,
    selectAllPhotos,
    invertSelection,
    revokeRenderedPages,
    clearAll,
  }
}

export type FurSelectStore = ReturnType<typeof useFurSelect>
