import * as THREE from 'three'
import { GLY, KPC_LY, objectPosition, type GalaxyObject } from '../data/galaxy'
import { DEG, poleToScene } from '../lib/orbit'

/**
 * Ayrıntı düzeyi: dokunmatik / dar ekranlı cihazlarda parçacık sayısı azaltılır
 * (telefon GPU'ları yüz binlerce üst üste binen noktada zorlanır).
 */
export const DETAIL =
  typeof window !== 'undefined' && window.matchMedia('(max-width: 900px), (pointer: coarse)').matches ? 0.4 : 1

/** 1 kpc kaç sahne birimi */
export const KPC = KPC_LY * GLY

export type RGB = [number, number, number]
export const WARM: RGB = [1.0, 0.85, 0.66]
export const WHITE: RGB = [0.92, 0.94, 1.0]
export const BLUE: RGB = [0.62, 0.76, 1.0]
export const PINK: RGB = [1.0, 0.42, 0.6]
export const CORE: RGB = [1.0, 0.78, 0.5]

export interface Cloud {
  pos: number[]
  col: number[]
  size: number[]
}
export const cloud = (): Cloud => ({ pos: [], col: [], size: [] })

export function gauss() {
  let u = 0, v = 0
  while (u === 0) u = Math.random()
  while (v === 0) v = Math.random()
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
}

export function push(c: Cloud, p: THREE.Vector3, rgb: RGB, b: number, sizeKpc: number) {
  c.pos.push(p.x, p.y, p.z)
  c.col.push(rgb[0] * b, rgb[1] * b, rgb[2] * b)
  c.size.push(sizeKpc * KPC)
}

const tmp = new THREE.Vector3()

/**
 * Gökyüzündeki yönelimden disk eksenleri: eğiklik i (0° = yüzden görünüm) ve konum açısı PA
 * (büyük eksenin kuzeyden doğuya açısı). Büyük eksen hem gök düzleminde hem disk düzlemindedir.
 */
export function diskAxes(ra: number, dec: number, inc: number, pa: number) {
  const r = poleToScene(ra, dec)
  const north = poleToScene(ra, dec + 0.05).sub(r).normalize()
  const east = poleToScene(ra + 0.05 / Math.cos(dec * DEG), dec).sub(r).normalize()
  const p = pa * DEG
  const major = north.clone().multiplyScalar(Math.cos(p)).addScaledVector(east, Math.sin(p))
  const minor = east.clone().multiplyScalar(Math.cos(p)).addScaledVector(north, -Math.sin(p))
  const normal = r.clone().multiplyScalar(Math.cos(inc * DEG)).addScaledVector(minor, Math.sin(inc * DEG)).normalize()
  const second = new THREE.Vector3().crossVectors(normal, major).normalize()
  return { major, second, normal }
}

/** Sarmal galaksi: üstel disk, log-sarmal kollar, HII bölgeleri, toz, şişkinlik ve yaygın ışık */
function spiral(o: GalaxyObject, m: Extract<NonNullable<GalaxyObject['model']>, { kind: 'spiral' }>, light: Cloud, dust: Cloud) {
  const c = objectPosition(o, new THREE.Vector3())
  const { major, second, normal } = diskAxes(m.ra, m.dec, m.inc, m.pa)
  const at = (R: number, th: number, z: number) =>
    tmp.copy(c)
      .addScaledVector(major, R * Math.cos(th) * KPC)
      .addScaledVector(second, R * Math.sin(th) * KPC)
      .addScaledVector(normal, z * KPC)
  const k = 1 / Math.tan(m.pitch * DEG)
  const armAngle = (R: number, arm: number) => (arm * 2 * Math.PI) / m.arms + Math.log(R / m.scale) * k
  const sampleR = () => Math.min(m.radius, 0.3 - m.scale * Math.log(1 - Math.random() * 0.995))
  const thick = 0.06 * m.scale
  const n = Math.round(m.n * DETAIL)
  // Büyük galaksilerde parçacıklar da büyük: uzaktan bakınca disk ve kollar seçilebilsin
  const ps = Math.max(0.07, m.radius * 0.0065)

  for (let i = 0; i < n; i++) {
    const R = sampleR()
    let th: number
    let rgb: RGB
    let b: number
    if (Math.random() < m.grand) {
      const arm = Math.floor(Math.random() * m.arms)
      const spread = 0.09 + (1 - m.grand) * 0.5
      th = armAngle(R, arm) + gauss() * spread
      rgb = Math.random() < 0.7 ? BLUE : WHITE
      b = 0.55 + Math.random() * 0.5
      // Kolun iç kenarında toz
      if (i % 6 === 0) {
        at(R * 0.97, armAngle(R, arm) - 0.12, gauss() * thick * 0.5)
        dust.pos.push(tmp.x, tmp.y, tmp.z)
        dust.col.push(0.1, 0, 0)
        dust.size.push(0.35 * m.scale * 0.25 * KPC)
      }
    } else {
      th = Math.random() * Math.PI * 2
      rgb = Math.random() < 0.6 ? WARM : WHITE
      b = 0.25 + Math.random() * 0.3
    }
    at(R, th, gauss() * thick)
    push(light, tmp, rgb, b, ps)
  }
  // HII bölgeleri
  const knots = Math.round(n / 250)
  for (let q = 0; q < knots; q++) {
    const R = sampleR()
    const th = armAngle(R, Math.floor(Math.random() * m.arms)) + gauss() * 0.15
    for (let j = 0; j < 4; j++) {
      at(R + gauss() * 0.08, th + gauss() * 0.02, gauss() * 0.03)
      push(light, tmp, PINK, 0.9 + Math.random() * 0.6, ps * 1.3)
    }
  }
  // Şişkinlik
  for (let i = 0; i < n * 0.12; i++) {
    tmp.set(gauss(), gauss(), gauss()).multiplyScalar(m.bulge * KPC)
    tmp.addScaledVector(normal, tmp.dot(normal) * -0.35).add(c)
    push(light, tmp, CORE, 0.55 + Math.random() * 0.4, ps)
  }
  // Uzaktan bakınca diski dolduran yaygın ışık
  for (let i = 0; i < n / 7; i++) {
    const R = sampleR()
    at(R, Math.random() * Math.PI * 2, gauss() * thick)
    push(light, tmp, WARM, 0.018, m.scale * 0.4)
  }
  for (let i = 0; i < 300; i++) {
    tmp.set(gauss(), gauss(), gauss()).multiplyScalar(m.bulge * KPC).add(c)
    push(light, tmp, CORE, 0.07, m.bulge * 1.2)
  }
}

