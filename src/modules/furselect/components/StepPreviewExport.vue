<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  FileArchive,
  Grid2x2,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
} from 'lucide-vue-next'
import { createZip } from '../../zip'
import {
  bundleContactSheetsZip,
  renderContactSheets,
  renderSinglePreviewsZip,
} from '../core/previewRenderer'
import type { PhotoItem } from '../types'
import type { FurSelectStore } from '../composables/useFurSelect'
import { useLocale } from '../../../i18n'

const props = defineProps<{
  store: FurSelectStore
}>()

const emit = defineEmits<{
  nextStep: []
}>()

const { t } = useLocale()
const mode = ref<'contact-sheet' | 'single-zip'>('contact-sheet')
const isRendering = ref(false)
const progress = ref({ current: 0, total: 0 })
const copiedPageNum = ref<number | null>(null)
const statusMessage = ref('')
const errorMessage = ref('')

const BADGE_COLORS = [
  { label: '琥珀橙', value: '#d97706' },
  { label: '电光蓝', value: '#2563eb' },
  { label: '翠绿', value: '#059669' },
  { label: '玫红', value: '#e11d48' },
  { label: '暗房黑', value: '#18181b' },
]

const estimatedPages = computed(() => {
  const perPage = Math.max(1, props.store.contactOptions.columns * props.store.contactOptions.rowsPerPage)
  return Math.ceil(props.store.scopedPhotos.value.length / perPage)
})

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}

async function handleRenderContactSheets() {
  if (props.store.scopedPhotos.value.length === 0) return
  isRendering.value = true
  errorMessage.value = ''
  statusMessage.value = ''
  progress.value = { current: 0, total: props.store.scopedPhotos.value.length }
  try {
    props.store.revokeRenderedPages()
    const id = props.store.activeGroupId.value
    const frames = proofFrames(id)
    const pages = await renderContactSheets(
      frames,
      { ...props.store.contactOptions },
      (current, total) => {
        progress.value = { current, total }
      },
    )
    if (left || id !== props.store.activeGroupId.value || !props.store.issueNumbers(id, frames)) {
      for (const page of pages) URL.revokeObjectURL(page.dataUrl)
      return
    }
    props.store.renderedPages.value = pages
    statusMessage.value = t(
      `已生成 ${pages.length} 张选片拼图，可直接复制发 QQ 或下载保存！`,
      `Generated ${pages.length} contact sheet(s) locally!`,
    )
  } catch (err) {
    errorMessage.value = err instanceof Error ? err.message : t('生成失败', 'Render failed')
  } finally {
    isRendering.value = false
  }
}

