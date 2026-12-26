<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { Check, ChevronLeft, ChevronRight, Columns2, Star, Tag, X } from 'lucide-vue-next'
import type { FursuiterGroup, PhotoItem } from '../types'
import { useLocale } from '../../../i18n'

const props = defineProps<{
  photo: PhotoItem | null
  nextPhoto?: PhotoItem | null
  currentIndex: number
  total: number
  groups: FursuiterGroup[]
}>()

const emit = defineEmits<{
  close: []
  prev: []
  next: []
  toggleSelect: [id: string]
  assignGroup: [photoId: string, groupId: string, additive: boolean]
  setCover: [groupId: string, photoId: string]
}>()

const { t } = useLocale()
const compareMode = ref(false)
const canCompare = computed(() => Boolean(props.photo && props.nextPhoto && props.total > 1))

function handleKeydown(e: KeyboardEvent) {
  if (!props.photo) return
  const tag = (e.target as HTMLElement | null)?.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA') return

  if (e.key === 'Escape') {
    emit('close')
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault()
    emit('prev')
  } else if (e.key === 'ArrowRight') {
    e.preventDefault()
    emit('next')
  } else if (e.key === 'c' || e.key === 'C') {
    if (canCompare.value) {
      e.preventDefault()
      compareMode.value = !compareMode.value
    }
  } else if (e.key === ' ' || e.key === 'Enter') {
    e.preventDefault()
    emit('toggleSelect', props.photo.id)
  } else if (/^[1-9]$/.test(e.key)) {
    const idx = parseInt(e.key, 10) - 1
    const targetGroup = props.groups[idx]
    if (targetGroup) {
      e.preventDefault()
      emit('assignGroup', props.photo.id, targetGroup.id, e.shiftKey)
    }
  }
}

onMounted(() => window.addEventListener('keydown', handleKeydown))
onUnmounted(() => window.removeEventListener('keydown', handleKeydown))
</script>

