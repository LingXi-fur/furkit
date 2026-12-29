<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import {
  ArrowRight,
  Check,
  Download,
  FolderOpen,
  History,
  ImagePlus,
  Layers,
  Loader2,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  Users,
  Wand2,
  ZoomIn,
} from 'lucide-vue-next'
import {
  collectDroppedEntries,
  fileListToEntries,
  type FurSelectStore,
} from '../composables/useFurSelect'
import { getInclusiveIdRange } from '../core/grouping'
import FieldRoster from './FieldRoster.vue'
import AutoGroupModal from './AutoGroupModal.vue'
import type { FileEntryLike, PhotoItem } from '../types'
import { useLocale } from '../../../i18n'
import { fieldLabel } from '../core/fieldRoster'

const props = defineProps<{
  store: FurSelectStore
}>()

const emit = defineEmits<{
  openLightbox: [photo: PhotoItem]
  goToStep: [step: 1 | 2 | 3 | 4]
}>()

const { t } = useLocale()
const isDragging = ref(false)
const isLoadingDemo = ref(false)
const loadError = ref('')
onBeforeUnmount(props.store.cancelDemoRequest)
const fileInputRef = ref<HTMLInputElement | null>(null)
const folderInputRef = ref<HTMLInputElement | null>(null)
const sessionInputRef = ref<HTMLInputElement | null>(null)

// Batch selection state for rapid Shift+Click fursuiter grouping
const batchPickedIds = ref<Set<string>>(new Set())
const lastClickedId = ref<string | null>(null)
const assignMode = ref<'replace' | 'add'>('replace')
const newGroupName = ref('')
const showAutoGroupModal = ref(false)
const isFindingSimilar = ref(false)
const feedbackNotice = ref('')

const visiblePhotos = computed(() => props.store.scopedPhotos.value)
const batchCount = computed(() => batchPickedIds.value.size)

const groupMap = computed(() => new Map(props.store.groups.value.map((g) => [g.id, g])))

watch(props.store.isDemoMode, () => {
  clearBatchPick()
  newGroupName.value = ''
  feedbackNotice.value = ''
  loadError.value = ''
})

function showNotice(msg: string) {
  feedbackNotice.value = msg
  setTimeout(() => {
    if (feedbackNotice.value === msg) feedbackNotice.value = ''
  }, 3200)
}

async function handleDrop(e: DragEvent) {
  isDragging.value = false
  if (!e.dataTransfer) return
  await importSelection(await collectDroppedEntries(e.dataTransfer))
}

async function importSelection(entries: FileEntryLike[]) {
  loadError.value = ''
  const mode = props.store.hasPhotos.value && !props.store.isDemoMode.value ? 'append' : 'replace'
  if (await props.store.importEntries(entries, mode)) {
    clearBatchPick()
  } else {
    loadError.value = t('没有可导入的照片。请选 JPG、PNG 或支持的 RAW 文件。', 'No supported photos. Choose JPG, PNG or a supported RAW file.')
  }
}

async function handleFileInput(e: Event) {
  const input = e.target as HTMLInputElement
  if (!input.files || input.files.length === 0) return
  const entries = fileListToEntries(input.files)
  input.value = ''
  await importSelection(entries)
}

async function handleLoadDemo() {
  loadError.value = ''
  isLoadingDemo.value = true
  try {
    const result = await props.store.loadDemoPhotos()
    if (result === 'unavailable') {
      loadError.value = t('演示图没能完整下载。联网后可重试，也可以直接导入自己的照片。', 'Demo images unavailable. Retry online or import your own photos.')
    }
  } finally {
    isLoadingDemo.value = false
  }
}

function handleCardClick(photo: PhotoItem, e: MouseEvent) {
  const next = new Set(batchPickedIds.value)
  if (e.shiftKey && lastClickedId.value) {
    const rangeIds = getInclusiveIdRange(visiblePhotos.value, lastClickedId.value, photo.id)
    for (const id of rangeIds) next.add(id)
  } else {
    if (next.has(photo.id)) {
      next.delete(photo.id)
    } else {
      next.add(photo.id)
    }
    lastClickedId.value = photo.id
  }
  batchPickedIds.value = next
}

function pickAllVisible() {
  batchPickedIds.value = new Set(visiblePhotos.value.map((p) => p.id))
}

function clearBatchPick() {
  batchPickedIds.value = new Set()
  lastClickedId.value = null
}

