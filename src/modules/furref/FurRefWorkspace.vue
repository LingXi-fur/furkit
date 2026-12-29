<script setup lang="ts">
import { sampleArt } from '../sampleArt'
import { computed, onUnmounted, ref, watch } from 'vue'
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ImagePlus,
  Loader2,
  MapPin,
  Palette,
  Pipette,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-vue-next'
import {
  buildCommissionBriefText,
  createDemoFursonaRef,
  DEFAULT_USAGE_RULES,
  extractPaletteFromRgba,
  isLightHex,
  parseFursonaRefJson,
  rgbToHex,
  type FursonaRefData,
} from './core/refSheetLogic'
import { renderFursonaRefSheet } from './core/refSheetRenderer'
import { useLocale } from '../../i18n'

const STORAGE_KEY = 'furkit:furref:v1'

function loadSavedRef(): FursonaRefData {
  if (typeof window === 'undefined') return createDemoFursonaRef()
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    return raw ? parseFursonaRefJson(raw) : createDemoFursonaRef()
  } catch {
    return createDemoFursonaRef()
  }
}

const { t, isZh } = useLocale()
const refData = ref<FursonaRefData>(loadSavedRef())
const imageSrc = ref(sampleArt())
const imageElRef = ref<HTMLImageElement | null>(null)
const fileInputRef = ref<HTMLInputElement | null>(null)
const jsonInputRef = ref<HTMLInputElement | null>(null)

const interactMode = ref<'eyedropper' | 'pin'>('eyedropper')
const newTagInput = ref('')
const isExporting = ref(false)
const renderedPreviewUrl = ref('')
const copiedKey = ref('')
const notice = ref('')

watch(
  refData,
  (val) => {
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(val)) } catch { notice.value = t('无法自动保存，请导出备份', 'Export a backup. Autosave unavailable.') }
  },
  { deep: true },
)

const briefText = computed(() => buildCommissionBriefText(refData.value, isZh.value))

function showNotice(msg: string) {
  notice.value = msg
  setTimeout(() => {
    if (notice.value === msg) notice.value = ''
  }, 2600)
}

function handleUploadImage(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  if (imageSrc.value.startsWith('blob:')) URL.revokeObjectURL(imageSrc.value)
  imageSrc.value = URL.createObjectURL(file)
  input.value = ''
}

function handleImageClick(e: MouseEvent) {
  const img = imageElRef.value
  if (!img || !img.naturalWidth) return
  const rect = img.getBoundingClientRect()
  const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
  const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))

  if (interactMode.value === 'pin') {
    refData.value.pins.push({
      id: `pin-${Date.now()}`,
      x: Number(nx.toFixed(3)),
      y: Number(ny.toFixed(3)),
      label: t(`细节标注 #${refData.value.pins.length + 1}`, `Detail #${refData.value.pins.length + 1}`),
      asymmetricWarning: false,
    })
    showNotice(t('已在图片上添加特征标注点，可在下方编辑说明', 'Added detail callout pin!'))
    return
  }

  // Eyedropper mode: sample 3x3 average pixel on offscreen canvas for clean fur color!
  const canvas = document.createElement('canvas')
  canvas.width = img.naturalWidth
  canvas.height = img.naturalHeight
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return
  ctx.drawImage(img, 0, 0)
  const px = Math.max(1, Math.min(img.naturalWidth - 2, Math.round(nx * img.naturalWidth)))
  const py = Math.max(1, Math.min(img.naturalHeight - 2, Math.round(ny * img.naturalHeight)))
  const sample = ctx.getImageData(px - 1, py - 1, 3, 3).data
  let sr = 0
  let sg = 0
  let sb = 0
  for (let i = 0; i < sample.length; i += 4) {
    sr += sample[i]
    sg += sample[i + 1]
    sb += sample[i + 2]
  }
  const hex = rgbToHex(sr / 9, sg / 9, sb / 9)
  refData.value.swatches.push({
    id: `sw-${Date.now()}`,
    label: t(`吸取色 #${refData.value.swatches.length + 1}`, `Color #${refData.value.swatches.length + 1}`),
    hex,
  })
  showNotice(t(`已吸取颜色 ${hex} 加入色板！`, `Sampled ${hex} into palette!`))
}

