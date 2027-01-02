<script setup lang="ts">
import {
  Check,
  Copy,
  Download,
  ImagePlus,
  Pipette,
  Plus,
  Search,
  Sparkles,
  SwatchBook,
  Trash2,
  Wand2,
} from 'lucide-vue-next'
import { computed, onUnmounted, ref } from 'vue'
import { useLocale } from '../../i18n'
import {
  analyzeFursonaContrast,
  buildMakerSwatchListText,
  decodeStudioPaletteToken,
  extractDominantColorsFromRgba,
  findNearestFurSwatches,
  normalizeHex,
  rgbToHex,
  type FurPaletteSlot,
} from './core/colorMatch'
import { FAUX_FUR_SWATCHES, type FurColorFamily } from './core/furSwatchData'
import { renderFurSwatchCardCanvas } from './core/swatchCardRenderer'

const { t, isZh } = useLocale()

function loadStudioPaletteFromUrl() {
  if (typeof window === 'undefined') return null
  const combined = `${window.location.hash}&${window.location.search}`
  const m = combined.match(/studio=([A-Za-z0-9_-]+)/)
  return m?.[1] ? decodeStudioPaletteToken(m[1]) : null
}

const studioImport = loadStudioPaletteFromUrl()

const characterName = ref(
  studioImport?.name
    ? `${studioImport.name} · Fursuit 毛料选色`
    : '白茶狐 · Fursuit 毛料选色',
)
const imageUrl = ref<string | null>(null)
const isDemoImg = ref(false)
const imageElRef = ref<HTMLImageElement | null>(null)
const fileInputRef = ref<HTMLInputElement | null>(null)
const manualHex = ref(studioImport?.slots[0]?.hex ?? '#AEDBF5')
const copiedList = ref(false)
const libraryQuery = ref('')
const libraryFamily = ref<'all' | FurColorFamily>('all')

