import type { Lang, L } from '../data/bodies'
import { bolometricLuminosity, type Catalog, type ExoHost, type Exoplanet, type Star } from '../data/stars'

// Ötegezegen sistemlerinin ortak modeli: paneldeki 2B şema ve yıldız haritasındaki 3B görünüm aynı
// yörüngeleri, aynı başlangıç açılarını ve aynı saati kullanır; iki görünümde gezegenler aynı yerde durur.

/* ---------- Sınıflandırma ---------- */

export type Kind = 'terrestrial' | 'superEarth' | 'neptune' | 'giant'

export const KIND: Record<Kind, { name: L; color: string; desc: L }> = {
  terrestrial: {
    name: { tr: 'Kayalık gezegen', en: 'Rocky planet' },
    color: '#c9a27e',
    desc: { tr: 'Dünya ya da Venüs büyüklüğünde, büyük olasılıkla kayalık bir gezegen.', en: 'An Earth- or Venus-sized planet, most likely rocky.' },
  },
  superEarth: {
    name: { tr: 'Süper Dünya', en: 'Super-Earth' },
    color: '#9cc9a4',
    desc: {
      tr: 'Dünya’dan büyük, Neptün’den küçük. Güneş Sistemi’nde benzeri yok; kayalık da olabilir, kalın bir gaz zarfı da taşıyabilir.',
      en: 'Larger than Earth, smaller than Neptune. There is nothing like it in the Solar System; it may be rocky or wrapped in a thick envelope of gas.',
    },
  },
  neptune: {
    name: { tr: 'Neptün benzeri', en: 'Neptune-like' },
    color: '#6fa8dc',
    desc: { tr: 'Neptün ya da Uranüs büyüklüğünde, hidrojen ve helyumca zengin bir buz devi.', en: 'A Neptune- or Uranus-sized ice giant rich in hydrogen and helium.' },
  },
  giant: {
    name: { tr: 'Gaz devi', en: 'Gas giant' },
    color: '#e3b778',
    desc: { tr: 'Jüpiter ya da Satürn gibi büyük bir gaz devi.', en: 'A large gas giant like Jupiter or Saturn.' },
  },
}

/** NASA'nın kullandığı kaba sınıflar: yarıçap varsa ondan, yoksa kütleden */
export function planetKind(p: Exoplanet): Kind {
  if (p.radius != null) return p.radius < 1.6 ? 'terrestrial' : p.radius < 3 ? 'superEarth' : p.radius < 7 ? 'neptune' : 'giant'
  if (p.mass != null) return p.mass < 2 ? 'terrestrial' : p.mass < 10 ? 'superEarth' : p.mass < 50 ? 'neptune' : 'giant'
  return 'giant'
}

export function planetKindName(p: Exoplanet, lang: Lang) {
  return KIND[planetKind(p)].name[lang]
}

/** Yaşanabilir bölge sınırları (Dünya'nın aldığı ışığa oranla): Kopparapu vd. 2013'e yakın, sade */
export const HZ_IN = 1.1
export const HZ_OUT = 0.36

export function hostLuminosity(host: ExoHost, st: Star) {
  const L = bolometricLuminosity(st)
  if (L != null && L > 0) return L
  if (host.radius && host.teff) return host.radius ** 2 * (host.teff / 5772) ** 4
  return null
}

/** Eksik yörünge öğesini Kepler'in üçüncü yasasıyla tamamla */
export function orbitOf(p: Exoplanet, mStar: number) {
  let a = p.a
  let P = p.period
  if (a == null && P != null) a = Math.cbrt(mStar * (P / 365.25) ** 2)
  if (P == null && a != null) P = Math.sqrt(a ** 3 / mStar) * 365.25
  if (a == null || P == null) return null
  return { a, P, e: Math.min(p.ecc ?? 0, 0.97) }
}

export function insolation(p: Exoplanet, L: number | null, a: number | null) {
  if (p.insol != null) return p.insol
  if (L != null && a) return L / (a * a)
  return null
}