<template>
  <Teleport to="body">
    <div
      v-if="photo"
      class="fixed inset-0 z-50 flex flex-col bg-zinc-950/95 backdrop-blur-sm text-white"
      @click.self="emit('close')"
    >
      <!-- Top Bar -->
      <div class="flex items-center justify-between gap-4 px-4 sm:px-6 py-3 border-b border-zinc-800/80">
        <div class="flex items-center gap-3 min-w-0">
          <span
            class="inline-flex items-center px-2.5 py-1 rounded-lg bg-amber-500 text-zinc-950 font-mono font-extrabold text-sm"
          >
            {{ photo.code }}
          </span>
          <div class="min-w-0">
            <p class="text-sm font-medium truncate">{{ photo.stem }}</p>
            <p class="text-xs text-zinc-400 truncate">
              {{ photo.jpgName || '' }}
              <template v-if="photo.rawNames.length">
                <span v-if="photo.jpgName"> · </span>
                <span class="text-amber-300">{{ photo.rawNames.join(', ') }}</span>
              </template>
              <span v-if="photo.cameraModel" class="ml-2 text-sky-300 font-mono">
                {{ photo.cameraModel }}
              </span>
              <span class="ml-2 text-zinc-500">({{ currentIndex + 1 }} / {{ total }})</span>
            </p>
          </div>
        </div>

        <div class="flex items-center gap-2 shrink-0">
          <button
            v-if="canCompare"
            type="button"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer"
            :class="
              compareMode
                ? 'bg-amber-500 text-zinc-950'
                : 'bg-zinc-800 text-zinc-200 hover:bg-zinc-700'
            "
            @click="compareMode = !compareMode"
          >
            <Columns2 class="w-4 h-4" />
            {{ compareMode ? t('退出双图对比 (C)', 'Exit Compare (C)') : t('双图对比挑连拍 (C)', 'Compare 2-Up (C)') }}
          </button>

          <button
            type="button"
            class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer"
            :class="
              photo.selected
                ? 'bg-emerald-500 text-zinc-950 hover:bg-emerald-400'
                : 'bg-zinc-800 text-zinc-200 hover:bg-zinc-700'
            "
            @click="emit('toggleSelect', photo.id)"
          >
            <Check class="w-4 h-4" />
            {{ photo.selected ? t('已选中（空格）', 'Selected (Space)') : t('选中此张（空格）', 'Select (Space)') }}
          </button>
          <button
            type="button"
            class="p-2 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-zinc-200 cursor-pointer"
            :aria-label="t('关闭', 'Close')"
            @click="emit('close')"
          >
            <X class="w-5 h-5" />
          </button>
        </div>
      </div>

      <!-- Quick Fursuiter Group Assignment Bar -->
      <div
        v-if="groups.length > 0"
        class="px-4 sm:px-6 py-2 bg-zinc-900/90 border-b border-zinc-800/80 flex flex-wrap items-center gap-2 text-xs"
      >
        <span class="inline-flex items-center gap-1 text-zinc-400 mr-1">
          <Tag class="w-3.5 h-3.5" />
          {{ t('快捷归组（数字键 1-9，Shift+点击可叠加合照）：', 'Assign Group (Keys 1-9, Shift for duo):') }}
        </span>

        <button
          v-for="(g, idx) in groups"
          :key="g.id"
          type="button"
          class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border font-semibold transition cursor-pointer"
          :class="
            photo.groupIds.includes(g.id)
              ? 'border-white bg-white/15 text-white'
              : 'border-zinc-700 bg-zinc-800/70 text-zinc-300 hover:border-zinc-500'
          "
          @click="(e) => emit('assignGroup', photo!.id, g.id, e.shiftKey)"
        >
          <span
            class="w-2.5 h-2.5 rounded-full shrink-0"
            :style="{ backgroundColor: g.color }"
          />
          <span v-if="idx < 9" class="font-mono text-[10px] opacity-70">{{ idx + 1 }}</span>
          <span>{{ g.name }}</span>
          <Check v-if="photo.groupIds.includes(g.id)" class="w-3 h-3 text-emerald-400" />
        </button>

        <button
          v-if="photo.groupIds.length === 1"
          type="button"
          class="ml-auto inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 hover:bg-amber-500/30 font-semibold transition cursor-pointer"
          @click="emit('setCover', photo.groupIds[0], photo.id)"
        >
          <Star class="w-3 h-3" />
          {{ t('设为该毛毛捞毛封面图', 'Set as Cover Shot') }}
        </button>
      </div>

      <!-- Image Viewer (Single or Side-by-Side 2-Up Burst Compare) -->
      <div class="relative flex-1 flex items-center justify-center p-4 sm:p-8 overflow-hidden select-none">
        <button
          v-if="total > 1"
          type="button"
          class="absolute left-3 sm:left-6 z-10 p-2.5 rounded-full bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-700 text-white transition cursor-pointer"
          @click="emit('prev')"
        >
          <ChevronLeft class="w-6 h-6" />
        </button>

        <!-- 2-Up Compare Mode -->
        <div
          v-if="compareMode && nextPhoto"
          class="w-full h-full grid grid-cols-1 md:grid-cols-2 gap-4 px-8 sm:px-14"
        >
          <div
            v-for="item in [photo, nextPhoto]"
            :key="item.id"
            class="relative flex flex-col items-center justify-center rounded-2xl bg-zinc-900/70 border-2 p-3 overflow-hidden transition"
            :class="item.selected ? 'border-emerald-500' : 'border-zinc-800'"
          >
            <div class="w-full flex items-center justify-between gap-2 mb-2 text-xs">
              <div class="flex items-center gap-2 min-w-0">
                <span class="px-2 py-0.5 rounded bg-amber-500 text-zinc-950 font-mono font-extrabold">
                  {{ item.code }}
                </span>
                <span class="font-mono text-zinc-300 truncate">{{ item.stem }}</span>
              </div>
              <button
                type="button"
                class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold transition cursor-pointer shrink-0"
                :class="item.selected ? 'bg-emerald-500 text-zinc-950' : 'bg-zinc-800 text-zinc-200 hover:bg-zinc-700'"
                @click="emit('toggleSelect', item.id)"
              >
                <Check class="w-3.5 h-3.5" />
                {{ item.selected ? t('已选', 'Picked') : t('选这张', 'Pick') }}
              </button>
            </div>
            <img
              v-if="item.previewUrl || item.demoUrl"
              :src="item.previewUrl || item.demoUrl"
              :alt="item.stem"
              class="flex-1 min-h-0 max-w-full max-h-full object-contain rounded-lg"
            />
          </div>
        </div>

        <!-- Single Photo View -->
        <template v-else>
          <img
            v-if="photo.previewUrl || photo.demoUrl"
            :src="photo.previewUrl || photo.demoUrl"
            :alt="photo.stem"
            class="max-w-full max-h-full object-contain rounded-lg shadow-2xl"
          />
          <div v-else class="text-zinc-400 text-sm">
            {{ t('当前文件无内嵌预览图', 'No embedded preview available') }}
          </div>
        </template>

        <button
          v-if="total > 1"
          type="button"
          class="absolute right-3 sm:right-6 z-10 p-2.5 rounded-full bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-700 text-white transition cursor-pointer"
          @click="emit('next')"
        >
          <ChevronRight class="w-6 h-6" />
        </button>
      </div>

      <!-- Bottom Keyboard Hint -->
      <div class="px-6 py-2.5 text-center text-xs text-zinc-500 border-t border-zinc-800/60">
        {{
          t(
            '键盘快捷操作：← / → 切换照片 · C 键双图并排对比连拍 · 1~9 极速归组（Shift 叠加合照） · 空格 选中 · ESC 关闭',
            'Shortcuts: ← / → navigate · C toggle 2-Up compare · 1–9 assign group (Shift = duo) · Space select · ESC close',
          )
        }}
      </div>
    </div>
  </Teleport>
</template>
