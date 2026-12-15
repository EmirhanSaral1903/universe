import type { L } from '../data/bodies'

// Teleskop/dürbün görünümü: büyütme = odak uzaklığı / göz merceği odağı,
// gerçek görüş alanı = göz merceğinin görünen alanı / büyütme,
// sınır parlaklık ≈ 2,7 + 5·log10(açıklık mm) (karanlık gökte, deneyimli gözlemci).

export type Orientation = 'upright' | 'mirror' | 'inverted'

export interface Instrument {
  id: string
  name: L
  /** Açıklık (mm) */
  aperture: number
  /** Odak uzaklığı (mm); dürbünde yok */
  focal?: number
  /** Dürbün: sabit büyütme ve gerçek görüş alanı (derece) */
  fixed?: { mag: number; tfov: number }
  orientation: Orientation
}

export interface Eyepiece {
  id: string
  /** Odak uzaklığı (mm) */
  focal: number
  /** Görünen görüş alanı (derece) */
  afov: number
}

const s = (tr: string, en: string): L => ({ tr, en })

export const INSTRUMENTS: Instrument[] = [
  { id: 'bino', name: s('10×50 dürbün', '10×50 binoculars'), aperture: 50, fixed: { mag: 10, tfov: 6.5 }, orientation: 'upright' },
  { id: 'refr70', name: s('70/700 mercekli (zenit aynalı)', '70/700 refractor (star diagonal)'), aperture: 70, focal: 700, orientation: 'mirror' },
  { id: 'newt130', name: s('130/650 Newton', '130/650 Newtonian'), aperture: 130, focal: 650, orientation: 'inverted' },
  { id: 'dob200', name: s('200/1200 Dobson', '200/1200 Dobsonian'), aperture: 203, focal: 1200, orientation: 'inverted' },
  { id: 'sct8', name: s('8″ Schmidt-Cassegrain (zenit aynalı)', '8″ Schmidt-Cassegrain (diagonal)'), aperture: 203, focal: 2032, orientation: 'mirror' },
]

export const EYEPIECES: Eyepiece[] = [
  { id: 'ep32', focal: 32, afov: 52 },
  { id: 'ep25', focal: 25, afov: 52 },
  { id: 'ep20w', focal: 20, afov: 68 },
  { id: 'ep10', focal: 10, afov: 52 },
  { id: 'ep6', focal: 6, afov: 60 },
]

export const INSTRUMENT_MAP = Object.fromEntries(INSTRUMENTS.map((x) => [x.id, x])) as Record<string, Instrument>
export const EYEPIECE_MAP = Object.fromEntries(EYEPIECES.map((x) => [x.id, x])) as Record<string, Eyepiece>

export interface ScopeView {
  mag: number
  /** Gerçek görüş alanı (derece) */
  tfov: number
  /** Sınır parlaklık (kadir), ışık kirliliği dahil */
  limit: number
  /** Çıkış göz bebeği (mm) */
  exitPupil: number
  /** Yararlı en yüksek büyütme aşıldı mı (≈ 2 × açıklık mm) */
  tooMuch: boolean
  orientation: Orientation
  aperture: number
}

/** Alet ve göz merceğinden görünüm; `nelm` çıplak gözle sınır parlaklık (Bortle) */
export function scopeView(inst: Instrument, ep: Eyepiece, nelm: number): ScopeView {
  const mag = inst.fixed ? inst.fixed.mag : inst.focal! / ep.focal
  const tfov = inst.fixed ? inst.fixed.tfov : ep.afov / mag
  // Işık kirliliği teleskopla da sınırı düşürür: karanlık gökteki (6,6) farkı kadar
  const limit = 2.7 + 5 * Math.log10(inst.aperture) - Math.max(0, 6.6 - nelm) * 0.8
  return { mag, tfov, limit, exitPupil: inst.aperture / mag, tooMuch: mag > inst.aperture * 2, orientation: inst.orientation, aperture: inst.aperture }
}
