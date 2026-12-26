<script setup lang="ts">
import { ArrowRight, Search, X } from 'lucide-vue-next'
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import type { AppView } from './AppHeader.vue'
import { filterToolCatalog, type ToolCatalogEntry } from '../config/toolCatalog'
import { useLocale } from '../i18n'

const props = defineProps<{
  open: boolean
}>()

const emit = defineEmits<{
  close: []
  selectTool: [view: AppView]
  openFeedback: []
}>()

const { t } = useLocale()

const query = ref('')
const highlightedIndex = ref(0)
const inputRef = ref<HTMLInputElement | null>(null)

const results = computed(() => filterToolCatalog(query.value))

watch(
  () => props.open,
  async (isOpen) => {
    if (isOpen) {
      query.value = ''
      highlightedIndex.value = 0
      await nextTick()
      inputRef.value?.focus()
    }
  },
)

watch(results, () => {
  highlightedIndex.value = 0
})

function choose(entry: ToolCatalogEntry) {
  emit('close')
  if (entry.id === 'feedback') {
    emit('openFeedback')
  } else {
    emit('selectTool', entry.id)
  }
}

function onKeydown(e: KeyboardEvent) {
  if (!props.open) return
  if (e.key === 'Escape') {
    e.preventDefault()
    emit('close')
  } else if (e.key === 'ArrowDown') {
    e.preventDefault()
    if (results.value.length > 0) {
      highlightedIndex.value = (highlightedIndex.value + 1) % results.value.length
    }
  } else if (e.key === 'ArrowUp') {
    e.preventDefault()
    if (results.value.length > 0) {
      highlightedIndex.value =
        (highlightedIndex.value - 1 + results.value.length) % results.value.length
    }
  } else if (e.key === 'Enter') {
    const target = results.value[highlightedIndex.value]
    if (target) {
      e.preventDefault()
      choose(target)
    }
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onUnmounted(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4 bg-zinc-950/60 backdrop-blur-xs"
      @click.self="emit('close')"
    >
      <div
        class="w-full max-w-xl rounded-3xl bg-white border border-stone-200 shadow-2xl overflow-hidden"
        role="dialog"
        aria-modal="true"
      >
        <!-- Search Bar -->
        <div class="flex items-center gap-3 px-4 py-3.5 border-b border-stone-200">
          <Search class="w-4 h-4 text-amber-600 shrink-0" />
          <input
            ref="inputRef"
            v-model="query"
            type="text"
            class="flex-1 text-sm font-medium text-stone-900 placeholder:text-stone-400 focus:outline-none"
            :placeholder="t('搜功能直达：选片、捞毛、徕卡、防AI、排单、名片、拼房、吧唧、毛料、反馈...', 'Jump to tool: select, RAW, frame, queue, badge, schedule, feedback...')"
          />
          <button
            type="button"
            class="p-1 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer"
            @click="emit('close')"
          >
            <X class="w-4 h-4" />
          </button>
        </div>

        <!-- Results -->
        <div class="max-h-[60vh] overflow-y-auto p-2 space-y-1">
          <button
            v-for="(entry, idx) in results"
            :key="entry.id"
            type="button"
            class="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl text-left transition cursor-pointer"
            :class="
              idx === highlightedIndex
                ? 'bg-amber-50 border border-amber-300'
                : 'border border-transparent hover:bg-stone-50'
            "
            @mouseenter="highlightedIndex = idx"
            @click="choose(entry)"
          >
            <div class="flex items-center gap-3 min-w-0">
              <span class="text-xl shrink-0">{{ entry.emoji }}</span>
              <div class="min-w-0">
                <p class="text-xs sm:text-sm font-extrabold text-stone-900 truncate">
                  {{ t(entry.titleZh, entry.titleEn) }}
                </p>
                <p class="text-[11px] text-stone-500 truncate mt-0.5">
                  {{ t(entry.subtitleZh, entry.subtitleEn) }}
                </p>
              </div>
            </div>
            <ArrowRight
              class="w-4 h-4 shrink-0 transition"
              :class="idx === highlightedIndex ? 'text-amber-600 translate-x-0.5' : 'text-stone-300'"
            />
          </button>

          <div v-if="results.length === 0" class="py-10 text-center text-xs text-stone-400">
            {{ t('没有匹配的工具，试试搜「选片 / 水印 / 名片 / 吧唧 / 反馈」', 'No matching tool found.') }}
          </div>
        </div>

        <!-- Footer Hints -->
        <div class="px-4 py-2.5 bg-stone-50 border-t border-stone-200/80 flex items-center justify-between text-[11px] text-stone-500">
          <span>{{ t('↑ ↓ 选择 · Enter 打开 · Esc 关闭', '↑ ↓ Navigate · Enter Open · Esc Close') }}</span>
          <span class="font-mono text-stone-400">⌘K / Ctrl+K</span>
        </div>
      </div>
    </div>
  </Teleport>
</template>
