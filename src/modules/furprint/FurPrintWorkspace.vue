<script setup lang="ts">
import { sampleArt } from '../sampleArt'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import {
  Download,
  Gift,
  ImagePlus,
  Loader2,
  Printer,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-vue-next'
import {
  computeA4Layout,
  FREEBIE_PRESETS,
  PRINT_DPI,
} from './core/printLayout'
import { renderA4PrintSheet, type PrintDesignItem } from './core/printSheetRenderer'
import { useLocale } from '../../i18n'

const { t, isZh } = useLocale()

const selectedPresetId = ref(FREEBIE_PRESETS[0].id)
const designs = ref<PrintDesignItem[]>([
  { id: 'demo-1', name: '青柠', src: sampleArt(0) },
  { id: 'demo-2', name: '橘子', src: sampleArt(1) },
  { id: 'demo-3', name: '桃心', src: sampleArt(2) },
])

const showCropMarks = ref(true)
const showBleedGuide = ref(true)
const showCalibrationRuler = ref(true)
const mirrorForBackSide = ref(false)
const imageFit = ref<'cover' | 'contain'>('cover')
const padColor = ref('#ffffff')
const cardNameOverlay = ref('')
const cardHandleOverlay = ref('')

const fileInputRef = ref<HTMLInputElement | null>(null)
const isRendering = ref(false)
const previewUrl = ref('')
const previewMeta = ref('')

const activePreset = computed(
  () => FREEBIE_PRESETS.find((p) => p.id === selectedPresetId.value) ?? FREEBIE_PRESETS[0],
)

const activeLayout = computed(() =>
  computeA4Layout(activePreset.value, { mirrorForBackSide: mirrorForBackSide.value }),
)

function selectPreset(id: string) {
  if (selectedPresetId.value === id) return
  selectedPresetId.value = id
  // FurDex exports the final card face, without artwork beyond its trim.
  if (id === 'furdex-63x88') imageFit.value = 'contain'
}

function handleUploadDesigns(e: Event) {
  const input = e.target as HTMLInputElement
  if (!input.files || input.files.length === 0) return
  const added: PrintDesignItem[] = Array.from(input.files).map((file, i) => ({
    id: `u-${Date.now()}-${i}`,
    name: file.name.replace(/\.[^.]+$/, ''),
    src: URL.createObjectURL(file),
  }))

  // Replace demo designs on first user upload; append afterwards
  const onlyDemo = designs.value.every((d) => d.id.startsWith('demo-'))
  designs.value = onlyDemo ? added : [...designs.value, ...added]
  input.value = ''
}

function removeDesign(id: string) {
  const target = designs.value.find((d) => d.id === id)
  if (target?.src.startsWith('blob:')) URL.revokeObjectURL(target.src)
  designs.value = designs.value.filter((d) => d.id !== id)
}

function loadDemoMix() {
  for (const d of designs.value) if (d.src.startsWith('blob:')) URL.revokeObjectURL(d.src)
  designs.value = [
    { id: 'demo-1', name: '青柠', src: sampleArt(0) },
    { id: 'demo-2', name: '橘子', src: sampleArt(1) },
    { id: 'demo-3', name: '桃心', src: sampleArt(2) },
  ]
}

let timer: ReturnType<typeof setTimeout> | undefined
let revision = 0
async function renderPreviewSheet() {
  const current = ++revision
  if (!designs.value.length) {
    if (previewUrl.value.startsWith('blob:')) URL.revokeObjectURL(previewUrl.value)
    previewUrl.value = ''
    previewMeta.value = ''
    isRendering.value = false
    return
  }
  isRendering.value = true
  try {
    if (previewUrl.value.startsWith('blob:')) URL.revokeObjectURL(previewUrl.value)
    // Render crisp fast 150 DPI preview in UI; export full 300 DPI for print shop!
    const res = await renderA4PrintSheet(designs.value, {
      preset: activePreset.value,
      dpi: 150,
      showBleedGuide: showBleedGuide.value,
      showCropMarks: showCropMarks.value,
      showCalibrationRuler: showCalibrationRuler.value,
      mirrorForBackSide: mirrorForBackSide.value,
      imageFit: imageFit.value,
      padColor: padColor.value,
      cardNameOverlay: cardNameOverlay.value,
      cardHandleOverlay: cardHandleOverlay.value,
    })
    if (current !== revision) {
      URL.revokeObjectURL(res.dataUrl)
      return
    }
    previewUrl.value = res.dataUrl
    previewMeta.value = `A4 (${res.layout.pageWidthMm}×${res.layout.pageHeightMm}mm) · ${res.layout.cols}×${res.layout.rows} = ${res.layout.totalSlots} 枚`
  } finally {
    if (current === revision) isRendering.value = false
  }
}

async function handleExport300DpiPng() {
  isRendering.value = true
  try {
    const res = await renderA4PrintSheet(designs.value, {
      preset: activePreset.value,
      dpi: PRINT_DPI,
      showBleedGuide: showBleedGuide.value,
      showCropMarks: showCropMarks.value,
      showCalibrationRuler: showCalibrationRuler.value,
      mirrorForBackSide: mirrorForBackSide.value,
      imageFit: imageFit.value,
      padColor: padColor.value,
      cardNameOverlay: cardNameOverlay.value,
      cardHandleOverlay: cardHandleOverlay.value,
    })
    const a = document.createElement('a')
    a.href = res.dataUrl
    a.download = `FurPrint_A4_300DPI_${activePreset.value.id}_${res.layout.totalSlots}pcs.png`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(res.dataUrl), 2000)
  } finally {
    isRendering.value = false
  }
}

