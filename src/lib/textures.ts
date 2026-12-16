import * as THREE from 'three'

// Gezegen dokuları: Solar System Scope (https://www.solarsystemscope.com/textures/), CC BY 4.0.
// NASA görüntülerine dayanır. Dosyalar public/textures altındadır.
const T = (f: string) => `/textures/${f}`

export const TEXTURES = {
  sun: T('2k_sun.webp'),
  mercury: T('2k_mercury.webp'),
  venus: T('2k_venus_atmosphere.webp'),
  earth: T('2k_earth_daymap.webp'),
  earthNight: T('2k_earth_nightmap.webp'),
  earthClouds: T('2k_earth_clouds.webp'),
  moon: T('2k_moon.webp'),
  mars: T('2k_mars.webp'),
  jupiter: T('2k_jupiter.webp'),
  saturn: T('2k_saturn.webp'),
  saturnRing: T('2k_saturn_ring_alpha.webp'),
  uranus: T('2k_uranus.webp'),
  neptune: T('2k_neptune.webp'),
} as const

export type TextureKey = keyof typeof TEXTURES

const cache = new Map<string, THREE.Texture>()

/** Uranüs halkaları için hazır doku yok; birkaç ince, sönük halka çizilir. */
export function uranusRingTexture() {
  const key = 'ring:uranus'
  if (cache.has(key)) return cache.get(key)!
  const w = 1024
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = 4
  const ctx = canvas.getContext('2d')!
  const img = ctx.createImageData(w, 4)
  const rings = [0.08, 0.2, 0.33, 0.45, 0.62, 0.97]
  for (let i = 0; i < w; i++) {
    const u = i / (w - 1)
    let a = 0
    for (const r of rings) {
      const d = Math.max(0, 1 - Math.abs(u - r) / 0.012)
      a = Math.max(a, d * d * (3 - 2 * d) * (r > 0.9 ? 0.6 : 0.3))
    }
    for (let j = 0; j < 4; j++) {
      const k = (j * w + i) * 4
      img.data[k] = 170; img.data[k + 1] = 180; img.data[k + 2] = 185
      img.data[k + 3] = Math.round(a * 255)
    }
  }
  ctx.putImageData(img, 0, 0)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  cache.set(key, tex)
  return tex
}

/** Yuvarlak, yumuşak kenarlı nokta sprite'ı (asteroitler) */
export function dotTexture() {
  const key = 'dot'
  if (cache.has(key)) return cache.get(key)!
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.4, 'rgba(255,255,255,0.6)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  const t = new THREE.CanvasTexture(c)
  cache.set(key, t)
  return t
}
