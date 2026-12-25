<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import AppHeader, { type AppView } from './components/AppHeader.vue'
import ToolboxHome from './components/ToolboxHome.vue'
import FurSelectWorkspace from './modules/furselect/components/FurSelectWorkspace.vue'
import PawTalkWorkspace from './modules/pawtalk/PawTalkWorkspace.vue'
import FurAvatarWorkspace from './modules/furavatar/FurAvatarWorkspace.vue'
import FurPackWorkspace from './modules/furpack/FurPackWorkspace.vue'
import { useLocale } from './i18n'

const { t } = useLocale()

const VALID_VIEWS: AppView[] = ['home', 'furselect', 'pawtalk', 'furavatar', 'furpack']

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
      <PawTalkWorkspace v-else-if="activeView === 'pawtalk'" />
      <FurAvatarWorkspace v-else-if="activeView === 'furavatar'" />
      <FurPackWorkspace v-else />
    </div>

    <footer class="border-t border-stone-200/80 bg-white/70 mt-12">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-wrap items-center justify-between gap-3 text-xs text-stone-500">
        <p>
          🐾 <strong class="text-stone-700">FurKit · {{ t('毛毛工具箱', 'Furry Toolbox') }}</strong>
          — {{ t('永久免费 · MIT 开源 · 所有图片与数据仅在浏览器本地处理', 'Free Forever · MIT Open Source · Local Browser Processing Only') }}
        </p>
        <p>
          {{ t('支持手机浏览器「添加到主屏幕」离线使用', 'Add to phone Home Screen for offline con use') }}
        </p>
      </div>
    </footer>
  </div>
</template>
