<script setup lang="ts">
import {
  Camera,
  Download,
  Frame,
  ImagePlus,
  Loader2,
  Package,
  Shield,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-vue-next'
import { computed, onUnmounted, reactive, ref, watch } from 'vue'
import { useLocale } from '../../i18n'
import { readExifMetaFromFile, type ParsedExifMeta } from '../furselect/core/exifReader'
import {
  buildSafeExportFilename,
  DEFAULT_FURFRAME_OPTIONS,
  formatCameraHeader,
  formatExifSummary,
  type FrameStyle,
  type FurFrameOptions,
  type LogoPosition,
  type ProtectionStrength,
  type WatermarkMode,
} from './core/frameLogic'
import {
  canvasToBlob,
  exportFramedBatchZip,
  renderFramedPhoto,
  type FurFramePhotoItem,
} from './core/frameRenderer'

const { t, isZh } = useLocale()

const photos = ref<FurFramePhotoItem[]>([])
const activeId = ref<string | null>(null)
const isDragging = ref(false)
const isExporting = ref(false)
const exportProgress = ref('')
const previewDataUrl = ref<string | null>(null)
const previewDims = ref<{ w: number; h: number } | null>(null)
const previewError = ref<string | null>(null)
const fileInputRef = ref<HTMLInputElement | null>(null)
const logoInputRef = ref<HTMLInputElement | null>(null)

const FURFRAME_PREFS_KEY = 'furkit:furframe:prefs:v1'

function loadSavedFrameOptions(): FurFrameOptions {
  const base: FurFrameOptions = {
    ...DEFAULT_FURFRAME_OPTIONS,
    credits: { ...DEFAULT_FURFRAME_OPTIONS.credits },
  }
  if (typeof window === 'undefined') return base
  try {
    const raw = window.localStorage.getItem(FURFRAME_PREFS_KEY)
    if (!raw) return base
    const parsed = JSON.parse(raw) as Partial<FurFrameOptions>
    return {
      ...base,
      ...parsed,
      credits: { ...base.credits, ...(parsed.credits || {}) },
    }
  } catch {
    return base
  }
}

const options = reactive<FurFrameOptions>(loadSavedFrameOptions())

watch(
  options,
  (val) => {
    if (typeof window === 'undefined') return
    try {
      const toSave: FurFrameOptions = {
        ...val,
        // Avoid blowing up localStorage if user uploads an oversized logo (>450KB data URL)
        logoDataUrl: val.logoDataUrl && val.logoDataUrl.length <= 450_000 ? val.logoDataUrl : '',
      }
      window.localStorage.setItem(FURFRAME_PREFS_KEY, JSON.stringify(toSave))
    } catch {
      // Ignore quota exceeded
    }
  },
  { deep: true },
)

const logoPositions: Array<{ id: LogoPosition; zh: string; en: string }> = [
  { id: 'bottom-right', zh: '右下', en: 'BR' },
  { id: 'bottom-left', zh: '左下', en: 'BL' },
  { id: 'top-right', zh: '右上', en: 'TR' },
  { id: 'top-left', zh: '左上', en: 'TL' },
  { id: 'center', zh: '居中', en: 'Center' },
]

function handleLogoUpload(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || !file.type.startsWith('image/')) return
  const reader = new FileReader()
  reader.onload = () => {
    if (typeof reader.result === 'string') {
      options.logoDataUrl = reader.result
    }
  }
  reader.readAsDataURL(file)
}

const activePhoto = computed(
  () => photos.value.find((p) => p.id === activeId.value) ?? photos.value[0] ?? null,
)

const detectedExifSummary = computed(() => {
  if (!activePhoto.value) return ''
  const cam = formatCameraHeader(activePhoto.value.exif)
  const exp = formatExifSummary(activePhoto.value.exif)
  return [cam, exp].filter(Boolean).join(' · ')
})

const frameStyleCards: Array<{ id: FrameStyle; zh: string; en: string; descZh: string; descEn: string }> = [
  { id: 'gallery-white', zh: '徕卡画廊白边', en: 'Leica White', descZh: '经典白框 + 红点 EXIF', descEn: 'Classic white gallery frame' },
  { id: 'darkroom-black', zh: '暗房影展黑边', en: 'Darkroom', descZh: '深黑影展风 + 琥珀点缀', descEn: 'Dark exhibition frame' },
  { id: 'polaroid', zh: '暖纸拍立得', en: 'Polaroid', descZh: '复古暖白纸 + 居中配文', descEn: 'Warm paper polaroid' },
  { id: 'minimal-bar', zh: '极简底部署名条', en: 'Footer Bar', descZh: '不裁画幅，底部附署名', descEn: 'Bottom credit strip only' },
  { id: 'none', zh: '无框纯保护', en: 'Frameless', descZh: '设图/稿件防盗与脱敏', descEn: 'Watermark & scrub only' },
]