function createSlot(hex: string, roleLabel: string): FurPaletteSlot {
  const norm = normalizeHex(hex)
  const matches = findNearestFurSwatches(norm, 3)
  return {
    id: `slot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    sourceHex: norm,
    roleLabel,
    selectedSwatchId: matches[0]?.swatch.id ?? '',
    matches,
  }
}

const slots = ref<FurPaletteSlot[]>(
  studioImport
    ? studioImport.slots.map((s) => createSlot(s.hex, isZh.value ? s.roleZh : s.roleEn))
    : [
        createSlot('#F5F6FA', '主毛色（头/身）'),
        createSlot('#AEDBF5', '冰蓝花纹 / 围巾'),
        createSlot('#3E424A', '耳尖 / 爪尖深色'),
        createSlot('#F4B8CA', '内耳 / 肉垫粉'),
      ],
)

const roleSuggestionsZh = ['主毛色', '副色/腹毛', '花纹点缀', '耳尖/尾尖', '内耳/肉垫', '毛发/鬃毛']

const contrastAdvice = computed(() =>
  analyzeFursonaContrast(slots.value.map((s) => s.sourceHex)),
)

const makerListText = computed(() =>
  buildMakerSwatchListText(slots.value, characterName.value, isZh.value),
)

const filteredLibrary = computed(() => {
  const q = libraryQuery.value.trim().toLowerCase()
  return FAUX_FUR_SWATCHES.filter((sw) => {
    if (libraryFamily.value !== 'all' && sw.family !== libraryFamily.value) return false
    if (!q) return true
    return (
      sw.zhName.toLowerCase().includes(q) ||
      sw.enName.toLowerCase().includes(q) ||
      sw.marketRef.toLowerCase().includes(q) ||
      sw.hex.toLowerCase().includes(q)
    )
  })
})

function setImageSource(url: string, demo: boolean) {
  if (imageUrl.value && !isDemoImg.value) {
    URL.revokeObjectURL(imageUrl.value)
  }
  imageUrl.value = url
  isDemoImg.value = demo
}

function onFileChange(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || !file.type.startsWith('image/')) return
  setImageSource(URL.createObjectURL(file), false)
}

function loadDemoImage(path: string, title: string) {
  characterName.value = title
  setImageSource(path, true)
  setTimeout(() => {
    extractFromLoadedImage()
  }, 180)
}

function getOffscreenImageData(img: HTMLImageElement, maxSide = 260) {
  const nw = img.naturalWidth
  const nh = img.naturalHeight
  if (!nw || !nh) return null
  const scale = Math.min(1, maxSide / Math.max(nw, nh))
  const w = Math.max(1, Math.round(nw * scale))
  const h = Math.max(1, Math.round(nh * scale))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null
  ctx.drawImage(img, 0, 0, w, h)
  return ctx.getImageData(0, 0, w, h)
}

function extractFromLoadedImage() {
  const img = imageElRef.value
  if (!img || !img.complete || !img.naturalWidth) return
  const imgData = getOffscreenImageData(img, 240)
  if (!imgData) return
  const colors = extractDominantColorsFromRgba(imgData.data, imgData.width, imgData.height, 6)
  if (colors.length > 0) {
    slots.value = colors.map((hex, i) =>
      createSlot(hex, isZh.value ? roleSuggestionsZh[i] || `色块 ${i + 1}` : `Color ${i + 1}`),
    )
  }
}

function onClickImageEyedropper(e: MouseEvent) {
  const img = imageElRef.value
  if (!img || !img.complete || !img.naturalWidth) return
  const rect = img.getBoundingClientRect()
  const relX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
  const relY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))

  const canvas = document.createElement('canvas')
  canvas.width = img.naturalWidth
  canvas.height = img.naturalHeight
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return
  ctx.drawImage(img, 0, 0)
  const px = Math.min(img.naturalWidth - 1, Math.floor(relX * img.naturalWidth))
  const py = Math.min(img.naturalHeight - 1, Math.floor(relY * img.naturalHeight))
  const pixel = ctx.getImageData(px, py, 1, 1).data
  const hex = rgbToHex(pixel[0], pixel[1], pixel[2])

  const label = isZh.value
    ? roleSuggestionsZh[slots.value.length] || `取色 #${slots.value.length + 1}`
    : `Sample #${slots.value.length + 1}`
  slots.value.push(createSlot(hex, label))
}

function addManualColor(hexVal?: string, labelOverride?: string) {
  const targetHex = normalizeHex(hexVal || manualHex.value)
  const label =
    labelOverride ||
    (isZh.value
      ? roleSuggestionsZh[slots.value.length] || `毛色 #${slots.value.length + 1}`
      : `Zone #${slots.value.length + 1}`)
  slots.value.push(createSlot(targetHex, label))
}

function removeSlot(id: string) {
  slots.value = slots.value.filter((s) => s.id !== id)
}

async function copyMakerList() {
  try {
    await navigator.clipboard.writeText(makerListText.value)
    copiedList.value = true
    setTimeout(() => (copiedList.value = false), 2000)
  } catch {
    // ignore
  }
}

async function downloadSwatchCardPng() {
  if (!slots.value.length) return
  const canvas = await renderFurSwatchCardCanvas(
    characterName.value,
    slots.value,
    imageUrl.value,
    isZh.value,
  )
  canvas.toBlob((blob) => {
    if (!blob) return
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `FurPalette_${characterName.value.replace(/[\\/:*?"<>|\s]+/g, '_') || 'Swatches'}.png`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1500)
  }, 'image/png')
}

onUnmounted(() => {
  if (imageUrl.value && !isDemoImg.value) {
    URL.revokeObjectURL(imageUrl.value)
  }
})
</script>

