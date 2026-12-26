<script setup lang="ts">
import {
  Bug,
  Check,
  Copy,
  ExternalLink,
  HeartHandshake,
  Lightbulb,
  MessageCircle,
  X,
} from 'lucide-vue-next'
import { computed, onMounted, onUnmounted, ref } from 'vue'
import {
  buildBugReportUrl,
  buildFeatureRequestUrl,
  buildQuickFeedbackText,
  FURKIT_VERSION,
  GITHUB_DISCUSSIONS_URL,
  GITHUB_REPO_URL,
  PORTAL_HUB_URL,
} from '../config/community'
import { useLocale } from '../i18n'

const props = defineProps<{
  open: boolean
  activeToolId: string
  activeToolLabel: string
}>()

const emit = defineEmits<{
  close: []
}>()

const { t, isZh } = useLocale()

const feedbackCategory = ref<'bug' | 'idea' | 'raw'>('bug')
const note = ref('')
const copied = ref(false)

const envCtx = computed(() => {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : 'Unknown'
  const viewport =
    typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : 'Unknown'
  return {
    activeToolId: props.activeToolId,
    activeToolLabel: props.activeToolLabel,
    version: FURKIT_VERSION,
    userAgent: ua,
    viewport,
  }
})

const bugUrl = computed(() => buildBugReportUrl(envCtx.value, note.value))
const ideaUrl = computed(() => buildFeatureRequestUrl(envCtx.value, note.value))
const quickText = computed(() =>
  buildQuickFeedbackText(envCtx.value, feedbackCategory.value, note.value, isZh.value),
)

