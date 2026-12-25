<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  FileArchive,
  FolderOutput,
  Loader2,
  Sparkles,
  Terminal,
  ZoomIn,
} from 'lucide-vue-next'
import {
  buildLightroomFilters,
  collectSelectedBrowserFiles,
  collectTargetFilenames,
  copySelectedFilesToLocalDirectory,
  generatePosixCopyScript,
  generatePowerShellCopyScript,
  supportsDirectoryPicker,
  zipSelectedOriginals,
  type ExportScope,
} from '../core/exportHelper'
import { DEMO_SAMPLE_REPLY_EN, DEMO_SAMPLE_REPLY_ZH } from '../demoData'
import type { FurSelectStore } from '../composables/useFurSelect'
import type { PhotoItem } from '../types'
import { useLocale } from '../../../i18n'

const props = defineProps<{
  store: FurSelectStore
}>()

const emit = defineEmits<{
  openLightbox: [photo: PhotoItem]
  nextStep: []
}>()

const { t, isZh } = useLocale()

const filterView = ref<'all' | 'selected' | 'unselected'>('all')
const exportTab = ref<'folder' | 'lightroom' | 'script' | 'zip'>('folder')
const scriptOs = ref<'posix' | 'powershell'>('posix')
const exportScope = ref<ExportScope>('all')
const includeSidecars = ref(true)
const targetFolderName = ref('FurSelect_已选原片')

const COMMON_RAW_EXTS = ['NEF', 'ARW', 'CR3', 'CR2', 'RAF', 'DNG', 'RW2', 'ORF']
const extraRawExts = ref<string[]>([])

const canPickDirectory = supportsDirectoryPicker()
const isExporting = ref(false)
const exportProgress = ref('')
const exportNotice = ref('')
const exportError = ref('')
const copiedKey = ref('')

const filteredPhotos = computed(() => {
  if (filterView.value === 'selected') return props.store.photos.value.filter((p) => p.selected)
  if (filterView.value === 'unselected') return props.store.photos.value.filter((p) => !p.selected)
  return props.store.photos.value
})

const targetFilenames = computed(() =>
  collectTargetFilenames(props.store.selectedPhotos.value, {
    scope: exportScope.value,
    includeSidecars: includeSidecars.value,
    extraRawExtensions: extraRawExts.value,
  }),
)

const lightroomFilters = computed(() =>
  buildLightroomFilters(props.store.selectedPhotos.value, extraRawExts.value),
)

const generatedScript = computed(() => {
  const opts = {
    scope: exportScope.value,
    includeSidecars: includeSidecars.value,
    extraRawExtensions: extraRawExts.value,
    targetFolderName: targetFolderName.value,
  }
  return scriptOs.value === 'posix'
    ? generatePosixCopyScript(props.store.selectedPhotos.value, opts)
    : generatePowerShellCopyScript(props.store.selectedPhotos.value, opts)
})

const browserFilesToExport = computed(() =>
  collectSelectedBrowserFiles(
    props.store.selectedPhotos.value,
    exportScope.value,
    includeSidecars.value,
  ),
)

function toggleExtraRawExt(ext: string) {
  if (extraRawExts.value.includes(ext)) {
    extraRawExts.value = extraRawExts.value.filter((e) => e !== ext)
  } else {
    extraRawExts.value = [...extraRawExts.value, ext]
  }
}

function handleUseDemoReply() {
  const sample = isZh.value ? DEMO_SAMPLE_REPLY_ZH : DEMO_SAMPLE_REPLY_EN
  props.store.applyParsedReply(sample)
}

async function copyText(text: string, key: string) {
  try {
    await navigator.clipboard.writeText(text)
    copiedKey.value = key
    setTimeout(() => {
      if (copiedKey.value === key) copiedKey.value = ''
    }, 1800)
  } catch {
    exportError.value = t('复制失败，请手动选中复制', 'Copy failed, please copy manually')
  }
}

