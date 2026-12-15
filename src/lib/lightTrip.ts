import { Vector3 } from 'three'
import { BODY_MAP, type L } from '../data/bodies'
import { AU_KM, heliocentric, poleToScene } from './orbit'

// Işık hızında yolculuk: Güneş'ten ya da Dünya'dan Proxima Centauri yönüne.
// Kilometre taşlarının uzaklıkları simülasyon tarihindeki gerçek konumlardan hesaplanır.

export const C_KM_S = 299_792.458
export const AU_LIGHT_S = AU_KM / C_KM_S // ~499 s
export const LY_AU = 63_241.077
export const YEAR_S = 365.25 * 86400

/** Proxima Centauri yönü (sahne eksenleri) */
export const PROXIMA_DIR = poleToScene(217.4289, -62.6795)
export const PROXIMA_AU = 4.2465 * LY_AU

export type Origin = 'sun' | 'earth'

export interface Milestone {
  id: string
  name: L
  /** Başlangıçtan uzaklık (AU) */
  au: number
  note?: L
}

const PLANETS = ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune']

const a = new Vector3(), b = new Vector3()

/** Voyager 1'in Güneş'e uzaklığı (AU): 15 Kasım 2026'da 1 ışık günü (173,1 AU), yılda ~3,57 AU */
const voyagerAU = (jd: number) => 173.1 + 3.57 * ((jd - 2461359.5) / 365.25)

export function milestones(origin: Origin, jd: number): Milestone[] {
  const out: Milestone[] = []
  const earth = heliocentric(BODY_MAP.earth.elements!, jd, new Vector3())
  const from = origin === 'sun' ? new Vector3() : earth
  if (origin === 'earth') {
    out.push({ id: 'moon', name: BODY_MAP.moon.name, au: 384_400 / AU_KM, note: { tr: 'ortalama uzaklık', en: 'average distance' } })
    out.push({ id: 'sun', name: BODY_MAP.sun.name, au: earth.length() })
  }
  for (const id of PLANETS) {
    if (id === origin) continue
    const p = heliocentric(BODY_MAP[id].elements!, jd, a)
    out.push({ id, name: BODY_MAP[id].name, au: b.copy(p).sub(from).length() })
  }
  const v = voyagerAU(jd)
  out.push({ id: 'heliopause', name: { tr: 'Güneş rüzgârının sınırı (heliyopoz)', en: 'Edge of the solar wind (heliopause)' }, au: 121 })
  out.push({ id: 'voyager1', name: { tr: 'Voyager 1', en: 'Voyager 1' }, au: v, note: { tr: 'insan yapımı en uzak cisim', en: 'farthest human-made object' } })
  out.push({ id: 'oort', name: { tr: 'Oort bulutunun iç kenarı', en: 'Inner edge of the Oort cloud' }, au: 2000, note: { tr: 'yaklaşık', en: 'approximate' } })
  out.push({ id: 'lightyear', name: { tr: '1 ışık yılı', en: '1 light-year' }, au: LY_AU })
  out.push({ id: 'oortOuter', name: { tr: 'Oort bulutunun dış kenarı', en: 'Outer edge of the Oort cloud' }, au: 100_000, note: { tr: 'yaklaşık', en: 'approximate' } })
  out.push({ id: 'proxima', name: { tr: 'Proxima Centauri', en: 'Proxima Centauri' }, au: PROXIMA_AU, note: { tr: 'en yakın yıldız', en: 'nearest star' } })
  return out.sort((x, y) => x.au - y.au)
}

/** Işığın geçtiği süreyi okunur biçimde yazar */
export function lightTime(s: number, lang: 'tr' | 'en') {
  const tr = lang === 'tr'
  const n = (x: number, d = 0) => x.toLocaleString(tr ? 'tr-TR' : 'en-US', { maximumFractionDigits: d, minimumFractionDigits: d })
  if (s < 60) return `${n(s, s < 10 ? 2 : 1)} ${tr ? 'sn' : 's'}`
  if (s < 3600) return `${Math.floor(s / 60)} ${tr ? 'dk' : 'min'} ${n(s % 60)} ${tr ? 'sn' : 's'}`
  if (s < 86400) return `${Math.floor(s / 3600)} ${tr ? 'sa' : 'h'} ${Math.floor((s % 3600) / 60)} ${tr ? 'dk' : 'min'}`
  if (s < YEAR_S * 0.999) return `${n(s / 86400, s < 10 * 86400 ? 1 : 0)} ${tr ? 'gün' : 'days'}`
  return `${n(s / YEAR_S, 2)} ${tr ? 'yıl' : 'years'}`
}

/** Uzaklığı uygun birimle */
export function distanceText(au: number, lang: 'tr' | 'en') {
  const tr = lang === 'tr'
  const n = (x: number, d = 0) => x.toLocaleString(tr ? 'tr-TR' : 'en-US', { maximumFractionDigits: d, minimumFractionDigits: d })
  const km = au * AU_KM
  if (au < 0.05) return `${n(km)} km`
  if (au < 1000) return `${n(au, au < 10 ? 2 : 1)} AU · ${n(km / 1e6)} ${tr ? 'milyon km' : 'million km'}`
  if (au < LY_AU * 0.1) return `${n(au)} AU`
  return `${n(au / LY_AU, 2)} ${tr ? 'ışık yılı' : 'light-years'}`
}
