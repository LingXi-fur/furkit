<script setup lang="ts">
import {
  Backpack,
  CalendarDays,
  Camera,
  ClipboardList,
  Contact,
  Crop,
  DatabaseBackup,
  Droplets,
  Frame,
  Gift,
  Globe,
  Home,
  MessageSquarePlus,
  MessageSquareText,
  Palette,
  Search,
  ShieldCheck,
  SwatchBook,
} from 'lucide-vue-next'
import { useLocale } from '../i18n'

export type AppView =
  | 'home'
  | 'furselect'
  | 'furframe'
  | 'furcomm'
  | 'furcard'
  | 'furcon'
  | 'furpalette'
  | 'furref'
  | 'pawtalk'
  | 'furprint'
  | 'furavatar'
  | 'furpack'
  | 'furcare'

defineProps<{
  activeView: AppView
}>()

const emit = defineEmits<{
  navigate: [view: AppView]
  openFeedback: []
  openSearch: []
  openBackup: []
}>()

const { t, toggleLocale, isZh } = useLocale()

const navItems: Array<{ id: AppView; icon: typeof Home; zh: string; en: string }> = [
  { id: 'home', icon: Home, zh: '首页', en: 'Home' },
  { id: 'furselect', icon: Camera, zh: '毛选片', en: 'FurSelect' },
  { id: 'furframe', icon: Frame, zh: '画框防盗', en: 'FurFrame' },
  { id: 'furcomm', icon: ClipboardList, zh: '约稿排单', en: 'FurComm' },
  { id: 'furcard', icon: Contact, zh: '电子名片', en: 'FurCard' },
  { id: 'furcon', icon: CalendarDays, zh: '兽聚日程', en: 'FurCon' },
  { id: 'furpalette', icon: SwatchBook, zh: '毛料配对', en: 'FurPalette' },
  { id: 'furref', icon: Palette, zh: '兽设卡', en: 'FurRef' },
  { id: 'pawtalk', icon: MessageSquareText, zh: '毛爪板', en: 'PawTalk' },
  { id: 'furprint', icon: Gift, zh: '无料拼版', en: 'FurPrint' },
  { id: 'furavatar', icon: Crop, zh: '护耳头像', en: 'FurAvatar' },
  { id: 'furpack', icon: Backpack, zh: '出毛清单', en: 'FurPack' },
  { id: 'furcare', icon: Droplets, zh: '养护毛料', en: 'FurCare' },
]
</script>

