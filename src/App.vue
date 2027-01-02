<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, onUnmounted, ref } from 'vue'
import AppHeader, { type AppView } from './components/AppHeader.vue'
import BackupModal from './components/BackupModal.vue'
import CommandPalette from './components/CommandPalette.vue'
import FeedbackModal from './components/FeedbackModal.vue'
import ToolboxHome from './components/ToolboxHome.vue'
import { GITHUB_DISCUSSIONS_URL, PORTAL_HUB_URL } from './config/community'
import { useLocale } from './i18n'

const FurSelectWorkspace = defineAsyncComponent(
  () => import('./modules/furselect/components/FurSelectWorkspace.vue'),
)
const FurFrameWorkspace = defineAsyncComponent(
  () => import('./modules/furframe/FurFrameWorkspace.vue'),
)
const FurCommWorkspace = defineAsyncComponent(
  () => import('./modules/furcomm/FurCommWorkspace.vue'),
)
const FurCardWorkspace = defineAsyncComponent(
  () => import('./modules/furcard/FurCardWorkspace.vue'),
)
const FurConWorkspace = defineAsyncComponent(
  () => import('./modules/furcon/FurConWorkspace.vue'),
)
const FurPaletteWorkspace = defineAsyncComponent(
  () => import('./modules/furpalette/FurPaletteWorkspace.vue'),
)
const FurRefWorkspace = defineAsyncComponent(
  () => import('./modules/furref/FurRefWorkspace.vue'),
)
const PawTalkWorkspace = defineAsyncComponent(
  () => import('./modules/pawtalk/PawTalkWorkspace.vue'),
)
const FurPrintWorkspace = defineAsyncComponent(
  () => import('./modules/furprint/FurPrintWorkspace.vue'),
)
const FurAvatarWorkspace = defineAsyncComponent(
  () => import('./modules/furavatar/FurAvatarWorkspace.vue'),
)
const FurPackWorkspace = defineAsyncComponent(
  () => import('./modules/furpack/FurPackWorkspace.vue'),
)
const FurCareWorkspace = defineAsyncComponent(
  () => import('./modules/furcare/FurCareWorkspace.vue'),
)

const { t } = useLocale()

const VALID_VIEWS: AppView[] = [
  'home',
  'furselect',
  'furframe',
  'furcomm',
  'furcard',
  'furcon',
  'furpalette',
  'furref',
  'pawtalk',
  'furprint',
  'furavatar',
  'furpack',
  'furcare',
]

const VIEW_LABELS: Record<AppView, string> = {
  home: 'FurKit 首页',
  furselect: 'FurSelect 毛选片',
  furframe: 'FurFrame 画框防盗',
  furcomm: 'FurComm 约稿排单',
  furcard: 'FurCard 电子名片',
  furcon: 'FurCon 兽聚日程',
  furpalette: 'FurPalette 毛料配对',
  furref: 'FurRef 兽设说明书',
  pawtalk: 'PawTalk 毛爪大字板',
  furprint: 'FurPrint 无料拼版',
  furavatar: 'FurAvatar 护耳头像',
  furpack: 'FurPack 出毛清单',
  furcare: 'FurCare 养护毛料',
}

function readHashView(): AppView {
  if (typeof window === 'undefined') return 'home'
  const hash = window.location.hash.replace(/^#\/?/, '').split('?')[0].toLowerCase() as AppView
  if (VALID_VIEWS.includes(hash)) return hash
  return 'home'
}

const activeView = ref<AppView>(readHashView())
const feedbackOpen = ref(false)
const searchOpen = ref(false)
const backupOpen = ref(false)
const activeToolLabel = computed(() => VIEW_LABELS[activeView.value] || 'FurKit')

function navigate(view: AppView) {
  activeView.value = view
  if (typeof window !== 'undefined') {
    window.history.replaceState(null, '', `#${view}`)
    window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
  }
}

function onHashChange() {
  activeView.value = readHashView()
}

function onGlobalKeydown(e: KeyboardEvent) {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    searchOpen.value = !searchOpen.value
  }
}