/**
 * Open a clean exact-A4 zero-margin print window so the user can directly print or "Save as PDF" at 100% scale!
 */
async function handlePrintOrSavePdf() {
  isRendering.value = true
  try {
    const res = await renderA4PrintSheet(designs.value, {
      preset: activePreset.value,
      dpi: PRINT_DPI,
      showBleedGuide: showBleedGuide.value,
      showCropMarks: showCropMarks.value,
      showCalibrationRuler: showCalibrationRuler.value,
      mirrorForBackSide: mirrorForBackSide.value,
      imageFit: imageFit.value,
      padColor: padColor.value,
      cardNameOverlay: cardNameOverlay.value,
      cardHandleOverlay: cardHandleOverlay.value,
    })
    const win = window.open('', '_blank')
    if (!win) return
    const orient = res.layout.orientation
    win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>FurPrint A4 拼版打印 (${activePreset.value.labelZh})</title>
  <style>
    @page { size: A4 ${orient}; margin: 0; }
    html, body { margin: 0; padding: 0; width: 100%; height: 100%; background: #fff; }
    img { display: block; width: ${res.layout.pageWidthMm}mm; height: ${res.layout.pageHeightMm}mm; object-fit: contain; }
  </style>
</head>
<body>
  <img src="${res.dataUrl}" onload="setTimeout(() => window.print(), 200)" />
</body>
</html>`)
    win.document.close()
  } finally {
    isRendering.value = false
  }
}

watch(
  [
    selectedPresetId,
    designs,
    showCropMarks,
    showBleedGuide,
    showCalibrationRuler,
    mirrorForBackSide,
    imageFit,
    padColor,
    cardNameOverlay,
    cardHandleOverlay,
  ],
  () => {
    clearTimeout(timer)
    timer = setTimeout(() => { void renderPreviewSheet() }, 180)
  },
  { deep: true },
)

onMounted(() => {
  void renderPreviewSheet()
})

onUnmounted(() => {
  revision++
  clearTimeout(timer)
  if (previewUrl.value.startsWith('blob:')) URL.revokeObjectURL(previewUrl.value)
  for (const d of designs.value) {
    if (d.src.startsWith('blob:')) URL.revokeObjectURL(d.src)
  }
})
</script>

<template>
  <section class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
    <input ref="fileInputRef" type="file" accept="image/*" multiple class="hidden" @change="handleUploadDesigns" />

    <!-- Header -->
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <div class="inline-flex items-center gap-1.5 text-xs font-bold text-violet-800 bg-violet-100 px-2.5 py-1 rounded-full mb-2">
          <Gift class="w-3.5 h-3.5" />
          FurPrint · {{ t('兽聚无料 A4 精准毫米自动拼版工坊', 'Con Freebie 300 DPI A4 Imposition Studio') }}
        </div>
        <h1 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-stone-900">
          🎁 {{ t('无料制作工坊 · 吧唧 / 名片 / 透卡 / 贴纸一键满排 A4', 'FurPrint · Badges, Calling Cards & Stickers on A4') }}
        </h1>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <button
          type="button"
          :disabled="isRendering || !designs.length"
          class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-800 text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-50"
          @click="handlePrintOrSavePdf"
        >
          <Printer class="w-4 h-4" />
          {{ t('1:1 打印 / 另存 A4 PDF', 'Print / Save A4 PDF') }}
        </button>
        <button
          type="button"
          :disabled="isRendering || !designs.length"
          class="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-bold shadow-sm cursor-pointer disabled:opacity-50"
          @click="handleExport300DpiPng"
        >
          <Loader2 v-if="isRendering" class="w-4 h-4 animate-spin" />
          <Download v-else class="w-4 h-4" />
          {{ t('导出 300 DPI 印刷高清图', 'Export 300 DPI PNG') }}
        </button>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <!-- Left Controls -->
      <div class="lg:col-span-5 space-y-5">
        <!-- Preset Picker -->
        <div class="rounded-2xl bg-white border border-stone-200 p-5 shadow-xs space-y-3">
          <h2 class="text-sm font-bold text-stone-900">
            {{ t('1. 选择无料尺寸规格（自动计算 A4 最高利用率）', '1. Choose Freebie Spec (Auto-Optimal A4 Yield)') }}
          </h2>
          <div class="space-y-2">
            <button
              v-for="preset in FREEBIE_PRESETS"
              :key="preset.id"
              type="button"
              class="w-full text-left p-3 rounded-xl border transition cursor-pointer"
              :class="
                selectedPresetId === preset.id
                  ? 'border-amber-500 bg-amber-50/70 ring-1 ring-amber-500/30'
                  : 'border-stone-200 hover:bg-stone-50'
              "
              @click="selectPreset(preset.id)"
            >
              <div class="flex items-center justify-between gap-2">
                <span class="text-sm font-bold text-stone-900">
                  {{ isZh ? preset.labelZh : preset.labelEn }}
                </span>
                <span class="px-2 py-0.5 rounded-full bg-stone-900 text-white font-mono text-[11px] font-bold">
                  {{ computeA4Layout(preset).totalSlots }} 枚/张
                </span>
              </div>
              <p class="text-xs text-stone-500 mt-0.5">{{ isZh ? preset.descZh : preset.descEn }}</p>
            </button>
          </div>
        </div>

        <!-- Multi-Design Uploader (Supports Mixed Imposition!) -->
        <div class="rounded-2xl bg-white border border-stone-200 p-5 shadow-xs space-y-3">
          <div class="flex items-center justify-between gap-2">
            <h2 class="text-sm font-bold text-stone-900">
              {{ t(`2. 上传无料图案（支持多图混拼，当前 ${designs.length} 款）`, `2. Artwork Designs (${designs.length})`) }}
            </h2>
            <div class="flex items-center gap-1.5">
              <button
                type="button"
                class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold cursor-pointer"
                @click="loadDemoMix"
              >
                <Sparkles class="w-3.5 h-3.5" /> {{ t('演示混拼', 'Demo') }}
              </button>
              <button
                type="button"
                class="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold cursor-pointer"
                @click="fileInputRef?.click()"
              >
                <ImagePlus class="w-3.5 h-3.5" /> {{ t('添加图案', 'Add Art') }}
              </button>
            </div>
          </div>

          <div class="grid grid-cols-3 gap-2.5">
            <div
              v-for="d in designs"
              :key="d.id"
              class="relative group rounded-xl overflow-hidden border border-stone-200 bg-stone-100 aspect-square"
            >
              <img :src="d.src" :alt="d.name" class="w-full h-full object-cover" />
              <button
                type="button"
                class="absolute top-1.5 right-1.5 p-1 rounded-lg bg-black/60 hover:bg-rose-600 text-white cursor-pointer"
                @click="removeDesign(d.id)"
              >
                <Trash2 class="w-3 h-3" />
              </button>
              <span class="absolute bottom-0 inset-x-0 bg-black/55 text-white text-[10px] px-1.5 py-0.5 truncate">
                {{ d.name }}
              </span>
            </div>
          </div>
        </div>

        <!-- Print Options & Calling Card Text Overlay -->
        <div class="rounded-2xl bg-white border border-stone-200 p-5 shadow-xs space-y-3.5 text-xs">
          <h2 class="text-sm font-bold text-stone-900">{{ t('3. 印刷出血、裁切线与名片字样', '3. Bleed, Marks & Card Text') }}</h2>

          <div class="flex flex-wrap gap-3 font-semibold text-stone-700">
            <label class="inline-flex items-center gap-1.5 cursor-pointer">
              <input v-model="showCropMarks" type="checkbox" class="rounded accent-amber-600" />
              {{ activePreset.shape === 'circle' ? t('外圈卷边裁切虚线', 'Outer Cut Circle') : t('四角精准裁切线', 'Corner Crop Marks') }}
            </label>
            <label class="inline-flex items-center gap-1.5 cursor-pointer">
              <input v-model="showBleedGuide" type="checkbox" class="rounded accent-amber-600" />
              {{ activePreset.shape === 'circle' ? t('成品可视安全圈', 'Visible Face Ring') : t('成品安全虚线框', 'Trim Guide') }}
            </label>
            <label class="inline-flex items-center gap-1.5 cursor-pointer">
              <input v-model="showCalibrationRuler" type="checkbox" class="rounded accent-amber-600" />
              {{ t('底部 50mm 实寸标尺', '50mm Scale Ruler') }}
            </label>
            <label class="inline-flex items-center gap-1.5 cursor-pointer">
              <input v-model="mirrorForBackSide" type="checkbox" class="rounded accent-amber-600" />
              {{ t('双面打印背面镜像对齐', 'Mirror Columns (Back Side)') }}
            </label>
          </div>

          <div class="flex flex-wrap items-center gap-3 pt-2 border-t border-stone-100">
            <span class="font-semibold text-stone-600">{{ t('铺图方式：', 'Fit:') }}</span>
            <label class="inline-flex items-center gap-1 cursor-pointer font-semibold">
              <input v-model="imageFit" type="radio" value="cover" class="accent-amber-600" />
              {{ t('满出血铺满（推荐）', 'Cover Bleed') }}
            </label>
            <label class="inline-flex items-center gap-1 cursor-pointer font-semibold">
              <input v-model="imageFit" type="radio" value="contain" class="accent-amber-600" />
              {{ t('完整留白保耳朵', 'Contain + Pad') }}
            </label>
            <input v-if="imageFit === 'contain'" v-model="padColor" type="color" class="w-7 h-6 rounded border border-stone-200 cursor-pointer" />
          </div>

          <!-- Optional quick name/handle overlay for rect calling cards -->
          <div v-if="activePreset.shape === 'rect'" class="grid grid-cols-2 gap-2.5 pt-2 border-t border-stone-100">
            <label class="block">
              <span class="block text-stone-500 font-medium mb-1">{{ t('底部印设子名（可选）', 'Card Name Overlay') }}</span>
              <input
                v-model="cardNameOverlay"
                type="text"
                :placeholder="t('例：极地白狐 · 雪团', 'e.g. Snowball')"
                class="w-full rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-sm"
              />
            </label>
            <label class="block">
              <span class="block text-stone-500 font-medium mb-1">{{ t('底部印社媒账号（可选）', 'Social Handle Overlay') }}</span>
              <input
                v-model="cardHandleOverlay"
                type="text"
                :placeholder="t('例：小红书/B站 @白茶狐', 'e.g. @ArcticFox')"
                class="w-full rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-sm"
              />
            </label>
          </div>
        </div>
      </div>

      <!-- Right Live A4 Sheet Preview -->
      <div class="lg:col-span-7 rounded-2xl bg-white border border-stone-200 p-4 sm:p-5 shadow-xs space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="font-bold text-stone-900 text-sm sm:text-base">
              {{ t('A4 实寸拼版预览', 'Live A4 Imposition Preview') }}
            </h3>
            <p class="text-xs text-stone-500">
              {{ previewMeta || `${activeLayout.cols}×${activeLayout.rows} = ${activeLayout.totalSlots} 枚` }} ·
              {{ t('导出分辨率 300 DPI，打印店/家用打印机选「100% 实际大小」即可精准套裁', 'Exports at 300 DPI — print at 100% actual size') }}
            </p>
          </div>
          <button
            type="button"
            class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-stone-200 text-xs font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
            @click="renderPreviewSheet"
          >
            <RefreshCw class="w-3.5 h-3.5" />
            {{ t('刷新', 'Refresh') }}
          </button>
        </div>

        <div class="rounded-xl bg-stone-100 p-3 sm:p-5 flex items-center justify-center border border-stone-200/80">
          <img
            v-if="previewUrl"
            :src="previewUrl"
            alt="A4 Imposition Preview"
            class="max-h-[760px] w-auto max-w-full rounded-lg shadow-lg border border-stone-300 bg-white"
          />
          <div v-else class="py-20 text-xs text-stone-500">
            {{ t('正在生成 A4 拼版预览...', 'Rendering A4 preview...') }}
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