/** Eliptik / küresel cüce galaksi: yaşlı, sarımsı yıldızlardan oluşan pürüzsüz bir elipsoid */
function elliptical(o: GalaxyObject, m: Extract<NonNullable<GalaxyObject['model']>, { kind: 'elliptical' }>, light: Cloud) {
  const c = objectPosition(o, new THREE.Vector3())
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 3, Math.random() * 3, Math.random() * 3))
  const [a, b, d] = m.axes
  const n = Math.round(m.n * DETAIL)
  for (let i = 0; i < n; i++) {
    tmp.set(gauss() * a, gauss() * b, gauss() * d).multiplyScalar(0.5 * KPC).applyQuaternion(q).add(c)
    push(light, tmp, Math.random() < 0.7 ? WARM : CORE, (0.25 + Math.random() * 0.3) * m.bright, 0.06)
  }
  for (let i = 0; i < Math.max(60, n / 12); i++) {
    tmp.set(gauss() * a, gauss() * b, gauss() * d).multiplyScalar(0.4 * KPC).applyQuaternion(q).add(c)
    push(light, tmp, WARM, 0.05 * m.bright, a * 0.6)
  }
}

/** Düzensiz galaksi: topaklı, genç mavi yıldızlar ve yıldız doğum bölgeleri */
function irregular(o: GalaxyObject, m: Extract<NonNullable<GalaxyObject['model']>, { kind: 'irregular' }>, light: Cloud) {
  const c = objectPosition(o, new THREE.Vector3())
  const r = m.radius * KPC
  const n = Math.round(m.n * DETAIL)
  const clumps = Array.from({ length: 6 }, () => new THREE.Vector3(gauss() * 0.35, gauss() * 0.25, gauss() * 0.12).multiplyScalar(r))
  for (let i = 0; i < n; i++) {
    if (m.bar && i < n * 0.35) {
      tmp.set(gauss() * 0.5, gauss() * 0.13, gauss() * 0.12).multiplyScalar(r)
    } else if (i % 3 === 0) {
      tmp.copy(clumps[i % clumps.length]).add(new THREE.Vector3(gauss(), gauss(), gauss()).multiplyScalar(r * 0.12))
    } else {
      tmp.set(gauss() * 0.45, gauss() * 0.4, gauss() * 0.15).multiplyScalar(r)
    }
    tmp.add(c)
    push(light, tmp, Math.random() < 0.6 ? BLUE : WHITE, 0.35 + Math.random() * 0.4, 0.06)
  }
  for (const cl of clumps) {
    for (let j = 0; j < 6; j++) {
      tmp.copy(cl).add(new THREE.Vector3(gauss(), gauss(), gauss()).multiplyScalar(r * 0.03)).add(c)
      push(light, tmp, PINK, 1.0, 0.09)
    }
  }
  for (let i = 0; i < Math.max(100, n / 20); i++) {
    tmp.set(gauss() * 0.4, gauss() * 0.3, gauss() * 0.15).multiplyScalar(r).add(c)
    push(light, tmp, BLUE, 0.04, m.radius * 0.18)
  }
}

/** Veri tanımından galaksi parçacıklarını üretir */
export function buildModel(o: GalaxyObject, light: Cloud, dust: Cloud) {
  const m = o.model
  if (!m) return
  if (m.kind === 'spiral') spiral(o, m, light, dust)
  else if (m.kind === 'elliptical') elliptical(o, m, light)
  else irregular(o, m, light)
}
