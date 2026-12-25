import { computed, ref } from 'vue'
import type { Locale } from '../modules/furselect/types'

const STORAGE_KEY = 'furkit:locale'

function loadInitialLocale(): Locale {
  if (typeof window === 'undefined') return 'zh-CN'
  const saved = window.localStorage.getItem(STORAGE_KEY)
  if (saved === 'en' || saved === 'zh-CN') return saved
  return navigator.language.toLowerCase().startsWith('zh') ? 'zh-CN' : 'en'
}

const currentLocale = ref<Locale>(loadInitialLocale())

export function useLocale() {
  const isZh = computed(() => currentLocale.value === 'zh-CN')

  function setLocale(next: Locale) {
    currentLocale.value = next
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, next)
    }
  }

  function toggleLocale() {
    setLocale(currentLocale.value === 'zh-CN' ? 'en' : 'zh-CN')
  }

  function t(zh: string, en: string): string {
    return currentLocale.value === 'zh-CN' ? zh : en
  }

  return {
    locale: currentLocale,
    isZh,
    setLocale,
    toggleLocale,
    t,
  }
}
