<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useLocale } from '../i18n'

const { t } = useLocale()
const asset = document.querySelector<HTMLScriptElement>('script[type="module"][src*="/assets/index-"]')?.src
const entry = asset?.split('/').pop() || ''
const key = 'furkit-pack-' + entry
const supported = import.meta.env.PROD && 'serviceWorker' in navigator && 'caches' in window && /^index-[\w-]+\.js$/.test(entry)
const ready = ref(false)
const busy = ref(false)
const progress = ref('')
const message = ref('')
const label = computed(() => ready.value ? t('离线包已就绪', 'Offline pack ready') : t('准备离线包', 'Download offline pack'))

async function complete(cache: Cache) {
  const marker = await cache.match('./offline.json')
  if (!marker) return false
  const list: string[] = await marker.json()
  const keys = new Set((await cache.keys()).map(r => r.url))
  return list.includes('assets/' + entry) && [...list, 'index.html'].every(path => keys.has(new URL(path, location.href).href))
}

onMounted(async () => {
  if (!supported) return
  try {
    if (await caches.has(key)) ready.value = await complete(await caches.open(key))
  } catch { message.value = t('浏览器限制了离线存储', 'Offline storage restricted') }
})

async function prepare() {
  if (!supported || busy.value) return
  busy.value = true
  message.value = ''
  let timeout = 0
  try {
    const registration = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<null>(resolve => { timeout = window.setTimeout(() => resolve(null), 8000) }),
    ])
    if (!registration?.active || new URL(registration.scope).pathname !== new URL('./', location.href).pathname) throw new Error()
    const response = await fetch('./offline.json', { cache: 'no-store' })
    if (!response.ok) throw new Error()
    const assets: string[] = await response.json()
    if (!Array.isArray(assets) || !assets.includes('assets/' + entry) ||
        assets.some(path => !/^assets\/[\w.-]+\.(?:js|css)$/.test(path))) throw new Error()
    const list = [...assets, 'favicon.svg', 'manifest.webmanifest', 'index.html']
    const cache = await caches.open(key)
    for (const [i, path] of list.entries()) {
      progress.value = (i + 1) + '/' + list.length
      const res = await fetch('./' + path, { cache: 'reload' })
      if (!res.ok || res.redirected || (path.startsWith('assets/') && res.headers.get('Content-Type')?.includes('html'))) throw new Error()
      if (path === 'index.html' && !(await res.clone().text()).includes(entry)) throw new Error()
      await cache.put('./' + path, res)
    }
    await cache.put('./offline.json', new Response(JSON.stringify(list)))
    if (!await complete(cache)) throw new Error()
    ready.value = true
    for (const old of await caches.keys()) {
      if (old !== key && /^furkit-pack-index-[\w-]+\.js$/.test(old)) await caches.delete(old)
    }
  } catch {
    message.value = t('未完成，请检查网络与浏览器存储，刷新后重试。', 'Incomplete. Check your connection and storage, reload and retry.')
  } finally {
    clearTimeout(timeout)
    busy.value = false
  }
}

async function remove() {
  try {
    await caches.delete(key)
    ready.value = false
    message.value = ''
  } catch { message.value = t('移除失败，请检查浏览器设置。', 'Could not remove the pack.') }
}
</script>

<template>
  <div v-if="supported" class="flex gap-2 flex-wrap items-center text-xs text-stone-300">
    <button v-if="!ready" type="button" class="px-4 py-3 rounded-xl font-bold border border-emerald-400/50 text-emerald-200 cursor-pointer" :disabled="busy" @click="prepare">
      {{ busy ? progress || t('正在准备…', 'Preparing…') : label }}
    </button>
    <strong v-else class="font-bold text-emerald-200">{{ label }}</strong>
    <span>{{ t('含 12 个工具，不含示例照片。工程请另存。', 'All 12 tools, excluding demo photos. Save your work separately.') }}</span>
    <button type="button" v-if="ready" class="underline cursor-pointer py-2" @click="remove">{{ t('移除离线包', 'Remove pack') }}</button>
    <span role="status">{{ message }}</span>
  </div>
</template>