function handleAutoExtractPalette() {
  const img = imageElRef.value
  if (!img || !img.naturalWidth) return
  const canvas = document.createElement('canvas')
  const size = 128
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return
  ctx.drawImage(img, 0, 0, size, size)
  const data = ctx.getImageData(0, 0, size, size).data
  const extracted = extractPaletteFromRgba(data, size, size, 6)
  if (extracted.length > 0) {
    refData.value.swatches = extracted
    showNotice(t(`已自动提取 ${extracted.length} 个主毛色色块！`, `Extracted ${extracted.length} dominant colors!`))
  }
}

function addPersonalityTag() {
  const txt = newTagInput.value.trim()
  if (!txt) return
  if (!refData.value.personalityTags.includes(txt)) {
    refData.value.personalityTags.push(txt)
  }
  newTagInput.value = ''
}

function toggleRule(rule: string) {
  if (refData.value.usageRules.includes(rule)) {
    refData.value.usageRules = refData.value.usageRules.filter((r) => r !== rule)
  } else {
    refData.value.usageRules.push(rule)
  }
}

async function handleRenderAndDownload(downloadNow: boolean) {
  isExporting.value = true
  try {
    if (renderedPreviewUrl.value.startsWith('blob:')) {
      URL.revokeObjectURL(renderedPreviewUrl.value)
    }
    const res = await renderFursonaRefSheet(refData.value, imageSrc.value)
    renderedPreviewUrl.value = res.dataUrl
    if (downloadNow) {
      const a = document.createElement('a')
      a.href = res.dataUrl
      const safeName = (refData.value.name || 'Fursona').replace(/[\\/:*?"<>|\s]+/g, '_')
      a.download = `${safeName}_兽设说明书_FurRef.png`
      document.body.appendChild(a)
      a.click()
      a.remove()
      showNotice(t(`已导出高清兽设说明书 (${res.width}×${res.height}px PNG)！`, `Exported HD Ref Sheet (${res.width}×${res.height})!`))
    }
  } finally {
    isExporting.value = false
  }
}

async function copyText(text: string, key: string) {
  await navigator.clipboard.writeText(text)
  copiedKey.value = key
  setTimeout(() => {
    if (copiedKey.value === key) copiedKey.value = ''
  }, 1800)
}

function exportJsonBackup() {
  const blob = new Blob([JSON.stringify(refData.value, null, 2)], {
    type: 'application/json;charset=utf-8',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${(refData.value.name || 'Fursona').replace(/\s+/g, '_')}.furref.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

async function importJsonBackup(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  try {
    refData.value = parseFursonaRefJson(await file.text())
    showNotice(t('已导入兽设档案！', 'Imported FurRef profile!'))
  } catch (err) {
    showNotice(err instanceof Error ? err.message : t('导入失败', 'Import failed'))
  }
  input.value = ''
}

onUnmounted(() => {
  if (imageSrc.value.startsWith('blob:')) URL.revokeObjectURL(imageSrc.value)
  if (renderedPreviewUrl.value.startsWith('blob:')) URL.revokeObjectURL(renderedPreviewUrl.value)
})
</script>

<template>
  <section class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
    <input ref="fileInputRef" type="file" accept="image/*" class="hidden" @change="handleUploadImage" />
    <input ref="jsonInputRef" type="file" accept=".json" class="hidden" @change="importJsonBackup" />

    <!-- Header -->
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <div class="inline-flex items-center gap-1.5 text-xs font-bold text-rose-800 bg-rose-100 px-2.5 py-1 rounded-full mb-2">
          <Palette class="w-3.5 h-3.5" />
          FurRef · {{ t('兽设说明书 & 约稿色卡生成器', 'Fursona Reference Sheet Builder') }}
        </div>
        <h1 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-stone-900">
          🎨 {{ t('兽设说明书 · 点图吸色、标左右不对称、一键出约稿图', 'FurRef · Eyedropper, Pin Callouts & HD Ref Sheet') }}
        </h1>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <button
          type="button"
          class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-xs font-semibold text-stone-700 cursor-pointer"
          @click="exportJsonBackup"
        >
          <Download class="w-3.5 h-3.5" />
          {{ t('导出设档 .json', 'Save .json') }}
        </button>
        <button
          type="button"
          class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-xs font-semibold text-stone-700 cursor-pointer"
          @click="jsonInputRef?.click()"
        >
          <Upload class="w-3.5 h-3.5" />
          {{ t('导入设档', 'Load .json') }}
        </button>
        <button
          type="button"
          :disabled="isExporting"
          class="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-bold shadow-sm cursor-pointer disabled:opacity-50"
          @click="handleRenderAndDownload(true)"
        >
          <Loader2 v-if="isExporting" class="w-4 h-4 animate-spin" />
          <Download v-else class="w-4 h-4" />
          {{ t('导出高清说明书 PNG', 'Export HD Sheet PNG') }}
        </button>
      </div>
    </div>

    <p v-if="notice" class="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2 text-xs font-bold text-emerald-800">
      ✓ {{ notice }}
    </p>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <!-- Left: Interactive Image Eyedropper & Pin Annotator -->
      <div class="lg:col-span-6 space-y-5">
        <div class="rounded-2xl bg-white border border-stone-200 p-4 sm:p-5 shadow-xs space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="inline-flex rounded-xl bg-stone-100 p-1 text-xs font-bold">
              <button
                type="button"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition cursor-pointer"
                :class="interactMode === 'eyedropper' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600'"
                @click="interactMode = 'eyedropper'"
              >
                <Pipette class="w-3.5 h-3.5 text-amber-600" />
                {{ t('点图吸色模式', 'Eyedropper Mode') }}
              </button>
              <button
                type="button"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition cursor-pointer"
                :class="interactMode === 'pin' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600'"
                @click="interactMode = 'pin'"
              >
                <MapPin class="w-3.5 h-3.5 text-rose-600" />
                {{ t('点图标注细节图钉', 'Add Detail Pins') }}
              </button>
            </div>

            <div class="flex items-center gap-1.5">
              <button
                type="button"
                class="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-bold cursor-pointer"
                @click="handleAutoExtractPalette"
              >
                <Wand2 class="w-3.5 h-3.5" />
                {{ t('一键自动提取主色板', 'Auto Palette') }}
              </button>
              <button
                type="button"
                class="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold cursor-pointer"
                @click="fileInputRef?.click()"
              >
                <ImagePlus class="w-3.5 h-3.5" />
                {{ t('换设图', 'Upload') }}
              </button>
            </div>
          </div>

          <p v-if="imageSrc.startsWith('data:')" class="text-xs text-amber-800">{{ t('当前为示意图。设定文件不含原图，请重新选择你的图片后导出。', 'Example art. Reconnect your own image after opening a saved profile.') }}</p>
          <!-- Interactive Canvas Image Stage -->
          <div class="relative rounded-xl overflow-hidden bg-stone-100 border border-stone-200 flex items-center justify-center">
            <div class="relative inline-block max-w-full">
              <img
                ref="imageElRef"
                :src="imageSrc"
                crossorigin="anonymous"
                alt="Fursona Reference"
                class="block max-h-[460px] w-auto max-w-full object-contain select-none"
                :class="interactMode === 'eyedropper' ? 'cursor-crosshair' : 'cursor-cell'"
                @click="handleImageClick"
              />
              <!-- Render Interactive Numbered Pins -->
              <div
                v-for="(pin, idx) in refData.pins"
                :key="pin.id"
                class="absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full border-2 border-white text-white font-mono font-black text-xs flex items-center justify-center shadow-md pointer-events-none"
                :class="pin.asymmetricWarning ? 'bg-rose-600' : 'bg-amber-600'"
                :style="{ left: `${pin.x * 100}%`, top: `${pin.y * 100}%` }"
              >
                {{ idx + 1 }}
              </div>
            </div>
          </div>

          <!-- Color Palette Swatches Editor -->
          <div class="space-y-2.5 pt-2 border-t border-stone-100">
            <div class="flex items-center justify-between text-xs">
              <span class="font-bold text-stone-800">
                🎨 {{ t(`兽设色板（共 ${refData.swatches.length} 色 · 点击色块复制 HEX）`, `Color Palette (${refData.swatches.length})`) }}
              </span>
              <button
                type="button"
                class="inline-flex items-center gap-0.5 text-amber-700 font-bold hover:underline cursor-pointer"
                @click="
                  refData.swatches.push({
                    id: `sw-${Date.now()}`,
                    label: '新增色',
                    hex: '#F59E0B',
                  })
                "
              >
                <Plus class="w-3.5 h-3.5" /> {{ t('手动加色', 'Add') }}
              </button>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div
                v-for="sw in refData.swatches"
                :key="sw.id"
                class="flex items-center gap-2 p-2 rounded-xl border border-stone-200 bg-stone-50"
              >
                <input
                  v-model="sw.hex"
                  type="color"
                  class="w-9 h-9 rounded-lg cursor-pointer border border-stone-300 shrink-0"
                />
                <div class="min-w-0 flex-1 space-y-1">
                  <input
                    v-model="sw.label"
                    type="text"
                    class="w-full text-xs font-bold text-stone-800 bg-transparent focus:outline-none border-b border-transparent focus:border-amber-500"
                  />
                  <button
                    type="button"
                    class="inline-flex items-center gap-1 text-[11px] font-mono px-1.5 py-0.5 rounded cursor-pointer"
                    :style="{
                      backgroundColor: sw.hex,
                      color: isLightHex(sw.hex) ? '#18181b' : '#ffffff',
                    }"
                    @click="copyText(sw.hex.toUpperCase(), sw.id)"
                  >
                    {{ copiedKey === sw.id ? '已复制!' : sw.hex.toUpperCase() }}
                  </button>
                </div>
                <button
                  type="button"
                  class="p-1 text-stone-400 hover:text-rose-600 cursor-pointer"
                  @click="refData.swatches = refData.swatches.filter((x) => x.id !== sw.id)"
                >
                  <Trash2 class="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          <!-- Pin Callouts Editor -->
          <div class="space-y-2 pt-2 border-t border-stone-100">
            <span class="block text-xs font-bold text-stone-800">
              📍 {{ t(`图钉细节标注（${refData.pins.length} 个 · 勾选红色警告突出左右不对称）`, `Annotated Pins (${refData.pins.length})`) }}
            </span>

            <div
              v-for="(pin, idx) in refData.pins"
              :key="pin.id"
              class="flex items-center gap-2 text-xs"
            >
              <span
                class="w-6 h-6 rounded-full text-white font-mono font-bold flex items-center justify-center shrink-0"
                :class="pin.asymmetricWarning ? 'bg-rose-600' : 'bg-amber-600'"
              >
                {{ idx + 1 }}
              </span>
              <input
                v-model="pin.label"
                type="text"
                class="flex-1 rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 focus:border-amber-500 focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                class="inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-bold shrink-0 cursor-pointer"
                :class="pin.asymmetricWarning ? 'bg-rose-50 border-rose-300 text-rose-800' : 'bg-white border-stone-200 text-stone-500'"
                :title="t('标记为左右不对称/易画反', 'Flag as asymmetric')"
                @click="pin.asymmetricWarning = !pin.asymmetricWarning"
              >
                <AlertTriangle class="w-3 h-3" />
                {{ t('不对称', 'Asym') }}
              </button>
              <button
                type="button"
                class="p-1 text-stone-400 hover:text-rose-600 cursor-pointer"
                @click="refData.pins = refData.pins.filter((p) => p.id !== pin.id)"
              >
                <Trash2 class="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Right: Structured Fursona Details + Live Export Preview -->
      <div class="lg:col-span-6 space-y-5">
        <div class="rounded-2xl bg-white border border-stone-200 p-5 shadow-xs space-y-4">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label class="block">
              <span class="block font-semibold text-stone-600 mb-1">{{ t('设子名', 'Fursona Name') }}</span>
              <input v-model="refData.name" type="text" class="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-sm font-bold" />
            </label>
            <label class="block">
              <span class="block font-semibold text-stone-600 mb-1">{{ t('英文名（可选）', 'English Name') }}</span>
              <input v-model="refData.englishName" type="text" class="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-sm" />
            </label>
            <label class="block">
              <span class="block font-semibold text-stone-600 mb-1">{{ t('物种 / 混血设定', 'Species') }}</span>
              <input v-model="refData.species" type="text" class="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-sm" />
            </label>
            <label class="block">
              <span class="block font-semibold text-stone-600 mb-1">{{ t('身高 / 体型', 'Height / Build') }}</span>
              <input v-model="refData.heightBuild" type="text" class="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-sm" />
            </label>
            <label class="block">
              <span class="block font-semibold text-stone-600 mb-1">{{ t('设主署名', 'Owner') }}</span>
              <input v-model="refData.ownerHandle" type="text" class="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-sm" />
            </label>
            <label class="block">
              <span class="block font-semibold text-stone-600 mb-1">{{ t('设师 / 装师署名', 'Designer / Maker') }}</span>
              <input v-model="refData.designerCredit" type="text" class="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-sm" />
            </label>
          </div>

          <!-- Personality Tags -->
          <div class="space-y-2 text-xs">
            <span class="block font-semibold text-stone-600">{{ t('性格 / 氛围标签', 'Personality Tags') }}</span>
            <div class="flex flex-wrap gap-1.5">
              <span
                v-for="tag in refData.personalityTags"
                :key="tag"
                class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 font-semibold"
              >
                #{{ tag }}
                <button
                  type="button"
                  class="text-amber-600 hover:text-rose-600 cursor-pointer"
                  @click="refData.personalityTags = refData.personalityTags.filter((x) => x !== tag)"
                >
                  ×
                </button>
              </span>
              <div class="inline-flex gap-1">
                <input
                  v-model="newTagInput"
                  type="text"
                  :placeholder="t('加标签...', 'Add tag...')"
                  class="w-24 rounded-full border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs"
                  @keyup.enter="addPersonalityTag"
                />
                <button type="button" class="px-2 rounded-full bg-stone-200 font-bold cursor-pointer" @click="addPersonalityTag">
                  +
                </button>
              </div>
            </div>
          </div>

          <label class="block text-xs">
            <span class="block font-bold text-rose-700 mb-1">⚠️ {{ t('左右不对称 / 易画反特别提醒', 'Asymmetry / Left-Right Warning') }}</span>
            <textarea
              v-model="refData.asymmetryNotes"
              rows="2"
              class="w-full rounded-xl border border-rose-200 bg-rose-50/40 px-3 py-2 text-sm focus:border-rose-400 focus:bg-white focus:outline-none"
            />
          </label>

          <label class="block text-xs">
            <span class="block font-semibold text-stone-700 mb-1">🌟 {{ t('不可省略的特征细节', 'Must-Keep Details') }}</span>
            <textarea
              v-model="refData.mustKeepDetails"
              rows="2"
              class="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm focus:border-amber-500 focus:bg-white focus:outline-none"
            />
          </label>

          <label class="block text-xs">
            <span class="block font-semibold text-stone-700 mb-1">🚫 {{ t('绘制雷点 / 请勿绘制', 'Do Not Draw') }}</span>
            <textarea
              v-model="refData.doNotDraw"
              rows="2"
              class="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm focus:border-amber-500 focus:bg-white focus:outline-none"
            />
          </label>

          <!-- Permissions Chips -->
          <div class="flex flex-wrap gap-1.5 text-xs">
            <button
              v-for="rule in DEFAULT_USAGE_RULES"
              :key="rule"
              type="button"
              class="px-2.5 py-1 rounded-full border font-semibold transition cursor-pointer"
              :class="refData.usageRules.includes(rule) ? 'bg-stone-900 text-white border-stone-900' : 'bg-stone-50 text-stone-600 border-stone-200'"
              @click="toggleRule(rule)"
            >
              {{ rule }}
            </button>
          </div>

          <!-- Theme & Orientation Controls -->
          <div class="grid grid-cols-2 gap-3 pt-3 border-t border-stone-100 text-xs">
            <label class="block">
              <span class="block font-semibold text-stone-600 mb-1">{{ t('排版风格', 'Theme') }}</span>
              <select v-model="refData.theme" class="w-full rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-sm">
                <option value="warm-studio">{{ t('暖纸画册风', 'Warm Studio') }}</option>
                <option value="darkroom">{{ t('暗房霓虹风', 'Darkroom') }}</option>
                <option value="clean-white">{{ t('极简纯白（最利吸色）', 'Clean Print White') }}</option>
              </select>
            </label>
            <label class="block">
              <span class="block font-semibold text-stone-600 mb-1">{{ t('画幅方向', 'Layout') }}</span>
              <select v-model="refData.orientation" class="w-full rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-sm">
                <option value="landscape">{{ t('横版 2400×1600（推荐）', 'Landscape 2400×1600') }}</option>
                <option value="portrait">{{ t('竖版 1600×2250（适合手机）', 'Portrait 1600×2250') }}</option>
              </select>
            </label>
          </div>

          <div class="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              :disabled="isExporting"
              class="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs sm:text-sm font-bold cursor-pointer"
              @click="handleRenderAndDownload(false)"
            >
              <Sparkles class="w-4 h-4 text-amber-400" />
              {{ t('刷新高清说明书预览', 'Refresh Preview') }}
            </button>
            <button
              type="button"
              class="inline-flex items-center gap-1.5 py-2.5 px-4 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-800 text-xs sm:text-sm font-bold cursor-pointer"
              @click="copyText(briefText, 'brief')"
            >
              <Check v-if="copiedKey === 'brief'" class="w-4 h-4 text-emerald-600" />
              <Copy v-else class="w-4 h-4" />
              {{ copiedKey === 'brief' ? t('已复制文字版!', 'Copied Brief!') : t('复制文字约稿说明', 'Copy Text Brief') }}
            </button>
          </div>
        </div>

        <!-- Rendered HD Sheet Preview -->
        <div v-if="renderedPreviewUrl" class="rounded-2xl bg-white border border-stone-200 p-4 shadow-xs space-y-2">
          <div class="flex items-center justify-between text-xs font-bold text-stone-700">
            <span>{{ t('高清兽设说明书导出预览', 'HD Export Preview') }}</span>
            <button
              type="button"
              class="text-amber-700 hover:underline cursor-pointer"
              @click="handleRenderAndDownload(true)"
            >
              {{ t('下载原图 PNG', 'Download PNG') }}
            </button>
          </div>
          <img :src="renderedPreviewUrl" alt="Ref Sheet Preview" class="w-full rounded-xl border border-stone-200 shadow-xs" />
        </div>
      </div>
    </div>
  </section>
</template>