async function copyQuickText() {
  try {
    await navigator.clipboard.writeText(quickText.value)
    copied.value = true
    setTimeout(() => (copied.value = false), 2200)
  } catch {
    // ignore clipboard fallback
  }
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && props.open) emit('close')
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onUnmounted(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/60 backdrop-blur-xs"
      @click.self="emit('close')"
    >
      <div
        class="w-full max-w-xl rounded-3xl bg-white border border-stone-200 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
        role="dialog"
        aria-modal="true"
      >
        <!-- Modal Header -->
        <div class="px-6 py-4 bg-zinc-950 text-white flex items-center justify-between gap-3">
          <div class="flex items-center gap-2.5">
            <span class="w-9 h-9 rounded-xl bg-amber-500 text-zinc-950 flex items-center justify-center shrink-0">
              <HeartHandshake class="w-5 h-5" />
            </span>
            <div>
              <h2 class="text-base font-extrabold">
                {{ t('反馈问题 · 许愿新工具 · 参与共建', 'Feedback · Feature Wishlist · Community') }}
              </h2>
              <p class="text-[11px] text-zinc-400">
                {{ t(`当前位置：${activeToolLabel} · FurKit ${FURKIT_VERSION}`, `Current tool: ${activeToolLabel} · FurKit ${FURKIT_VERSION}`) }}
              </p>
            </div>
          </div>
          <button
            type="button"
            class="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800 transition cursor-pointer"
            @click="emit('close')"
          >
            <X class="w-5 h-5" />
          </button>
        </div>

        <!-- Body -->
        <div class="p-5 sm:p-6 overflow-y-auto space-y-5">
          <!-- Optional quick note that pre-fills both GitHub URLs and copyable text -->
          <div class="space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <label class="text-xs font-extrabold text-stone-800">
                {{ t('1. 简单写一句你遇到的问题、RAW 机型或新功能点子（可选）', '1. Brief summary of bug, RAW camera model, or idea (optional)') }}
              </label>
              <div class="flex items-center gap-1">
                <button
                  v-for="cat in ([
                    { id: 'bug', zh: '🐛 报 Bug', en: 'Bug' },
                    { id: 'raw', zh: '📷 RAW 兼容', en: 'RAW' },
                    { id: 'idea', zh: '💡 许愿', en: 'Idea' },
                  ] as const)"
                  :key="cat.id"
                  type="button"
                  class="px-2 py-0.5 rounded-md text-[11px] font-bold transition cursor-pointer"
                  :class="
                    feedbackCategory === cat.id
                      ? 'bg-amber-100 text-amber-900'
                      : 'bg-stone-100 text-stone-500 hover:text-stone-800'
                  "
                  @click="feedbackCategory = cat.id"
                >
                  {{ t(cat.zh, cat.en) }}
                </button>
              </div>
            </div>
            <textarea
              v-model="note"
              rows="2"
              class="w-full px-3.5 py-2.5 rounded-2xl border border-stone-200 focus:border-amber-500 focus:outline-none text-xs sm:text-sm"
              :placeholder="
                t(
                  '例如：Sony A7R5 的 .ARW 无法出预览 / 希望 FurCard 增加自定义色条 / 希望新增某场兽聚预设...',
                  'e.g. Sony A7R5 .ARW preview issue / Feature idea for FurCard...',
                )
              "
            />
          </div>

          <!-- Primary GitHub Channels -->
          <div class="space-y-2.5">
            <p class="text-xs font-extrabold text-stone-800">
              {{ t('2. 选择最方便的反馈渠道（会自动带上当前模块与环境信息）', '2. Choose a feedback channel (auto-fills tool & environment)') }}
            </p>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <a
                :href="bugUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="group flex items-start gap-3 p-3.5 rounded-2xl border border-rose-200 bg-rose-50/60 hover:bg-rose-50 hover:border-rose-400 transition"
              >
                <span class="w-9 h-9 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0">
                  <Bug class="w-4 h-4" />
                </span>
                <div class="min-w-0 flex-1">
                  <div class="flex items-center justify-between gap-1">
                    <p class="text-xs font-extrabold text-rose-950">
                      {{ t('提交 Bug / RAW 报告', 'Report Bug / RAW Issue') }}
                    </p>
                    <ExternalLink class="w-3.5 h-3.5 text-rose-400 group-hover:text-rose-600 shrink-0" />
                  </div>
                  <p class="text-[11px] text-rose-800/80 mt-0.5 leading-snug">
                    {{ t('自动预填 GitHub Issue 表单，定位最快', 'Pre-filled GitHub Bug Issue') }}
                  </p>
                </div>
              </a>

              <a
                :href="ideaUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="group flex items-start gap-3 p-3.5 rounded-2xl border border-amber-200 bg-amber-50/60 hover:bg-amber-50 hover:border-amber-400 transition"
              >
                <span class="w-9 h-9 rounded-xl bg-amber-500 text-zinc-950 flex items-center justify-center shrink-0">
                  <Lightbulb class="w-4 h-4" />
                </span>
                <div class="min-w-0 flex-1">
                  <div class="flex items-center justify-between gap-1">
                    <p class="text-xs font-extrabold text-amber-950">
                      {{ t('许愿新工具 / 新功能', 'Feature Wishlist') }}
                    </p>
                    <ExternalLink class="w-3.5 h-3.5 text-amber-500 group-hover:text-amber-700 shrink-0" />
                  </div>
                  <p class="text-[11px] text-amber-900/80 mt-0.5 leading-snug">
                    {{ t('提需求、补兽聚预设、贡献模板', 'Request tools, presets or templates') }}
                  </p>
                </div>
              </a>

              <a
                :href="GITHUB_DISCUSSIONS_URL"
                target="_blank"
                rel="noopener noreferrer"
                class="sm:col-span-2 group flex items-center justify-between gap-3 p-3.5 rounded-2xl border border-stone-200 bg-stone-50/80 hover:bg-sky-50/70 hover:border-sky-300 transition"
              >
                <div class="flex items-center gap-3 min-w-0">
                  <span class="w-9 h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0">
                    <MessageCircle class="w-4 h-4" />
                  </span>
                  <div class="min-w-0">
                    <p class="text-xs font-extrabold text-stone-900">
                      {{ t('GitHub Discussions 同好交流 & 使用晒图区', 'GitHub Discussions · Q&A & Showcase') }}
                    </p>
                    <p class="text-[11px] text-stone-500 mt-0.5">
                      {{ t('不用写严谨 Bug 报告，欢迎随便聊聊使用体验、晒你做的兽设卡和名片！', 'Casual Q&A, tips, and sharing your ref sheets & con cards.') }}
                    </p>
                  </div>
                </div>
                <ExternalLink class="w-4 h-4 text-stone-400 group-hover:text-sky-600 shrink-0" />
              </a>
            </div>
          </div>

          <!-- Zero-GitHub Copyable Template -->
          <div class="rounded-2xl bg-stone-50 border border-stone-200 p-4 space-y-2.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <p class="text-xs font-extrabold text-stone-800">
                {{ t('没有 GitHub 账号？一键复制反馈单发给作者（QQ / 小红书 / B站 / 微博）', 'No GitHub account? Copy diagnostic text to DM anywhere') }}
              </p>
              <button
                type="button"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-amber-600 text-white text-xs font-bold transition cursor-pointer"
                @click="copyQuickText"
              >
                <Check v-if="copied" class="w-3.5 h-3.5" />
                <Copy v-else class="w-3.5 h-3.5" />
                {{ copied ? t('已复制反馈单！', 'Copied!') : t('一键复制反馈单', 'Copy Text') }}
              </button>
            </div>
            <pre class="whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-stone-600 bg-white border border-stone-200/80 rounded-xl p-3">{{ quickText }}</pre>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-400 pt-1">
            <span>{{ t('所有反馈均由你主动发送，FurKit 绝不静默采集任何数据。', 'Zero telemetry — feedback is only sent when you choose to share it.') }}</span>
            <div class="flex items-center gap-3 shrink-0">
              <a
                :href="PORTAL_HUB_URL"
                target="_blank"
                rel="noopener noreferrer"
                class="font-bold text-stone-600 hover:text-amber-700 hover:underline"
              >
                🐾 {{ t('开源总站', 'All Apps') }}
              </a>
              <a
                :href="GITHUB_REPO_URL"
                target="_blank"
                rel="noopener noreferrer"
                class="font-bold text-amber-700 hover:underline"
              >
                ⭐ GitHub Star
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
