// Evren hizmet çalışanı: uygulama dosyalarını önbelleğe alır, böylece tekrar açılışlar hızlı olur ve
// bağlantı yokken de son kullanılan görünümler açılabilir.
//  - Sayfa: önce ağ, olmazsa önbellek
//  - /assets (adında içerik özeti olan dosyalar): önce önbellek
//  - /textures ve /data: önbellekten hemen ver, arkada güncelle
// Başka sitelere (CelesTrak, Wikipedia) giden isteklere dokunulmaz.
const VERSION = 'evren-v1'

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(['/', '/manifest.webmanifest', '/favicon.svg'])))
  self.skipWaiting()
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  )
})

const put = async (req, res) => {
  if (res.ok && res.type === 'basic') (await caches.open(VERSION)).put(req, res.clone())
  return res
}

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return

  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((r) => put('/', r)).catch(() => caches.match('/')))
    return
  }
  if (url.pathname.startsWith('/assets/')) {
    e.respondWith(caches.match(req).then((hit) => hit ?? fetch(req).then((r) => put(req, r))))
    return
  }
  if (url.pathname.startsWith('/textures/') || url.pathname.startsWith('/data/')) {
    e.respondWith(
      caches.match(req).then((hit) => {
        const net = fetch(req).then((r) => put(req, r)).catch(() => hit)
        return hit ?? net
      }),
    )
  }
})