async function handleDownloadAllPagesZip() {
  if (props.store.renderedPages.value.length === 0) return
  const zipBlob = await bundleContactSheetsZip(props.store.renderedPages.value)
  const titleSafe = (props.store.contactOptions.title || 'FurSelect').replace(/[\\/:*?"<>|\s]+/g, '_')
  triggerDownload(zipBlob, `${titleSafe}_选片联系表.zip`)
}

/**
 * Batch-render individual contact sheets for EVERY fursuiter group in one click and package as a single ZIP!
 */
async function handleExportAllFursuitersZip() {
  const activeGroups = props.store.groups.value.filter(
    (g) => (props.store.groupPhotoCounts.value[g.id] ?? 0) > 0,
  )
  if (activeGroups.length === 0) return

  isRendering.value = true
  errorMessage.value = ''
  statusMessage.value = ''
  progress.value = { current: 0, total: activeGroups.length }

  try {
    const zip = await createZip()
    let totalFiles = 0

    for (let i = 0; i < activeGroups.length; i++) {
      const group = activeGroups[i]
      if (left) return
      const scoped = proofFrames(group.id)
      const pages = await renderContactSheets(scoped, {
        ...props.store.contactOptions,
        title: props.store.creditInfo.eventName
          ? `${props.store.creditInfo.eventName} · ${group.name}`
          : `${group.name} · 选片表`,
      })

      const safeGroup = (i + 1) + '_' + group.name.replace(/[\\/:*?"<>|\s]+/g, '_') || `Fur_${i + 1}`
      for (const p of pages) {
        const suffix = pages.length > 1 ? `_P${p.pageNumber}` : ''
        zip.file(`${safeGroup}_${p.rangeLabel}${suffix}.jpg`, p.blob)
        URL.revokeObjectURL(p.dataUrl)
        totalFiles++
      }
      if (!props.store.issueNumbers(group.id, scoped)) throw new Error(t('分组已变化，请重新生成', 'The group changed, please retry.'))
      progress.value = { current: i + 1, total: activeGroups.length }
    }

    const zipBlob = await zip.generateAsync({ type: 'blob' })
    const eventSafe = (props.store.creditInfo.eventName || 'FurSelect').replace(/[\\/:*?"<>|\s]+/g, '_')
    triggerDownload(zipBlob, `${eventSafe}_全展各毛毛选片表_${activeGroups.length}位.zip`)
    statusMessage.value = t(
      `已为全部 ${activeGroups.length} 位毛毛分别生成选片联系表（共 ${totalFiles} 张图）并打包下载！`,
      `Exported individual contact sheets for all ${activeGroups.length} fursuiters (${totalFiles} files)!`,
    )
  } catch (err) {
    errorMessage.value = err instanceof Error ? err.message : t('批量导出失败', 'Batch export failed')
  } finally {
    isRendering.value = false
  }
}

async function handleCopyPageImage(pageNumber: number, blob: Blob) {
  try {
    if (navigator.clipboard && 'ClipboardItem' in window) {
      // Clipboard API reliably accepts image/png; convert fast via canvas
      const bitmap = await createImageBitmap(blob)
      const canvas = document.createElement('canvas')
      canvas.width = bitmap.width
      canvas.height = bitmap.height
      const ctx = canvas.getContext('2d')
      ctx?.drawImage(bitmap, 0, 0)
      bitmap.close()

      const pngBlob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png'),
      )
      if (pngBlob) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })])
        copiedPageNum.value = pageNumber
        setTimeout(() => {
          if (copiedPageNum.value === pageNumber) copiedPageNum.value = null
        }, 2000)
        return
      }
    }
    errorMessage.value = t(
      '当前浏览器不支持直接复制图片，请点击右侧「下载」保存后发 QQ。',
      'Clipboard image copy is not supported in this browser; please download instead.',
    )
  } catch {
    errorMessage.value = t(
      '复制图片失败，请点击「下载」保存后发送。',
      'Failed to copy image to clipboard; please download instead.',
    )
  }
}

