<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import {
  BadgeCheck,
  Maximize2,
  MessageSquareText,
  Plus,
  Sparkles,
  Sun,
  Trash2,
  Volume2,
  X,
} from 'lucide-vue-next'
import { useLocale } from '../../i18n'

type BoardLang = 'zh' | 'en' | 'ja'

interface PawPhrase {
  id: string
  emoji: string
  zh: string
  en: string
  ja: string
  color: string
  custom?: boolean
}

const DEFAULT_PHRASES: PawPhrase[] = [
  { id: 'photo', emoji: '📸', zh: '可以合影！', en: 'Photo OK!', ja: '写真OKです！', color: '#059669' },
  { id: 'hug', emoji: '🤗', zh: '可以抱抱！', en: 'Hugs OK!', ja: 'ハグOKです！', color: '#d97706' },
  { id: 'no-head', emoji: '🙅', zh: '请不要摸头', en: 'No Head Pats', ja: '頭は触らないでね', color: '#e11d48' },
  { id: 'tail', emoji: '🐾', zh: '请小心尾巴', en: 'Watch My Tail!', ja: 'しっぽに気をつけて', color: '#7c3aed' },
  { id: 'rest', emoji: '💧', zh: '太热了要休息', en: 'Need a Water Break', ja: '少し休憩します', color: '#0284c7' },
  { id: 'vision', emoji: '👀', zh: '视野受限请牵引', en: 'Limited Vision', ja: '視界が狭いです', color: '#ea580c' },
  { id: 'handler', emoji: '🙌', zh: '请找我的毛保', en: 'Ask My Handler', ja: 'サポートを呼んでね', color: '#4f46e5' },
  { id: 'thanks', emoji: '❤️', zh: '谢谢夸奖！', en: 'Thank You!', ja: 'ありがとう！', color: '#db2777' },
]

const CUSTOM_KEY = 'furkit:pawtalk:custom:v1'
const BADGE_KEY = 'furkit:pawtalk:badge:v1'

interface BadgeCard {
  name: string
  handle: string
  photoOk: boolean
  hugOk: boolean
  headPatOk: boolean
  boopOk: boolean
}

function loadJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

const { t, isZh } = useLocale()
const boardLang = ref<BoardLang>(isZh.value ? 'zh' : 'en')
const customPhrases = ref<PawPhrase[]>(loadJson<PawPhrase[]>(CUSTOM_KEY, []))
const newPhraseText = ref('')
const newPhraseEmoji = ref('🐾')

const badge = ref<BadgeCard>(
  loadJson<BadgeCard>(BADGE_KEY, {
    name: '极地白狐 · 雪团',
    handle: '小红书 / B站 @白茶狐',
    photoOk: true,
    hugOk: true,
    headPatOk: false,
    boopOk: true,
  }),
)

const activeBillboard = ref<PawPhrase | null>(null)
const showBadgeBillboard = ref(false)
const highContrastLight = ref(false)
const pulseAlert = ref(false)
const autoSpeak = ref(false)

watch(
  customPhrases,
  (val) => {
    window.localStorage.setItem(CUSTOM_KEY, JSON.stringify(val))
  },
  { deep: true },
)

watch(
  badge,
  (val) => {
    window.localStorage.setItem(BADGE_KEY, JSON.stringify(val))
  },
  { deep: true },
)

const allPhrases = computed(() => [...DEFAULT_PHRASES, ...customPhrases.value])

function getPhraseText(p: PawPhrase): string {
  if (boardLang.value === 'en') return p.en || p.zh
  if (boardLang.value === 'ja') return p.ja || p.zh
  return p.zh
}

function speakText(text: string) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
  window.speechSynthesis.cancel()
  const utter = new SpeechSynthesisUtterance(text)
  utter.lang = boardLang.value === 'ja' ? 'ja-JP' : boardLang.value === 'en' ? 'en-US' : 'zh-CN'
  utter.rate = 0.95
  window.speechSynthesis.speak(utter)
}

function openPhrase(phrase: PawPhrase) {
  activeBillboard.value = phrase
  pulseAlert.value = phrase.id === 'rest' || phrase.id === 'handler'
  if (autoSpeak.value) {
    speakText(getPhraseText(phrase))
  }
}