<template>
  <header class="sticky top-0 z-30 border-b border-stone-200/80 bg-[#faf8f4]/90 backdrop-blur-md">
    <div class="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-3">
      <!-- Brand Logo -->
      <button
        type="button"
        class="flex items-center gap-2 text-left group cursor-pointer shrink-0" :aria-label="t('回到首页', 'Home')"
        @click="emit('navigate', 'home')"
      >
        <div
          class="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-xs group-hover:scale-105 transition overflow-hidden"
        >
          <svg viewBox="0 0 64 64" fill="none" class="w-9 h-9" aria-hidden="true">
            <rect width="64" height="64" rx="16" fill="#F59E0B" />
            <ellipse cx="20" cy="24" rx="5.2" ry="6.8" transform="rotate(-14 20 24)" fill="#FFFFFF" />
            <ellipse cx="32" cy="18.5" rx="5.2" ry="7" fill="#FFFFFF" />
            <ellipse cx="44" cy="24" rx="5.2" ry="6.8" transform="rotate(14 44 24)" fill="#FFFFFF" />
            <ellipse cx="13.5" cy="36" rx="4.5" ry="6" transform="rotate(-30 13.5 36)" fill="#FFFFFF" />
            <ellipse cx="50.5" cy="36" rx="4.5" ry="6" transform="rotate(30 50.5 36)" fill="#FFFFFF" />
            <path
              d="M32 30C23.5 30 18 37 18.5 44C19 49 23.5 51.5 28 50.5C30.4 50 31.2 49.5 32 49.5C32.8 49.5 33.6 50 36 50.5C40.5 51.5 45 49 45.5 44C46 37 40.5 30 32 30Z"
              fill="#FFFFFF"
            />
          </svg>
        </div>
        <div class="leading-tight hidden lg:block">
          <div class="flex items-center gap-1.5">
            <span class="font-extrabold text-base tracking-tight text-stone-900">FurKit</span>
            <span class="text-[11px] font-semibold text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded-md">
              v1.6
            </span>
          </div>
          <p class="text-[11px] text-stone-500">
            {{ t('毛毛工具箱 · 本地处理', 'Furry Toolbox · Local') }}
          </p>
        </div>
      </button>

      <!-- Navigation Pills -->
      <nav class="hidden sm:flex items-center gap-1 bg-stone-200/65 p-1 rounded-xl overflow-x-auto max-w-full">
        <button
          v-for="item in navItems"
          :key="item.id"
          type="button"
          class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap"
          :class="
            activeView === item.id
              ? item.id === 'furselect'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'bg-white text-stone-900 shadow-xs'
              : 'text-stone-600 hover:text-stone-900'
          "
          @click="emit('navigate', item.id)"
        >
          <component :is="item.icon" class="w-3.5 h-3.5 shrink-0" />
          {{ t(item.zh, item.en) }}
        </button>
      </nav>

      <!-- Right Actions -->
      <div class="flex items-center gap-1.5 shrink-0">
        <span
          class="hidden 2xl:inline-flex items-center gap-1 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2.5 py-1 rounded-full"
        >
          <ShieldCheck class="w-3.5 h-3.5" />
          {{ t('100% 本地', 'Local-Only') }}
        </span>

        <button
          type="button"
          class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-xs font-semibold text-stone-600 transition cursor-pointer"
          :title="t('快速搜索切换工具 (⌘K / Ctrl+K)', 'Quick Search Tools (⌘K / Ctrl+K)')"
          @click="emit('openSearch')"
        >
          <Search class="w-3.5 h-3.5 text-stone-500" />
          <span class="hidden md:inline font-mono text-[11px] text-stone-400">⌘K</span>
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white hover:bg-emerald-50 hover:border-emerald-300 text-xs font-semibold text-stone-700 hover:text-emerald-800 transition cursor-pointer"
          :title="t('全站本地数据备份与迁移', 'Global Local Backup & Restore')"
          @click="emit('openBackup')"
        >
          <DatabaseBackup class="w-3.5 h-3.5 text-emerald-600" />
          <span class="hidden xl:inline">{{ t('备份', 'Backup') }}</span>
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-xs font-bold text-amber-900 transition cursor-pointer"
          :title="t('问题反馈 / 新功能许愿', 'Feedback & Feature Wishlist')"
          @click="emit('openFeedback')"
        >
          <MessageSquarePlus class="w-3.5 h-3.5 text-amber-700" />
          <span class="hidden sm:inline">{{ t('反馈', 'Feedback') }}</span>
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-xs font-semibold text-stone-700 transition cursor-pointer"
          @click="toggleLocale"
        >
          <Globe class="w-3.5 h-3.5 text-stone-500" />
          {{ isZh ? 'EN' : '中文' }}
        </button>

        <a
          href="https://github.com/LingXi-fur/furkit"
          target="_blank"
          rel="noopener noreferrer"
          class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-xs font-semibold text-stone-700 transition"
          title="GitHub Repository"
        >
          <svg viewBox="0 0 24 24" fill="currentColor" class="w-3.5 h-3.5" aria-hidden="true">
            <path
              d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.56-.29-5.25-1.28-5.25-5.69 0-1.26.45-2.29 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.05 11.05 0 0 1 5.79 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.8 1.19 1.83 1.19 3.09 0 4.42-2.7 5.39-5.27 5.68.41.36.78 1.07.78 2.16 0 1.56-.01 2.82-.01 3.2 0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z"
            />
          </svg>
          <span class="hidden sm:inline">GitHub</span>
        </a>
      </div>
    </div>
  </header>
</template>