<template>
  <main class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
    <!-- Top Header -->
    <section class="rounded-3xl bg-white border border-stone-200 p-5 sm:p-6 shadow-xs space-y-4">
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div class="flex items-center gap-3">
          <span class="w-10 h-10 rounded-xl bg-fuchsia-600 text-white flex items-center justify-center shadow-xs shrink-0">
            <SwatchBook class="w-5 h-5" />
          </span>
          <div>
            <h1 class="text-xl sm:text-2xl font-extrabold text-stone-900">
              {{ t('兽设毛色 → 人造毛料匹配工坊 · FurPalette', 'Fursona to Faux-Fur Swatch Matcher · FurPalette') }}
            </h1>
            <p class="text-xs sm:text-sm text-stone-500">
              {{
                t(
                  '上传兽设图点图吸色或一键提取主毛色，基于 CIE Lab 感知色差精准匹配 42 种常见兽装人造毛料色号，导出 1600px 装师采购色卡 PNG。',
                  'Pick or extract colors from your fursona ref sheet to match 42 common faux-fur swatches via CIE Lab ΔE, check fursuit contrast, and export a 1600px maker swatch sheet.',
                )
              }}
            </p>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-bold transition cursor-pointer"
            @click="loadDemoImage('./demo/DSC_8012.jpg', '极地白狐 · 毛料色卡')"
          >
            <Sparkles class="w-3.5 h-3.5" />
            {{ t('演示白狐', 'Demo Arctic Fox') }}
          </button>
          <button
            type="button"
            class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-orange-50 hover:bg-orange-100 border border-orange-200 text-orange-900 text-xs font-bold transition cursor-pointer"
            @click="loadDemoImage('./demo/DSC_8019.jpg', '炽焰柴狼 · 毛料色卡')"
          >
            🦊 {{ t('演示柴狼', 'Demo Shiba Wolf') }}
          </button>
          <button
            type="button"
            class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-700 text-white text-xs font-bold shadow-xs transition cursor-pointer"
            @click="fileInputRef?.click()"
          >
            <ImagePlus class="w-3.5 h-3.5" />
            {{ t('上传兽设图 / 毛片', 'Upload Ref Sheet') }}
          </button>
          <input ref="fileInputRef" type="file" accept="image/*" class="hidden" @change="onFileChange" />
        </div>
      </div>
    </section>

    <!-- Main 2-Column Workspace -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <!-- Left: Eyedropper Canvas + Manual Picker + Contrast Advisor -->
      <section class="lg:col-span-5 space-y-4">
        <div class="rounded-3xl bg-white border border-stone-200 p-4 sm:p-5 shadow-xs space-y-3">
          <div class="flex items-center justify-between gap-2">
            <span class="inline-flex items-center gap-1.5 text-xs font-extrabold text-stone-800">
              <Pipette class="w-4 h-4 text-fuchsia-600" />
              {{ imageUrl ? t('点击设图任意位置精准吸色', 'Click anywhere on image to sample') : t('上传设图吸色，或直接用下方色盘添加', 'Upload a ref sheet or pick colors below') }}
            </span>
            <button
              v-if="imageUrl"
              type="button"
              class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-fuchsia-50 hover:bg-fuchsia-100 text-fuchsia-800 text-[11px] font-bold transition cursor-pointer"
              @click="extractFromLoadedImage"
            >
              <Wand2 class="w-3.5 h-3.5" />
              {{ t('自动提取 6 主色', 'Auto-Extract 6') }}
            </button>
          </div>

          <div
            v-if="imageUrl"
            class="rounded-2xl bg-stone-100 border border-stone-200 overflow-hidden flex items-center justify-center"
          >
            <img
              ref="imageElRef"
              :src="imageUrl"
              crossorigin="anonymous"
              alt="Fursona Reference"
              class="max-h-[380px] w-auto object-contain cursor-crosshair select-none"
              @click="onClickImageEyedropper"
            />
          </div>
          <div
            v-else
            class="rounded-2xl border-2 border-dashed border-stone-300 bg-stone-50/70 py-14 px-4 text-center space-y-3"
          >
            <p class="text-xs font-bold text-stone-600">
              {{ t('点击上方「上传兽设图」或试玩演示样例，即可在图上直接吸色找毛料！', 'Upload a fursona ref sheet or click a demo above to sample fur colors!') }}
            </p>
            <button
              type="button"
              class="px-4 py-2 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-700 text-white text-xs font-bold cursor-pointer"
              @click="fileInputRef?.click()"
            >
              {{ t('选择本地兽设图', 'Choose Image') }}
            </button>
          </div>

          <!-- Manual Color Adder -->
          <div class="flex items-center gap-2 pt-2 border-t border-stone-100">
            <input
              v-model="manualHex"
              type="color"
              class="w-10 h-10 rounded-xl border border-stone-200 cursor-pointer shrink-0"
            />
            <input
              v-model="manualHex"
              type="text"
              class="flex-1 px-3 py-2 rounded-xl border border-stone-200 font-mono text-xs font-bold uppercase focus:border-fuchsia-500 focus:outline-none"
              placeholder="#AEDBF5"
            />
            <button
              type="button"
              class="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-fuchsia-600 text-white text-xs font-bold transition cursor-pointer shrink-0"
              @click="addManualColor()"
            >
              <Plus class="w-3.5 h-3.5" />
              {{ t('匹配毛料', 'Match') }}
            </button>
          </div>
        </div>

        <!-- Fursuit Contrast Advisor -->
        <div class="rounded-2xl bg-white border border-stone-200 p-4 sm:p-5 shadow-xs space-y-3">
          <div class="flex items-center justify-between">
            <h2 class="text-xs font-extrabold text-stone-900">
              🔍 {{ t('毛装配色对比度体检 & 瞳色/肉垫建议', 'Fursuit Contrast Check & Accent Tips') }}
            </h2>
            <span
              class="px-2 py-0.5 rounded-full text-[11px] font-bold"
              :class="
                contrastAdvice.lowContrastWarning
                  ? 'bg-amber-100 text-amber-900'
                  : 'bg-emerald-100 text-emerald-800'
              "
            >
              {{ contrastAdvice.lowContrastWarning ? t('对比度偏低', 'Low Contrast') : t(`最大反差 ${contrastAdvice.maxPairContrast}:1`, `Max ${contrastAdvice.maxPairContrast}:1`) }}
            </span>
          </div>
          <p class="text-xs text-stone-600 leading-relaxed">
            {{
              contrastAdvice.lowContrastWarning
                ? t(
                    '⚠️ 当前毛色明暗差距较小：长毛人造毛在展馆灯光下边缘会发虚，建议加深花纹色或加一圈深色过渡色，出片更立体！',
                    '⚠️ Current colors have low luminance contrast — subtle markings may blend together in fluffy long-pile fur.',
                  )
                : t(
                    '✅ 配色明暗层次清晰！在兽聚室内强光或外景拍照时，花纹轮廓与毛流都会非常出片。',
                    '✅ Great luminance separation! Markings will stay crisp and photogenic in fursuit form.',
                  )
            }}
          </p>

          <div class="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              class="flex items-center gap-2 p-2 rounded-xl border border-stone-200 hover:border-fuchsia-400 text-left transition cursor-pointer"
              @click="addManualColor(contrastAdvice.suggestedEyeHex, t('推荐瞳色点缀', 'Suggested Eyes'))"
            >
              <span
                class="w-7 h-7 rounded-lg border border-black/10 shrink-0"
                :style="{ backgroundColor: contrastAdvice.suggestedEyeHex }"
              />
              <div class="min-w-0">
                <p class="text-[11px] font-extrabold text-stone-800">{{ t('推荐亮眼瞳色', 'Pop Eye Color') }}</p>
                <p class="text-[10px] font-mono text-stone-400">{{ contrastAdvice.suggestedEyeHex }} +</p>
              </div>
            </button>
            <button
              type="button"
              class="flex items-center gap-2 p-2 rounded-xl border border-stone-200 hover:border-fuchsia-400 text-left transition cursor-pointer"
              @click="addManualColor(contrastAdvice.suggestedPawpadHex, t('推荐肉垫/内耳', 'Suggested Pawpads'))"
            >
              <span
                class="w-7 h-7 rounded-lg border border-black/10 shrink-0"
                :style="{ backgroundColor: contrastAdvice.suggestedPawpadHex }"
              />
              <div class="min-w-0">
                <p class="text-[11px] font-extrabold text-stone-800">{{ t('推荐肉垫/内耳', 'Pawpad Accent') }}</p>
                <p class="text-[10px] font-mono text-stone-400">{{ contrastAdvice.suggestedPawpadHex }} +</p>
              </div>
            </button>
          </div>
        </div>
      </section>

      <!-- Right: Matched Faux-Fur Swatch Cards & Export -->
      <section class="lg:col-span-7 space-y-4">
        <div class="rounded-2xl bg-zinc-950 text-white p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 shadow-md">
          <div class="flex-1 min-w-[200px]">
            <label class="text-[11px] font-bold text-zinc-400 block mb-1">
              {{ t('兽设 / 色卡标题', 'Fursona / Swatch Sheet Title') }}
            </label>
            <input
              v-model="characterName"
              type="text"
              class="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs sm:text-sm font-bold text-white focus:border-amber-400 focus:outline-none"
            />
          </div>
          <div class="flex flex-wrap items-center gap-2 pt-3 sm:pt-4">
            <button
              type="button"
              :disabled="!slots.length"
              class="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-zinc-950 text-xs font-extrabold transition cursor-pointer"
              @click="downloadSwatchCardPng"
            >
              <Download class="w-4 h-4" />
              {{ t('导出 1600px 毛料色卡 PNG', 'Export 1600px Swatch PNG') }}
            </button>
            <button
              type="button"
              :disabled="!slots.length"
              class="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-white text-xs font-bold transition cursor-pointer"
              @click="copyMakerList"
            >
              <Check v-if="copiedList" class="w-4 h-4 text-emerald-400" />
              <Copy v-else class="w-4 h-4" />
              {{ copiedList ? t('已复制清单！', 'Copied!') : t('复制给装师清单', 'Copy Maker List') }}
            </button>
          </div>
        </div>

        <!-- Matched Swatch Slots -->
        <div class="space-y-3">
          <div
            v-for="slot in slots"
            :key="slot.id"
            class="rounded-2xl bg-white border border-stone-200 p-4 shadow-xs space-y-3"
          >
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2.5">
                <span
                  class="w-9 h-9 rounded-xl border border-black/15 shadow-inner shrink-0"
                  :style="{ backgroundColor: slot.sourceHex }"
                />
                <div>
                  <input
                    v-model="slot.roleLabel"
                    type="text"
                    class="text-xs sm:text-sm font-extrabold text-stone-900 bg-transparent border-b border-transparent hover:border-stone-300 focus:border-fuchsia-500 focus:outline-none"
                  />
                  <p class="text-[11px] font-mono text-stone-400">
                    {{ t('设图取色', 'Ref') }} {{ slot.sourceHex }}
                  </p>
                </div>
              </div>
              <button
                type="button"
                class="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                :title="t('删除此色块', 'Remove color')"
                @click="removeSlot(slot.id)"
              >
                <Trash2 class="w-4 h-4" />
              </button>
            </div>

            <!-- Top 3 Matched Faux-Fur Swatches -->
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                v-for="m in slot.matches"
                :key="m.swatch.id"
                type="button"
                class="flex items-start gap-2.5 p-2.5 rounded-xl border text-left transition cursor-pointer"
                :class="
                  slot.selectedSwatchId === m.swatch.id
                    ? 'border-fuchsia-500 bg-fuchsia-50/70 ring-1 ring-fuchsia-200'
                    : 'border-stone-200 hover:border-stone-300 bg-stone-50/50'
                "
                @click="slot.selectedSwatchId = m.swatch.id"
              >
                <span
                  class="w-8 h-8 rounded-lg border border-black/15 shrink-0 mt-0.5"
                  :style="{ backgroundColor: m.swatch.hex }"
                />
                <div class="min-w-0 flex-1">
                  <div class="flex items-center justify-between gap-1">
                    <p class="text-xs font-extrabold text-stone-900 truncate">
                      {{ t(m.swatch.zhName, m.swatch.enName) }}
                    </p>
                    <span
                      class="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md shrink-0"
                      :class="
                        m.tier === 'exact'
                          ? 'bg-emerald-100 text-emerald-800'
                          : m.tier === 'close'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-stone-200 text-stone-700'
                      "
                    >
                      {{ m.matchPercent }}%
                    </span>
                  </div>
                  <p class="text-[10px] font-mono text-stone-500 truncate mt-0.5">
                    {{ m.swatch.marketRef }}
                  </p>
                  <p class="text-[10px] text-stone-400 line-clamp-1 mt-0.5">
                    {{ t(m.swatch.tipZh, m.swatch.tipEn) }}
                  </p>
                </div>
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>

    <!-- Full 42-Swatch Faux-Fur Reference Library -->
    <section class="rounded-3xl bg-white border border-stone-200 p-5 sm:p-6 shadow-xs space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="text-base font-extrabold text-stone-900">
            🧵 {{ t(`常见兽装人造毛料色库（共 ${FAUX_FUR_SWATCHES.length} 色 · 点击直接加入清单）`, `Classic Faux-Fur Swatch Library (${FAUX_FUR_SWATCHES.length} Colors)`) }}
          </h2>
          <p class="text-xs text-stone-500">
            {{ t('涵盖国内外装师高频使用的长毛/兔毛/南韩绒基础色系，支持按名称或色系检索。', 'Browse high-frequency faux-fur shades by name or color family.') }}
          </p>
        </div>
        <div class="relative w-full sm:w-64">
          <Search class="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            v-model="libraryQuery"
            type="text"
            class="w-full pl-8 pr-3 py-2 rounded-xl border border-stone-200 text-xs focus:border-fuchsia-500 focus:outline-none"
            :placeholder="t('搜色名：冰蓝 / 狐狸橘 / 奶油...', 'Search: ivory, rust, aqua...')"
          />
        </div>
      </div>

      <div class="flex flex-wrap gap-1.5">
        <button
          v-for="fam in ([
            { id: 'all', zh: '全部', en: 'All' },
            { id: 'white-cream', zh: '白/奶油', en: 'White/Cream' },
            { id: 'grey-black', zh: '灰/黑', en: 'Grey/Black' },
            { id: 'brown-tan', zh: '棕/驼', en: 'Brown/Tan' },
            { id: 'red-pink', zh: '红/粉', en: 'Red/Pink' },
            { id: 'orange-yellow', zh: '橘/黄', en: 'Orange/Yellow' },
            { id: 'green-teal', zh: '绿/青', en: 'Green/Teal' },
            { id: 'blue-purple', zh: '蓝/紫', en: 'Blue/Purple' },
          ] as const)"
          :key="fam.id"
          type="button"
          class="px-3 py-1 rounded-full text-xs font-bold transition cursor-pointer"
          :class="
            libraryFamily === fam.id
              ? 'bg-zinc-900 text-white'
              : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
          "
          @click="libraryFamily = fam.id"
        >
          {{ t(fam.zh, fam.en) }}
        </button>
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
        <button
          v-for="sw in filteredLibrary"
          :key="sw.id"
          type="button"
          class="group text-left rounded-2xl border border-stone-200 hover:border-fuchsia-400 p-2.5 bg-stone-50/40 hover:bg-white transition cursor-pointer"
          @click="addManualColor(sw.hex, t(sw.zhName, sw.enName))"
        >
          <div
            class="w-full h-12 rounded-xl border border-black/10 mb-2 group-hover:scale-[1.02] transition"
            :style="{ backgroundColor: sw.hex }"
          />
          <p class="text-xs font-extrabold text-stone-900 truncate">{{ t(sw.zhName, sw.enName) }}</p>
          <p class="text-[10px] font-mono text-stone-400 truncate">{{ sw.hex }}</p>
        </button>
      </div>
    </section>
  </main>
</template>
