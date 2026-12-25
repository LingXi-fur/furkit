<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  Camera,
  Check,
  Grid2x2,
  HeartHandshake,
  ListChecks,
  UploadCloud,
} from 'lucide-vue-next'
import { useFurSelect, type WorkspaceStep } from '../composables/useFurSelect'
import type { PhotoItem } from '../types'
import StepImport from './StepImport.vue'
import StepPreviewExport from './StepPreviewExport.vue'
import StepReplyMatch from './StepReplyMatch.vue'
import StepCreditCard from './StepCreditCard.vue'
import PhotoLightbox from './PhotoLightbox.vue'
import { useLocale } from '../../../i18n'

const { t } = useLocale()
const store = useFurSelect()

const lightboxPhotoId = ref<string | null>(null)

const lightboxIndex = computed(() => {
  if (!lightboxPhotoId.value) return -1
  return store.photos.value.findIndex((p) => p.id === lightboxPhotoId.value)
})

const activeLightboxPhoto = computed<PhotoItem | null>(() => {
  const idx = lightboxIndex.value
  return idx >= 0 ? store.photos.value[idx] : null
})

function openLightbox(photo: PhotoItem) {
  lightboxPhotoId.value = photo.id
}

function stepLightbox(delta: number) {
  const total = store.photos.value.length
  if (total === 0 || lightboxIndex.value < 0) return
  const next = (lightboxIndex.value + delta + total) % total
  lightboxPhotoId.value = store.photos.value[next].id
}

const steps = computed(() => [
  {
    id: 1 as WorkspaceStep,
    icon: UploadCloud,
    title: t('1. 导入与配对', '1. Import & Pair'),
    desc: t('JPG + RAW 同名配对', 'JPG + RAW Pairing'),
    enabled: true,
    badge: store.hasPhotos.value ? `${store.photos.value.length}` : '',
  },
  {
    id: 2 as WorkspaceStep,
    icon: Grid2x2,
    title: t('2. 生成选片图', '2. Proof Sheets'),
    desc: t('编号角标 + 水印拼图', 'Numbered & Watermarked'),
    enabled: store.hasPhotos.value,
    badge: store.renderedPages.value.length ? `${store.renderedPages.value.length}p` : '',
  },
  {
    id: 3 as WorkspaceStep,
    icon: ListChecks,
    title: t('3. 解析回复找原片', '3. Parse & Pick'),
    desc: t('粘贴 QQ 回复筛原片', 'Parse Reply & Export'),
    enabled: store.hasPhotos.value,
    badge: store.selectedCount.value ? `${store.selectedCount.value}` : '',
  },
  {
    id: 4 as WorkspaceStep,
    icon: HeartHandshake,
    title: t('4. 返图署名卡片', '4. Delivery Credits'),
    desc: t('毛毛/装师/摄影一键复制', 'One-click Credits'),
    enabled: true,
    badge: '',
  },
])

function goToStep(stepId: WorkspaceStep) {
  const target = steps.value.find((s) => s.id === stepId)
  if (!target?.enabled) return
  store.activeStep.value = stepId
  window.scrollTo({ top: 0, behavior: 'smooth' })
}
</script>

<template>
  <section class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
    <!-- Module Header -->
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <div class="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800 bg-amber-100/90 px-2.5 py-1 rounded-full mb-2">
          <Camera class="w-3.5 h-3.5" />
          FurSelect · {{ t('毛摄选片返图工作台', 'Fursuit Photo Proofing & Delivery') }}
        </div>
        <h1 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-stone-900">
          {{ t('毛选片 · 从 300 张毛片到精准返图', 'FurSelect · From Con Shoot to Final Delivery') }}
        </h1>
      </div>

      <div v-if="store.hasPhotos.value" class="flex items-center gap-2 text-xs text-stone-600">
        <span class="px-2.5 py-1 rounded-lg bg-white border border-stone-200 font-medium">
          {{ t(`已导入 ${store.photos.value.length} 张`, `${store.photos.value.length} loaded`) }}
        </span>
        <span
          v-if="store.selectedCount.value > 0"
          class="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold"
        >
          {{ t(`已选中 ${store.selectedCount.value} 张`, `${store.selectedCount.value} selected`) }}
        </span>
      </div>
    </div>

    <!-- 4-Step Workflow Stepper -->
    <nav
      aria-label="Workflow steps"
      class="grid grid-cols-2 lg:grid-cols-4 gap-2.5"
    >
      <button
        v-for="step in steps"
        :key="step.id"
        type="button"
        :disabled="!step.enabled"
        class="relative flex items-center gap-3 p-3.5 rounded-2xl border text-left transition"
        :class="[
          store.activeStep.value === step.id
            ? 'border-amber-500 bg-white shadow-sm ring-2 ring-amber-500/20 cursor-pointer'
            : step.enabled
              ? 'border-stone-200 bg-white/70 hover:bg-white hover:border-stone-300 cursor-pointer'
              : 'border-stone-200/70 bg-stone-100/60 opacity-55 cursor-not-allowed',
        ]"
        @click="goToStep(step.id)"
      >
        <div
          class="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition"
          :class="
            store.activeStep.value === step.id
              ? 'bg-amber-500 text-white'
              : store.activeStep.value > step.id && step.enabled
                ? 'bg-emerald-100 text-emerald-700'
                : 'bg-stone-100 text-stone-500'
          "
        >
          <Check v-if="store.activeStep.value > step.id && step.enabled && step.id < 4" class="w-4 h-4" />
          <component :is="step.icon" v-else class="w-4 h-4" />
        </div>

        <div class="min-w-0 flex-1">
          <div class="flex items-center justify-between gap-1.5">
            <p class="text-xs sm:text-sm font-bold text-stone-900 truncate">{{ step.title }}</p>
            <span
              v-if="step.badge"
              class="px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-900 font-mono text-[10px] font-bold shrink-0"
            >
              {{ step.badge }}
            </span>
          </div>
          <p class="text-[11px] text-stone-500 truncate mt-0.5">{{ step.desc }}</p>
        </div>
      </button>
    </nav>

    <!-- Active Step Body -->
    <div>
      <StepImport
        v-if="store.activeStep.value === 1"
        :store="store"
        @open-lightbox="openLightbox"
        @next-step="goToStep(2)"
      />
      <StepPreviewExport
        v-else-if="store.activeStep.value === 2"
        :store="store"
        @next-step="goToStep(3)"
      />
      <StepReplyMatch
        v-else-if="store.activeStep.value === 3"
        :store="store"
        @open-lightbox="openLightbox"
        @next-step="goToStep(4)"
      />
      <StepCreditCard
        v-else
        :store="store"
      />
    </div>

    <!-- Fullscreen Darkroom Lightbox -->
    <PhotoLightbox
      :photo="activeLightboxPhoto"
      :current-index="lightboxIndex"
      :total="store.photos.value.length"
      @close="lightboxPhotoId = null"
      @prev="stepLightbox(-1)"
      @next="stepLightbox(1)"
      @toggle-select="(id) => store.togglePhotoSelection(id)"
    />
  </section>
</template>
