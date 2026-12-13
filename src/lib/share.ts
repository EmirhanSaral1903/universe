import { PLACE_MAP } from '../data/places'
import { WORLD_MAP } from '../data/worlds'
import { MESSIER_MAP } from '../data/messier'
import { clock, skyLook, useStore } from '../store'
import { dateToJD, jdToDate } from './orbit'

// Paylaşım: anlık görünümün tam bağlantısı (zaman, gözlem yeri, bakış yönü) ve ekran görüntüsü.
// Seçim ve görünüm zaten adres çubuğunda tutuluyor (urlState); burada her karede değişen ayrıntılar eklenir.

/** Saat şimdiden 5 dakikadan fazla farklıysa bağlantıya eklenir */
const TIME_TOLERANCE = 5 / 1440

export function buildShareUrl() {
  const st = useStore.getState()
  const url = new URL(location.href)
  const p = url.searchParams
  for (const k of ['t', 'll', 'pl', 'look', 'w']) p.delete(k)
  if (Math.abs(clock.jd - dateToJD(new Date())) > TIME_TOLERANCE) {
    p.set('t', jdToDate(clock.jd).toISOString().slice(0, 16) + 'Z')
  }
  if (st.mode === 'sky' && !st.tour) {
    const o = st.observer
    if (st.skyWorld !== 'earth') p.set('w', `${st.skyWorld}:${st.worldPlace[st.skyWorld] ?? WORLD_MAP[st.skyWorld].places[0].id}`)
    else if (o.place in PLACE_MAP) p.set('pl', o.place)
    else p.set('ll', `${o.lat.toFixed(2)},${o.lon.toFixed(2)}`)
    p.set('look', [skyLook.az, skyLook.alt, skyLook.fov].map((x) => x.toFixed(1)).join(','))
    if (st.skySelected) p.set('o', st.skySelected)
  }
  return url.toString()
}

/** Paylaşılan bağlantıdaki zaman ve gökyüzü ayrıntılarını uygular (görünüm ve seçimden sonra çağrılır) */
export function applyShareParams(p: URLSearchParams) {
  const t = p.get('t')
  if (t) {
    const d = new Date(t)
    if (!isNaN(d.getTime())) {
      clock.jd = dateToJD(d)
      // Gelen anı izleyebilmek için gerçek zamanla başla
      useStore.setState({ speedIndex: 0 })
    }
  }
  const st = useStore.getState()
  if (st.mode !== 'sky') return
  // Paylaşılan yer, kullanıcının kayıtlı konumunun üzerine yazılmasın diye kaydedilmeden uygulanır
  const pl = p.get('pl')
  const ll = p.get('ll')?.split(',').map(Number)
  const [w, wp] = (p.get('w') ?? '').split(':')
  if (w in WORLD_MAP && w !== 'earth') {
    const world = WORLD_MAP[w as keyof typeof WORLD_MAP]
    const place = world.places.some((x) => x.id === wp) ? wp : world.places[0].id
    useStore.setState({ skyWorld: world.id, worldPlace: { ...st.worldPlace, [world.id]: place } })
  } else if (pl || ll) useStore.setState({ skyWorld: 'earth' })
  if (pl && PLACE_MAP[pl]) useStore.setState({ observer: { place: pl, lat: PLACE_MAP[pl].lat, lon: PLACE_MAP[pl].lon } })
  else if (ll && ll.length === 2 && ll.every(Number.isFinite) && Math.abs(ll[0]) <= 90) {
    useStore.setState({ observer: { place: 'shared', lat: ll[0], lon: ((ll[1] + 540) % 360) - 180 } })
  }
  const look = p.get('look')?.split(',').map(Number)
  if (look && look.length === 3 && look.every(Number.isFinite)) {
    skyLook.az = ((look[0] % 360) + 360) % 360
    skyLook.alt = Math.max(-15, Math.min(89.5, look[1]))
    skyLook.fov = Math.max(2, Math.min(110, look[2]))
    skyLook.target = null
    skyLook.lockedFromUrl = true
  }
  const o = p.get('o')?.toLowerCase()
  if (o && MESSIER_MAP[o]) st.selectSky(o)
}

/** Gökyüzünde belirli bir ana ve yöne açılan bağlantı (hatırlatıcılar için) */
export function skyLink(jd: number, az: number, alt: number, fov: number) {
  const o = useStore.getState().observer
  const p = new URLSearchParams({ v: 'sky' })
  p.set('t', jdToDate(jd).toISOString().slice(0, 16) + 'Z')
  if (o.place in PLACE_MAP) p.set('pl', o.place)
  else p.set('ll', `${o.lat.toFixed(2)},${o.lon.toFixed(2)}`)
  p.set('look', [az, alt, fov].map((x) => x.toFixed(1)).join(','))
  return `${location.origin}/?${p}`
}

// ---- Ekran görüntüsü ----

/** Sahnenin içinden doldurulur: bir sonraki çizimden hemen sonra tuvali okur */
export const capture = { request: null as ((canvas: HTMLCanvasElement) => void) | null }

function grabCanvas(): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      capture.request = null
      reject(new Error('capture timeout'))
    }, 3000)
    capture.request = (src) => {
      clearTimeout(timer)
      // WebGL tamponu çizimden sonra silinebilir: aynı karede kopyala
      const c = document.createElement('canvas')
      c.width = src.width
      c.height = src.height
      c.getContext('2d')!.drawImage(src, 0, 0)
      resolve(c)
    }
  })
}

/** Sahnenin görüntüsü, altında tarih/yer/uygulama adı şeridiyle */
export async function takeScreenshot(caption: string): Promise<Blob> {
  const shot = await grabCanvas()
  const scale = Math.max(1, shot.width / 1400)
  const bar = Math.round(34 * scale)
  const out = document.createElement('canvas')
  out.width = shot.width
  out.height = shot.height + bar
  const g = out.getContext('2d')!
  g.fillStyle = '#05070d'
  g.fillRect(0, 0, out.width, out.height)
  g.drawImage(shot, 0, 0)
  g.font = `${Math.round(14 * scale)}px system-ui, -apple-system, Segoe UI, sans-serif`
  g.textBaseline = 'middle'
  g.fillStyle = '#c9d1e2'
  g.fillText(caption, 14 * scale, shot.height + bar / 2)
  g.textAlign = 'right'
  g.fillStyle = '#ffb347'
  g.fillText(location.host, out.width - 14 * scale, shot.height + bar / 2)
  return new Promise((resolve, reject) => out.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob'))), 'image/png'))
}