function handleAssignBatchToGroup(groupId: string) {
  const ids = Array.from(batchPickedIds.value)
  if (ids.length === 0) return
  props.store.assignPhotosToGroup(ids, groupId, assignMode.value)
  const g = groupMap.value.get(groupId)
  showNotice(
    t(
      `已将 ${ids.length} 张照片${assignMode.value === 'add' ? '追加合照标签至' : '归入'}「${g?.name ?? ''}」`,
      `Assigned ${ids.length} photo(s) to "${g?.name ?? ''}"`,
    ),
  )
  clearBatchPick()
}

function addFieldTag(id: string) {
  props.store.assignPhotosToGroup([...batchPickedIds.value], id, 'add')
  showNotice(t('已添加短码分组，合照中其他人的标签已保留', 'Tagged without changing existing groups'))
  clearBatchPick()
}

function handleCreateGroupAndAssign() {
  const ids = Array.from(batchPickedIds.value)
  const group = props.store.createGroup({
    name: newGroupName.value.trim() || undefined,
    coverPhotoId: ids[0],
  })
  if (ids.length > 0) {
    props.store.assignPhotosToGroup(ids, group.id, assignMode.value)
    showNotice(t(`已新建毛毛「${group.name}」并归入 ${ids.length} 张照片`, `Created "${group.name}" with ${ids.length} photo(s)`))
    clearBatchPick()
  } else {
    showNotice(t(`已新建毛毛分组「${group.name}」`, `Created group "${group.name}"`))
  }
  newGroupName.value = ''
}

async function handleFindSimilarForPhoto(photo: PhotoItem) {
  isFindingSimilar.value = true
  try {
    const matches = await props.store.findSimilarToPhoto(photo.id, 0.65)
    const next = new Set<string>([photo.id, ...matches.map((m) => m.photoId)])
    batchPickedIds.value = next
    if (props.store.activeGroupId.value !== 'all') {
      props.store.setActiveGroup('all')
    }
    if (matches.length > 0) {
      showNotice(
        t(
          `已跨全展找到 ${matches.length} 张同只毛毛的相似照片（共框选 ${next.size} 张），可直接点上方分组名一键归入！`,
          `Found ${matches.length} visually matching shot(s) of the same fursuiter (${next.size} picked)!`,
        ),
      )
    } else {
      showNotice(
        t(
          '全展暂未找到其他高度相似照片（仅框选了当前这一张），也可以点击「视觉自动按毛毛分组」调低精细度试试。',
          'No other close visual matches found across the shoot.',
        ),
      )
    }
  } finally {
    isFindingSimilar.value = false
  }
}

