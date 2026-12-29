<script setup lang="ts">
import { sampleArt } from '../sampleArt'
import { onMounted, onUnmounted, ref, watch } from 'vue'
import {
  Crop,
  Download,
  FlipHorizontal,
  ImagePlus,
  RotateCcw,
  Sparkles,
} from 'lucide-vue-next'
import { useLocale } from '../../i18n'

const { t } = useLocale()

const fileInputRef = ref<HTMLInputElement | null>(null)
const previewCanvasRef = ref<HTMLCanvasElement | null>(null)
const imageEl = ref<HTMLImageElement | null>(null)
const imageUrl = ref<string>('')
const fileNameStem = ref('fursona_avatar')

// Transform controls
const zoom = ref(1.0)
const offsetX = ref(0)
const offsetY = ref(0)
const rotationDeg = ref(0)
const flipH = ref(false)
const bgMode = ref<'blur' | 'solid'>('blur')
const bgColor = ref('#f5f0e6')
const showSafeGuide = ref(true)
const exportFormat = ref<'image/png' | 'image/jpeg'>('image/png')

// Drag to pan state
let dragging = false
let dragStartX = 0
let dragStartY = 0
let startOffsetX = 0
let startOffsetY = 0

function resetTransform() {
  zoom.value = 0.92
  offsetX.value = 0
  offsetY.value = 24 // slight downward bias so tall fursuit ears stay safely inside circle!
  rotationDeg.value = 0
  flipH.value = false
}

function loadImageSrc(src: string, stem: string, revokePrev = true) {
  if (revokePrev && imageUrl.value.startsWith('blob:')) {
    URL.revokeObjectURL(imageUrl.value)
  }
  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.onload = () => {
    imageEl.value = img
    imageUrl.value = src
    fileNameStem.value = stem
    resetTransform()
    renderToCanvas(previewCanvasRef.value, 512, showSafeGuide.value)
  }
  img.src = src
}

function handleFileChange(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  const stem = file.name.replace(/\.[^.]+$/, '') || 'fursona_avatar'
  loadImageSrc(URL.createObjectURL(file), stem)
  input.value = ''
}

function handleDrop(e: DragEvent) {
  const file = e.dataTransfer?.files?.[0]
  if (!file || !file.type.startsWith('image/')) return
  const stem = file.name.replace(/\.[^.]+$/, '') || 'fursona_avatar'
  loadImageSrc(URL.createObjectURL(file), stem)
}

function loadDemoAvatar() {
  loadImageSrc('./demo/DSC_8012.jpg', 'arctic_fox_avatar')
}

function renderToCanvas(canvas: HTMLCanvasElement | null, size: number, drawGuides: boolean) {
  if (!canvas) return
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  ctx.clearRect(0, 0, size, size)

  // Background fill (allows zooming out to keep tall ears & horns 100% intact!)
  if (bgMode.value === 'solid' || !imageEl.value) {
    ctx.fillStyle = bgColor.value
    ctx.fillRect(0, 0, size, size)
  } else {
    ctx.save()
    ctx.filter = `blur(${Math.round(size * 0.045)}px) brightness(0.92)`
    const img = imageEl.value
    const coverScale = Math.max(size / img.naturalWidth, size / img.naturalHeight) * 1.15
    const bw = img.naturalWidth * coverScale
    const bh = img.naturalHeight * coverScale
    ctx.drawImage(img, (size - bw) / 2, (size - bh) / 2, bw, bh)
    ctx.restore()
  }

  if (imageEl.value) {
    const img = imageEl.value
    // Base scale fits shortest edge so zoom=1 fills frame, zoom<1 reveals full ears with seamless backdrop!
    const baseScale = Math.max(size / img.naturalWidth, size / img.naturalHeight)
    const finalScale = baseScale * zoom.value
    const ratio = size / 512

    ctx.save()
    ctx.translate(size / 2 + offsetX.value * ratio, size / 2 + offsetY.value * ratio)
    ctx.rotate((rotationDeg.value * Math.PI) / 180)
    if (flipH.value) ctx.scale(-1, 1)
    ctx.drawImage(
      img,
      (-img.naturalWidth * finalScale) / 2,
      (-img.naturalHeight * finalScale) / 2,
      img.naturalWidth * finalScale,
      img.naturalHeight * finalScale,
    )
    ctx.restore()
  }

  // Optional ear-safe & avatar-frame overlay guides (never drawn on exported image!)
  if (drawGuides) {
    ctx.save()
    // Darken corners outside circle crop
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)'
    ctx.beginPath()
    ctx.rect(0, 0, size, size)
    ctx.arc(size / 2, size / 2, size * 0.495, 0, Math.PI * 2, true)
    ctx.fill()

    // Crisp outer circle border
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(size / 2, size / 2, size * 0.495, 0, Math.PI * 2)
    ctx.stroke()

    // Inner QQ / Bilibili pendant frame safe circle (90% radius)
    ctx.setLineDash([7, 5])
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.9)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(size / 2, size / 2, size * 0.43, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  }
}