function downloadTextFile(content: string, filename: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

async function handleCopyToFolder() {
  exportError.value = ''
  exportNotice.value = ''
  const files = browserFilesToExport.value
  if (files.length === 0) {
    exportError.value = t(
      '当前已选照片没有可写入的本地文件（若仅导入了 JPG 想挑 RAW，请切换到「挑片脚本」或「Lightroom 筛选」）。',
      'No browser file handles match the current scope. Use Copy Script or Lightroom Filter for disk-side RAWs.',
    )
    return
  }

  isExporting.value = true
  try {
    const res = await copySelectedFilesToLocalDirectory(files, (done, total, filename) => {
      exportProgress.value = `${done}/${total} · ${filename}`
    })
    exportNotice.value = t(
      `成功复制 ${res.copiedCount} 个原片文件到文件夹「${res.folderName}」！`,
      `Successfully copied ${res.copiedCount} file(s) into "${res.folderName}"!`,
    )
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      // User cancelled picker
    } else {
      exportError.value = err instanceof Error ? err.message : t('导出失败', 'Export failed')
    }
  } finally {
    isExporting.value = false
    exportProgress.value = ''
  }
}

async function handleDownloadZip() {
  exportError.value = ''
  exportNotice.value = ''
  const files = browserFilesToExport.value
  if (files.length === 0) {
    exportError.value = t('当前范围下无可打包文件', 'No files available for ZIP export')
    return
  }
  isExporting.value = true
  try {
    const zipBlob = await zipSelectedOriginals(files, (done, total) => {
      exportProgress.value = `${done}/${total}`
    })
    const url = URL.createObjectURL(zipBlob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${targetFolderName.value || 'FurSelect_Selected'}_${files.length}files.zip`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1500)
    exportNotice.value = t(`已打包下载 ${files.length} 个选中文件！`, `Downloaded ZIP with ${files.length} file(s)!`)
  } catch (err) {
    exportError.value = err instanceof Error ? err.message : t('打包失败', 'ZIP failed')
  } finally {
    isExporting.value = false
    exportProgress.value = ''
  }
}
</script>

<template>
  <div class="space-y-6">
    <!-- 1. Paste Fursuiter Reply Card -->
    <div class="rounded-2xl bg-white border border-stone-200 p-5 shadow-xs space-y-4">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 class="text-lg font-bold text-stone-900">
            {{ t('粘贴毛毛的 QQ / 微信选片回复', 'Paste Fursuiter Selection Reply') }}
          </h2>
          <p class="text-xs sm:text-sm text-stone-500 mt-0.5">
            {{
              t(
                '直接整段粘贴聊天记录即可！自动过滤时间与「共X张」，支持范围（12-15 / 12到15）、中文序号（第一张）、全选反选（除了3、14全都要）以及原文件名匹配。',
                'Paste raw chat logs directly! Automatically strips timestamps & totals, supports ranges (12-15), exclusions (except 04), select-all, and original filenames.',
              )
            }}
          </p>
        </div>

        <button
          type="button"
          class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-semibold transition cursor-pointer"
          @click="handleUseDemoReply"
        >
          <Sparkles class="w-3.5 h-3.5 text-amber-600" />
          {{ t('填入示例 QQ 回复试试', 'Try Sample QQ Reply') }}
        </button>
      </div>

      <textarea
        v-model="store.replyInput.value"
        rows="4"
        :placeholder="
          t(
            '示例：03、17、28-32，还有 45 号，30号闭眼了不要，谢谢老师！\n或者直接从 QQ 聊天记录整段复制粘贴进来...',
            'Example: 01, 03-06, except 04 please! Or paste raw chat messages directly...',
          )
        "
        class="w-full rounded-xl border border-stone-300 bg-stone-50 px-4 py-3 text-sm text-stone-900 focus:border-amber-500 focus:bg-white focus:outline-none leading-relaxed"
        @input="store.applyParsedReply()"
      />

      <!-- Parse Breakdown Status Strip -->
      <div
        v-if="store.lastParseResult.value"
        class="rounded-xl bg-stone-50 border border-stone-200/80 p-3.5 space-y-2 text-xs"
      >
        <div class="flex flex-wrap items-center gap-2">
          <span class="inline-flex items-center gap-1 font-bold text-emerald-800 bg-emerald-100 px-2.5 py-1 rounded-full">
            <CheckCircle2 class="w-3.5 h-3.5" />
            {{ t(`已识别选中 ${store.lastParseResult.value.selected.length} 张`, `Matched ${store.lastParseResult.value.selected.length} photo(s)`) }}
          </span>

          <span
            v-if="store.lastParseResult.value.usedSelectAll"
            class="px-2.5 py-1 rounded-full font-semibold bg-sky-100 text-sky-800"
          >
            {{ t('已触发「全选」规则', 'Select-All Detected') }}
          </span>

          <span
            v-if="store.lastParseResult.value.excluded.length > 0"
            class="px-2.5 py-1 rounded-full font-semibold bg-rose-100 text-rose-800"
          >
            {{ t(`已自动排除：${store.lastParseResult.value.excluded.join('、')}`, `Excluded: ${store.lastParseResult.value.excluded.join(', ')}`) }}
          </span>

          <span
            v-if="store.lastParseResult.value.duplicates.length > 0"
            class="px-2.5 py-1 rounded-full font-medium bg-stone-200 text-stone-700"
          >
            {{ t(`已去重：${store.lastParseResult.value.duplicates.join('、')}`, `Deduplicated: ${store.lastParseResult.value.duplicates.join(', ')}`) }}
          </span>
        </div>

        <div
          v-for="(warn, idx) in store.lastParseResult.value.warnings"
          :key="idx"
          class="flex items-center gap-1.5 text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5"
        >
          <AlertTriangle class="w-3.5 h-3.5 shrink-0" />
          <span>{{ warn }}</span>
        </div>
      </div>
    </div>

    <!-- 2. Interactive Selection Review Grid -->
    <div class="rounded-2xl bg-white border border-stone-200 p-5 shadow-xs space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-2">
          <div class="inline-flex rounded-lg bg-stone-100 p-0.5 text-xs font-semibold">
            <button
              type="button"
              class="px-3 py-1.5 rounded-md transition cursor-pointer"
              :class="filterView === 'all' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600'"
              @click="filterView = 'all'"
            >
              {{ t(`全部 (${store.photos.value.length})`, `All (${store.photos.value.length})`) }}
            </button>
            <button
              type="button"
              class="px-3 py-1.5 rounded-md transition cursor-pointer"
              :class="filterView === 'selected' ? 'bg-emerald-600 text-white shadow-xs' : 'text-stone-600'"
              @click="filterView = 'selected'"
            >
              {{ t(`已选 (${store.selectedCount.value})`, `Selected (${store.selectedCount.value})`) }}
            </button>
            <button
              type="button"
              class="px-3 py-1.5 rounded-md transition cursor-pointer"
              :class="filterView === 'unselected' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600'"
              @click="filterView = 'unselected'"
            >
              {{ t(`未选 (${store.photos.value.length - store.selectedCount.value})`, `Unselected (${store.photos.value.length - store.selectedCount.value})`) }}
            </button>
          </div>
          <span class="text-xs text-stone-500">
            {{ t('点击照片可随时手动勾选或取消', 'Click any thumbnail to toggle selection manually') }}
          </span>
        </div>

        <div class="flex items-center gap-2 text-xs">
          <button
            type="button"
            class="px-2.5 py-1.5 rounded-lg border border-stone-200 hover:bg-stone-50 text-stone-700 font-medium cursor-pointer"
            @click="store.selectAllPhotos(true)"
          >
            {{ t('全选', 'Select All') }}
          </button>
          <button
            type="button"
            class="px-2.5 py-1.5 rounded-lg border border-stone-200 hover:bg-stone-50 text-stone-700 font-medium cursor-pointer"
            @click="store.invertSelection()"
          >
            {{ t('反选', 'Invert') }}
          </button>
          <button
            type="button"
            class="px-2.5 py-1.5 rounded-lg border border-stone-200 hover:bg-stone-50 text-stone-700 font-medium cursor-pointer"
            @click="store.selectAllPhotos(false)"
          >
            {{ t('清空勾选', 'Clear') }}
          </button>
        </div>
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
        <div
          v-for="photo in filteredPhotos"
          :key="photo.id"
          class="group relative rounded-xl overflow-hidden border-2 transition cursor-pointer"
          :class="
            photo.selected
              ? 'border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-50/30'
              : 'border-stone-200 bg-white opacity-75 hover:opacity-100'
          "
          @click="store.togglePhotoSelection(photo.id)"
        >
          <div class="aspect-[4/3] bg-zinc-900 relative flex items-center justify-center overflow-hidden">
            <img
              v-if="photo.previewUrl || photo.demoUrl"
              :src="photo.previewUrl || photo.demoUrl"
              :alt="photo.stem"
              loading="lazy"
              class="w-full h-full object-contain"
            />
            <span
              class="absolute top-2 left-2 px-2 py-0.5 rounded-md font-mono font-extrabold text-xs shadow"
              :class="photo.selected ? 'bg-emerald-500 text-white' : 'bg-amber-500 text-zinc-950'"
            >
              {{ photo.code }}
            </span>

            <span
              class="absolute top-2 right-2 w-6 h-6 rounded-full flex items-center justify-center border transition"
              :class="
                photo.selected
                  ? 'bg-emerald-500 border-emerald-400 text-white shadow'
                  : 'bg-zinc-950/60 border-white/60 text-transparent'
              "
            >
              <Check class="w-3.5 h-3.5" />
            </span>

            <button
              type="button"
              class="absolute bottom-2 right-2 p-1.5 rounded-lg bg-zinc-950/75 text-white opacity-0 group-hover:opacity-100 transition cursor-pointer"
              :title="t('查看大图', 'Inspect Fullscreen')"
              @click.stop="emit('openLightbox', photo)"
            >
              <ZoomIn class="w-3.5 h-3.5" />
            </button>
          </div>

          <div class="px-2.5 py-2 bg-white flex items-center justify-between gap-1">
            <span class="text-xs font-mono text-stone-700 truncate">{{ photo.stem }}</span>
            <span
              v-if="photo.rawFormats.length"
              class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 shrink-0"
            >
              {{ photo.rawFormats[0] }}
            </span>
          </div>
        </div>
      </div>
    </div>

    <!-- 3. Recover Originals Export Hub -->
    <div class="rounded-2xl bg-white border border-stone-200 p-5 shadow-xs space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 class="text-lg font-bold text-stone-900">
            {{ t(`找回并导出已选原片（当前选中 ${store.selectedCount.value} 张）`, `Recover Selected Originals (${store.selectedCount.value} Selected)`) }}
          </h3>
          <p class="text-xs text-stone-500 mt-0.5">
            {{
              t(
                '支持按 JPG / RAW / 全套匹配导出；即使前面只拖入了 JPG，也可以勾选同名 RAW 后缀一键生成挑片脚本。',
                'Export JPG, RAW, or both. Even if you only imported JPGs, toggle matching RAW extensions below to pick NEF/ARW/CR3 files from disk.',
              )
            }}
          </p>
        </div>

        <button
          type="button"
          class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold shadow-sm transition cursor-pointer"
          @click="emit('nextStep')"
        >
          {{ t('下一步：生成返图署名', 'Next: Delivery Credits') }}
          <ArrowRight class="w-4 h-4" />
        </button>
      </div>

      <!-- Scope & Extra RAW Extension Matching Bar -->
      <div class="rounded-xl bg-stone-50 border border-stone-200/80 p-4 space-y-3">
        <div class="flex flex-wrap items-center gap-4">
          <div class="flex items-center gap-2 text-xs font-semibold text-stone-700">
            <span>{{ t('导出范围：', 'Scope:') }}</span>
            <label class="inline-flex items-center gap-1 cursor-pointer">
              <input v-model="exportScope" type="radio" value="all" class="accent-amber-600" />
              {{ t('JPG + RAW 全套', 'JPG + RAW') }}
            </label>
            <label class="inline-flex items-center gap-1 cursor-pointer">
              <input v-model="exportScope" type="radio" value="raw-only" class="accent-amber-600" />
              {{ t('仅 RAW 原片', 'RAW Only') }}
            </label>
            <label class="inline-flex items-center gap-1 cursor-pointer">
              <input v-model="exportScope" type="radio" value="jpg-only" class="accent-amber-600" />
              {{ t('仅 JPG', 'JPG Only') }}
            </label>
          </div>

          <label class="inline-flex items-center gap-1.5 text-xs font-medium text-stone-700 cursor-pointer">
            <input v-model="includeSidecars" type="checkbox" class="rounded accent-amber-600" />
            {{ t('同时包含 .XMP 调色附属文件', 'Include .XMP sidecars') }}
          </label>
        </div>

        <!-- Synthesize Matching RAW Extension Chips (crucial when photographer imported JPGs only!) -->
        <div class="flex flex-wrap items-center gap-1.5 pt-2 border-t border-stone-200/70">
          <span class="text-xs text-stone-600 mr-1">
            {{ t('额外匹配同名 RAW 后缀（仅拖入 JPG 时开启）：', 'Also match same-name RAW ext:') }}
          </span>
          <button
            v-for="ext in COMMON_RAW_EXTS"
            :key="ext"
            type="button"
            class="px-2 py-0.5 rounded-md font-mono text-xs font-bold border transition cursor-pointer"
            :class="
              extraRawExts.includes(ext)
                ? 'bg-amber-600 border-amber-600 text-white'
                : 'bg-white border-stone-200 text-stone-600 hover:border-amber-400'
            "
            @click="toggleExtraRawExt(ext)"
          >
            .{{ ext }}
          </button>
        </div>
      </div>

      <!-- Export Method Tabs -->
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <button
          v-for="tab in [
            { id: 'folder', icon: FolderOutput, zh: '直拷到本地文件夹', en: 'Copy to Folder' },
            { id: 'lightroom', icon: ClipboardCheck, zh: 'Lightroom 筛选串', en: 'Lightroom Filter' },
            { id: 'script', icon: Terminal, zh: '本地挑片脚本', en: 'Copy Script' },
            { id: 'zip', icon: FileArchive, zh: '打包下载 ZIP', en: 'Download ZIP' },
          ] as const"
          :key="tab.id"
          type="button"
          class="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border text-xs sm:text-sm font-semibold transition cursor-pointer"
          :class="
            exportTab === tab.id
              ? 'border-stone-900 bg-stone-900 text-white shadow-xs'
              : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
          "
          @click="exportTab = tab.id"
        >
          <component :is="tab.icon" class="w-4 h-4 shrink-0" />
          {{ t(tab.zh, tab.en) }}
        </button>
      </div>

      <!-- Empty Selection Guard -->
      <div
        v-if="store.selectedCount.value === 0"
        class="rounded-xl border border-dashed border-stone-300 p-8 text-center text-sm text-stone-500"
      >
        {{ t('请先在上方粘贴毛毛回复，或点击照片勾选至少 1 张需要导出的成片。', 'Paste a reply above or select at least 1 photo to enable export.') }}
      </div>

      <!-- Export Tab Content -->
      <div v-else class="space-y-4">
        <!-- Tab 1: Direct Folder Copy -->
        <div v-if="exportTab === 'folder'" class="rounded-xl bg-stone-50 border border-stone-200 p-5 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="space-y-1">
              <p class="text-sm font-bold text-stone-900">
                {{ t('一键复制已选原片到本地新文件夹（推荐 Chrome / Edge 桌面端）', 'Copy Selected Originals Directly to a Local Folder') }}
              </p>
              <p class="text-xs text-stone-600">
                {{
                  t(
                    `当前浏览器已持有 ${browserFilesToExport.length} 个可直接写入的本地文件句柄。只做安全复制，绝不修改或删除原目录。`,
                    `${browserFilesToExport.length} local file handle(s) ready to copy directly without altering originals.`,
                  )
                }}
              </p>
            </div>

            <button
              type="button"
              :disabled="!canPickDirectory || isExporting || browserFilesToExport.length === 0"
              class="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition cursor-pointer disabled:opacity-50"
              @click="handleCopyToFolder"
            >
              <Loader2 v-if="isExporting" class="w-4 h-4 animate-spin" />
              <FolderOutput v-else class="w-4 h-4" />
              {{
                isExporting
                  ? exportProgress
                  : t(`选择目标文件夹并复制 (${browserFilesToExport.length})`, `Pick Folder & Copy (${browserFilesToExport.length})`)
              }}
            </button>
          </div>

          <p v-if="!canPickDirectory" class="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
            {{
              t(
                '当前浏览器（如 Safari / Firefox / 移动端）暂不支持直接写入文件夹，请切换到「Lightroom 筛选串」或「本地挑片脚本」一样高效！',
                'Your browser does not support File System Access folder writing; use Lightroom Filter or Copy Script instead.',
              )
            }}
          </p>
        </div>

        <!-- Tab 2: Lightroom / Capture One Filter Strings -->
        <div v-else-if="exportTab === 'lightroom'" class="space-y-3">
          <div class="rounded-xl bg-stone-50 border border-stone-200 p-4 space-y-2">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-bold text-stone-800">
                {{ t('Lightroom Classic / Capture One 文件名词干（逗号分隔，直接粘贴至图库过滤栏）', 'Lightroom / Capture One Stems (Comma-separated)') }}
              </span>
              <button
                type="button"
                class="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-stone-900 text-white text-xs font-semibold cursor-pointer"
                @click="copyText(lightroomFilters.stemsComma, 'stems')"
              >
                <Check v-if="copiedKey === 'stems'" class="w-3.5 h-3.5 text-emerald-400" />
                <Copy v-else class="w-3.5 h-3.5" />
                {{ copiedKey === 'stems' ? t('已复制', 'Copied') : t('一键复制', 'Copy') }}
              </button>
            </div>
            <pre class="text-xs font-mono bg-white border border-stone-200 rounded-lg p-3 overflow-x-auto text-stone-800 whitespace-pre-wrap">{{ lightroomFilters.stemsComma }}</pre>
          </div>

          <div class="rounded-xl bg-stone-50 border border-stone-200 p-4 space-y-2">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-bold text-stone-800">
                {{ t(`完整匹配文件名清单（含配对与追加 RAW，共 ${targetFilenames.length} 个文件）`, `Full Matched Filenames (${targetFilenames.length} files)`) }}
              </span>
              <button
                type="button"
                class="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-stone-900 text-white text-xs font-semibold cursor-pointer"
                @click="copyText(targetFilenames.join('\n'), 'lines')"
              >
                <Check v-if="copiedKey === 'lines'" class="w-3.5 h-3.5 text-emerald-400" />
                <Copy v-else class="w-3.5 h-3.5" />
                {{ copiedKey === 'lines' ? t('已复制', 'Copied') : t('复制列表', 'Copy List') }}
              </button>
            </div>
            <pre class="text-xs font-mono bg-white border border-stone-200 rounded-lg p-3 max-h-48 overflow-y-auto text-stone-800">{{ targetFilenames.join('\n') }}</pre>
          </div>
        </div>

        <!-- Tab 3: Local Copy Script -->
        <div v-else-if="exportTab === 'script'" class="space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="flex items-center gap-2">
              <button
                type="button"
                class="px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer"
                :class="scriptOs === 'posix' ? 'bg-stone-900 text-white border-stone-900' : 'bg-white text-stone-700 border-stone-200'"
                @click="scriptOs = 'posix'"
              >
                macOS / Linux (.sh)
              </button>
              <button
                type="button"
                class="px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer"
                :class="scriptOs === 'powershell' ? 'bg-stone-900 text-white border-stone-900' : 'bg-white text-stone-700 border-stone-200'"
                @click="scriptOs = 'powershell'"
              >
                Windows PowerShell (.ps1)
              </button>
            </div>

            <div class="flex items-center gap-2">
              <input
                v-model="targetFolderName"
                type="text"
                class="rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-mono text-stone-800 w-44"
                :placeholder="t('输出文件夹名', 'Output folder')"
              />
              <button
                type="button"
                class="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-stone-900 text-white text-xs font-semibold cursor-pointer"
                @click="copyText(generatedScript, 'script')"
              >
                <Check v-if="copiedKey === 'script'" class="w-3.5 h-3.5 text-emerald-400" />
                <Copy v-else class="w-3.5 h-3.5" />
                {{ copiedKey === 'script' ? t('已复制', 'Copied') : t('复制脚本', 'Copy Script') }}
              </button>
              <button
                type="button"
                class="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold cursor-pointer"
                @click="
                  downloadTextFile(
                    generatedScript,
                    scriptOs === 'posix' ? 'furselect_pick.sh' : 'furselect_pick.ps1',
                  )
                "
              >
                <Download class="w-3.5 h-3.5" />
                {{ t('下载脚本', 'Download') }}
              </button>
            </div>
          </div>

          <pre class="rounded-xl bg-zinc-950 text-zinc-100 p-4 text-xs font-mono overflow-x-auto max-h-72 overflow-y-auto fur-scroll leading-relaxed">{{ generatedScript }}</pre>
        </div>

        <!-- Tab 4: ZIP Download -->
        <div v-else class="rounded-xl bg-stone-50 border border-stone-200 p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p class="text-sm font-bold text-stone-900">
              {{ t('浏览器打包已选文件为 ZIP 下载', 'Download Selected Files as ZIP') }}
            </p>
            <p class="text-xs text-stone-600 mt-1">
              {{
                t(
                  `适合 30 张以内的小批量 JPG 返图导出；大体积 RAW 建议使用「直拷文件夹」或「本地挑片脚本」。当前可打包 ${browserFilesToExport.length} 个文件。`,
                  `Best for smaller JPG sets; for gigabytes of RAW files, use Copy to Folder or Copy Script. Ready: ${browserFilesToExport.length} file(s).`,
                )
              }}
            </p>
          </div>
          <button
            type="button"
            :disabled="isExporting || browserFilesToExport.length === 0"
            class="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold shadow-sm transition cursor-pointer disabled:opacity-50"
            @click="handleDownloadZip"
          >
            <Loader2 v-if="isExporting" class="w-4 h-4 animate-spin" />
            <FileArchive v-else class="w-4 h-4" />
            {{
              isExporting
                ? t(`打包中 ${exportProgress}...`, `Packing ${exportProgress}...`)
                : t(`打包下载 (${browserFilesToExport.length})`, `Download ZIP (${browserFilesToExport.length})`)
            }}
          </button>
        </div>

        <p v-if="exportNotice" class="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-2.5">
          {{ exportNotice }}
        </p>
        <p v-if="exportError" class="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-lg px-3.5 py-2.5">
          {{ exportError }}
        </p>
      </div>
    </div>
  </div>
</template>