function handleExportSession() {
  const json = props.store.exportSessionJson()
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  const safeName = (props.store.creditInfo.eventName || 'FurSelect_Session').replace(/[\\/:*?"<>|\s]+/g, '_')
  a.download = `${safeName}.furselect.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

async function handleImportSessionFile(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  loadError.value = ''
  try {
    if (file.size > 24 * 1024 * 1024) throw new Error(t('工程过大，请检查是否选对文件', 'Project too large'))
    const text = await file.text()
    const res = props.store.importSessionJson(text)
    clearBatchPick()
    showNotice(
      t(
        `已导入工程：恢复 ${res.groupCount} 位毛毛分组${res.matchedLivePhotos ? `（已自动关联 ${res.matchedLivePhotos} 张本地照片）` : ''}`,
        `Restored ${res.groupCount} group(s)`,
      ),
    )
  } catch (err) {
    loadError.value = err instanceof Error ? err.message : t('工程文件格式无效', 'Invalid session file')
  }
  input.value = ''
}

function handleRestoreSavedSession() {
  if (!props.store.savedSession.value) return
  loadError.value = ''
  const res = props.store.restoreFromSnapshot(props.store.savedSession.value)
  showNotice(
    t(
      `已恢复上次工程（${props.store.groups.value.length} 位毛毛、${props.store.photos.value.length} 张映射）。重新拖入原文件夹即可自动关联预览图！`,
      `Restored last session (${props.store.groups.value.length} groups, ${res.matchedLivePhotos} live matched).`,
    ),
  )
}
</script>

<template>
  <div class="space-y-5">
    <!-- Hidden File Inputs -->
    <input
      ref="fileInputRef"
      type="file"
      multiple
      accept="image/*,.nef,.nrw,.cr2,.cr3,.crw,.arw,.raf,.dng,.rw2,.orf,.pef,.srw,.xmp"
      class="hidden"
      @change="handleFileInput"
    />
    <input
      ref="folderInputRef"
      type="file"
      webkitdirectory
      directory
      multiple
      class="hidden"
      @change="handleFileInput"
    />
    <input
      ref="sessionInputRef"
      type="file"
      accept=".json"
      class="hidden"
      @change="handleImportSessionFile"
    />

    <!-- Auto-saved Session Recovery Banner (when empty) -->
    <div
      v-if="!store.hasPhotos.value && !store.groups.value.length && store.savedSession.value"
      class="rounded-2xl bg-amber-50/90 border border-amber-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
    >
      <div class="flex items-center gap-2.5 text-xs sm:text-sm text-amber-950">
        <History class="w-4 h-4 text-amber-700 shrink-0" />
        <span>
          {{
            t(
              `检测到上次未完成的选片工程：${store.savedSession.value.eventName || '未命名场次'}（${store.savedSession.value.groups.length} 位毛毛 · ${store.savedSession.value.photos.length} 张照片记录）`,
              `Found previous session: ${store.savedSession.value.groups.length} groups · ${store.savedSession.value.photos.length} photos`,
            )
          }}
        </span>
      </div>
      <button
        type="button"
        class="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition cursor-pointer"
        @click="handleRestoreSavedSession"
      >
        {{ t('恢复上次分组工程', 'Restore Last Session') }}
      </button>
    </div>

    <FieldRoster v-if="!store.isDemoMode.value" :store="store" :batch-count="batchCount" @assign="addFieldTag" />

    <p v-if="loadError" role="alert" class="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">{{ loadError }}</p>

    <!-- Dropzone Card (Full size when empty, compact bar once photos are imported) -->
    <div
      class="relative rounded-2xl border-2 border-dashed transition-all duration-200"
      :class="[
        isDragging
          ? 'border-amber-500 bg-amber-50/80 scale-[1.003]'
          : 'border-stone-300 bg-white hover:border-amber-400/80',
        store.hasPhotos.value ? 'p-4' : 'p-6 sm:p-10 text-center',
      ]"
      @dragover.prevent="isDragging = true"
      @dragleave.prevent="isDragging = false"
      @drop.prevent="handleDrop"
    >
      <!-- Empty Hero Dropzone -->
      <template v-if="!store.hasPhotos.value">
        <div class="mx-auto w-14 h-14 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mb-4 shadow-xs">
          <Loader2 v-if="store.isImporting.value" class="w-7 h-7 animate-spin" />
          <ImagePlus v-else class="w-7 h-7" />
        </div>

        <h2 class="text-xl sm:text-2xl font-bold text-stone-900">
          {{ t('拖入整场兽聚混拍毛片或拍摄文件夹', 'Drop Your Mixed Con Shoot Photos or Folder') }}
        </h2>
        <p class="mt-2 text-sm text-stone-600 max-w-2xl mx-auto leading-relaxed">
          {{
            t(
              '支持几百张混在一起边看边按毛毛分组，自动配对 JPG + RAW（NEF/ARW/CR3/RAF）与纯 RAW 内嵌预览提取；支持无缝联动 Lightroom 筛选与 .XMP 关键词打标。',
              'Group hundreds of mixed fursuit photos by fursuiter, auto-pair JPG + RAW with embedded preview extraction, and sync directly with Lightroom Classic.',
            )
          }}
        </p>

        <div class="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            class="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-sm shadow-sm transition cursor-pointer"
            @click="folderInputRef?.click()"
          >
            <FolderOpen class="w-4 h-4" />
            {{ t('选择拍摄文件夹', 'Select Shoot Folder') }}
          </button>

          <button
            type="button"
            class="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-semibold text-sm shadow-sm transition cursor-pointer"
            @click="fileInputRef?.click()"
          >
            <ImagePlus class="w-4 h-4" />
            {{ t('多选照片文件', 'Choose Photo Files') }}
          </button>

          <button
            type="button"
            v-if="!store.groups.value.length"
            :disabled="isLoadingDemo || store.isImporting.value"
            class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 font-semibold text-sm transition cursor-pointer disabled:opacity-60"
            @click="handleLoadDemo"
          >
            <Loader2 v-if="isLoadingDemo" class="w-4 h-4 animate-spin" />
            <Sparkles v-else class="w-4 h-4 text-amber-600" />
            {{ isLoadingDemo ? t('加载演示中…', 'Loading demo…') : t('加载多毛演示样例', 'Load Multi-Fursuiter Demo') }}
          </button>
          <button v-if="isLoadingDemo" type="button" class="px-3 py-2 text-sm underline cursor-pointer" @click="store.cancelDemoRequest()">
            {{ t('取消加载', 'Cancel') }}
          </button>

          <button
            type="button"
            class="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-700 font-medium text-xs sm:text-sm transition cursor-pointer"
            @click="sessionInputRef?.click()"
          >
            <Upload class="w-4 h-4" />
            {{ t('导入分组工程', 'Import Session') }}
          </button>
        </div>

        <div class="mt-5 inline-flex items-center gap-1.5 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-3 py-1 rounded-full">
          <ShieldCheck class="w-3.5 h-3.5" />
          {{ t('100% 浏览器本地处理，照片绝不上传服务器', '100% browser-local processing — zero uploads') }}
        </div>
      </template>

      <!-- Compact Bar When Loaded -->
      <div v-else class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-2 text-xs">
          <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-bold bg-stone-900 text-white">
            <Layers class="w-3.5 h-3.5" />
            {{ t(`共 ${store.stats.value.totalPhotos} 张`, `${store.stats.value.totalPhotos} Photos`) }}
          </span>
          <span
            v-if="store.stats.value.pairedJpgAndRaw > 0"
            class="px-2.5 py-1 rounded-full font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200"
          >
            {{ t(`JPG+RAW 配对 ${store.stats.value.pairedJpgAndRaw}`, `Paired: ${store.stats.value.pairedJpgAndRaw}`) }}
          </span>
          <span
            v-if="store.stats.value.rawOnly > 0"
            class="px-2.5 py-1 rounded-full font-semibold bg-sky-50 text-sky-800 border border-sky-200"
          >
            {{ t(`纯 RAW 提取 ${store.stats.value.rawOnly}`, `RAW-Only: ${store.stats.value.rawOnly}`) }}
          </span>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-200 bg-stone-50 hover:bg-stone-100 text-xs font-semibold text-stone-700 cursor-pointer"
            @click="folderInputRef?.click()"
          >
            <FolderOpen class="w-3.5 h-3.5" />
            {{ store.isDemoMode.value ? t('导入自己的文件夹', 'Use My Folder') : t('追加文件夹', 'Add Folder') }}
          </button>
          <button
            type="button"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-200 bg-stone-50 hover:bg-stone-100 text-xs font-semibold text-stone-700 cursor-pointer"
            @click="fileInputRef?.click()"
          >
            <ImagePlus class="w-3.5 h-3.5" />
            {{ store.isDemoMode.value ? t('导入自己的照片', 'Use My Photos') : t('追加照片', 'Add Photos') }}
          </button>
          <button
            v-if="!store.isDemoMode.value"
            type="button"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-200 bg-stone-50 hover:bg-stone-100 text-xs font-semibold text-stone-700 cursor-pointer"
            @click="handleExportSession"
          >
            <Download class="w-3.5 h-3.5" />
            {{ t('保存分组工程', 'Save .json') }}
          </button>
          <button
            type="button"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-200 bg-stone-50 hover:bg-stone-100 text-xs font-semibold text-stone-700 cursor-pointer"
            @click="sessionInputRef?.click()"
          >
            <Upload class="w-3.5 h-3.5" />
            {{ t('导入工程', 'Load .json') }}
          </button>
          <button
            type="button"
            class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-stone-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
            v-if="!store.isDemoMode.value"
            :title="t('清空当前工作区，仍可恢复上次自动保存的分组工程', 'Clear the workspace. The last autosave remains available.')"
            @click="clearBatchPick(); store.clearAll(); loadError = ''"
          >
            <Trash2 class="w-3.5 h-3.5" />
            {{ t('清空', 'Clear') }}
          </button>
        </div>
      </div>
    </div>

    <!-- RAW extraction progress -->
    <div
      v-if="store.rawExtractProgress.total > 0 && store.rawExtractProgress.done < store.rawExtractProgress.total"
      class="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 flex items-center justify-between gap-4 text-sm text-amber-900"
    >
      <span class="flex items-center gap-2">
        <Loader2 class="w-4 h-4 animate-spin text-amber-600" />
        {{ t('正在本地提取纯 RAW 内嵌预览图...', 'Extracting embedded RAW previews...') }}
      </span>
      <span class="font-mono text-xs font-bold">{{ store.rawExtractProgress.done }} / {{ store.rawExtractProgress.total }}</span>
    </div>

    <template v-if="store.hasPhotos.value">
      <!-- Fursuiter Grouping Workbench Bar -->
      <div class="rounded-2xl bg-white border border-stone-200 p-4 sm:p-5 shadow-xs space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-2">
            <Users class="w-4 h-4 text-amber-600" />
            <h3 class="font-bold text-stone-900 text-sm sm:text-base">
              {{ t('按毛毛分组（支持点击 + Shift 连选批量归组，或大图按 1-9 键）', 'Fursuiter Groups (Click + Shift-Click range, or Keys 1–9 in lightbox)') }}
            </h3>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <!-- Prominent Visual Auto-Group by Fursuiter CTA -->
            <button
              type="button"
              class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer"
              @click="showAutoGroupModal = true"
            >
              <Wand2 class="w-4 h-4" />
              {{ t('✨ 按不同毛毛自动视觉分组', '✨ Auto-Group by Fursuit') }}
            </button>

            <button
              type="button"
              class="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs sm:text-sm font-semibold shadow-xs transition cursor-pointer"
              @click="emit('goToStep', 2)"
            >
              {{ t('下一步：捞毛找账号', 'Next: Find & Track') }}
              <ArrowRight class="w-4 h-4" />
            </button>
          </div>
        </div>

        <!-- Group Filter Pills -->
        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            class="px-3 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer"
            :class="
              store.activeGroupId.value === 'all'
                ? 'bg-stone-900 text-white border-stone-900'
                : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
            "
            @click="store.setActiveGroup('all')"
          >
            {{ t(`全部 (${store.photos.value.length})`, `All (${store.photos.value.length})`) }}
          </button>

          <button
            type="button"
            class="px-3 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer"
            :class="
              store.activeGroupId.value === 'ungrouped'
                ? 'bg-stone-900 text-white border-stone-900'
                : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
            "
            @click="store.setActiveGroup('ungrouped')"
          >
            {{ t(`未分组 (${store.ungroupedCount.value})`, `Ungrouped (${store.ungroupedCount.value})`) }}
          </button>

          <button
            v-if="store.multiGroupCount.value > 0"
            type="button"
            class="px-3 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer"
            :class="
              store.activeGroupId.value === 'multi'
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100'
            "
            @click="store.setActiveGroup('multi')"
          >
            👥 {{ t(`多毛合照 (${store.multiGroupCount.value})`, `Duo/Group (${store.multiGroupCount.value})`) }}
          </button>

          <button
            v-for="g in store.groups.value"
            :key="g.id"
            type="button"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer"
            :class="
              store.activeGroupId.value === g.id
                ? 'bg-stone-900 text-white border-stone-900 shadow-xs'
                : 'bg-white text-stone-800 border-stone-200 hover:border-stone-400'
            "
            @click="store.setActiveGroup(g.id)"
          >
            <span class="w-2.5 h-2.5 rounded-full shrink-0" :style="{ backgroundColor: g.color }" />
            <span>{{ fieldLabel(g) }}</span>
            <span class="opacity-70 font-mono">({{ store.groupPhotoCounts.value[g.id] ?? 0 }})</span>
            <span v-if="g.status === 'finding'" title="待捞毛">🔍</span>
            <span v-else-if="g.status === 'delivered'" title="已返图">✅</span>
          </button>

          <!-- Inline quick add group -->
          <div class="inline-flex items-center gap-1">
            <input
              v-model="newGroupName"
              type="text"
              :placeholder="t('输入毛毛名...', 'New fursuiter...')"
              class="w-32 sm:w-36 rounded-full border border-stone-300 bg-stone-50 px-3 py-1 text-xs focus:border-amber-500 focus:bg-white focus:outline-none"
              @keyup.enter="handleCreateGroupAndAssign"
            />
            <button
              type="button"
              class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-bold transition cursor-pointer"
              @click="handleCreateGroupAndAssign"
            >
              <Plus class="w-3.5 h-3.5" />
              {{ batchCount > 0 ? t(`新建并归入(${batchCount})`, `New + Assign(${batchCount})`) : t('新建分组', 'Add') }}
            </button>
          </div>
        </div>

        <!-- Batch Assignment Action Strip (appears when >= 1 photos are box-picked) -->
        <div
          v-if="batchCount > 0"
          class="rounded-xl bg-amber-50 border border-amber-300 p-3 flex flex-wrap items-center gap-2 text-xs"
        >
          <span class="inline-flex items-center gap-1 font-extrabold text-amber-950">
            <Tag class="w-3.5 h-3.5 text-amber-700" />
            {{ t(`已框选 ${batchCount} 张 → 归入：`, `${batchCount} picked → Assign to:`) }}
          </span>

          <div class="inline-flex rounded-lg bg-white border border-amber-200 p-0.5 text-[11px] font-semibold">
            <button
              type="button"
              class="px-2 py-0.5 rounded-md cursor-pointer"
              :class="assignMode === 'replace' ? 'bg-amber-600 text-white' : 'text-stone-600'"
              @click="assignMode = 'replace'"
            >
              {{ t('单毛归属', 'Single') }}
            </button>
            <button
              type="button"
              class="px-2 py-0.5 rounded-md cursor-pointer"
              :class="assignMode === 'add' ? 'bg-amber-600 text-white' : 'text-stone-600'"
              @click="assignMode = 'add'"
            >
              {{ t('叠加合照', '+ Duo Tag') }}
            </button>
          </div>

          <button
            v-for="g in store.groups.value"
            :key="g.id"
            type="button"
            class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-stone-200 hover:border-amber-500 text-stone-800 font-semibold transition cursor-pointer"
            @click="handleAssignBatchToGroup(g.id)"
          >
            <span class="w-2 h-2 rounded-full" :style="{ backgroundColor: g.color }" />
            <span v-if="g.fieldCode && g.fieldCode !== g.name" class="font-mono text-emerald-800">{{ g.fieldCode }}</span>
            {{ g.name }}
          </button>

          <button
            type="button"
            class="px-2.5 py-1 rounded-lg bg-white border border-stone-200 hover:border-rose-400 text-rose-700 font-semibold cursor-pointer"
            @click="
              () => {
                store.clearPhotoGroups(Array.from(batchPickedIds))
                clearBatchPick()
              }
            "
          >
            {{ t('移出分组', 'Ungroup') }}
          </button>

          <button
            type="button"
            class="ml-auto text-stone-500 hover:text-stone-800 font-medium cursor-pointer"
            @click="clearBatchPick"
          >
            {{ t('取消框选', 'Cancel') }}
          </button>
        </div>

        <!-- Compact Sort + Batch Hint Row -->
        <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-100 text-xs text-stone-500">
          <div class="flex flex-wrap items-center gap-3">
            <label class="inline-flex items-center gap-1.5">
              <span>{{ t('排序：', 'Sort:') }}</span>
              <select
                v-model="store.sortMode.value"
                class="rounded-md border border-stone-200 bg-stone-50 px-2 py-1 text-xs text-stone-800"
                @change="store.applySortAndNumbering()"
              >
                <option value="name-asc">{{ t('文件名自然升序', 'Filename Asc') }}</option>
                <option value="time-asc">{{ t('拍摄时间升序（方便按毛连选）', 'Time Asc (Best for Grouping)') }}</option>
                <option value="time-desc">{{ t('拍摄时间降序', 'Time Desc') }}</option>
                <option value="name-desc">{{ t('文件名降序', 'Filename Desc') }}</option>
              </select>
            </label>

            <button
              type="button"
              class="text-amber-700 hover:underline font-semibold cursor-pointer"
              @click="pickAllVisible"
            >
              {{ t('框选当前视图全部', 'Pick All Visible') }}
            </button>
          </div>

          <span v-if="feedbackNotice" class="text-emerald-700 font-semibold">
            ✓ {{ feedbackNotice }}
          </span>
          <span v-else>
            {{ t('提示：点第一张再按住 Shift 点最后一张，可秒选整段连拍归入同一只毛毛', 'Tip: Click first shot, then Shift+Click last shot to group a whole burst in 2 clicks') }}
          </span>
        </div>
      </div>

      <!-- Photo Grid -->
      <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
        <div
          v-for="photo in visiblePhotos"
          :key="photo.id"
          class="group relative rounded-xl overflow-hidden bg-zinc-900 border-2 transition cursor-pointer select-none"
          :class="
            batchPickedIds.has(photo.id)
              ? 'border-amber-500 ring-2 ring-amber-500/30 scale-[0.99]'
              : 'border-stone-200/90 hover:border-stone-400'
          "
          @click="(e) => handleCardClick(photo, e)"
        >
          <div class="aspect-[4/3] w-full flex items-center justify-center bg-zinc-900 relative overflow-hidden">
            <img
              v-if="photo.previewUrl || photo.demoUrl"
              :src="photo.previewUrl || photo.demoUrl"
              :alt="photo.stem"
              loading="lazy"
              class="w-full h-full object-contain"
            />
            <div v-else-if="photo.previewStatus === 'loading'" class="text-zinc-400 flex flex-col items-center gap-1">
              <Loader2 class="w-5 h-5 animate-spin" />
              <span class="text-[11px]">{{ t('提取 RAW...', 'Extracting...') }}</span>
            </div>
            <div v-else class="px-2 text-center text-[11px] text-zinc-400">
              {{ photo.previewError || t('已恢复文件名记录', 'Metadata restored') }}
            </div>

            <!-- Number Badge -->
            <span
              class="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-zinc-950/80 text-white font-mono font-extrabold text-xs shadow"
            >
              {{ photo.code }}
            </span>

            <!-- Batch Pick Checkbox -->
            <span
              class="absolute top-2 right-2 w-6 h-6 rounded-full flex items-center justify-center border transition"
              :class="
                batchPickedIds.has(photo.id)
                  ? 'bg-amber-500 border-amber-400 text-zinc-950 shadow'
                  : 'bg-zinc-950/55 border-white/60 text-transparent group-hover:border-white'
              "
            >
              <Check class="w-3.5 h-3.5" />
            </span>

            <!-- Find Similar Fursuit Button -->
            <button
              type="button"
              :disabled="isFindingSimilar"
              class="absolute bottom-2 left-2 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/95 hover:bg-amber-400 text-zinc-950 text-[10px] font-extrabold opacity-0 group-hover:opacity-100 transition cursor-pointer shadow"
              :title="t('在全展照片中找出同一只毛毛的所有照片', 'Find all shots of this same fursuiter')"
              @click.stop="handleFindSimilarForPhoto(photo)"
            >
              <Loader2 v-if="isFindingSimilar" class="w-3 h-3 animate-spin" />
              <Search v-else class="w-3 h-3" />
              {{ t('找同只毛', 'Similar') }}
            </button>

            <!-- Zoom Button -->
            <button
              type="button"
              class="absolute bottom-2 right-2 p-1.5 rounded-lg bg-zinc-950/80 text-white opacity-0 group-hover:opacity-100 transition cursor-pointer"
              :title="t('全屏大图 / 1-9键快速归组', 'Open Lightbox (1-9 keys to group)')"
              @click.stop="emit('openLightbox', photo)"
            >
              <ZoomIn class="w-3.5 h-3.5" />
            </button>
          </div>

          <!-- Footer: Filename + Group Tags -->
          <div class="p-2 bg-white space-y-1.5">
            <div class="flex items-center justify-between gap-1">
              <span class="text-[11px] font-mono text-stone-700 truncate" :title="photo.stem">
                {{ photo.stem }}
              </span>
              <span
                v-if="photo.rawFormats.length"
                class="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-100 text-amber-800 shrink-0"
              >
                {{ photo.rawFormats[0] }}
              </span>
            </div>

            <div class="flex flex-wrap gap-1 min-h-[18px]">
              <template v-if="photo.groupIds.length > 0">
                <span
                  v-for="gid in photo.groupIds"
                  :key="gid"
                  class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold text-white max-w-full truncate"
                  :style="{ backgroundColor: groupMap.get(gid)?.color || '#57534e' }"
                >
                  {{ groupMap.get(gid)?.name || '分组' }}
                </span>
              </template>
              <span v-else class="text-[10px] text-stone-400">
                {{ t('未分组', 'Ungrouped') }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </template>

    <!-- Visual Auto-Group by Fursuit Modal -->
    <AutoGroupModal
      :open="showAutoGroupModal"
      :store="store"
      @close="showAutoGroupModal = false"
      @applied="
        (count) =>
          showNotice(
            t(
              `视觉自动分组完成！已识别生成 ${count} 位毛毛分组，可直接进入第 2 步一键生成捞毛拼图。`,
              `Auto-grouped into ${count} fursuiter group(s)!`,
            ),
          )
      "
    />
  </div>
</template>