const watermarkModes: Array<{ id: WatermarkMode; zh: string; en: string }> = [
  { id: 'none', zh: '关闭水印', en: 'Off' },
  { id: 'corner-badge', zh: '右下角署名标', en: 'Corner Pill' },
  { id: 'tiled-diagonal', zh: '全图斜向防盗平铺', en: 'Diagonal Anti-Steal' },
  { id: 'center-ribbon', zh: '居中横幅保护带', en: 'Center Ribbon' },
]

const protectionLevels: Array<{ level: ProtectionStrength; zh: string; en: string }> = [
  { level: 0, zh: '关闭', en: 'Off' },
  { level: 1, zh: '轻度 (±3)', en: 'Light' },
  { level: 2, zh: '标准 (±6)', en: 'Standard' },
  { level: 3, zh: '强力 (±10)', en: 'Strong' },
]

function applyPreset(preset: 'leica' | 'darkroom' | 'polaroid' | 'oc-shield') {
  if (preset === 'leica') {
    options.style = 'gallery-white'
    options.showExif = true
    options.showAccentDot = true
    options.watermarkMode = 'corner-badge'
    options.watermarkText = isZh.value ? 'FurKit · 仅限返图展示 禁止商用' : 'FurKit · Credit Required'
    options.watermarkOpacity = 0.22
    options.protectionStrength = 0
  } else if (preset === 'darkroom') {
    options.style = 'darkroom-black'
    options.showExif = true
    options.showAccentDot = true
    options.watermarkMode = 'none'
    options.protectionStrength = 0
  } else if (preset === 'polaroid') {
    options.style = 'polaroid'
    options.showExif = true
    options.watermarkMode = 'none'
    options.protectionStrength = 0
  } else {
    options.style = 'none'
    options.showExif = false
    options.watermarkMode = 'tiled-diagonal'
    options.watermarkText = isZh.value
      ? '仅限设主展示 · 禁止盗设 · 禁AI炼丹'
      : 'OC PREVIEW ONLY · DO NOT REPOST / NO AI'
    options.watermarkOpacity = 0.3
    options.watermarkScale = 1
    options.protectionStrength = 2
  }
}

function readNaturalDims(url: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve({ width: img.naturalWidth || 1200, height: img.naturalHeight || 900 })
    img.onerror = () => resolve({ width: 1200, height: 900 })
    img.src = url
  })
}

async function addFiles(fileList: FileList | File[]) {
  const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'))
  if (!files.length) return

  for (const file of files) {
    const url = URL.createObjectURL(file)
    const [exif, dims] = await Promise.all([readExifMetaFromFile(file), readNaturalDims(url)])
    const hasExifData = Boolean(
      exif.cameraModel || exif.focalLengthMm || exif.fNumber || exif.exposureTimeStr || exif.iso,
    )
    const item: FurFramePhotoItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      fileName: file.name,
      previewUrl: url,
      width: dims.width,
      height: dims.height,
      exif,
      hasExifData,
    }
    photos.value.push(item)
    if (!activeId.value) activeId.value = item.id
  }
}

async function loadDemoPhotos() {
  const demos: Array<{ name: string; url: string; exif: ParsedExifMeta }> = [
    {
      name: 'DSC_8012_ArcticFox.jpg',
      url: './demo/DSC_8012.jpg',
      exif: {
        cameraMake: 'NIKON CORPORATION',
        cameraModel: 'NIKON Z 6_2',
        focalLengthMm: 85,
        fNumber: 1.8,
        exposureTimeStr: '1/640s',
        iso: 320,
        dateTakenMs: new Date(2026, 7, 15, 14, 22).getTime(),
      },
    },
    {
      name: 'DSC_8019_ShibaWolf.jpg',
      url: './demo/DSC_8019.jpg',
      exif: {
        cameraMake: 'SONY',
        cameraModel: 'ILCE-7M4',
        focalLengthMm: 50,
        fNumber: 1.4,
        exposureTimeStr: '1/1000s',
        iso: 200,
        dateTakenMs: new Date(2026, 7, 15, 15, 5).getTime(),
      },
    },
    {
      name: 'DSC_8025_SnowLeopard.jpg',
      url: './demo/DSC_8025.jpg',
      exif: {
        cameraMake: 'Canon',
        cameraModel: 'Canon EOS R6m2',
        focalLengthMm: 70,
        fNumber: 2.8,
        exposureTimeStr: '1/500s',
        iso: 640,
        dateTakenMs: new Date(2026, 7, 15, 16, 18).getTime(),
      },
    },
  ]

  for (const d of demos) {
    if (photos.value.some((p) => p.fileName === d.name)) continue
    const dims = await readNaturalDims(d.url)
    const item: FurFramePhotoItem = {
      id: `demo-${d.name}`,
      fileName: d.name,
      previewUrl: d.url,
      width: dims.width,
      height: dims.height,
      exif: d.exif,
      hasExifData: true,
      isDemo: true,
    }
    photos.value.push(item)
  }
  if (!activeId.value && photos.value.length) {
    activeId.value = photos.value[0].id
  }
}

