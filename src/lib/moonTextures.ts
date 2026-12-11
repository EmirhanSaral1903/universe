import * as THREE from 'three'
import { fbm, noise3 } from './noise'

// Hazır dokusu olmayan uydular için prosedürel yüzeyler.
// Her biri uydunun bilinen karakteristik görünümünü taklit eder (Io'nun kükürdü, Europa'nın çatlakları vb.).

type C = [number, number, number]
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)
const smooth = (e0: number, e1: number, x: number) => {
  const t = clamp01((x - e0) / (e1 - e0))
  return t * t * (3 - 2 * t)
}
const mix = (a: C, b: C, t: number): C => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const mul = (a: C, k: number): C => [a[0] * k, a[1] * k, a[2] * k]

type Painter = (x: number, y: number, z: number, lat: number, lon: number) => C

function paint(fn: Painter, w = 512, hgt = 256) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = hgt
  const ctx = canvas.getContext('2d')!
  const img = ctx.createImageData(w, hgt)
  const d = img.data
  for (let j = 0; j < hgt; j++) {
    const lat = (0.5 - (j + 0.5) / hgt) * Math.PI
    const cl = Math.cos(lat), y = Math.sin(lat)
    for (let i = 0; i < w; i++) {
      const lon = ((i + 0.5) / w) * Math.PI * 2 - Math.PI
      const c = fn(cl * Math.cos(lon), y, cl * Math.sin(lon), lat, lon)
      const k = (j * w + i) * 4
      d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

/** Krater benzeri benekler: yüksek frekanslı gürültünün tepe ve çukurları */
function craters(x: number, y: number, z: number, freq: number, seed: number) {
  const n = noise3(x * freq + seed, y * freq, z * freq)
  return { rim: smooth(0.72, 0.8, n), pit: smooth(0.24, 0.16, n) }
}

/** Genel buzlu / kayalık kraterli yüzey */
function cratered(a: C, b: C, seed: number, density = 1): Painter {
  return (x, y, z) => {
    const n = fbm(x * 2.5 + seed, y * 2.5, z * 2.5, 5)
    let c = mix(a, b, smooth(0.3, 0.7, n))
    const k1 = craters(x, y, z, 14 * density, seed)
    const k2 = craters(x, y, z, 32 * density, seed + 7)
    c = mul(c, 1 + 0.22 * k1.rim - 0.2 * k1.pit + 0.12 * k2.rim - 0.1 * k2.pit)
    return c
  }
}

function spotAt(lat: number, lon: number, latC: number, lonC: number, r: number) {
  let dl = lon - lonC
  if (dl > Math.PI) dl -= 2 * Math.PI
  if (dl < -Math.PI) dl += 2 * Math.PI
  return Math.hypot(dl * Math.cos(lat), lat - latC) / r
}

const painters: Record<string, Painter> = {
  phobos: cratered([70, 62, 56], [120, 108, 96], 3, 0.8),
  deimos: cratered([96, 86, 76], [140, 126, 110], 9, 0.5),

  io: (x, y, z) => {
    const n = fbm(x * 3, y * 3, z * 3, 5)
    let c = mix([214, 190, 92], [236, 222, 140], smooth(0.35, 0.65, n))
    c = mix(c, [196, 116, 52], smooth(0.56, 0.68, fbm(x * 5 + 4, y * 5, z * 5, 4)) * 0.8)
    c = mix(c, [240, 238, 210], smooth(0.6, 0.7, fbm(x * 4 + 9, y * 4, z * 4, 4)) * 0.7)
    // Volkan ağızları: küçük koyu lekeler ve çevresinde kırmızımsı halkalar
    const v = noise3(x * 18 + 2, y * 18, z * 18)
    c = mix(c, [150, 60, 30], smooth(0.74, 0.8, v) * 0.6)
    c = mix(c, [35, 28, 20], smooth(0.82, 0.86, v))
    return c
  },

  europa: (x, y, z) => {
    const n = fbm(x * 2, y * 2, z * 2, 5)
    let c = mix([206, 192, 170], [236, 230, 218], smooth(0.35, 0.65, n))
    // Çizgisel çatlaklar (lineae): gürültünün 0.5 eş-yüzeyine yakın ince bantlar
    const l1 = 1 - smooth(0, 0.018, Math.abs(fbm(x * 2.2 + 5, y * 2.2, z * 2.2, 4) - 0.5))
    const l2 = 1 - smooth(0, 0.012, Math.abs(fbm(x * 4 + 11, y * 4, z * 4, 3) - 0.5))
    c = mix(c, [150, 96, 62], l1 * 0.75)
    c = mix(c, [168, 120, 86], l2 * 0.5)
    c = mix(c, [176, 140, 110], smooth(0.58, 0.7, fbm(x * 3 + 2, y * 3, z * 3, 4)) * 0.4)
    return c
  },

  ganymede: (x, y, z) => {
    const region = fbm(x * 1.6 + 3, y * 1.6, z * 1.6, 5)
    const dark: C = [92, 82, 72]
    const light: C = [176, 166, 150]
    let c = mix(dark, light, smooth(0.47, 0.55, region))
    // Açık renkli bölgelerde oluklu (grooved) arazi
    const groove = 0.5 + 0.5 * Math.sin((fbm(x * 3, y * 3, z * 3, 3) * 40))
    c = mul(c, 1 - 0.08 * groove * smooth(0.47, 0.55, region))
    const k = craters(x, y, z, 20, 4)
    c = mix(c, [225, 222, 215], k.rim * 0.5)
    return c
  },

  callisto: (x, y, z) => {
    const n = fbm(x * 2.5, y * 2.5, z * 2.5, 5)
    let c = mix([52, 46, 40], [92, 82, 70], smooth(0.3, 0.7, n))
    // Çok sayıda parlak, genç krater
    const k1 = craters(x, y, z, 24, 1)
    const k2 = craters(x, y, z, 50, 8)
    c = mix(c, [205, 200, 190], k1.rim * 0.8)
    c = mix(c, [170, 165, 155], k2.rim * 0.5)
    // Valhalla çarpma havzası
    const v = spotAt(Math.asin(y), Math.atan2(z, x), 0.2, 0.9, 0.35)
    c = mix(c, [130, 118, 104], smooth(1, 0.3, v) * 0.6)
    return c
  },

  mimas: (x, y, z, lat, lon) => {
    let c = cratered([150, 150, 148], [200, 200, 198], 5, 1.4)(x, y, z, lat, lon)
    // Herschel krateri: parlak kenar, koyu taban ve merkezî tepe
    const d = spotAt(lat, lon, 0, 0, 0.32)
    c = mul(c, 1 + 0.35 * (1 - smooth(0, 0.12, Math.abs(d - 1))) - 0.3 * smooth(1, 0.6, d) + 0.4 * smooth(0.15, 0, d))
    return c
  },

  enceladus: (x, y, z, lat) => {
    let c = cratered([212, 222, 230], [246, 250, 252], 13, 1.2)(x, y, z, lat, 0)
    // Güney kutbundaki "kaplan çizgileri"
    const south = smooth(-0.9, -1.2, lat - 0.25 * (fbm(x * 3, y * 3, z * 3, 3) - 0.5))
    const stripe = 0.5 + 0.5 * Math.sin((x * 0.9 + z * 0.4) * 22 + fbm(x * 4, y * 4, z * 4, 3) * 6)
    c = mix(c, [150, 190, 205], south * smooth(0.82, 0.95, stripe) * 0.8)
    return c
  },

  rhea: cratered([158, 154, 148], [212, 208, 200], 21, 1.2),
  titania: cratered([140, 132, 124], [190, 182, 172], 31, 1.0),
  oberon: (x, y, z, lat, lon) => {
    const c = cratered([112, 102, 94], [168, 156, 144], 41, 1.0)(x, y, z, lat, lon)
    const k = craters(x, y, z, 18, 44)
    return mix(c, [60, 50, 44], k.pit * 0.6)
  },
  miranda: (x, y, z) => {
    const n = fbm(x * 2 + 50, y * 2, z * 2, 5)
    let c = mix([150, 150, 148], [196, 196, 192], smooth(0.35, 0.65, n))
    // Koronalar: iç içe geçmiş paralel şeritler
    const corona = smooth(0.55, 0.6, fbm(x * 1.4 + 20, y * 1.4, z * 1.4, 4))
    const bands = 0.5 + 0.5 * Math.sin((x * 3 + y * 5) * 9 + fbm(x * 3, y * 3, z * 3, 3) * 5)
    c = mix(c, mix([120, 118, 116], [210, 208, 204], bands), corona * 0.8)
    return c
  },

  titan: (x, y, z) => {
    // Pus tabakası: neredeyse düz turuncu, hafif bulut desenleri
    const n = fbm(x * 2, y * 4, z * 2, 4)
    let c = mix([196, 132, 58], [226, 168, 84], smooth(0.35, 0.7, n))
    c = mix(c, [168, 110, 52], smooth(0.6, 0.7, fbm(x * 1.5 + 6, y * 1.5, z * 1.5, 5)) * 0.35)
    return c
  },

  iapetus: (x, y, z, lat, lon) => {
    // Öndeki yarıküre (Cassini Regio) koyu, arkadaki parlak
    const lead = Math.cos(lat) * Math.cos(lon - 0)
    const edge = lead + (fbm(x * 4, y * 4, z * 4, 4) - 0.5) * 0.5
    const bright = cratered([196, 190, 176], [232, 228, 218], 61, 1.0)(x, y, z, lat, lon)
    const dark = mul([56, 42, 30], 0.85 + 0.3 * fbm(x * 8, y * 8, z * 8, 3))
    let c = mix(bright, dark, smooth(0.0, 0.25, edge))
    // Ekvator sırtı
    c = mul(c, 1 + 0.25 * smooth(0.03, 0, Math.abs(lat)) * smooth(-0.2, 0.3, lead))
    return c
  },

  triton: (x, y, z, lat) => {
    const n = fbm(x * 3, y * 3, z * 3, 5)
    // "Kavun kabuğu" arazisi
    const cell = smooth(0.4, 0.6, noise3(x * 12, y * 12, z * 12))
    let c = mix([170, 150, 136], [204, 182, 166], smooth(0.3, 0.7, n))
    c = mul(c, 0.9 + 0.15 * cell)
    // Güney kutup buzulu, üzerinde koyu rüzgâr izleri
    const cap = smooth(-0.15, -0.35, lat + 0.15 * (fbm(x * 3 + 3, y * 3, z * 3, 3) - 0.5))
    c = mix(c, [236, 220, 212], cap)
    const streak = smooth(0.7, 0.78, fbm(x * 2, y * 14, z * 2, 3)) * cap
    return mix(c, [110, 90, 80], streak * 0.7)
  },
}

const cache = new Map<string, THREE.Texture>()

export function hasMoonTexture(id: string) {
  return id in painters
}

export function getMoonTexture(id: string) {
  if (!cache.has(id)) cache.set(id, paint(painters[id]))
  return cache.get(id)!
}

// Açılışı bloke etmemek için dokular sırayla, kareler arasında üretilir.
const queue: { id: string; done: (t: THREE.Texture) => void }[] = []
let running = false

function pump() {
  const job = queue.shift()
  if (!job) {
    running = false
    return
  }
  job.done(getMoonTexture(job.id))
  setTimeout(pump, 16)
}

/** Dokuyu arka planda üretir; hazır olunca callback çağrılır. Seçili uydu öne alınabilir (priority). */
export function requestMoonTexture(id: string, done: (t: THREE.Texture) => void, priority = false) {
  if (cache.has(id)) return done(cache.get(id)!)
  if (priority) queue.unshift({ id, done })
  else queue.push({ id, done })
  if (!running) {
    running = true
    setTimeout(pump, 300)
  }
}
