<script setup lang="ts">
import { ref } from 'vue'
import {
  ArrowRight,
  FolderOpen,
  ImagePlus,
  Layers,
  Loader2,
  ShieldCheck,
  Sparkles,
  Trash2,
  ZoomIn,
} from 'lucide-vue-next'
import {
  collectDroppedEntries,
  fileListToEntries,
  type FurSelectStore,
} from '../composables/useFurSelect'
import type { PhotoItem } from '../types'
import { useLocale } from '../../../i18n'

const props = defineProps<{
  store: FurSelectStore
}>()

const emit = defineEmits<{
  openLightbox: [photo: PhotoItem]
  nextStep: []
}>()

const { t } = useLocale()
const isDragging = ref(false)
const isLoadingDemo = ref(false)
const fileInputRef = ref<HTMLInputElement | null>(null)
const folderInputRef = ref<HTMLInputElement | null>(null)

async function handleDrop(e: DragEvent) {
  isDragging.value = false
  if (!e.dataTransfer) return
  const entries = await collectDroppedEntries(e.dataTransfer)
  if (entries.length > 0) {
    const mode = props.store.hasPhotos.value && !props.store.isDemoMode.value ? 'append' : 'replace'
    await props.store.importEntries(entries, mode)
  }
}

async function handleFileInput(e: Event) {
  const input = e.target as HTMLInputElement
  if (!input.files || input.files.length === 0) return
  const entries = fileListToEntries(input.files)
  const mode = props.store.hasPhotos.value && !props.store.isDemoMode.value ? 'append' : 'replace'
  await props.store.importEntries(entries, mode)
  input.value = ''
}

async function handleLoadDemo() {
  isLoadingDemo.value = true
  try {
    await props.store.loadDemoPhotos()
  } finally {
    isLoadingDemo.value = false
  }
}
</script>