function removePhoto(id: string) {
  const target = photos.value.find((p) => p.id === id)
  if (target && !target.isDemo) URL.revokeObjectURL(target.previewUrl)
  photos.value = photos.value.filter((p) => p.id !== id)
  if (activeId.value === id) {
    activeId.value = photos.value[0]?.id ?? null
  }
}

function clearAllPhotos() {
  for (const p of photos.value) {
    if (!p.isDemo) URL.revokeObjectURL(p.previewUrl)
  }
  photos.value = []
  activeId.value = null
  previewDataUrl.value = null
  previewDims.value = null
}

function onFileChange(e: Event) {
  const input = e.target as HTMLInputElement
  if (input.files) void addFiles(input.files)
  input.value = ''
}

function onDrop(e: DragEvent) {
  isDragging.value = false
  if (e.dataTransfer?.files) void addFiles(e.dataTransfer.files)
}

let renderTicket = 0
let debounceTimer: ReturnType<typeof setTimeout> | null = null

async function refreshPreview() {
  const item = activePhoto.value
  if (!item) {
    previewDataUrl.value = null
    previewDims.value = null
    return
  }
  const ticket = ++renderTicket
  previewError.value = null
  try {
    const res = await renderFramedPhoto(item, options, isZh.value, 1100)
    if (ticket !== renderTicket) return
    previewDataUrl.value = res.canvas.toDataURL('image/jpeg', 0.88)
    previewDims.value = { w: res.width, h: res.height }
  } catch (err) {
    if (ticket !== renderTicket) return
    previewError.value = err instanceof Error ? err.message : 'Preview render failed'
  }
}

function schedulePreview() {
  if (debounceTimer) clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => {
    void refreshPreview()
  }, 80)
}

watch(
  () => [
    activePhoto.value?.id,
    isZh.value,
    options.style,
    options.showExif,
    options.showAccentDot,
    options.watermarkMode,
    options.watermarkText,
    options.watermarkOpacity,
    options.watermarkScale,
    options.protectionStrength,
    options.credits.title,
    options.credits.fursuiter,
    options.credits.maker,
    options.credits.photographer,
    options.credits.cameraOverride,
    options.credits.exifOverride,
    options.credits.dateLabel,
  ],
  schedulePreview,
  { immediate: true },
)

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}

async function downloadCurrent() {
  const item = activePhoto.value
  if (!item || isExporting.value) return
  isExporting.value = true
  exportProgress.value = t('正在本地高清渲染与隐私脱敏...', 'Rendering & stripping EXIF locally...')
  try {
    const res = await renderFramedPhoto(item, options, isZh.value)
    const blob = await canvasToBlob(res.canvas, options.outputFormat, options.jpegQuality)
    const ext = options.outputFormat === 'image/png' ? 'png' : 'jpg'
    const suffix = options.style === 'none' ? 'protected' : 'framed'
    triggerBlobDownload(blob, buildSafeExportFilename(item.fileName, suffix, ext))
  } finally {
    isExporting.value = false
    exportProgress.value = ''
  }
}

async function downloadAllZip() {
  if (!photos.value.length || isExporting.value) return
  isExporting.value = true
  exportProgress.value = `0 / ${photos.value.length}`
  try {
    const zipBlob = await exportFramedBatchZip(photos.value, options, isZh.value, (done, total) => {
      exportProgress.value = `${done} / ${total}`
    })
    triggerBlobDownload(zipBlob, `FurFrame_Batch_${photos.value.length}pics.zip`)
  } finally {
    isExporting.value = false
    exportProgress.value = ''
  }
}

