<script setup lang="ts">
import { computed, defineAsyncComponent, h, onBeforeUnmount, ref, type Component } from 'vue'
import {
  Camera,
  Check,
  Grid2x2,
  HeartHandshake,
  UploadCloud,
  UserSearch,
} from 'lucide-vue-next'
import { useFurSelect, type WorkspaceStep } from '../composables/useFurSelect'
import type { PhotoItem } from '../types'
import StepImport from './StepImport.vue'
import PhotoLightbox from './PhotoLightbox.vue'
import { useLocale } from '../../../i18n'

const { t } = useLocale()
// The field board and import work immediately. Load the later workflow screens on demand.
function lazyStep<T extends Component>(loader: () => Promise<{default: T}>) {
  return defineAsyncComponent<T>({
    loader,
    delay: 180,
    loadingComponent: () => h('p', {role:'status'}, t('正在打开这一步…', 'Loading this step…')),
    errorComponent: () => h('p', {role:'alert'}, t(
      '这一步暂时打不开。请先回第一步保存分组工程，联网后重试。出发前可在首页准备离线包。',
      'Step unavailable. Save your project in step one before reconnecting. Get the offline pack from Home for next time.',
    )),
  })
}
const StepFindAndTrack = lazyStep(() => import('./StepFindAndTrack.vue'))
const StepProofAndParse = lazyStep(() => import('./StepProofAndParse.vue'))
const StepLightroomAndDelivery = lazyStep(() => import('./StepLightroomAndDelivery.vue'))
const store = useFurSelect()
onBeforeUnmount(store.dispose)

const lightboxPhotoId = ref<string | null>(null)

const lightboxList = computed(() => store.scopedPhotos.value)

const lightboxIndex = computed(() => {
  if (!lightboxPhotoId.value) return -1
  return lightboxList.value.findIndex((p) => p.id === lightboxPhotoId.value)
})

const activeLightboxPhoto = computed<PhotoItem | null>(() => {
  const idx = lightboxIndex.value
  return idx >= 0 ? lightboxList.value[idx] : null
})

const nextLightboxPhoto = computed<PhotoItem | null>(() => {
  const idx = lightboxIndex.value
  const total = lightboxList.value.length
  if (idx < 0 || total <= 1) return null
  return lightboxList.value[(idx + 1) % total]
})

function openLightbox(photo: PhotoItem) {
  lightboxPhotoId.value = photo.id
}

function stepLightbox(delta: number) {
  const total = lightboxList.value.length
  if (total === 0 || lightboxIndex.value < 0) return
  const next = (lightboxIndex.value + delta + total) % total
  lightboxPhotoId.value = lightboxList.value[next].id
}

function handleLightboxAssignGroup(photoId: string, groupId: string, additive: boolean) {
  const target = store.photos.value.find((p) => p.id === photoId)
  if (!target) return
  if (additive) {
    const mode = target.groupIds.includes(groupId) ? 'remove' : 'add'
    store.assignPhotosToGroup([photoId], groupId, mode)
  } else {
    store.assignPhotosToGroup([photoId], groupId, 'replace')
    // Smoothly advance to next photo in Lightbox when single-assigning!
    if (lightboxIndex.value < lightboxList.value.length - 1) {
      stepLightbox(1)
    }
  }
}

