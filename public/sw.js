const CACHE_NAME = 'furkit-offline-v7'
const root = new URL(self.registration.scope)
const eligiblePack = /^furkit-pack-index-[\w-]+\.js$/

self.addEventListener('install', event => event.waitUntil(self.skipWaiting()))
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) {
    if (/^furkit-offline-v[0-9]+$/.test(key) && key !== CACHE_NAME) await caches.delete(key)
  }
  await self.clients.claim()
})()))

async function prepared(path) {
  // The last item written is the completion marker. A failed update must leave
  // the previous offline kit usable. No unrelated caches on this origin are read.
  for (const key of (await caches.keys()).reverse()) {
    if (!eligiblePack.test(key)) continue
    const cache = await caches.open(key)
    if (!(await cache.match(new URL('offline.json', root)))) continue
    const response = await cache.match(new URL(path, root))
    if (response) return response
  }
}

self.addEventListener('fetch', event => {
  const req = event.request
  const u = new URL(req.url)
  if (req.method !== 'GET' || u.origin !== root.origin || !u.pathname.startsWith(root.pathname)) return
  const path = u.pathname.slice(root.pathname.length)
  if (req.mode === 'navigate' && (!path || path === 'index.html')) {
    event.respondWith((async () => {
      const shell = new URL('index.html', root)
      try {
        const res = await fetch(req)
        if (!res.ok) throw new Error('Offline')
        if (!u.search && !res.redirected) {
          const copy = res.clone()
          await caches.open(CACHE_NAME).then(cache => cache.put(shell, copy)).catch(() => {})
        }
        return res
      } catch {
        return (await prepared('index.html')) || (await caches.match(shell, { cacheName: CACHE_NAME })) || new Response('FurKit · 请联网后在首页准备离线包 / Connect and download the offline pack.', {
          status: 503, headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        })
      }
    })())
    return
  }
  if (u.search || !/^(?:assets\/[\w.-]+\.(?:js|css)|manifest\.webmanifest|favicon\.svg)$/.test(path)) return
  event.respondWith((async () => {
    if (req.cache !== 'reload' && req.cache !== 'no-store') {
      const saved = await prepared(path)
      if (saved) return saved
    }
    if (req.cache === 'reload' || req.cache === 'no-store') return fetch(req)
    const cached = await caches.match(req, { cacheName: CACHE_NAME })
    if (cached && path.startsWith('assets/')) return cached
    try {
      const response = await fetch(req)
      if (response.ok) {
        const copy = response.clone()
        await caches.open(CACHE_NAME).then(cache => cache.put(req, copy)).catch(() => {})
      }
      return response
    } catch {
      return cached || Response.error()
    }
  })())
})
