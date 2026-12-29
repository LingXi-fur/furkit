<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  FileArchive,
  FileCode2,
  FolderOutput,
  Loader2,
  Star,
  Terminal,
  Users,
} from 'lucide-vue-next'
import {
  buildLightroomFilters,
  collectSelectedBrowserFiles,
  collectTargetFilenames,
  copySelectedFilesToLocalDirectory,
  generateGroupedPosixCopyScript,
  generateGroupedPowerShellCopyScript,
  generatePosixCopyScript,
  generatePowerShellCopyScript,
  supportsDirectoryPicker,
  zipSelectedOriginals,
  type ExportScope,
} from '../core/exportHelper'
import {
  zipLightroomXmpSidecars,
  type LightroomColorLabel,
} from '../core/xmpBuilder'
import {
  buildDeliverySummary,
  buildPickListCsv,
  buildDeliveryTrackerCsv,
  buildReturnPhotoDm,
  nextFursuiterStatus,
} from '../core/deliveryTracker'
import StepCreditCard from './StepCreditCard.vue'
import type { FurSelectStore } from '../composables/useFurSelect'
import { useLocale } from '../../../i18n'

const props = defineProps<{
  store: FurSelectStore
}>()

const { t, isZh } = useLocale()

const exportTab = ref<'lightroom' | 'script' | 'folder' | 'zip'>('lightroom')
const targetFilterMode = ref<'selected' | 'all-in-scope'>(props.store.selectedCount.value ? 'selected' : 'all-in-scope')
const scriptOs = ref<'posix' | 'powershell'>('posix')
const groupIntoSubfolders = ref(true)
const exportScope = ref<ExportScope>('all')
const includeSidecars = ref(true)
const targetFolderName = ref('FurSelect_按毛毛分组')

// Lightroom XMP options
const xmpRating = ref(5)
const xmpLabel = ref<LightroomColorLabel>('Green')
const xmpIncludeGroupKeywords = ref(true)
const xmpMode = ref<'all-grouped' | 'selected-only'>(props.store.selectedCount.value ? 'selected-only' : 'all-grouped')

const COMMON_RAW_EXTS = ['NEF', 'ARW', 'CR3', 'CR2', 'RAF', 'DNG', 'RW2', 'ORF']
const extraRawExts = ref<string[]>([])

const canPickDirectory = supportsDirectoryPicker()
const isExporting = ref(false)
const exportProgress = ref('')
const exportNotice = ref('')
const exportError = ref('')
const copiedKey = ref('')

// If user selected some photos via reply parser, default target list to selected;
// otherwise default to all photos in current fursuiter/global scope (perfect for LR direct workflow!).
const effectivePhotos = computed(() => {
  const scopeList = props.store.scopedPhotos.value
  if (targetFilterMode.value === 'selected') {
    return scopeList.filter((p) => p.selected)
  }
  return scopeList
})

const targetFilenames = computed(() =>
  collectTargetFilenames(effectivePhotos.value, {
    scope: exportScope.value,
    includeSidecars: includeSidecars.value,
    extraRawExtensions: extraRawExts.value,
  }),
)

const lightroomFilters = computed(() =>
  buildLightroomFilters(effectivePhotos.value, extraRawExts.value),
)

const deliverySummary = computed(() =>
  buildDeliverySummary(props.store.groups.value, props.store.photos.value),
)

async function copyReturnDm(groupId: string) {
  const row = deliverySummary.value.rows.find((r) => r.group.id === groupId)
  if (!row) return
  const text = buildReturnPhotoDm(
    row.group,
    row.selectedCount || row.photoCount,
    props.store.creditInfo.eventName,
    props.store.creditInfo.photographer,
    isZh.value,
  )
  try {
    await navigator.clipboard.writeText(text)
    copiedKey.value = `dm:${groupId}`
    window.setTimeout(() => {
      if (copiedKey.value === `dm:${groupId}`) copiedKey.value = ''
    }, 2000)
  } catch {
    // ignore clipboard fallback
  }
}

function cycleGroupStatus(groupId: string) {
  const g = props.store.groups.value.find((item) => item.id === groupId)
  if (!g) return
  props.store.updateGroup(groupId, { status: nextFursuiterStatus(g.status) })
}