const steps = computed(() => [
  {
    id: 1 as WorkspaceStep,
    compact: t('1. 导入分组', '1. Import'),
    icon: UploadCloud,
    title: t('1. 导入与毛毛分组', '1. Import & Group'),
    desc: t('混拍分毛毛 · JPG+RAW配对', 'Group Mixed Con Shots'),
    enabled: true,
    badge: store.hasPhotos.value ? `${store.photos.value.length}` : '',
  },
  {
    id: 2 as WorkspaceStep,
    compact: t('2. 找人', '2. Find'),
    icon: UserSearch,
    title: t('2. 捞毛与社媒档案', '2. Find & Track'),
    desc: t('寻人拼图 · 通讯录 · 返图进度', 'Find Collage & Contacts'),
    enabled: true,
    badge: store.unfoundGroups.value.length ? `🔍${store.unfoundGroups.value.length}` : '',
  },
  {
    id: 3 as WorkspaceStep,
    compact: t('3. 收回复', '3. Picks'),
    icon: Grid2x2,
    title: t('3. 选片图与回复解析', '3. Proof & Reply'),
    desc: t('按毛出联系表 · 粘QQ回复', 'Proof Sheet & QQ Parser'),
    enabled: store.hasPhotos.value,
    badge: store.selectedCount.value ? `${store.selectedCount.value}` : '',
  },
  {
    id: 4 as WorkspaceStep,
    compact: t('4. 返图', '4. Export'),
    icon: HeartHandshake,
    title: t('4. LR 导出与返图署名', '4. LR Export & Credits'),
    desc: t('LR筛选 · .XMP星标 · 署名卡', 'LR XMP · Scripts · Credits'),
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
    <div v-if="!store.isDemoMode.value && store.saveFailed.value" role="alert" class="p-3 rounded-xl bg-rose-50 text-rose-900 text-sm">
      {{ t('当前浏览器无法自动保存。离开前请导出工程文件。', 'Autosave is unavailable. Export the project before leaving.') }}
    </div>
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <div class="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800 bg-amber-100/90 px-2.5 py-1 rounded-full mb-2">
          <Camera class="w-3.5 h-3.5" />
          FurSelect · {{ t('现场码牌 · 独立回选 · Lightroom', 'Field board · Picks · Lightroom') }}
        </div>
        <h1 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-stone-900">
          {{ t('毛选片 · 从拍摄到返图', 'FurSelect · From Mixed Con Shoot to Delivery') }}
        </h1>
      </div>

      <div v-if="store.hasPhotos.value" class="flex flex-wrap items-center gap-2 text-xs text-stone-600">
        <span class="px-2.5 py-1 rounded-lg bg-white border border-stone-200 font-medium">
          {{ t(`共 ${store.photos.value.length} 张`, `${store.photos.value.length} photos`) }}
        </span>
        <span
          v-if="store.groups.value.length > 0"
          class="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 font-semibold"
        >
          {{ t(`${store.groups.value.length} 位毛毛`, `${store.groups.value.length} fursuiters`) }}
        </span>
        <span
          v-if="store.unfoundGroups.value.length > 0"
          class="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-semibold"
        >
          {{ t(`待捞毛 ${store.unfoundGroups.value.length}`, `${store.unfoundGroups.value.length} unfound`) }}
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
        class="relative flex items-center gap-2 sm:gap-3 px-2 py-3 sm:p-3.5 rounded-2xl border text-left transition" :aria-current="store.activeStep.value === step.id ? 'step' : undefined"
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
          class="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center shrink-0 transition"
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
            <p class="text-xs sm:text-sm font-bold text-stone-900"><span class="hidden sm:inline">{{ step.title }}</span><span class="sm:hidden">{{ step.compact }}</span></p>
            <span
              v-if="step.badge"
              class="hidden sm:block px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-900 font-mono text-[10px] font-bold shrink-0"
            >
              {{ step.badge }}
            </span>
          </div>
          <p class="hidden sm:block text-[11px] text-stone-500 mt-0.5">{{ step.desc }}</p>
        </div>
      </button>
    </nav>

    <div v-if="store.isDemoMode.value" class="flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
      <p role="status">{{ t('演示试用 · 不保存分组和通讯录。导入自己的照片或工程将退出演示。', 'Demo · Temporary project and contacts. Import your photos or project to exit.') }}</p>
      <button type="button" class="shrink-0 px-3 py-2 rounded-xl bg-amber-900 text-white font-semibold cursor-pointer" @click="store.clearAll()">{{ t('退出演示', 'Exit demo') }}</button>
    </div>

    <!-- Active Step Body -->
    <div>
      <StepImport
        v-if="store.activeStep.value === 1"
        :store="store"
        @open-lightbox="openLightbox"
        @go-to-step="goToStep"
      />
      <StepFindAndTrack
        v-else-if="store.activeStep.value === 2"
        :store="store"
        @go-to-step="goToStep"
      />
      <StepProofAndParse
        v-else-if="store.activeStep.value === 3"
        :store="store"
        @open-lightbox="openLightbox"
        @go-to-step="goToStep"
      />
      <StepLightroomAndDelivery
        v-else
        :store="store"
      />
    </div>

    <!-- Fullscreen Darkroom Lightbox with 2-Up Burst Compare & 1-9 Key Fast Fursuiter Grouping -->
    <PhotoLightbox
      :photo="activeLightboxPhoto"
      :next-photo="nextLightboxPhoto"
      :current-index="lightboxIndex"
      :total="lightboxList.length"
      :groups="store.groups.value"
      @close="lightboxPhotoId = null"
      @prev="stepLightbox(-1)"
      @next="stepLightbox(1)"
      @toggle-select="(id) => store.togglePhotoSelection(id)"
      @assign-group="handleLightboxAssignGroup"
      @set-cover="(gid, pid) => store.setGroupCoverPhoto(gid, pid)"
    />
  </section>
</template>