/** Ada göre sabit, rastgele görünen açı: yörüngeler hep aynı yönden başlamasın */
export function hashAngle(s: string, salt = 0) {
  let h = 2166136261 ^ salt
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  // Son karıştırma: yalnızca son harfi farklı adlar ("b", "c"…) da birbirinden uzak açılar alsın
  h ^= h >>> 16
  h = Math.imul(h, 0x85ebca6b)
  h ^= h >>> 13
  h = Math.imul(h, 0xc2b2ae35)
  h ^= h >>> 16
  return ((h >>> 0) / 4294967296) * Math.PI * 2
}

export interface SystemPlanet {
  k: number
  p: Exoplanet
  a: number
  P: number
  e: number
  /** Yörünge düzlemindeki dönme açısı (periastron yönü) */
  w: number
  /** Yarı küçük eksen (AB) */
  b: number
  phase: number
  color: string
}

export interface SystemModel {
  items: SystemPlanet[]
  hz: { inner: number; outer: number } | null
  /** Şemanın kapsadığı en büyük uzaklık (AB) */
  extent: number
  /** Animasyon hızı: en içteki gezegen ~6 saniyede bir tur */
  daysPerSec: number
}

const cache = new WeakMap<ExoHost, SystemModel | null>()

export function systemModel(cat: Catalog, host: ExoHost, star: Star): SystemModel | null {
  if (cache.has(host)) return cache.get(host)!
  const L = hostLuminosity(host, star)
  const mStar = host.mass ?? 1
  const items: SystemPlanet[] = []
  for (const k of host.planets) {
    const p = cat.planets[k]
    const o = orbitOf(p, mStar)
    if (!o) continue
    items.push({
      k, p, ...o, w: hashAngle(p.name, 7), b: o.a * Math.sqrt(1 - o.e * o.e), phase: hashAngle(p.name),
      color: KIND[planetKind(p)].color,
    })
  }
  let model: SystemModel | null = null
  const apo = Math.max(0, ...items.map((x) => x.a * (1 + x.e)))
  if (apo > 0) {
    const hz = L != null ? { inner: Math.sqrt(L / HZ_IN), outer: Math.sqrt(L / HZ_OUT) } : null
    // Ölçek: en dış gezegen; yaşanabilir bölge çok uzakta değilse o da sığsın
    let extent = apo
    if (hz && hz.inner < apo * 3) extent = Math.max(extent, Math.min(hz.outer, apo * 3))
    extent *= 1.06
    model = { items, hz, extent, daysPerSec: Math.min(...items.map((x) => x.P)) / 6 }
  }
  cache.set(host, model)
  return model
}

/** Tüm sistemler için ortak animasyon saati */
const T0 = performance.now()
export const systemDays = (m: SystemModel, nowMs = performance.now()) => ((nowMs - T0) / 1000) * m.daysPerSec

/** Gezegenin yörünge düzlemindeki konumu (AB): Kepler denklemi, periastron yönü w */
export function planetInPlane(it: SystemPlanet, days: number): [number, number] {
  const M = it.phase + (2 * Math.PI * days) / it.P
  let E = M
  for (let n = 0; n < 6; n++) E -= (E - it.e * Math.sin(E) - M) / (1 - it.e * Math.cos(E))
  return rotate(it.a * (Math.cos(E) - it.e), it.b * Math.sin(E), it.w)
}

/** Yörünge eğrisi (AB, düzlem içi) */
export function orbitInPlane(it: SystemPlanet, n = 96): [number, number][] {
  const out: [number, number][] = []
  for (let j = 0; j <= n; j++) {
    const E = (j / n) * Math.PI * 2
    out.push(rotate(it.a * (Math.cos(E) - it.e), it.b * Math.sin(E), it.w))
  }
  return out
}

function rotate(x: number, y: number, w: number): [number, number] {
  return [x * Math.cos(w) - y * Math.sin(w), x * Math.sin(w) + y * Math.cos(w)]
}

/** Karekök ölçeği: iç gezegenler ayrık, dış gezegenler sığar (uzaklık AB → 0…1) */
export const sqrtScale = (r: number, extent: number) => Math.sqrt(r / extent)

export type { Lang }