<template>
  <div class="space-y-6">
    <!-- Dropzone Card -->
    <div
      class="relative rounded-2xl border-2 border-dashed transition-all duration-200 p-6 sm:p-10 text-center"
      :class="
        isDragging
          ? 'border-amber-500 bg-amber-50/80 scale-[1.005]'
          : 'border-stone-300 bg-white hover:border-amber-400/80'
      "
      @dragover.prevent="isDragging = true"
      @dragleave.prevent="isDragging = false"
      @drop.prevent="handleDrop"
    >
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

      <div class="mx-auto w-14 h-14 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mb-4 shadow-xs">
        <Loader2 v-if="store.isImporting.value" class="w-7 h-7 animate-spin" />
        <ImagePlus v-else class="w-7 h-7" />
      </div>

      <h2 class="text-xl sm:text-2xl font-bold text-stone-900">
        {{
          store.hasPhotos.value
            ? t('继续拖入照片或文件夹以追加配对', 'Drop More Photos or Folders to Append & Pair')
            : t('拖入毛片或整个拍摄文件夹开始选片', 'Drop Fursuit Photos or Shoot Folders to Begin')
        }}
      </h2>
      <p class="mt-2 text-sm text-stone-600 max-w-2xl mx-auto leading-relaxed">
        {{
          t(
            '支持 JPG / PNG / WEBP 以及主流相机 RAW（NEF / ARW / CR2 / CR3 / RAF / DNG / RW2 / ORF）与 XMP。支持 JPG/ 与 RAW/ 分目录自动同名配对，纯 RAW 也可自动提取内嵌预览图。',
            'Supports JPG / PNG / WEBP plus camera RAWs (NEF, ARW, CR2, CR3, RAF, DNG, RW2, ORF) and XMP sidecars. Auto-pairs JPG+RAW even across separate folders and extracts embedded RAW previews locally.',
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
          :disabled="isLoadingDemo"
          class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 font-semibold text-sm transition cursor-pointer disabled:opacity-60"
          @click="handleLoadDemo"
        >
          <Loader2 v-if="isLoadingDemo" class="w-4 h-4 animate-spin" />
          <Sparkles v-else class="w-4 h-4 text-amber-600" />
          {{ t('加载演示毛片体验', 'Load Demo Fursuit Set') }}
        </button>
      </div>

      <div class="mt-5 inline-flex items-center gap-1.5 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-3 py-1 rounded-full">
        <ShieldCheck class="w-3.5 h-3.5" />
        {{ t('100% 浏览器本地读取与处理，照片绝不上传任何服务器', '100% browser-local processing — your photos never leave your device') }}
      </div>
    </div>

    <!-- RAW extraction progress banner -->
    <div
      v-if="store.rawExtractProgress.total > 0 && store.rawExtractProgress.done < store.rawExtractProgress.total"
      class="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 flex items-center justify-between gap-4"
    >
      <div class="flex items-center gap-2.5 text-sm text-amber-900">
        <Loader2 class="w-4 h-4 animate-spin text-amber-600" />
        <span>
          {{ t('正在本地提取纯 RAW 文件的内嵌 JPEG 预览图...', 'Extracting embedded JPEG previews from RAW files locally...') }}
        </span>
      </div>
      <span class="font-mono text-xs font-semibold text-amber-800">
        {{ store.rawExtractProgress.done }} / {{ store.rawExtractProgress.total }}
      </span>
    </div>

    <!-- Imported Photos Summary + Controls -->
    <template v-if="store.hasPhotos.value">
      <div class="rounded-2xl bg-white border border-stone-200 p-4 sm:p-5 shadow-xs space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex flex-wrap items-center gap-2">
            <span
              v-if="store.isDemoMode.value"
              class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900"
            >
              <Sparkles class="w-3.5 h-3.5" />
              {{ t('演示样例（模拟 JPG + NEF 配对）', 'Demo Set (Simulated JPG + NEF)') }}
            </span>

            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-stone-900 text-white">
              <Layers class="w-3.5 h-3.5" />
              {{ t(`共 ${store.stats.value.totalPhotos} 张成片`, `${store.stats.value.totalPhotos} Photos`) }}
            </span>

            <span
              v-if="store.stats.value.pairedJpgAndRaw > 0"
              class="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200"
            >
              {{ t(`JPG+RAW 已配对 ${store.stats.value.pairedJpgAndRaw}`, `JPG+RAW Paired: ${store.stats.value.pairedJpgAndRaw}`) }}
            </span>

            <span
              v-if="store.stats.value.jpgOnly > 0"
              class="px-2.5 py-1 rounded-full text-xs font-medium bg-stone-100 text-stone-700"
            >
              {{ t(`仅 JPG ${store.stats.value.jpgOnly}`, `JPG Only: ${store.stats.value.jpgOnly}`) }}
            </span>

            <span
              v-if="store.stats.value.rawOnly > 0"
              class="px-2.5 py-1 rounded-full text-xs font-semibold bg-sky-50 text-sky-800 border border-sky-200"
            >
              {{ t(`纯 RAW 提取 ${store.stats.value.rawOnly}`, `RAW-Only Extracted: ${store.stats.value.rawOnly}`) }}
            </span>

            <span
              v-if="store.stats.value.pairedAcrossFolders > 0"
              class="px-2.5 py-1 rounded-full text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200"
            >
              {{ t(`跨文件夹配对 ${store.stats.value.pairedAcrossFolders}`, `Cross-folder Paired: ${store.stats.value.pairedAcrossFolders}`) }}
            </span>

            <span
              v-if="store.stats.value.ignoredFiles > 0"
              class="px-2.5 py-1 rounded-full text-xs text-stone-500 bg-stone-50"
            >
              {{ t(`已忽略非图片/隐藏文件 ${store.stats.value.ignoredFiles}`, `Ignored: ${store.stats.value.ignoredFiles}`) }}
            </span>
          </div>

          <div class="flex items-center gap-2">
            <button
              type="button"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-stone-600 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
              @click="store.clearAll()"
            >
              <Trash2 class="w-3.5 h-3.5" />
              {{ t('清空重选', 'Clear') }}
            </button>

            <button
              type="button"
              class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold shadow-sm transition cursor-pointer"
              @click="emit('nextStep')"
            >
              {{ t('下一步：生成选片图', 'Next: Contact Sheets') }}
              <ArrowRight class="w-4 h-4" />
            </button>
          </div>
        </div>

        <!-- Sort & Numbering Controls -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-stone-100">
          <label class="block">
            <span class="block text-xs font-medium text-stone-500 mb-1">{{ t('排序方式', 'Sort Order') }}</span>
            <select
              v-model="store.sortMode.value"
              class="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5 text-sm text-stone-800 focus:border-amber-500 focus:bg-white focus:outline-none"
              @change="store.applySortAndNumbering()"
            >
              <option value="name-asc">{{ t('文件名自然升序（推荐）', 'Filename Natural Asc') }}</option>
              <option value="name-desc">{{ t('文件名自然降序', 'Filename Natural Desc') }}</option>
              <option value="time-asc">{{ t('拍摄/修改时间升序', 'Timestamp Asc') }}</option>
              <option value="time-desc">{{ t('拍摄/修改时间降序', 'Timestamp Desc') }}</option>
            </select>
          </label>

          <label class="block">
            <span class="block text-xs font-medium text-stone-500 mb-1">{{ t('编号前缀（可选，如 A）', 'Code Prefix (Optional)') }}</span>
            <input
              v-model="store.numbering.prefix"
              type="text"
              maxlength="4"
              :placeholder="t('留空则为 01, 02...', 'Empty = 01, 02...')"
              class="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5 text-sm text-stone-800 focus:border-amber-500 focus:bg-white focus:outline-none"
              @input="store.applySortAndNumbering()"
            />
          </label>

          <label class="block">
            <span class="block text-xs font-medium text-stone-500 mb-1">{{ t('编号补零位数', 'Zero Padding Digits') }}</span>
            <select
              v-model.number="store.numbering.minDigits"
              class="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5 text-sm text-stone-800 focus:border-amber-500 focus:bg-white focus:outline-none"
              @change="store.applySortAndNumbering()"
            >
              <option :value="1">{{ t('不补零 (1, 2, 10)', '1 digit (1, 2)') }}</option>
              <option :value="2">{{ t('2位补零 (01, 02)', '2 digits (01, 02)') }}</option>
              <option :value="3">{{ t('3位补零 (001, 002)', '3 digits (001, 002)') }}</option>
              <option :value="4">{{ t('4位补零 (0001)', '4 digits (0001)') }}</option>
            </select>
          </label>

          <label class="block">
            <span class="block text-xs font-medium text-stone-500 mb-1">{{ t('起始编号', 'Start Index') }}</span>
            <input
              v-model.number="store.numbering.startAt"
              type="number"
              min="1"
              max="9999"
              class="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5 text-sm text-stone-800 focus:border-amber-500 focus:bg-white focus:outline-none"
              @change="store.applySortAndNumbering()"
            />
          </label>
        </div>
      </div>

      <!-- Thumbnail Contact Grid -->
      <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
        <div
          v-for="photo in store.photos.value"
          :key="photo.id"
          class="group relative rounded-xl overflow-hidden bg-zinc-900 border border-stone-200/80 shadow-xs hover:shadow-md transition"
        >
          <div
            class="aspect-[4/3] w-full flex items-center justify-center bg-zinc-900 relative overflow-hidden cursor-pointer"
            @click="emit('openLightbox', photo)"
          >
            <img
              v-if="photo.previewUrl || photo.demoUrl"
              :src="photo.previewUrl || photo.demoUrl"
              :alt="photo.stem"
              loading="lazy"
              class="w-full h-full object-contain group-hover:scale-[1.03] transition duration-200"
            />
            <div v-else-if="photo.previewStatus === 'loading'" class="text-zinc-400 flex flex-col items-center gap-1">
              <Loader2 class="w-5 h-5 animate-spin" />
              <span class="text-[11px]">{{ t('提取 RAW...', 'Extracting...') }}</span>
            </div>
            <div v-else class="px-2 text-center text-[11px] text-zinc-400">
              {{ photo.previewError || t('无内嵌预览', 'No preview') }}
            </div>

            <!-- Number Badge -->
            <span
              class="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-amber-500 text-zinc-950 font-mono font-extrabold text-xs shadow"
            >
              {{ photo.code }}
            </span>

            <!-- Zoom hover icon -->
            <span
              class="absolute bottom-2 right-2 p-1.5 rounded-lg bg-zinc-950/75 text-white opacity-0 group-hover:opacity-100 transition"
            >
              <ZoomIn class="w-3.5 h-3.5" />
            </span>
          </div>

          <div class="px-2.5 py-2 bg-white flex items-center justify-between gap-1.5">
            <span class="text-xs font-mono text-stone-700 truncate" :title="photo.stem">
              {{ photo.stem }}
            </span>
            <div class="flex items-center gap-1 shrink-0">
              <span
                v-if="photo.jpgName"
                class="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-stone-100 text-stone-600"
              >
                JPG
              </span>
              <span
                v-for="fmt in photo.rawFormats"
                :key="fmt"
                class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800"
              >
                {{ fmt }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>
