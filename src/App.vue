<script setup lang="ts">
import { defineAsyncComponent, onMounted, onUnmounted, ref } from 'vue'
import AppHeader, { type AppView } from './components/AppHeader.vue'
import ToolboxHome from './components/ToolboxHome.vue'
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
  'furref',
  'pawtalk',
  'furprint',
  'furavatar',
  'furpack',
  'furcare',
]

function readHashView(): AppView {
  if (typeof window === 'undefined') return 'home'
  const hash = window.location.hash.replace(/^#\/?/, '').toLowerCase() as AppView
  if (VALID_VIEWS.includes(hash)) return hash
  return 'home'
}

const activeView = ref<AppView>(readHashView())

function navigate(view: AppView) {
  activeView.value = view
  if (typeof window !== 'undefined') {
    window.history.replaceState(null, '', `#${view}`)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

function onHashChange() {
  activeView.value = readHashView()
}

onMounted(() => window.addEventListener('hashchange', onHashChange))
onUnmounted(() => window.removeEventListener('hashchange', onHashChange))
</script>

<template>
  <div class="min-h-screen flex flex-col">
    <AppHeader :active-view="activeView" @navigate="navigate" />

    <div class="flex-1">
      <ToolboxHome v-if="activeView === 'home'" @navigate="navigate" />
      <FurSelectWorkspace v-else-if="activeView === 'furselect'" />
      <FurFrameWorkspace v-else-if="activeView === 'furframe'" />
      <FurCommWorkspace v-else-if="activeView === 'furcomm'" />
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
          🐾 <strong class="text-stone-700">FurKit v1.2 · {{ t('毛毛工具箱', 'Furry Toolbox') }}</strong>
          — {{ t('全套 9 大工具永久免费 · MIT 开源 · 所有图片与数据仅在浏览器本地处理', 'All 9 tools free forever · MIT Open Source · Local Browser Only') }}
        </p>
        <p>
          {{ t('已启用 PWA 离线缓存，支持添加到手机主屏幕在展馆无网使用', 'PWA offline cache enabled — add to phone Home Screen for zero-signal con halls') }}
        </p>
      </div>
    </footer>
  </div>
</template>