async function handleExportSingleZip() {
  if (props.store.scopedPhotos.value.length === 0) return
  isRendering.value = true
  errorMessage.value = ''
  statusMessage.value = ''
  progress.value = { current: 0, total: props.store.scopedPhotos.value.length }
  try {
    // Sync watermark & badge preferences from contact sheet for convenience
    const id = props.store.activeGroupId.value
    const frames = proofFrames(id)
    const { blob, count } = await renderSinglePreviewsZip(
      frames,
      {
        ...props.store.singleOptions,
        watermarkText: props.store.contactOptions.watermarkText,
        watermarkStyle: props.store.contactOptions.watermarkStyle,
        watermarkOpacity: props.store.contactOptions.watermarkOpacity,
        badgePosition: props.store.contactOptions.badgePosition,
        badgeColor: props.store.contactOptions.badgeColor,
      },
      (current, total) => {
        progress.value = { current, total }
      },
    )
    const titleSafe = (props.store.contactOptions.title || 'FurSelect').replace(/[\\/:*?"<>|\s]+/g, '_')
    if (left || id !== props.store.activeGroupId.value || !props.store.issueNumbers(id, frames)) return
    triggerDownload(blob, `${titleSafe}_单张编号预览_${count}张.zip`)
    statusMessage.value = t(
      `已打包 ${count} 张带编号水印预览图并开始下载！`,
      `Exported ${count} numbered preview photos as ZIP!`,
    )
  } catch (err) {
    errorMessage.value = err instanceof Error ? err.message : t('打包失败', 'Export failed')
  } finally {
    isRendering.value = false
  }
}

// Rendering is opt-in. Opening a reply tab should not decode a whole convention.
let left = false
onBeforeUnmount(() => { left = true })

function proofFrames(id: string): PhotoItem[] {
  const frames = [...props.store.scopeFor(id)].sort((a, b) => a.index - b.index)
  if (!frames.some(p => p.previewUrl || p.demoUrl)) {
    throw new Error(t('工程里只有照片记录。拖回原文件即可生成预览，已有回复可直接录入。', 'Reconnect local images to generate previews. Existing replies still work.'))
  }
  return frames
}
</script>

<template>
  <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
    <!-- Left Settings Panel -->
    <div class="lg:col-span-4 rounded-2xl bg-white border border-stone-200 p-5 shadow-xs space-y-5">
      <!-- Mode Toggle -->
      <div class="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-stone-100">
        <button
          type="button"
          class="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition cursor-pointer"
          :class="
            mode === 'contact-sheet'
              ? 'bg-white text-stone-900 shadow-xs'
              : 'text-stone-600 hover:text-stone-900'
          "
          @click="mode = 'contact-sheet'"
        >
          <Grid2x2 class="w-4 h-4" />
          {{ t('拼图联系表', 'Contact Sheet') }}
        </button>
        <button
          type="button"
          class="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition cursor-pointer"
          :class="
            mode === 'single-zip'
              ? 'bg-white text-stone-900 shadow-xs'
              : 'text-stone-600 hover:text-stone-900'
          "
          @click="mode = 'single-zip'"
        >
          <ImageIcon class="w-4 h-4" />
          {{ t('单张编号打包', 'Single Previews') }}
        </button>
      </div>

      <!-- Contact Sheet Specific Options -->
      <div v-if="mode === 'contact-sheet'" class="space-y-3.5">
        <label class="block">
          <span class="block text-xs font-medium text-stone-600 mb-1">{{ t('表头标题', 'Sheet Title') }}</span>
          <input
            v-model="store.contactOptions.title"
            type="text"
            class="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5 text-sm focus:border-amber-500 focus:bg-white focus:outline-none"
          />
        </label>

        <label class="block">
          <span class="block text-xs font-medium text-stone-600 mb-1">{{ t('副标题（摄影/毛毛信息）', 'Subtitle') }}</span>
          <input
            v-model="store.contactOptions.subtitle"
            type="text"
            :placeholder="t('例：摄影 @星野毛摄', 'e.g. Photo by @YourName')"
            class="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5 text-sm focus:border-amber-500 focus:bg-white focus:outline-none"
          />
        </label>

        <div class="grid grid-cols-2 gap-3">
          <label class="block">
            <span class="block text-xs font-medium text-stone-600 mb-1">{{ t('每行列数', 'Columns') }}</span>
            <select
              v-model.number="store.contactOptions.columns"
              class="w-full rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-sm focus:border-amber-500 focus:bg-white focus:outline-none"
            >
              <option :value="2">2 {{ t('列（超大）', 'cols') }}</option>
              <option :value="3">3 {{ t('列（推荐）', 'cols') }}</option>
              <option :value="4">4 {{ t('列（紧凑）', 'cols') }}</option>
              <option :value="5">5 {{ t('列（多图）', 'cols') }}</option>
            </select>
          </label>

          <label class="block">
            <span class="block text-xs font-medium text-stone-600 mb-1">{{ t('每页行数', 'Rows / Page') }}</span>
            <select
              v-model.number="store.contactOptions.rowsPerPage"
              class="w-full rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-sm focus:border-amber-500 focus:bg-white focus:outline-none"
            >
              <option :value="2">2 {{ t('行', 'rows') }}</option>
              <option :value="3">3 {{ t('行', 'rows') }}</option>
              <option :value="4">4 {{ t('行（推荐）', 'rows') }}</option>
              <option :value="5">5 {{ t('行', 'rows') }}</option>
              <option :value="6">6 {{ t('行', 'rows') }}</option>
            </select>
          </label>
        </div>

        <label class="block">
          <span class="block text-xs font-medium text-stone-600 mb-1">{{ t('联系表底色主题', 'Sheet Theme') }}</span>
          <div class="grid grid-cols-3 gap-2">
            <button
              v-for="th in [
                { id: 'darkroom', zh: '暗房深灰', en: 'Darkroom' },
                { id: 'warm-paper', zh: '暖纸质感', en: 'Warm Paper' },
                { id: 'pure-white', zh: '极简纯白', en: 'Pure White' },
              ] as const"
              :key="th.id"
              type="button"
              class="py-1.5 px-2 rounded-lg border text-xs font-medium transition cursor-pointer"
              :class="
                store.contactOptions.theme === th.id
                  ? 'border-amber-500 bg-amber-50 text-amber-900'
                  : 'border-stone-200 text-stone-600 hover:bg-stone-50'
              "
              @click="store.contactOptions.theme = th.id"
            >
              {{ t(th.zh, th.en) }}
            </button>
          </div>
        </label>
      </div>

      <!-- Single Preview Specific Options -->
      <div v-else class="space-y-3.5">
        <label class="block">
          <span class="block text-xs font-medium text-stone-600 mb-1">{{ t('导出长边分辨率', 'Max Long Edge') }}</span>
          <select
            v-model.number="store.singleOptions.maxEdge"
            class="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5 text-sm focus:border-amber-500 focus:bg-white focus:outline-none"
          >
            <option :value="1080">1080px ({{ t('轻量发 QQ', 'Compact') }})</option>
            <option :value="1440">1440px ({{ t('推荐清晰度', 'Recommended') }})</option>
            <option :value="2048">2048px ({{ t('高清看细节', 'High Res') }})</option>
          </select>
        </label>
      </div>

      <!-- Shared Watermark & Badge Options -->
      <div class="pt-4 border-t border-stone-100 space-y-3.5">
        <label class="block">
          <span class="block text-xs font-medium text-stone-600 mb-1">{{ t('选片水印文字', 'Watermark Text') }}</span>
          <input
            v-model="store.contactOptions.watermarkText"
            type="text"
            :placeholder="t('例：选片专用 · 禁止二传 · @摄影名', 'e.g. PROOF ONLY · @Photographer')"
            class="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5 text-sm focus:border-amber-500 focus:bg-white focus:outline-none"
          />
        </label>

        <div class="grid grid-cols-2 gap-3">
          <label class="block">
            <span class="block text-xs font-medium text-stone-600 mb-1">{{ t('水印样式', 'Watermark Style') }}</span>
            <select
              v-model="store.contactOptions.watermarkStyle"
              class="w-full rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-sm focus:border-amber-500 focus:bg-white focus:outline-none"
            >
              <option value="diagonal">{{ t('居中斜向大字', 'Center Diagonal') }}</option>
              <option value="tiled">{{ t('满屏防盗平铺', 'Tiled Proof') }}</option>
              <option value="corner">{{ t('右下角低调署名', 'Corner Signature') }}</option>
              <option value="none">{{ t('不加水印', 'None') }}</option>
            </select>
          </label>

          <label class="block">
            <span class="block text-xs font-medium text-stone-600 mb-1">{{ t('编号角标位置', 'Badge Position') }}</span>
            <select
              v-model="store.contactOptions.badgePosition"
              class="w-full rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-sm focus:border-amber-500 focus:bg-white focus:outline-none"
            >
              <option value="top-left">{{ t('左上角（推荐）', 'Top Left') }}</option>
              <option value="top-right">{{ t('右上角', 'Top Right') }}</option>
              <option value="bottom-left">{{ t('左下角', 'Bottom Left') }}</option>
              <option value="bottom-right">{{ t('右下角', 'Bottom Right') }}</option>
            </select>
          </label>
        </div>

        <label class="block">
          <div class="flex justify-between text-xs text-stone-600 mb-1">
            <span>{{ t('水印不透明度', 'Watermark Opacity') }}</span>
            <span class="font-mono">{{ Math.round(store.contactOptions.watermarkOpacity * 100) }}%</span>
          </div>
          <input
            v-model.number="store.contactOptions.watermarkOpacity"
            type="range"
            min="0.1"
            max="0.8"
            step="0.04"
            class="w-full accent-amber-600"
          />
        </label>

        <div>
          <span class="block text-xs font-medium text-stone-600 mb-1.5">{{ t('编号角标配色', 'Badge Color') }}</span>
          <div class="flex items-center gap-2">
            <button
              v-for="color in BADGE_COLORS"
              :key="color.value"
              type="button"
              class="w-7 h-7 rounded-full border-2 transition cursor-pointer"
              :style="{ backgroundColor: color.value }"
              :class="
                store.contactOptions.badgeColor === color.value
                  ? 'border-stone-900 scale-110'
                  : 'border-white shadow-xs opacity-80 hover:opacity-100'
              "
              :title="color.label"
              @click="store.contactOptions.badgeColor = color.value"
            />
          </div>
        </div>

        <label class="flex items-center gap-2 text-xs text-stone-700 cursor-pointer">
          <input
            v-model="store.contactOptions.showFilename"
            type="checkbox"
            class="rounded accent-amber-600"
          />
          {{ t('在每张图下方显示原文件名与 RAW 标识', 'Show original filename & RAW tag below each photo') }}
        </label>
      </div>

      <!-- Primary Render Action -->
      <div class="pt-2 space-y-2">
        <button
          v-if="mode === 'contact-sheet'"
          type="button"
          :disabled="isRendering"
          class="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-sm shadow-sm transition cursor-pointer disabled:opacity-60"
          @click="handleRenderContactSheets"
        >
          <Loader2 v-if="isRendering" class="w-4 h-4 animate-spin" />
          <RefreshCw v-else class="w-4 h-4" />
          {{
            isRendering
              ? t(`生成中 (${progress.current}/${progress.total})...`, `Rendering (${progress.current}/${progress.total})...`)
              : t(`生成联系表（约 ${estimatedPages} 页）`, `Generate Contact Sheets (${estimatedPages}p)`)
          }}
        </button>

        <button
          v-else
          type="button"
          :disabled="isRendering"
          class="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-sm shadow-sm transition cursor-pointer disabled:opacity-60"
          @click="handleExportSingleZip"
        >
          <Loader2 v-if="isRendering" class="w-4 h-4 animate-spin" />
          <FileArchive v-else class="w-4 h-4" />
          {{
            isRendering
              ? t(`打包中 (${progress.current}/${progress.total})...`, `Packing (${progress.current}/${progress.total})...`)
              : t(`打包下载 ${store.scopedPhotos.value.length} 张单图 ZIP`, `Download ${store.scopedPhotos.value.length} Previews (ZIP)`)
          }}
        </button>

        <p v-if="statusMessage" class="text-xs text-emerald-700 bg-emerald-50 rounded-lg px-3 py-2">
          {{ statusMessage }}
        </p>
        <p v-if="errorMessage" class="text-xs text-rose-700 bg-rose-50 rounded-lg px-3 py-2">
          {{ errorMessage }}
        </p>
      </div>
    </div>

    <!-- Right Live Preview Output -->
    <div class="lg:col-span-8 space-y-4">
      <div class="rounded-2xl bg-white border border-stone-200 p-4 sm:p-5 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 class="font-bold text-stone-900">
            {{ t('选片预览图输出', 'Rendered Selection Sheets') }}
          </h3>
          <p class="text-xs text-stone-500 mt-0.5">
            {{
              t(
                '发给毛毛选片后，进入第 3 步粘贴毛毛的 QQ/微信回复即可自动筛出原片。',
                'Send these sheets to the fursuiter, then jump to Step 3 to paste their reply and match originals.',
              )
            }}
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <button
            v-if="store.groups.value.length > 1"
            type="button"
            :disabled="isRendering"
            class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-950 text-xs font-bold transition cursor-pointer disabled:opacity-50"
            @click="handleExportAllFursuitersZip"
          >
            <FileArchive class="w-4 h-4 text-amber-700" />
            {{ t(`一键导出全部 ${store.groups.value.length} 位毛毛选片表 ZIP`, `Batch Export All ${store.groups.value.length} Fursuiters ZIP`) }}
          </button>

          <button
            v-if="store.renderedPages.value.length > 1"
            type="button"
            class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-800 text-xs font-semibold transition cursor-pointer"
            @click="handleDownloadAllPagesZip"
          >
            <FileArchive class="w-4 h-4" />
            {{ t('全部拼图打包 ZIP', 'Download All Pages ZIP') }}
          </button>

          <button
            type="button"
            class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs sm:text-sm font-semibold transition cursor-pointer"
            @click="emit('nextStep')"
          >
            {{ t('下一步：粘贴毛毛回复', 'Next: Paste Reply') }}
            <ArrowRight class="w-4 h-4" />
          </button>
        </div>
      </div>

      <!-- Rendered Contact Sheet Pages -->
      <div v-if="store.renderedPages.value.length > 0" class="space-y-5">
        <div
          v-for="page in store.renderedPages.value"
          :key="page.pageNumber"
          class="rounded-2xl overflow-hidden bg-white border border-stone-200 shadow-xs"
        >
          <div class="px-4 py-3 border-b border-stone-100 flex flex-wrap items-center justify-between gap-2 bg-stone-50/70">
            <div class="text-xs sm:text-sm font-semibold text-stone-800">
              {{ t(`第 ${page.pageNumber} / ${page.totalPages} 页`, `Page ${page.pageNumber} / ${page.totalPages}`) }}
              <span class="ml-2 font-mono text-xs text-amber-700 bg-amber-100 px-2 py-0.5 rounded">
                {{ page.rangeLabel }}
              </span>
              <span class="ml-2 text-xs font-normal text-stone-500">
                {{ page.width }} × {{ page.height }}px
              </span>
            </div>

            <div class="flex items-center gap-2">
              <button
                type="button"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-100 text-stone-700 text-xs font-semibold transition cursor-pointer"
                @click="handleCopyPageImage(page.pageNumber, page.blob)"
              >
                <Check v-if="copiedPageNum === page.pageNumber" class="w-3.5 h-3.5 text-emerald-600" />
                <Copy v-else class="w-3.5 h-3.5" />
                {{
                  copiedPageNum === page.pageNumber
                    ? t('已复制，可直粘 QQ!', 'Copied!')
                    : t('复制图片发 QQ', 'Copy Image')
                }}
              </button>

              <button
                type="button"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition cursor-pointer"
                @click="triggerDownload(page.blob, page.filename)"
              >
                <Download class="w-3.5 h-3.5" />
                {{ t('下载 JPG', 'Download JPG') }}
              </button>
            </div>
          </div>

          <div class="p-3 sm:p-4 bg-zinc-900/5">
            <img
              :src="page.dataUrl"
              :alt="page.filename"
              class="w-full rounded-xl shadow-md border border-stone-200/80"
            />
          </div>
        </div>
      </div>

      <div
        v-else
        class="rounded-2xl border border-dashed border-stone-300 bg-white p-12 text-center text-sm text-stone-500"
      >
        {{ t('点击左侧「生成联系表」即可实时预览高清选片图', 'Click "Generate Contact Sheets" on the left to preview.') }}
      </div>
    </div>
  </div>
</template>