function addCustomPhrase() {
  const txt = newPhraseText.value.trim()
  if (!txt) return
  customPhrases.value.push({
    id: `custom-${Date.now()}`,
    emoji: newPhraseEmoji.value.trim() || '🐾',
    zh: txt,
    en: txt,
    ja: txt,
    color: '#0f766e',
    custom: true,
  })
  newPhraseText.value = ''
}

function removeCustomPhrase(id: string) {
  customPhrases.value = customPhrases.value.filter((p) => p.id !== id)
}

function handleKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    activeBillboard.value = null
    showBadgeBillboard.value = false
  }
}

onMounted(() => window.addEventListener('keydown', handleKeydown))
onUnmounted(() => window.removeEventListener('keydown', handleKeydown))
</script>

<template>
  <section class="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
    <!-- Header -->
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <div class="inline-flex items-center gap-1.5 text-xs font-bold text-sky-800 bg-sky-100 px-2.5 py-1 rounded-full mb-2">
          <MessageSquareText class="w-3.5 h-3.5" />
          PawTalk · {{ t('专为戴毛爪操作设计的离线交流板', 'Paw-Friendly Offline Fursuit Board') }}
        </div>
        <h1 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-stone-900">
          🐺 {{ t('毛爪大字板 · 穿毛不开口也能秒沟通', 'PawTalk · Big-Button Fursuit Billboard') }}
        </h1>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <div class="inline-flex rounded-xl bg-stone-200/70 p-1 text-xs font-bold">
          <button
            v-for="l in [
              { id: 'zh', label: '中文' },
              { id: 'en', label: 'EN' },
              { id: 'ja', label: '日本語' },
            ] as const"
            :key="l.id"
            type="button"
            class="px-3 py-1 rounded-lg transition cursor-pointer"
            :class="boardLang === l.id ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600'"
            @click="boardLang = l.id"
          >
            {{ l.label }}
          </button>
        </div>

        <label class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-stone-200 text-xs font-semibold text-stone-700 cursor-pointer">
          <input v-model="autoSpeak" type="checkbox" class="rounded accent-amber-600" />
          <Volume2 class="w-3.5 h-3.5 text-amber-600" />
          {{ t('点开自动语音播报', 'Auto Voice') }}
        </label>
      </div>
    </div>

    <!-- Big Chunky Paw-Friendly Button Grid -->
    <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
      <div
        v-for="phrase in allPhrases"
        :key="phrase.id"
        class="relative group"
      >
        <button
          type="button"
          class="w-full min-h-[124px] sm:min-h-[138px] rounded-3xl p-4 text-white shadow-md hover:scale-[1.02] active:scale-[0.98] transition flex flex-col items-center justify-center gap-2 text-center cursor-pointer"
          :style="{ backgroundColor: phrase.color }"
          @click="openPhrase(phrase)"
        >
          <span class="text-4xl sm:text-5xl leading-none">{{ phrase.emoji }}</span>
          <span class="text-base sm:text-lg font-extrabold tracking-tight leading-snug">
            {{ getPhraseText(phrase) }}
          </span>
        </button>

        <button
          v-if="phrase.custom"
          type="button"
          class="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-black/35 hover:bg-black/60 text-white cursor-pointer"
          @click.stop="removeCustomPhrase(phrase.id)"
        >
          <Trash2 class="w-3.5 h-3.5" />
        </button>
      </div>
    </div>

    <!-- Add Custom Phrase & Fursuiter Interaction Card -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <!-- Add Custom Quick Phrase -->
      <div class="lg:col-span-5 rounded-2xl bg-white border border-stone-200 p-5 shadow-xs space-y-3">
        <h2 class="font-bold text-stone-900 flex items-center gap-2 text-sm sm:text-base">
          <Sparkles class="w-4 h-4 text-amber-600" />
          {{ t('添加自定义毛爪短语', 'Add Custom Phrase') }}
        </h2>
        <p class="text-xs text-stone-500">
          {{ t('自动保存在本机浏览器，展馆没网也能离线打开。', 'Saved locally in your browser for offline convention use.') }}
        </p>
        <div class="flex gap-2">
          <input
            v-model="newPhraseEmoji"
            type="text"
            maxlength="4"
            class="w-14 text-center text-xl rounded-xl border border-stone-200 bg-stone-50 py-2"
          />
          <input
            v-model="newPhraseText"
            type="text"
            :placeholder="t('例：有交换无料吗？', 'e.g. Want to trade stickers?')"
            class="flex-1 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm focus:border-amber-500 focus:bg-white focus:outline-none"
            @keyup.enter="addCustomPhrase"
          />
        </div>
        <button
          type="button"
          class="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-sm font-bold transition cursor-pointer"
          @click="addCustomPhrase"
        >
          <Plus class="w-4 h-4" />
          {{ t('添加到大字板', 'Add to Board') }}
        </button>
      </div>

      <!-- Fullscreen Con Interaction Badge Card -->
      <div class="lg:col-span-7 rounded-2xl bg-white border border-stone-200 p-5 shadow-xs space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="font-bold text-stone-900 flex items-center gap-2 text-sm sm:text-base">
            <BadgeCheck class="w-4 h-4 text-emerald-600" />
            {{ t('🪪 电子兽名牌 & 互动偏好全屏卡', '🪪 Digital Con Badge & Interaction Card') }}
          </h2>
          <button
            type="button"
            class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-bold shadow-xs cursor-pointer"
            @click="showBadgeBillboard = true"
          >
            <Maximize2 class="w-4 h-4" />
            {{ t('全屏举牌展示', 'Show Fullscreen Badge') }}
          </button>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            v-model="badge.name"
            type="text"
            :placeholder="t('毛毛/设子名字', 'Fursona name')"
            class="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm font-semibold"
          />
          <input
            v-model="badge.handle"
            type="text"
            :placeholder="t('社媒账号（方便毛摄返图！）', 'Social handle for photo credits!')"
            class="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm"
          />
        </div>

        <div class="flex flex-wrap gap-2 text-xs font-bold">
          <button
            type="button"
            class="px-3 py-1.5 rounded-xl border transition cursor-pointer"
            :class="badge.photoOk ? 'bg-emerald-50 border-emerald-300 text-emerald-900' : 'bg-rose-50 border-rose-300 text-rose-800'"
            @click="badge.photoOk = !badge.photoOk"
          >
            {{ badge.photoOk ? '📸 可以合影 ✅' : '📸 暂不合影 🚫' }}
          </button>
          <button
            type="button"
            class="px-3 py-1.5 rounded-xl border transition cursor-pointer"
            :class="badge.hugOk ? 'bg-emerald-50 border-emerald-300 text-emerald-900' : 'bg-rose-50 border-rose-300 text-rose-800'"
            @click="badge.hugOk = !badge.hugOk"
          >
            {{ badge.hugOk ? '🤗 可以抱抱 ✅' : '🤗 不可抱抱 🚫' }}
          </button>
          <button
            type="button"
            class="px-3 py-1.5 rounded-xl border transition cursor-pointer"
            :class="badge.headPatOk ? 'bg-emerald-50 border-emerald-300 text-emerald-900' : 'bg-rose-50 border-rose-300 text-rose-800'"
            @click="badge.headPatOk = !badge.headPatOk"
          >
            {{ badge.headPatOk ? '✋ 可以摸头 ✅' : '✋ 请勿摸头 🚫' }}
          </button>
          <button
            type="button"
            class="px-3 py-1.5 rounded-xl border transition cursor-pointer"
            :class="badge.boopOk ? 'bg-emerald-50 border-emerald-300 text-emerald-900' : 'bg-rose-50 border-rose-300 text-rose-800'"
            @click="badge.boopOk = !badge.boopOk"
          >
            {{ badge.boopOk ? '👃 可以戳鼻 ✅' : '👃 请勿戳鼻 🚫' }}
          </button>
        </div>
      </div>
    </div>

    <!-- Fullscreen Phrase Billboard -->
    <Teleport to="body">
      <div
        v-if="activeBillboard"
        class="fixed inset-0 z-50 flex flex-col items-center justify-center p-6 text-center select-none transition-colors"
        :class="[
          highContrastLight ? 'bg-white text-zinc-950' : 'bg-zinc-950 text-white',
          pulseAlert ? 'ring-8 ring-inset ring-amber-400 animate-pulse' : '',
        ]"
        @click="activeBillboard = null"
      >
        <div class="absolute top-5 right-5 flex items-center gap-2" @click.stop>
          <button
            type="button"
            class="p-3 rounded-2xl bg-black/20 hover:bg-black/35 backdrop-blur-xs cursor-pointer"
            :title="t('语音播报', 'Speak aloud')"
            @click="speakText(getPhraseText(activeBillboard))"
          >
            <Volume2 class="w-6 h-6" />
          </button>
          <button
            type="button"
            class="p-3 rounded-2xl bg-black/20 hover:bg-black/35 backdrop-blur-xs cursor-pointer"
            :title="t('切换强光白底 / 深色高对比', 'Toggle high contrast')"
            @click="highContrastLight = !highContrastLight"
          >
            <Sun class="w-6 h-6" />
          </button>
          <button
            type="button"
            class="p-3 rounded-2xl bg-black/20 hover:bg-black/35 backdrop-blur-xs cursor-pointer"
            @click="activeBillboard = null"
          >
            <X class="w-6 h-6" />
          </button>
        </div>

        <div class="text-7xl sm:text-9xl mb-6">{{ activeBillboard.emoji }}</div>
        <p class="text-5xl sm:text-7xl md:text-8xl font-black tracking-tight leading-tight max-w-5xl break-words">
          {{ getPhraseText(activeBillboard) }}
        </p>
        <p
          v-if="boardLang === 'zh' && activeBillboard.en !== activeBillboard.zh"
          class="mt-6 text-xl sm:text-3xl font-bold opacity-65"
        >
          {{ activeBillboard.en }}
        </p>
        <p class="absolute bottom-6 text-xs sm:text-sm opacity-45">
          {{ t('点击屏幕任意处返回大字板', 'Tap anywhere to close') }}
        </p>
      </div>
    </Teleport>

    <!-- Fullscreen Interaction Badge -->
    <Teleport to="body">
      <div
        v-if="showBadgeBillboard"
        class="fixed inset-0 z-50 bg-zinc-950 text-white flex flex-col items-center justify-center p-6 text-center select-none"
        @click="showBadgeBillboard = false"
      >
        <div class="max-w-2xl w-full rounded-3xl bg-zinc-900 border-2 border-amber-400/80 p-8 sm:p-10 space-y-6 shadow-2xl">
          <div class="text-amber-400 text-sm font-bold tracking-widest uppercase">
            🐾 FURSUITER CON BADGE
          </div>
          <h2 class="text-4xl sm:text-6xl font-black tracking-tight">{{ badge.name }}</h2>
          <p class="text-xl sm:text-2xl font-bold text-amber-300">{{ badge.handle }}</p>

          <div class="grid grid-cols-2 gap-3 pt-4 text-lg sm:text-2xl font-extrabold">
            <div
              class="rounded-2xl p-4"
              :class="badge.photoOk ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'"
            >
              {{ badge.photoOk ? '📸 可合影 ✅' : '📸 禁合影 🚫' }}
            </div>
            <div
              class="rounded-2xl p-4"
              :class="badge.hugOk ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'"
            >
              {{ badge.hugOk ? '🤗 可抱抱 ✅' : '🤗 禁抱抱 🚫' }}
            </div>
            <div
              class="rounded-2xl p-4"
              :class="badge.headPatOk ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'"
            >
              {{ badge.headPatOk ? '✋ 可摸头 ✅' : '✋ 禁摸头 🚫' }}
            </div>
            <div
              class="rounded-2xl p-4"
              :class="badge.boopOk ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'"
            >
              {{ badge.boopOk ? '👃 可戳鼻 ✅' : '👃 禁戳鼻 🚫' }}
            </div>
          </div>

          <p class="text-xs text-zinc-500 pt-2">
            {{ t('毛摄老师欢迎拍下这张名片方便返图联系！点击任意处退出', 'Photographers: snap this card for easy credits! Tap anywhere to close.') }}
          </p>
        </div>
      </div>
    </Teleport>
  </section>
</template>
