import { Vector3 } from 'three'
import type { Lang } from '../data/bodies'
import { poleToScene } from './orbit'
import { altAz, horizonFrame, planetDirection } from './sky'

// Değişen yıldızlar: parlaklık tarihten hesaplanır. Örten çift (Algol), uzun dönemli (Mira),
// Sefe değişeni (δ Cephei) ve yarı düzenli kırmızı üstdev (Betelgeuse). Efemerisler GCVS'den;
// Betelgeuse için ölçülmüş döngülerden kaba bir model ve 2020 "Büyük Kararma".

export type VarKind = 'eclipsing' | 'mira' | 'cepheid' | 'semiregular'

export interface VarStar {
  id: string
  hip: number
  name: Record<Lang, string>
  kind: VarKind
  /** Dönem (gün) */
  period: number
  /** Başlangıç anı (JD): örten çiftte en derin minimum, diğerlerinde en parlak an */
  epoch: number
  /** En parlak ve en sönük kadir */
  max: number
  min: number
  /** Işık eğrisinde yükselişin dönemdeki payı (Mira, Sefe) */
  rise?: number
  about: Record<Lang, string>
  /** Işık eğrisi grafiğinde gösterilecek aralık (gün) */
  window: number
}

export const VARIABLES: VarStar[] = [
  {
    id: 'algol', hip: 14576, kind: 'eclipsing',
    name: { tr: 'Algol (β Persei)', en: 'Algol (β Persei)' },
    period: 2.8673043, epoch: 2445641.5135, max: 2.1, min: 3.4, window: 3.5,
    about: {
      tr: 'Örten çift: sönük eşi her 2 gün 21 saatte bir parlak yıldızın önünden geçer, Algol yaklaşık 10 saat boyunca kararıp yeniden parlar.',
      en: 'Eclipsing binary: every 2 days 21 hours the dimmer companion passes in front, and Algol fades and recovers over about 10 hours.',
    },
  },
  {
    id: 'mira', hip: 10826, kind: 'mira',
    name: { tr: 'Mira (ο Ceti)', en: 'Mira (ο Ceti)' },
    period: 331.96, epoch: 2444839, max: 3.4, min: 9.3, rise: 0.4, window: 700,
    about: {
      tr: 'Atarca büyüyüp küçülen dev bir kırmızı yıldız: en parlak hâlinde çıplak gözle kolayca görülür, aylar sonra dürbünsüz kaybolur.',
      en: 'A pulsating red giant: easily visible to the naked eye at its brightest, then invisible without binoculars months later.',
    },
  },
  {
    id: 'delcep', hip: 110991, kind: 'cepheid',
    name: { tr: 'δ Cephei', en: 'δ Cephei' },
    period: 5.366341, epoch: 2436075.445, max: 3.48, min: 4.37, rise: 0.3, window: 11,
    about: {
      tr: 'Sefe değişenlerinin örneği. Dönem ile gerçek parlaklık arasındaki ilişki sayesinde galaksilere uzaklık bu yıldızlarla ölçülür.',
      en: 'The prototype Cepheid. Their period–luminosity relation is how distances to galaxies are measured.',
    },
  },
  {
    id: 'betelgeuse', hip: 27989, kind: 'semiregular',
    name: { tr: 'Betelgeuse (α Orionis)', en: 'Betelgeuse (α Orionis)' },
    period: 400, epoch: 2458890, max: 0.0, min: 1.6, window: 1500,
    about: {
      tr: 'Yarı düzenli kırmızı üstdev: ~400 günlük ve ~6 yıllık döngüler üst üste biner. Şubat 2020’de bir toz bulutu yüzünden alışılmadık biçimde karardı.',
      en: 'Semiregular red supergiant: ~400-day and ~6-year cycles overlap. In February 2020 a dust cloud made it fade unusually.',
    },
  },
]

export const VARIABLE_BY_HIP = new Map(VARIABLES.map((v) => [v.hip, v]))

const frac = (x: number) => x - Math.floor(x)

/** Algol tutulma biçimi: ~9,6 saatlik minimum, ikinci (sığ) tutulma faz 0,5'te */
function eclipseDepth(phase: number, v: VarStar) {
  const halfW = 0.2 / v.period // gün → faz (yarım genişlik ~4,8 saat)
  const d1 = Math.min(phase, 1 - phase)
  let k = 0
  if (d1 < halfW) k = Math.pow(1 - (d1 / halfW) ** 2, 1.4)
  const d2 = Math.abs(phase - 0.5)
  let s = 0
  if (d2 < halfW) s = 0.05 * Math.pow(1 - (d2 / halfW) ** 2, 1.4)
  return k * (v.min - v.max) + s
}

/** Asimetrik ışık eğrisi: hızlı yükseliş, yavaş düşüş (faz 0 = en parlak) */
function pulse(phase: number, rise: number) {
  const fall = 1 - rise
  if (phase < fall) return (1 - Math.cos((Math.PI * phase) / fall)) / 2
  return (1 + Math.cos((Math.PI * (phase - fall)) / rise)) / 2
}

/** Verilen andaki görünür kadir */
export function varMag(v: VarStar, jd: number) {
  switch (v.kind) {
    case 'eclipsing':
      return v.max + eclipseDepth(frac((jd - v.epoch) / v.period), v)
    case 'mira':
    case 'cepheid':
      return v.max + (v.min - v.max) * pulse(frac((jd - v.epoch) / v.period), v.rise ?? 0.4)
    case 'semiregular': {
      const t = jd - v.epoch
      const m = 0.5 + 0.2 * Math.cos((2 * Math.PI * t) / v.period) + 0.1 * Math.cos((2 * Math.PI * t) / 2100) + 0.75 * Math.exp(-0.5 * (t / 30) ** 2)
      return Math.min(v.min, Math.max(v.max, m))
    }
  }
}

/** jd'den sonraki ilk minimum (örten çift) ya da en parlak an */
export function nextExtremum(v: VarStar, jd: number) {
  const n = Math.ceil((jd - v.epoch) / v.period)
  return v.epoch + n * v.period
}

/** Mira ve Sefe için sonraki en sönük an */
export function nextMinimum(v: VarStar, jd: number) {
  const fall = 1 - (v.rise ?? 0.4)
  const off = fall * v.period
  const n = Math.ceil((jd - v.epoch - off) / v.period)
  return v.epoch + off + n * v.period
}

const sunV = new Vector3()

export interface AlgolMinimum {
  jd: number
  alt: number
  az: number
  sunAlt: number
  /** Karanlık gökte, Algol ufkun yeterince üstündeyken */
  good: boolean
}

/** Önümüzdeki günlerde Algol minimumları ve buradan görünürlükleri */
export function algolMinima(jdFrom: number, lat: number, lon: number, days = 45): AlgolMinimum[] {
  const v = VARIABLES[0]
  const dir = poleToScene(47.0422, 40.9556)
  const out: AlgolMinimum[] = []
  for (let t = nextExtremum(v, jdFrom - 0.2); t < jdFrom + days; t += v.period) {
    const f = horizonFrame(lat, lon, t)
    const p = altAz(dir, f)
    const s = altAz(planetDirection('sun', t, sunV), f)
    out.push({ jd: t, alt: p.alt, az: p.az, sunAlt: s.alt, good: p.alt > 15 && s.alt < -12 })
  }
  return out
}

/** Bir yıldızın gökteki konumu (yükseklik/azimut) */
export function starAltAz(ra: number, dec: number, jd: number, lat: number, lon: number) {
  return altAz(poleToScene(ra, dec), horizonFrame(lat, lon, jd))
}