onMounted(() => {
  window.addEventListener('hashchange', onHashChange)
  window.addEventListener('keydown', onGlobalKeydown)
})
onUnmounted(() => {
  window.removeEventListener('hashchange', onHashChange)
  window.removeEventListener('keydown', onGlobalKeydown)
})
</script>

<template>
  <div class="min-h-screen flex flex-col">
    <AppHeader
      :active-view="activeView"
      @navigate="navigate"
      @open-feedback="feedbackOpen = true"
      @open-search="searchOpen = true"
      @open-backup="backupOpen = true"
    />

    <div class="flex-1">
      <ToolboxHome
        v-if="activeView === 'home'"
        @navigate="navigate"
        @open-feedback="feedbackOpen = true"
      />
      <FurSelectWorkspace v-else-if="activeView === 'furselect'" />
      <FurFrameWorkspace v-else-if="activeView === 'furframe'" />
      <FurCommWorkspace v-else-if="activeView === 'furcomm'" />
      <FurCardWorkspace v-else-if="activeView === 'furcard'" />
      <FurConWorkspace v-else-if="activeView === 'furcon'" />
      <FurPaletteWorkspace v-else-if="activeView === 'furpalette'" />
      <FurRefWorkspace v-else-if="activeView === 'furref'" />
      <PawTalkWorkspace v-else-if="activeView === 'pawtalk'" />
      <FurPrintWorkspace v-else-if="activeView === 'furprint'" />
      <FurAvatarWorkspace v-else-if="activeView === 'furavatar'" />
      <FurPackWorkspace v-else-if="activeView === 'furpack'" />
      <FurCareWorkspace v-else />
    </div>

    <footer class="border-t border-stone-200/80 bg-white/70 mt-12">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-wrap items-center justify-between gap-3 text-xs text-stone-500">
        <p>
          🐾 <strong class="text-stone-700">FurKit v1.6 · {{ t('毛毛工具箱', 'Furry Toolbox') }}</strong>
          — {{ t('全套 12 大工具永久免费 · MIT 开源 · 100% 浏览器本地处理', 'All 12 tools free forever · MIT Open Source · Local Browser Only') }}
        </p>
        <div class="flex flex-wrap items-center gap-3">
          <button
            type="button"
            class="font-bold text-emerald-700 hover:text-emerald-800 hover:underline cursor-pointer"
            @click="backupOpen = true"
          >
            💾 {{ t('全站数据备份', 'Backup Data') }}
          </button>
          <span class="text-stone-300">·</span>
          <button
            type="button"
            class="font-bold text-amber-700 hover:text-amber-800 hover:underline cursor-pointer"
            @click="feedbackOpen = true"
          >
            💬 {{ t('问题反馈 / 新功能许愿', 'Feedback & Wishlist') }}
          </button>
          <span class="text-stone-300">·</span>
          <a
            :href="GITHUB_DISCUSSIONS_URL"
            target="_blank"
            rel="noopener noreferrer"
            class="font-semibold text-stone-600 hover:text-stone-900 hover:underline"
          >
            {{ t('Discussions 交流区', 'Discussions') }}
          </a>
          <span class="text-stone-300">·</span>
          <a
            :href="PORTAL_HUB_URL"
            target="_blank"
            rel="noopener noreferrer"
            class="font-semibold text-stone-600 hover:text-amber-700 hover:underline"
          >
            🐾 {{ t('全部开源项目总站', 'All Furry Apps') }}
          </a>
        </div>
      </div>
    </footer>

    <FeedbackModal
      :open="feedbackOpen"
      :active-tool-id="activeView"
      :active-tool-label="activeToolLabel"
      @close="feedbackOpen = false"
    />

    <BackupModal :open="backupOpen" @close="backupOpen = false" />

    <CommandPalette
      :open="searchOpen"
      @close="searchOpen = false"
      @select-tool="navigate"
      @open-feedback="feedbackOpen = true"
    />
  </div>
</template>
