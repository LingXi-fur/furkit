<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import { Check, ChevronLeft, ChevronRight, X } from 'lucide-vue-next'
import type { PhotoItem } from '../types'
import { useLocale } from '../../../i18n'

const props = defineProps<{
  photo: PhotoItem | null
  currentIndex: number
  total: number
}>()

const emit = defineEmits<{
  close: []
  prev: []
  next: []
  toggleSelect: [id: string]
}>()

const { t } = useLocale()

function handleKeydown(e: KeyboardEvent) {
  if (!props.photo) return
  if (e.key === 'Escape') {
    emit('close')
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault()
    emit('prev')
  } else if (e.key === 'ArrowRight') {
    e.preventDefault()
    emit('next')
  } else if (e.key === ' ' || e.key === 'Enter') {
    e.preventDefault()
    emit('toggleSelect', props.photo.id)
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
              <span class="ml-2 text-zinc-500">({{ currentIndex + 1 }} / {{ total }})</span>
            </p>
          </div>
        </div>

        <div class="flex items-center gap-2 shrink-0">
          <button
            type="button"
            class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-sm font-semibold transition cursor-pointer"
            :class="
              photo.selected
                ? 'bg-emerald-500 text-zinc-950 hover:bg-emerald-400'
                : 'bg-zinc-800 text-zinc-200 hover:bg-zinc-700'
            "
            @click="emit('toggleSelect', photo.id)"
          >
            <Check class="w-4 h-4" />
            {{ photo.selected ? t('已选中（空格取消）', 'Selected (Space)') : t('选中此张（空格）', 'Select (Space)') }}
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

      <!-- Image Viewer -->
      <div class="relative flex-1 flex items-center justify-center p-4 sm:p-8 overflow-hidden select-none">
        <button
          v-if="total > 1"
          type="button"
          class="absolute left-3 sm:left-6 z-10 p-2.5 rounded-full bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-700 text-white transition cursor-pointer"
          @click="emit('prev')"
        >
          <ChevronLeft class="w-6 h-6" />
        </button>

        <img
          v-if="photo.previewUrl || photo.demoUrl"
          :src="photo.previewUrl || photo.demoUrl"
          :alt="photo.stem"
          class="max-w-full max-h-full object-contain rounded-lg shadow-2xl"
        />
        <div v-else class="text-zinc-400 text-sm">
          {{ t('当前文件无内嵌预览图', 'No embedded preview available') }}
        </div>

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
        {{ t('键盘快捷操作：← / → 切换照片 · 空格 选中/取消 · ESC 关闭', 'Shortcuts: ← / → navigate · Space toggle select · ESC close') }}
      </div>
    </div>
  </Teleport>
</template>