function downloadDeliveryCsv(picks = false) {
  const csv = picks ? buildPickListCsv(props.store.groups.value, props.store.photos.value) : buildDeliveryTrackerCsv(
    deliverySummary.value.rows,
    props.store.creditInfo.eventName,
  )
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${props.store.creditInfo.eventName || 'FurSelect'}_${picks ? '逐张返图核对' : '返图进度表'}.csv`
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1200)
}

const generatedScript = computed(() => {
  const opts = {
    scope: exportScope.value,
    includeSidecars: includeSidecars.value,
    extraRawExtensions: extraRawExts.value,
    targetFolderName: targetFolderName.value,
    onlySelected: targetFilterMode.value === 'selected',
  }

  if (groupIntoSubfolders.value && props.store.groups.value.length > 0 && props.store.activeGroupId.value === 'all') {
    return scriptOs.value === 'posix'
      ? generateGroupedPosixCopyScript(props.store.photos.value, props.store.groups.value, opts)
      : generateGroupedPowerShellCopyScript(props.store.photos.value, props.store.groups.value, opts)
  }

  return scriptOs.value === 'posix'
    ? generatePosixCopyScript(effectivePhotos.value, opts)
    : generatePowerShellCopyScript(effectivePhotos.value, opts)
})

const browserFilesToExport = computed(() =>
  collectSelectedBrowserFiles(
    effectivePhotos.value,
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

async function copyText(text: string, key: string) {
  await navigator.clipboard.writeText(text)
  copiedKey.value = key
  setTimeout(() => {
    if (copiedKey.value === key) copiedKey.value = ''
  }, 1800)
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1200)
}

function downloadTextFile(content: string, filename: string) {
  downloadBlob(new Blob([content], { type: 'text/plain;charset=utf-8' }), filename)
}

async function handleExportXmpZip() {
  exportError.value = ''
  exportNotice.value = ''
  isExporting.value = true
  try {
    const { blob, count } = await zipLightroomXmpSidecars(
      props.store.scopedPhotos.value,
      props.store.activeGroup.value ? [props.store.activeGroup.value] : props.store.groups.value,
      {
        selectedRating: xmpRating.value,
        selectedLabel: xmpLabel.value,
        includeGroupKeywords: xmpIncludeGroupKeywords.value,
        eventKeyword: props.store.creditInfo.eventName,
        mode: xmpMode.value,
      },
    )
    if (count === 0) {
      exportError.value = t(
        '没有符合条件可导出 .XMP 的照片（请先给照片分组或勾选选中照片）。',
        'No grouped or selected photos to export as XMP.',
      )
      return
    }
    const safeEvent = (props.store.creditInfo.eventName || 'FurSelect').replace(/[\\/:*?"<>|\s]+/g, '_')
    downloadBlob(blob, `${safeEvent}_Lightroom_XMP_${count}张.zip`)
    exportNotice.value = t(
      `已生成 ${count} 个 Lightroom .XMP 侧车文件！解压放到原片目录，在 LR 中全选按「元数据 → 从文件读取元数据」即可看到全部毛毛关键词与星标。`,
      `Exported ${count} Lightroom .XMP sidecar(s)! Unzip beside RAWs and run Metadata -> Read Metadata from Files in LR.`,
    )
  } catch (err) {
    exportError.value = err instanceof Error ? err.message : t('导出未完成', 'Could not export')
  } finally {
    isExporting.value = false
  }
}

async function handleCopyToFolder() {
  exportError.value = ''
  exportNotice.value = ''
  const files = browserFilesToExport.value
  if (files.length === 0) {
    exportError.value = t(
      '当前没有可直接写入的本地文件句柄（请使用 Lightroom 筛选 / XMP / 挑片脚本）。',
      'No local browser file handles available for current scope.',
    )
    return
  }
  isExporting.value = true
  try {
    const res = await copySelectedFilesToLocalDirectory(files, (done, total, filename) => {
      exportProgress.value = `${done}/${total} · ${filename}`
    })
    exportNotice.value = t(
      `成功复制 ${res.copiedCount} 个原片文件到「${res.folderName}」！`,
      `Copied ${res.copiedCount} file(s) to "${res.folderName}"!`,
    )
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return
    exportError.value = err instanceof Error ? err.message : t('导出未完成', 'Could not export')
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
    exportError.value = t('当前无可打包文件', 'No files to pack')
    return
  }
  isExporting.value = true
  try {
    const zipBlob = await zipSelectedOriginals(files, (done, total) => {
      exportProgress.value = `${done}/${total}`
    })
    downloadBlob(zipBlob, `${targetFolderName.value || 'FurSelect'}_${files.length}files.zip`)
    exportNotice.value = t(`已打包下载 ${files.length} 个文件！`, `Downloaded ZIP (${files.length} files)!`)
  } catch (err) {
    exportError.value = err instanceof Error ? err.message : t('导出未完成', 'Could not export')
  } finally {
    isExporting.value = false
    exportProgress.value = ''
  }
}
</script>

<template>
  <div class="space-y-6">
    <!-- Top Fursuiter Scope & Mark Delivered Strip -->
    <div class="rounded-2xl bg-white border border-stone-200 p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
      <div class="flex flex-wrap items-center gap-2">
        <span class="inline-flex items-center gap-1.5 text-xs font-bold text-stone-700 mr-1">
          <Users class="w-4 h-4 text-amber-600" />
          {{ t('按毛毛切换导出与署名：', 'Fursuiter Scope:') }}
        </span>

        <button
          type="button"
          class="px-3 py-1 rounded-full text-xs font-bold border transition cursor-pointer"
          :class="store.activeGroupId.value === 'all' ? 'bg-stone-900 text-white border-stone-900' : 'bg-stone-50 text-stone-700 border-stone-200'"
          @click="store.setActiveGroup('all')"
        >
          {{ t(`全展汇总 (${store.photos.value.length})`, `All (${store.photos.value.length})`) }}
        </button>

        <button
          v-for="g in store.groups.value"
          :key="g.id"
          type="button"
          class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border transition cursor-pointer"
          :class="store.activeGroupId.value === g.id ? 'bg-stone-900 text-white border-stone-900' : 'bg-white text-stone-800 border-stone-200 hover:border-stone-400'"
          @click="store.setActiveGroup(g.id)"
        >
          <span class="w-2 h-2 rounded-full" :style="{ backgroundColor: g.color }" />
          {{ g.name }}
          <span v-if="g.status === 'delivered'">✅</span>
        </button>
      </div>

      <button
        v-if="store.activeGroup.value"
        type="button"
        class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer"
        :class="
          store.activeGroup.value.status === 'delivered'
            ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
            : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
        "
        @click="
          store.setGroupStatus(
            store.activeGroup.value!.id,
            store.activeGroup.value!.status === 'delivered' ? 'editing' : 'delivered',
          )
        "
      >
        <CheckCircle2 class="w-4 h-4" />
        {{
          store.activeGroup.value.status === 'delivered'
            ? t(`「${store.activeGroup.value.name}」已返图`, 'Marked Delivered')
            : t(`标记「${store.activeGroup.value.name}」已返图`, 'Mark Delivered')
        }}
      </button>
    </div>

    <!-- Section 1: Lightroom Classic & Originals Export Hub -->
    <div v-if="store.hasPhotos.value" class="rounded-2xl bg-white border border-stone-200 p-5 shadow-xs space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="text-lg font-bold text-stone-900">
            ⚡ {{ t('Lightroom Classic 联动与原片导出', 'Lightroom Classic Sync & Originals Export') }}
          </h2>
          <p class="text-xs text-stone-500 mt-0.5">
            {{
              t(
                '支持导出 Lightroom .XMP 毛毛关键词/星标侧车、一键复制 LR 图库文件名筛选串，或按毛毛自动分子文件夹挑片脚本。',
                'Export Lightroom .XMP sidecars (fursuiter keywords + stars), copy LR Library filter strings, or run per-fursuiter folder copy scripts.',
              )
            }}
          </p>
        </div>

        <div class="inline-flex rounded-xl bg-stone-100 p-1 text-xs font-bold">
          <button
            type="button"
            class="px-3 py-1 rounded-lg transition cursor-pointer"
            :class="targetFilterMode === 'all-in-scope' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600'"
            @click="targetFilterMode = 'all-in-scope'"
          >
            {{ t(`当前范围全部 (${store.scopedPhotos.value.length})`, `All in Scope (${store.scopedPhotos.value.length})`) }}
          </button>
          <button
            type="button"
            class="px-3 py-1 rounded-lg transition cursor-pointer"
            :class="targetFilterMode === 'selected' ? 'bg-emerald-600 text-white shadow-xs' : 'text-stone-600'"
            @click="targetFilterMode = 'selected'"
          >
            {{ t(`仅已勾选 (${store.scopedSelectedCount.value})`, `Selected Only (${store.scopedSelectedCount.value})`) }}
          </button>
        </div>
      </div>

      <!-- Export Method Tabs -->
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <button
          v-for="tab in [
            { id: 'lightroom', icon: ClipboardCheck, zh: 'Lightroom 筛选 & XMP', en: 'LR Filter & XMP' },
            { id: 'script', icon: Terminal, zh: '按毛毛分文件夹脚本', en: 'Grouped Script' },
            { id: 'folder', icon: FolderOutput, zh: '直拷本地文件夹', en: 'Copy to Folder' },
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

      <!-- Tab 1: Lightroom Filter + .XMP Sidecar Generator -->
      <div v-if="exportTab === 'lightroom'" class="space-y-4">
        <!-- Lightroom .XMP Sidecar Card -->
        <div class="rounded-xl bg-amber-50/70 border border-amber-200 p-4 sm:p-5 space-y-4">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="space-y-1">
              <div class="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-900">
                <FileCode2 class="w-4 h-4 text-amber-600" />
                {{ t('Lightroom Classic .XMP 关键词 + 星标侧车包（零拷贝直接进 LR 分毛毛！）', 'Lightroom .XMP Keywords & Rating Sidecar Pack') }}
              </div>
              <p class="text-xs text-amber-950/80 leading-relaxed max-w-2xl">
                {{
                  t(
                    '下载后把 .xmp 解压到 RAW 原片目录，在 Lightroom 图库中点击「元数据 → 从文件读取元数据」，即可直接按左侧「关键字（毛毛名）」或「5 星」一键筛出每位毛毛开修，完全不占额外硬盘空间！',
                    'Unzip .xmp files beside your RAWs, then run Metadata -> Read Metadata from Files in Lightroom Classic to immediately filter by Fursuiter Keyword and Rating.',
                  )
                }}
              </p>
            </div>

            <button
              type="button"
              :disabled="isExporting"
              class="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-bold shadow-sm transition cursor-pointer shrink-0 disabled:opacity-50"
              @click="handleExportXmpZip"
            >
              <Loader2 v-if="isExporting" class="w-4 h-4 animate-spin" />
              <Download v-else class="w-4 h-4" />
              {{ t('下载 Lightroom .XMP 包', 'Download .XMP ZIP') }}
            </button>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs pt-2 border-t border-amber-200/70">
            <label class="block">
              <span class="block text-amber-900 font-semibold mb-1">{{ t('导出范围', 'XMP Scope') }}</span>
              <select
                v-model="xmpMode"
                class="w-full rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-stone-800"
              >
                <option value="all-grouped">{{ t('全部已分组照片（推荐：全写入毛毛名）', 'All Grouped (Keywords + Stars)') }}</option>
                <option value="selected-only">{{ t('仅已选中精修照片', 'Selected Photos Only') }}</option>
              </select>
            </label>

            <label class="block">
              <span class="block text-amber-900 font-semibold mb-1">
                <Star class="w-3 h-3 inline text-amber-600" /> {{ t('选中照片写入星级', 'Selected Rating') }}
              </span>
              <select
                v-model.number="xmpRating"
                class="w-full rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-stone-800"
              >
                <option :value="5">★★★★★ (5 星)</option>
                <option :value="4">★★★★ (4 星)</option>
                <option :value="3">★★★ (3 星)</option>
                <option :value="0">{{ t('不写星级', 'None') }}</option>
              </select>
            </label>

            <label class="block">
              <span class="block text-amber-900 font-semibold mb-1">{{ t('选中照片色标', 'Color Label') }}</span>
              <select
                v-model="xmpLabel"
                class="w-full rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-stone-800"
              >
                <option value="Green">绿色 (Green)</option>
                <option value="Red">红色 (Red)</option>
                <option value="Yellow">黄色 (Yellow)</option>
                <option value="Blue">蓝色 (Blue)</option>
                <option value="Purple">紫色 (Purple)</option>
                <option value="">{{ t('不写色标', 'None') }}</option>
              </select>
            </label>

            <label class="flex items-center gap-2 pt-5 text-amber-950 font-semibold cursor-pointer">
              <input v-model="xmpIncludeGroupKeywords" type="checkbox" class="rounded accent-amber-600" />
              {{ t('写入毛毛名为 LR 关键词', 'Write Fursuiter Keywords') }}
            </label>
          </div>
        </div>

        <!-- Quick Lightroom Library Text Filter String -->
        <div class="rounded-xl bg-stone-50 border border-stone-200 p-4 space-y-2">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="text-xs font-bold text-stone-800">
              {{
                t(
                  `Lightroom 图库文本筛选串（共 ${effectivePhotos.length} 张 · 粘贴至「文本 → 文件名 → 包含任意字词」）`,
                  `Lightroom Library Filename Filter (${effectivePhotos.length} photos)`,
                )
              }}
            </span>
            <button
              type="button"
              :disabled="effectivePhotos.length === 0"
              class="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-stone-900 text-white text-xs font-semibold cursor-pointer disabled:opacity-40"
              @click="copyText(lightroomFilters.stemsComma, 'lr-stems')"
            >
              <Check v-if="copiedKey === 'lr-stems'" class="w-3.5 h-3.5 text-emerald-400" />
              <Copy v-else class="w-3.5 h-3.5" />
              {{ copiedKey === 'lr-stems' ? t('已复制', 'Copied') : t('一键复制筛选串', 'Copy Filter') }}
            </button>
          </div>
          <pre class="text-xs font-mono bg-white border border-stone-200 rounded-lg p-3 overflow-x-auto text-stone-800 whitespace-pre-wrap">{{ lightroomFilters.stemsComma || t('当前筛选范围内暂无照片', 'No photos in current scope') }}</pre>
        </div>
      </div>

      <!-- Tab 2: Per-Fursuiter Subfolder Copy Script -->
      <div v-else-if="exportTab === 'script'" class="space-y-3">
        <div class="rounded-xl bg-stone-50 border border-stone-200 p-3.5 space-y-2.5 text-xs">
          <div class="flex flex-wrap items-center gap-4">
            <label v-if="store.groups.value.length > 0 && store.activeGroupId.value === 'all'" class="inline-flex items-center gap-1.5 font-bold text-amber-900 cursor-pointer">
              <input v-model="groupIntoSubfolders" type="checkbox" class="rounded accent-amber-600" />
              {{ t('按毛毛分组自动建子文件夹（例：极地白狐/DSC_8012.NEF）', 'Organize into per-fursuiter subfolders') }}
            </label>

            <div class="flex items-center gap-2 font-semibold text-stone-700">
              <span>{{ t('文件：', 'Scope:') }}</span>
              <label class="inline-flex items-center gap-1 cursor-pointer">
                <input v-model="exportScope" type="radio" value="all" class="accent-amber-600" />
                JPG+RAW
              </label>
              <label class="inline-flex items-center gap-1 cursor-pointer">
                <input v-model="exportScope" type="radio" value="raw-only" class="accent-amber-600" />
                {{ t('仅 RAW', 'RAW Only') }}
              </label>
              <label class="inline-flex items-center gap-1 cursor-pointer">
                <input v-model="exportScope" type="radio" value="jpg-only" class="accent-amber-600" />
                {{ t('仅 JPG', 'JPG Only') }}
              </label>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-1.5 pt-2 border-t border-stone-200/70">
            <span class="text-stone-600 mr-1">{{ t('额外匹配同名 RAW 后缀：', 'Extra matching RAW ext:') }}</span>
            <button
              v-for="ext in COMMON_RAW_EXTS"
              :key="ext"
              type="button"
              class="px-2 py-0.5 rounded-md font-mono text-xs font-bold border transition cursor-pointer"
              :class="extraRawExts.includes(ext) ? 'bg-amber-600 border-amber-600 text-white' : 'bg-white border-stone-200 text-stone-600'"
              @click="toggleExtraRawExt(ext)"
            >
              .{{ ext }}
            </button>
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2">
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
            />
            <button
              type="button"
              class="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-stone-900 text-white text-xs font-semibold cursor-pointer"
              @click="copyText(generatedScript, 'script')"
            >
              <Check v-if="copiedKey === 'script'" class="w-3.5 h-3.5 text-emerald-400" />
              <Copy v-else class="w-3.5 h-3.5" />
              {{ copiedKey === 'script' ? t('已复制', 'Copied') : t('复制脚本', 'Copy') }}
            </button>
            <button
              type="button"
              class="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold cursor-pointer"
              @click="downloadTextFile(generatedScript, scriptOs === 'posix' ? 'furselect_pick.sh' : 'furselect_pick.ps1')"
            >
              <Download class="w-3.5 h-3.5" />
              {{ t('下载脚本', 'Download') }}
            </button>
          </div>
        </div>

        <pre class="rounded-xl bg-zinc-950 text-zinc-100 p-4 text-xs font-mono overflow-x-auto max-h-64 overflow-y-auto fur-scroll leading-relaxed">{{ generatedScript }}</pre>
      </div>

      <!-- Tab 3: Direct Folder Copy -->
      <div v-else-if="exportTab === 'folder'" class="rounded-xl bg-stone-50 border border-stone-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div class="space-y-1">
          <p class="text-sm font-bold text-stone-900">
            {{ t('直接拷贝原片到新文件夹（Chrome / Edge 桌面端）', 'Copy Originals Directly to Local Folder') }}
          </p>
          <p class="text-xs text-stone-600">
            {{ t(`当前范围已持有 ${browserFilesToExport.length} 个本地文件句柄，共匹配 ${targetFilenames.length} 个目标文件名。`, `${browserFilesToExport.length} browser file handle(s) ready.`) }}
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
          {{ isExporting ? exportProgress : t(`选择目录并复制 (${browserFilesToExport.length})`, `Pick Folder & Copy (${browserFilesToExport.length})`) }}
        </button>
      </div>

      <!-- Tab 4: ZIP -->
      <div v-else class="rounded-xl bg-stone-50 border border-stone-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p class="text-sm font-bold text-stone-900">{{ t('浏览器打包下载 ZIP', 'Download as ZIP') }}</p>
          <p class="text-xs text-stone-600 mt-0.5">
            {{ t(`适合小批量 JPG 直接交付（当前 ${browserFilesToExport.length} 个文件）。`, `Ideal for small JPG sets (${browserFilesToExport.length} files).`) }}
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
          {{ isExporting ? exportProgress : t(`打包下载 (${browserFilesToExport.length})`, `Download ZIP (${browserFilesToExport.length})`) }}
        </button>
      </div>

      <p v-if="exportNotice" class="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-2.5">
        {{ exportNotice }}
      </p>
      <p v-if="exportError" class="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-lg px-3.5 py-2.5">
        {{ exportError }}
      </p>
    </div>

    <!-- Section 1.5: Per-Fursuiter Delivery Tracker & Instant DM Copy -->
    <div
      v-if="deliverySummary.totalGroups > 0"
      class="rounded-2xl bg-white border border-stone-200 p-5 shadow-xs space-y-4"
    >
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 class="text-sm font-extrabold text-stone-900">
            📋 {{ t('全展返图交付进度看板 & 一键生成单毛私信', 'Delivery Progress Board & 1-Click DM Templates') }}
          </h3>
          <p class="text-xs text-stone-500 mt-0.5">
            {{
              t(
                `已返图 ${deliverySummary.deliveredCount} / ${deliverySummary.totalGroups} 位毛毛（${deliverySummary.progressPct}%）· 点击状态标签可快速切换进度`,
                `Delivered ${deliverySummary.deliveredCount} / ${deliverySummary.totalGroups} fursuiters (${deliverySummary.progressPct}%) · Click status to cycle`,
              )
            }}
          </p>
        </div>
        <button
          type="button"
          class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-xs font-bold text-stone-700 cursor-pointer"
          @click="downloadDeliveryCsv()"
        >
          <Download class="w-3.5 h-3.5" />
          {{ t('导出返图追踪表 (.csv)', 'Export Tracker (.csv)') }}
        </button>
      </div>

      <div class="flex flex-wrap items-center gap-3 text-xs text-stone-700">
        <button type="button" :disabled="!store.selectedCount.value" @click="downloadDeliveryCsv(true)"
          class="rounded-xl bg-emerald-700 px-3 py-3 font-bold text-white cursor-pointer disabled:opacity-40">
          {{ t('下载逐张返图核对单', 'Download delivery checklist') }}
        </button>
        <span>{{ t(`${store.selectedCount.value} 张待修 · ${store.requestedCopies.value} 份按人返图，核对单不含联系方式`, `${store.selectedCount.value} edits · ${store.requestedCopies.value} requests. No contacts in the checklist.`) }}</span>
      </div>
      <div class="h-2 rounded-full bg-stone-100 overflow-hidden">
        <div
          class="h-full rounded-full bg-emerald-500 transition-all duration-300"
          :style="{ width: `${deliverySummary.progressPct}%` }"
        />
      </div>

      <div class="divide-y divide-stone-100 border border-stone-200/80 rounded-xl overflow-hidden">
        <div
          v-for="row in deliverySummary.rows"
          :key="row.group.id"
          class="px-3.5 py-2.5 bg-white hover:bg-stone-50/70 flex flex-wrap items-center justify-between gap-2 text-xs"
        >
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="w-2.5 h-2.5 rounded-full shrink-0" :style="{ backgroundColor: row.group.color }" />
            <div class="min-w-0">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="font-extrabold text-stone-900">{{ row.group.name }}</span>
                <span class="font-mono text-[11px] text-stone-500">{{ t('已选 ', 'Picks ') }}{{ row.selectedCount }}/{{ row.photoCount }}</span>
                <span v-if="row.group.maker" class="text-[11px] text-stone-400">· {{ row.group.maker }}</span>
              </div>
              <p class="text-[11px] text-stone-500 truncate">
                {{ row.contactSummary || t('暂未填写社媒账号（可在第 2 步补充或生成捞毛图）', 'No social handle saved yet') }}
              </p>
            </div>
          </div>

          <div class="flex items-center gap-2 shrink-0">
            <button
              type="button"
              class="px-2.5 py-1 rounded-full text-[11px] font-bold border transition cursor-pointer"
              :class="
                row.group.status === 'delivered'
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                  : row.group.status === 'editing'
                    ? 'bg-sky-50 border-sky-300 text-sky-800'
                    : row.group.status === 'selecting'
                      ? 'bg-amber-50 border-amber-300 text-amber-900'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
              "
              @click="cycleGroupStatus(row.group.id)"
            >
              {{
                row.group.status === 'delivered'
                  ? t('✅ 已返图', '✅ Delivered')
                  : row.group.status === 'editing'
                    ? t('🎨 修图中', '🎨 Editing')
                    : row.group.status === 'selecting'
                      ? t('📩 选片中', '📩 Selecting')
                      : t('🔍 找人中', '🔍 Finding')
              }}
            </button>
            <button
              type="button"
              class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-amber-600 text-white text-[11px] font-bold transition cursor-pointer"
              @click="copyReturnDm(row.group.id)"
            >
              <Check v-if="copiedKey === `dm:${row.group.id}`" class="w-3 h-3" />
              <Copy v-else class="w-3 h-3" />
              {{ copiedKey === `dm:${row.group.id}` ? t('已复制话术', 'Copied!') : t('复制返图私信', 'Copy DM') }}
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Section 2: Delivery Credits Card -->
    <StepCreditCard :store="store" />
  </div>
</template>