onUnmounted(() => {
  if (debounceTimer) clearTimeout(debounceTimer)
  for (const p of photos.value) {
    if (!p.isDemo) URL.revokeObjectURL(p.previewUrl)
  }
})
</script>

<template>
  <main class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
    <!-- Top Header & Presets -->
    <section class="rounded-3xl bg-white border border-stone-200 p-5 sm:p-6 shadow-xs space-y-4">
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div class="space-y-1">
          <div class="inline-flex items-center gap-2">
            <span class="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
              <Frame class="w-5 h-5" />
            </span>
            <div>
              <h1 class="text-xl sm:text-2xl font-extrabold text-stone-900">
                {{ t('毛片画框署名 & 设图防盗工坊 · FurFrame', 'Photo Frame & Anti-Steal Shield · FurFrame') }}
              </h1>
              <p class="text-xs sm:text-sm text-stone-500">
                {{
                  t(
                    '自动读取相机 EXIF 生成徕卡/拍立得返图画框，或为兽设图添加防盗平铺水印、轻度防AI像素扰动，导出时自动剥离 GPS 与隐藏隐私信息。',
                    'Auto-read camera EXIF for gallery/polaroid frames, add anti-steal watermarks & subtle anti-AI perturbation, and strip GPS/EXIF on export.',
                  )
                }}
              </p>
            </div>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-bold transition cursor-pointer"
            @click="loadDemoPhotos"
          >
            <Sparkles class="w-3.5 h-3.5" />
            {{ t('加载演示毛片 (3张)', 'Load 3 Demo Photos') }}
          </button>

          <button
            type="button"
            class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition cursor-pointer"
            @click="fileInputRef?.click()"
          >
            <ImagePlus class="w-3.5 h-3.5" />
            {{ t('选择图片 / 批量导入', 'Add Photos') }}
          </button>
          <input
            ref="fileInputRef"
            type="file"
            accept="image/*"
            multiple
            class="hidden"
            @change="onFileChange"
          />
        </div>
      </div>

      <!-- One-Click Scene Presets -->
      <div class="flex flex-wrap items-center gap-2 pt-1 border-t border-stone-100">
        <span class="text-xs font-bold text-stone-500 mr-1">{{ t('一键场景：', 'Quick Presets:') }}</span>
        <button
          type="button"
          class="px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-amber-100 text-stone-800 text-xs font-bold transition cursor-pointer"
          @click="applyPreset('leica')"
        >
          📸 {{ t('兽聚徕卡白边', 'Leica Gallery White') }}
        </button>
        <button
          type="button"
          class="px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-zinc-800 hover:text-white text-stone-800 text-xs font-bold transition cursor-pointer"
          @click="applyPreset('darkroom')"
        >
          🖤 {{ t('暗房影展黑边', 'Darkroom Black') }}
        </button>
        <button
          type="button"
          class="px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-orange-100 text-stone-800 text-xs font-bold transition cursor-pointer"
          @click="applyPreset('polaroid')"
        >
          🎞️ {{ t('暖纸拍立得', 'Warm Polaroid') }}
        </button>
        <button
          type="button"
          class="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 text-xs font-bold transition cursor-pointer"
          @click="applyPreset('oc-shield')"
        >
          🛡️ {{ t('兽设防盗 + 防AI扰动', 'OC Anti-Steal + Anti-AI') }}
        </button>
      </div>
    </section>

    <!-- Main 2-Column Workspace -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <!-- Left: Dropzone + Live Canvas Preview + Filmstrip -->
      <section class="lg:col-span-7 space-y-4">
        <div
          class="rounded-3xl border-2 border-dashed transition p-4 sm:p-6 min-h-[420px] flex flex-col items-center justify-center relative"
          :class="
            isDragging
              ? 'border-indigo-500 bg-indigo-50/70'
              : activePhoto
                ? 'border-stone-200 bg-stone-100/80'
                : 'border-stone-300 bg-white hover:border-indigo-400'
          "
          @dragover.prevent="isDragging = true"
          @dragleave.prevent="isDragging = false"
          @drop.prevent="onDrop"
        >
          <!-- Empty state -->
          <div v-if="!activePhoto" class="text-center space-y-4 max-w-md py-10">
            <div class="w-16 h-16 mx-auto rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Upload class="w-8 h-8" />
            </div>
            <div class="space-y-1">
              <p class="text-base font-extrabold text-stone-900">
                {{ t('拖入精修毛片或兽设图（支持多图批量处理）', 'Drop Fursuit Photos or OC Art (Batch Supported)') }}
              </p>
              <p class="text-xs text-stone-500 leading-relaxed">
                {{
                  t(
                    '全流程在本地浏览器完成，照片绝不上传服务器；若原图带相机 EXIF，会自动识别机型、焦段、光圈、快门与 ISO。',
                    '100% browser-local. Automatically reads camera model, focal length, aperture, shutter & ISO from EXIF.',
                  )
                }}
              </p>
            </div>
            <div class="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                class="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition cursor-pointer"
                @click="fileInputRef?.click()"
              >
                {{ t('选择本地图片', 'Choose Photos') }}
              </button>
              <button
                type="button"
                class="px-4 py-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-bold transition cursor-pointer"
                @click="loadDemoPhotos"
              >
                🐾 {{ t('用演示毛片试玩', 'Try Demo Photos') }}
              </button>
            </div>
          </div>

          <!-- Live Rendered Preview -->
          <div v-else class="w-full space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div class="flex items-center gap-2 min-w-0">
                <span class="font-bold text-stone-800 truncate max-w-[220px]">{{ activePhoto.fileName }}</span>
                <span
                  v-if="detectedExifSummary"
                  class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-stone-200 text-[11px] font-mono text-stone-600"
                >
                  <Camera class="w-3 h-3 text-indigo-500" />
                  {{ detectedExifSummary }}
                </span>
              </div>
              <span
                v-if="previewDims"
                class="text-[11px] font-mono text-stone-500 bg-white/80 px-2 py-0.5 rounded-md border border-stone-200"
              >
                {{ activePhoto.width }}×{{ activePhoto.height }}px
              </span>
            </div>

            <div class="flex items-center justify-center bg-stone-200/60 rounded-2xl p-3 sm:p-5 overflow-hidden">
              <img
                v-if="previewDataUrl"
                :src="previewDataUrl"
                :alt="activePhoto.fileName"
                class="max-h-[540px] w-auto object-contain rounded-sm shadow-lg"
              />
              <div v-else-if="previewError" class="text-xs text-rose-600 py-12">{{ previewError }}</div>
              <div v-else class="py-20 text-stone-500 flex items-center gap-2 text-xs">
                <Loader2 class="w-4 h-4 animate-spin" />
                {{ t('渲染预览中...', 'Rendering preview...') }}
              </div>
            </div>

            <!-- Privacy Scrub Assurance -->
            <div class="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-50 border border-emerald-200/80 px-3.5 py-2 text-xs text-emerald-800">
              <span class="inline-flex items-center gap-1.5 font-semibold">
                <Shield class="w-4 h-4 shrink-0 text-emerald-600" />
                {{
                  t(
                    '隐私脱敏已启用：导出成图经 Canvas 重新编码，原图隐藏 GPS 定位与机身序列号 EXIF 将 100% 自动清除',
                    'Privacy Scrub Active: Canvas re-encoding strips 100% of original GPS coordinates & hidden EXIF metadata',
                  )
                }}
              </span>
            </div>
          </div>
        </div>

        <!-- Multi-Photo Filmstrip -->
        <div
          v-if="photos.length > 0"
          class="rounded-2xl bg-white border border-stone-200 p-4 space-y-3 shadow-xs"
        >
          <div class="flex items-center justify-between">
            <p class="text-xs font-bold text-stone-700">
              {{ t(`已导入 ${photos.length} 张图片（当前设置将同步应用到批量导出）`, `${photos.length} Photos Queued (Settings apply to batch export)`) }}
            </p>
            <button
              type="button"
              class="inline-flex items-center gap-1 text-xs font-semibold text-stone-500 hover:text-rose-600 transition cursor-pointer"
              @click="clearAllPhotos"
            >
              <Trash2 class="w-3.5 h-3.5" />
              {{ t('清空', 'Clear') }}
            </button>
          </div>
          <div class="flex items-center gap-2.5 overflow-x-auto pb-1">
            <div
              v-for="p in photos"
              :key="p.id"
              class="relative shrink-0 group"
            >
              <button
                type="button"
                class="block w-20 h-20 rounded-xl overflow-hidden border-2 transition cursor-pointer"
                :class="activePhoto?.id === p.id ? 'border-indigo-600 ring-2 ring-indigo-200' : 'border-stone-200 opacity-75 hover:opacity-100'"
                @click="activeId = p.id"
              >
                <img :src="p.previewUrl" :alt="p.fileName" class="w-full h-full object-cover" />
              </button>
              <button
                type="button"
                class="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-zinc-900/80 text-white text-[10px] font-bold flex items-center justify-center opacity-0 group-hover:opacity-100 transition cursor-pointer"
                :title="t('移除', 'Remove')"
                @click.stop="removePhoto(p.id)"
              >
                ×
              </button>
            </div>
          </div>
        </div>
      </section>

      <!-- Right: Controls & Export Panel -->
      <aside class="lg:col-span-5 space-y-4">
        <!-- 1. Frame Style -->
        <div class="rounded-2xl bg-white border border-stone-200 p-4 sm:p-5 shadow-xs space-y-3">
          <h2 class="text-sm font-extrabold text-stone-900">
            1. {{ t('画框版式', 'Frame Style') }}
          </h2>
          <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2">
            <button
              v-for="st in frameStyleCards"
              :key="st.id"
              type="button"
              class="text-left p-2.5 rounded-xl border transition cursor-pointer"
              :class="
                options.style === st.id
                  ? 'border-indigo-500 bg-indigo-50/70 text-indigo-950'
                  : 'border-stone-200 hover:border-stone-300 text-stone-700'
              "
              @click="options.style = st.id"
            >
              <p class="text-xs font-extrabold">{{ t(st.zh, st.en) }}</p>
              <p class="text-[11px] text-stone-500 mt-0.5">{{ t(st.descZh, st.descEn) }}</p>
            </button>
          </div>
        </div>

        <!-- 2. Credits & EXIF Bar (hidden when frameless) -->
        <div
          v-if="options.style !== 'none'"
          class="rounded-2xl bg-white border border-stone-200 p-4 sm:p-5 shadow-xs space-y-3"
        >
          <div class="flex items-center justify-between">
            <h2 class="text-sm font-extrabold text-stone-900">
              2. {{ t('返图署名与 EXIF 参数', 'Credits & EXIF Footer') }}
            </h2>
            <label class="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-700 cursor-pointer">
              <input v-model="options.showExif" type="checkbox" class="rounded accent-indigo-600" />
              {{ t('显示右侧机型/EXIF', 'Show EXIF') }}
            </label>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <label class="sm:col-span-2 space-y-1">
              <span class="font-bold text-stone-600">{{ t('主标题 / 活动名称', 'Title / Event') }}</span>
              <input
                v-model="options.credits.title"
                type="text"
                class="w-full px-3 py-2 rounded-xl border border-stone-200 focus:border-indigo-500 focus:outline-none"
                :placeholder="t('例：极兽聚 2026 · Fursuit Gallery', 'e.g. SFF 2026 · Fursuit Gallery')"
              />
            </label>
            <label class="space-y-1">
              <span class="font-bold text-stone-600">🐾 {{ t('出镜毛毛', 'Fursuiter') }}</span>
              <input
                v-model="options.credits.fursuiter"
                type="text"
                class="w-full px-3 py-2 rounded-xl border border-stone-200 focus:border-indigo-500 focus:outline-none"
                placeholder="@白茶狐"
              />
            </label>
            <label class="space-y-1">
              <span class="font-bold text-stone-600">🧵 {{ t('装师 / 工作室', 'Maker') }}</span>
              <input
                v-model="options.credits.maker"
                type="text"
                class="w-full px-3 py-2 rounded-xl border border-stone-200 focus:border-indigo-500 focus:outline-none"
                placeholder="雪境毛装工坊"
              />
            </label>
            <label class="space-y-1">
              <span class="font-bold text-stone-600">📸 {{ t('摄影 / 后期', 'Photographer') }}</span>
              <input
                v-model="options.credits.photographer"
                type="text"
                class="w-full px-3 py-2 rounded-xl border border-stone-200 focus:border-indigo-500 focus:outline-none"
                placeholder="@灵汐摄影"
              />
            </label>
            <label class="space-y-1">
              <span class="font-bold text-stone-600">{{ t('自定义机型（留空自动读EXIF）', 'Camera Override (Auto EXIF)') }}</span>
              <input
                v-model="options.credits.cameraOverride"
                type="text"
                class="w-full px-3 py-2 rounded-xl border border-stone-200 focus:border-indigo-500 focus:outline-none"
                placeholder="NIKON Z 6_2"
              />
            </label>
            <label class="sm:col-span-2 space-y-1">
              <span class="font-bold text-stone-600">{{ t('自定义参数/日期（留空自动读EXIF）', 'Exposure / Date Override') }}</span>
              <input
                v-model="options.credits.exifOverride"
                type="text"
                class="w-full px-3 py-2 rounded-xl border border-stone-200 focus:border-indigo-500 focus:outline-none"
                placeholder="85mm · f/1.8 · 1/500s · ISO 400"
              />
            </label>
          </div>
        </div>

        <!-- 3. Anti-Steal Watermark & Anti-AI Protection -->
        <div class="rounded-2xl bg-white border border-stone-200 p-4 sm:p-5 shadow-xs space-y-3">
          <div class="flex items-center gap-1.5">
            <ShieldAlert class="w-4 h-4 text-rose-600" />
            <h2 class="text-sm font-extrabold text-stone-900">
              {{ options.style === 'none' ? '2.' : '3.' }}
              {{ t('防盗水印 & 设图防AI扰动', 'Anti-Steal Watermark & Anti-AI Shield') }}
            </h2>
          </div>

          <div class="grid grid-cols-2 gap-1.5">
            <button
              v-for="wm in watermarkModes"
              :key="wm.id"
              type="button"
              class="px-2.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer"
              :class="
                options.watermarkMode === wm.id
                  ? 'border-rose-500 bg-rose-50 text-rose-900'
                  : 'border-stone-200 text-stone-600 hover:border-stone-300'
              "
              @click="options.watermarkMode = wm.id"
            >
              {{ t(wm.zh, wm.en) }}
            </button>
          </div>

          <div v-if="options.watermarkMode !== 'none'" class="space-y-2.5 text-xs pt-1">
            <label class="block space-y-1">
              <span class="font-bold text-stone-600">{{ t('水印文案', 'Watermark Text') }}</span>
              <input
                v-model="options.watermarkText"
                type="text"
                class="w-full px-3 py-2 rounded-xl border border-stone-200 focus:border-rose-500 focus:outline-none"
              />
            </label>
            <div class="grid grid-cols-2 gap-3">
              <label class="space-y-1">
                <div class="flex justify-between font-bold text-stone-600">
                  <span>{{ t('不透明度', 'Opacity') }}</span>
                  <span class="font-mono">{{ Math.round(options.watermarkOpacity * 100) }}%</span>
                </div>
                <input
                  v-model.number="options.watermarkOpacity"
                  type="range"
                  min="0.08"
                  max="0.55"
                  step="0.02"
                  class="w-full accent-rose-600"
                />
              </label>
              <label class="space-y-1">
                <div class="flex justify-between font-bold text-stone-600">
                  <span>{{ t('字号缩放', 'Size') }}</span>
                  <span class="font-mono">{{ options.watermarkScale.toFixed(1) }}×</span>
                </div>
                <input
                  v-model.number="options.watermarkScale"
                  type="range"
                  min="0.7"
                  max="1.5"
                  step="0.1"
                  class="w-full accent-rose-600"
                />
              </label>
            </div>
          </div>

          <!-- Custom Transparent PNG Signature / Watermark Logo -->
          <div class="pt-2 border-t border-stone-100 space-y-2.5 text-xs">
            <div class="flex items-center justify-between gap-2">
              <span class="font-bold text-stone-700">
                ✒️ {{ t('自定义透明 PNG 签名 / 摄影徽标', 'Custom Transparent PNG Logo / Signature') }}
              </span>
              <div class="flex items-center gap-1.5">
                <button
                  type="button"
                  class="px-2.5 py-1 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-[11px] font-bold cursor-pointer"
                  @click="logoInputRef?.click()"
                >
                  {{ options.logoDataUrl ? t('更换 PNG', 'Change PNG') : t('上传签名 PNG', 'Upload PNG') }}
                </button>
                <button
                  v-if="options.logoDataUrl"
                  type="button"
                  class="px-2 py-1 rounded-lg border border-stone-200 text-stone-500 hover:text-rose-600 text-[11px] font-bold cursor-pointer"
                  @click="options.logoDataUrl = ''"
                >
                  {{ t('清除', 'Clear') }}
                </button>
              </div>
              <input
                ref="logoInputRef"
                type="file"
                accept="image/png,image/webp,image/svg+xml"
                class="hidden"
                @change="handleLogoUpload"
              />
            </div>

            <div v-if="options.logoDataUrl" class="space-y-2 rounded-xl bg-stone-50 border border-stone-200/80 p-3">
              <div class="flex flex-wrap items-center gap-1.5">
                <button
                  v-for="pos in logoPositions"
                  :key="pos.id"
                  type="button"
                  class="px-2 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer"
                  :class="
                    (options.logoPosition || 'bottom-right') === pos.id
                      ? 'border-indigo-500 bg-indigo-600 text-white'
                      : 'border-stone-200 bg-white text-stone-600'
                  "
                  @click="options.logoPosition = pos.id"
                >
                  {{ t(pos.zh, pos.en) }}
                </button>
              </div>
              <div class="grid grid-cols-2 gap-3">
                <label class="space-y-1">
                  <div class="flex justify-between font-bold text-stone-600">
                    <span>{{ t('徽标透明度', 'Logo Opacity') }}</span>
                    <span class="font-mono">{{ Math.round((options.logoOpacity ?? 0.85) * 100) }}%</span>
                  </div>
                  <input
                    v-model.number="options.logoOpacity"
                    type="range"
                    min="0.15"
                    max="1"
                    step="0.05"
                    class="w-full accent-indigo-600"
                  />
                </label>
                <label class="space-y-1">
                  <div class="flex justify-between font-bold text-stone-600">
                    <span>{{ t('徽标大小', 'Logo Size') }}</span>
                    <span class="font-mono">{{ Math.round((options.logoScale ?? 0.16) * 100) }}%</span>
                  </div>
                  <input
                    v-model.number="options.logoScale"
                    type="range"
                    min="0.08"
                    max="0.35"
                    step="0.01"
                    class="w-full accent-indigo-600"
                  />
                </label>
              </div>
            </div>
          </div>

          <!-- Anti-AI Micro-Perturbation -->
          <div class="pt-2 border-t border-stone-100 space-y-2">
            <div class="flex items-center justify-between">
              <span class="text-xs font-bold text-stone-700">
                {{ t('设图轻度防 AI 像素扰动', 'Subtle Anti-AI Pixel Perturbation') }}
              </span>
              <span class="text-[11px] text-stone-400">{{ t('仅作用于画面', 'Photo area only') }}</span>
            </div>
            <div class="grid grid-cols-4 gap-1.5">
              <button
                v-for="lv in protectionLevels"
                :key="lv.level"
                type="button"
                class="py-1.5 px-2 rounded-lg text-[11px] font-bold border transition cursor-pointer"
                :class="
                  options.protectionStrength === lv.level
                    ? 'border-amber-500 bg-amber-50 text-amber-900'
                    : 'border-stone-200 text-stone-600 hover:border-stone-300'
                "
                @click="options.protectionStrength = lv.level"
              >
                {{ t(lv.zh, lv.en) }}
              </button>
            </div>
          </div>
        </div>

        <!-- 4. Export Actions -->
        <div class="rounded-2xl bg-zinc-950 text-white p-4 sm:p-5 space-y-3 shadow-md">
          <div class="grid grid-cols-2 gap-2.5 text-xs">
            <label class="space-y-1">
              <span class="text-zinc-400 font-semibold">{{ t('导出分辨率', 'Resolution') }}</span>
              <select
                v-model.number="options.maxLongEdge"
                class="w-full px-2.5 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-white font-semibold"
              >
                <option :value="2400">{{ t('2400px（社媒高清推荐）', '2400px (Social HD)') }}</option>
                <option :value="1600">{{ t('1600px（QQ/微信轻量）', '1600px (Fast Share)') }}</option>
                <option :value="0">{{ t('原始分辨率（不缩放）', 'Original Full Size') }}</option>
              </select>
            </label>
            <label class="space-y-1">
              <span class="text-zinc-400 font-semibold">{{ t('文件格式', 'Format') }}</span>
              <select
                v-model="options.outputFormat"
                class="w-full px-2.5 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-white font-semibold"
              >
                <option value="image/jpeg">JPG (93%)</option>
                <option value="image/png">PNG ({{ t('无损', 'Lossless') }})</option>
              </select>
            </label>
          </div>

          <div class="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              :disabled="!activePhoto || isExporting"
              class="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-zinc-950 text-xs sm:text-sm font-extrabold transition cursor-pointer"
              @click="downloadCurrent"
            >
              <Loader2 v-if="isExporting" class="w-4 h-4 animate-spin" />
              <Download v-else class="w-4 h-4" />
              {{ isExporting ? exportProgress : t('导出当前成图', 'Download Current') }}
            </button>

            <button
              v-if="photos.length > 1"
              type="button"
              :disabled="isExporting"
              class="inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-indigo-500 hover:bg-indigo-400 disabled:opacity-40 text-white text-xs sm:text-sm font-extrabold transition cursor-pointer"
              @click="downloadAllZip"
            >
              <Package class="w-4 h-4" />
              {{ t(`批量导出 ${photos.length} 张 ZIP`, `Batch ZIP (${photos.length})`) }}
            </button>
          </div>
        </div>
      </aside>
    </div>
  </main>
</template>