const previewDataUrl = ref('')

function syncRender() {
  renderToCanvas(previewCanvasRef.value, 512, showSafeGuide.value)
  if (imageEl.value) {
    const clean = document.createElement('canvas')
    renderToCanvas(clean, 256, false)
    previewDataUrl.value = clean.toDataURL('image/jpeg', 0.9)
  }
}

watch([zoom, offsetX, offsetY, rotationDeg, flipH, bgMode, bgColor, showSafeGuide], () => {
  syncRender()
})

function onPointerDown(e: PointerEvent) {
  if (!imageEl.value) return
  dragging = true
  dragStartX = e.clientX
  dragStartY = e.clientY
  startOffsetX = offsetX.value
  startOffsetY = offsetY.value
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
}

function onPointerMove(e: PointerEvent) {
  if (!dragging) return
  const rect = previewCanvasRef.value?.getBoundingClientRect()
  const scaleFactor = rect ? 512 / rect.width : 1
  offsetX.value = Math.round(startOffsetX + (e.clientX - dragStartX) * scaleFactor)
  offsetY.value = Math.round(startOffsetY + (e.clientY - dragStartY) * scaleFactor)
}

function onPointerUp() {
  dragging = false
}

function handleExportAvatar() {
  if (!imageEl.value) return
  const out = document.createElement('canvas')
  renderToCanvas(out, 1024, false)
  out.toBlob(
    (blob) => {
      if (!blob) return
      const ext = exportFormat.value === 'image/png' ? 'png' : 'jpg'
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${fileNameStem.value}_FurAvatar_1024.${ext}`
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1200)
    },
    exportFormat.value,
    0.94,
  )
}

onMounted(() => {
  loadImageSrc(sampleArt(), 'example')
})

onUnmounted(() => {
  if (imageUrl.value.startsWith('blob:')) {
    URL.revokeObjectURL(imageUrl.value)
  }
})
</script>

<template>
  <section class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
    <!-- Header -->
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <div class="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 bg-emerald-100 px-2.5 py-1 rounded-full mb-2">
          <Crop class="w-3.5 h-3.5" />
          FurAvatar · {{ t('护耳保角 · 多平台兽设头像裁剪器', 'Ear-Safe Furry Avatar Cropper') }}
        </div>
        <h1 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-stone-900">
          🖼️ {{ t('兽设头像裁剪器 · 再也不把兽耳和龙角切掉', 'FurAvatar · Keep Every Ear & Horn Inside') }}
        </h1>
      </div>

      <div class="flex items-center gap-2">
        <input
          ref="fileInputRef"
          type="file"
          accept="image/*"
          class="hidden"
          @change="handleFileChange"
        />
        <button
          type="button"
          class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-bold shadow-xs cursor-pointer"
          @click="fileInputRef?.click()"
        >
          <ImagePlus class="w-4 h-4" />
          {{ t('上传设图 / 毛片', 'Upload Image') }}
        </button>
        <button
          type="button"
          class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 text-xs font-semibold cursor-pointer"
          @click="loadDemoAvatar"
        >
          <Sparkles class="w-3.5 h-3.5 text-amber-600" />
          {{ t('演示图', 'Demo') }}
        </button>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <!-- Interactive Canvas Crop Stage -->
      <div class="lg:col-span-6 rounded-2xl bg-white border border-stone-200 p-5 shadow-xs space-y-4">
        <div
          class="relative aspect-square w-full max-w-[440px] mx-auto rounded-2xl overflow-hidden bg-zinc-900 border border-stone-200 cursor-grab active:cursor-grabbing touch-none select-none"
          @dragover.prevent
          @drop.prevent="handleDrop"
          @pointerdown="onPointerDown"
          @pointermove="onPointerMove"
          @pointerup="onPointerUp"
          @pointercancel="onPointerUp"
        >
          <canvas ref="previewCanvasRef" class="w-full h-full block" />
        </div>

        <p class="text-center text-xs text-stone-500">
          {{
            t(
              '鼠标/手指按住图片拖动调整构图 · 黄色虚线圈为 QQ/B站 头像挂件安全区 · 缩小到 100% 以下自动启用护耳补边',
              'Drag to pan · Yellow dashed ring = frame-safe zone · Zoom below 100% to auto-pad behind tall ears!',
            )
          }}
        </p>

        <!-- Sliders -->
        <div class="space-y-3 pt-2 border-t border-stone-100 text-xs">
          <label class="block">
            <div class="flex justify-between font-semibold text-stone-700 mb-1">
              <span>{{ t('缩放比例（缩小可完整露出高耳朵/龙角）', 'Zoom (Zoom out to save tall ears)') }}</span>
              <span class="font-mono text-amber-700">{{ Math.round(zoom * 100) }}%</span>
            </div>
            <input v-model.number="zoom" type="range" min="0.45" max="2.6" step="0.02" class="w-full accent-amber-600" />
          </label>

          <label class="block">
            <div class="flex justify-between font-semibold text-stone-700 mb-1">
              <span>{{ t('旋转角度', 'Rotation') }}</span>
              <span class="font-mono">{{ rotationDeg }}°</span>
            </div>
            <input v-model.number="rotationDeg" type="range" min="-45" max="45" step="1" class="w-full accent-amber-600" />
          </label>

          <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div class="flex items-center gap-2">
              <button
                type="button"
                class="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-stone-200 bg-stone-50 hover:bg-stone-100 font-semibold text-stone-700 cursor-pointer"
                @click="flipH = !flipH"
              >
                <FlipHorizontal class="w-3.5 h-3.5" />
                {{ t('水平翻转', 'Flip') }}
              </button>
              <button
                type="button"
                class="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-stone-200 bg-stone-50 hover:bg-stone-100 font-semibold text-stone-700 cursor-pointer"
                @click="resetTransform"
              >
                <RotateCcw class="w-3.5 h-3.5" />
                {{ t('重置护耳构图', 'Reset') }}
              </button>
            </div>

            <label class="inline-flex items-center gap-1.5 font-semibold text-stone-700 cursor-pointer">
              <input v-model="showSafeGuide" type="checkbox" class="rounded accent-amber-600" />
              {{ t('显示挂件安全圈', 'Safe Ring') }}
            </label>
          </div>
        </div>
      </div>

      <!-- Right: Multi-Platform Live Previews + Export -->
      <div class="lg:col-span-6 space-y-5">
        <div class="rounded-2xl bg-white border border-stone-200 p-5 shadow-xs space-y-4">
          <h2 class="font-bold text-stone-900 text-sm sm:text-base">
            {{ t('多平台实时裁切效果预览', 'Live Multi-Platform Preview') }}
          </h2>

          <div class="grid grid-cols-3 gap-4 items-end text-center">
            <div class="space-y-2">
              <div class="mx-auto w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden border-2 border-stone-200 shadow-sm bg-stone-100">
                <img v-if="previewDataUrl" :src="previewDataUrl" alt="Circle preview" class="w-full h-full object-cover" />
              </div>
              <p class="text-xs font-bold text-stone-700">QQ / B站 / 小红书</p>
              <p class="text-[11px] text-stone-400">{{ t('正圆头像', 'Circle') }}</p>
            </div>

            <div class="space-y-2">
              <div class="mx-auto w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden border-2 border-stone-200 shadow-sm bg-stone-100">
                <img v-if="previewDataUrl" :src="previewDataUrl" alt="Square preview" class="w-full h-full object-cover" />
              </div>
              <p class="text-xs font-bold text-stone-700">微信 / 朋友圈</p>
              <p class="text-[11px] text-stone-400">{{ t('圆角方形', 'Squircle') }}</p>
            </div>

            <div class="space-y-2">
              <div class="mx-auto flex items-center justify-center gap-2 h-24 sm:h-28">
                <div class="w-12 h-12 rounded-full overflow-hidden border border-stone-200 shadow-xs">
                  <img v-if="previewDataUrl" :src="previewDataUrl" alt="48px preview" class="w-full h-full object-cover" />
                </div>
                <div class="w-9 h-9 rounded-full overflow-hidden border border-stone-200 shadow-xs">
                  <img v-if="previewDataUrl" :src="previewDataUrl" alt="36px preview" class="w-full h-full object-cover" />
                </div>
              </div>
              <p class="text-xs font-bold text-stone-700">{{ t('聊天列表小图', 'Chat List') }}</p>
              <p class="text-[11px] text-stone-400">48px / 36px</p>
            </div>
          </div>
        </div>

        <!-- Ear-Safe Backdrop Padding & HD Export -->
        <div class="rounded-2xl bg-white border border-stone-200 p-5 shadow-xs space-y-4">
          <div class="space-y-2">
            <span class="block text-xs font-bold text-stone-700">
              {{ t('护耳补边背景（缩小时自动填充顶部留白）', 'Ear-Safe Backdrop Padding') }}
            </span>
            <div class="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                class="px-3 py-1.5 rounded-lg border font-semibold cursor-pointer"
                :class="bgMode === 'blur' ? 'bg-stone-900 text-white border-stone-900' : 'bg-stone-50 text-stone-700 border-stone-200'"
                @click="bgMode = 'blur'"
              >
                {{ t('✨ 同图虚化无缝补边（推荐）', '✨ Blurred Backdrop (Rec.)') }}
              </button>
              <button
                type="button"
                class="px-3 py-1.5 rounded-lg border font-semibold cursor-pointer"
                :class="bgMode === 'solid' ? 'bg-stone-900 text-white border-stone-900' : 'bg-stone-50 text-stone-700 border-stone-200'"
                @click="bgMode = 'solid'"
              >
                {{ t('纯色背景', 'Solid Color') }}
              </button>
              <input
                v-if="bgMode === 'solid'"
                v-model="bgColor"
                type="color"
                class="w-9 h-8 rounded cursor-pointer border border-stone-200"
              />
            </div>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-stone-100">
            <div class="flex items-center gap-3 text-xs font-semibold text-stone-700">
              <label class="inline-flex items-center gap-1 cursor-pointer">
                <input v-model="exportFormat" type="radio" value="image/png" class="accent-amber-600" />
                PNG (无损)
              </label>
              <label class="inline-flex items-center gap-1 cursor-pointer">
                <input v-model="exportFormat" type="radio" value="image/jpeg" class="accent-amber-600" />
                JPG (轻量)
              </label>
            </div>

            <button
              type="button"
              :disabled="!imageEl"
              class="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold shadow-sm transition cursor-pointer disabled:opacity-50"
              @click="handleExportAvatar"
            >
              <Download class="w-4 h-4" />
              {{ t('导出 1024×1024 高清头像', 'Export 1024×1024 HD') }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
