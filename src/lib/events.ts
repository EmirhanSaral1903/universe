import { Vector3 } from 'three'
import { BODY_MAP } from '../data/bodies'
import { METEOR_SHOWERS, type MeteorShower } from '../data/meteors'
import { AU_KM, DEG, heliocentric, poleToScene } from './orbit'
import { altAz, horizonFrame, moonPhase, planetDirection } from './sky'

// Gök olayları takvimi: meteor yağmuru dorukları ve gezegen olayları (karşı konum, en büyük uzanım, yakınlaşma).
// Hepsi uygulamanın kendi efemerisinden hesaplanır.

const sun = new Vector3()

/** Güneş'in geosantrik ekliptik boylamı (°, 0–360) */
export function solarLongitude(jd: number) {
  planetDirection('sun', jd, sun)
  return ((Math.atan2(-sun.z, sun.x) / DEG) % 360 + 360) % 360
}

/** jd'den sonra Güneş boylamının λ değerine ulaştığı an */
export function nextSolarLongitude(jd: number, lambda: number) {
  let t = jd + (((lambda - solarLongitude(jd)) % 360) + 360) % 360 / 0.9856
  for (let k = 0; k < 4; k++) {
    let d = lambda - solarLongitude(t)
    d = ((d + 540) % 360) - 180
    t += d / 0.9856
  }
  return t
}

// ---- Meteor yağmurları ----

export interface ShowerEvent {
  shower: MeteorShower
  /** Doruk anı */
  peak: number
  start: number
  end: number
  /** Doruk gecesinde radyantın en yüksek olduğu karanlık an ve o andaki yükseklik/azimut */
  best: number
  bestAlt: number
  bestAz: number
  /** Ay'ın aydınlanma oranı (doruk anında) */
  moonIllum: number
  /** Kabaca beklenen saatlik meteor sayısı (radyant yüksekliği ve Ay ışığı hesaba katılarak) */
  rate: number
}

export function upcomingShowers(jdFrom: number, lat: number, lon: number, days = 370): ShowerEvent[] {
  const out: ShowerEvent[] = []
  for (const m of METEOR_SHOWERS) {
    // Etkinlik dönemi içindeysek bu yılın doruğu da gösterilsin
    const peak = nextSolarLongitude(jdFrom - 20, m.peak)
    const p = peak < jdFrom - 2 ? nextSolarLongitude(peak + 20, m.peak) : peak
    if (p > jdFrom + days) continue
    const start = p - ((((m.peak - m.from) % 360) + 360) % 360) / 0.9856
    const end = p + ((((m.to - m.peak) % 360) + 360) % 360) / 0.9856
    // Doruğa en yakın gece: doruktan ±12 saat içinde Güneş −12°'nin altındayken radyantın en yüksek anı
    const dir = poleToScene(m.ra, m.dec)
    let best = p, bestAlt = -90, bestAz = 0
    for (let t = p - 0.5; t <= p + 0.5; t += 1 / 96) {
      const f = horizonFrame(lat, lon, t)
      planetDirection('sun', t, sun)
      if (altAz(sun, f).alt > -12) continue
      const r = altAz(dir, f)
      if (r.alt > bestAlt) { bestAlt = r.alt; bestAz = r.az; best = t }
    }
    const moon = moonPhase(p).illum
    const rate = bestAlt > 0 ? m.zhr * Math.sin(bestAlt * DEG) * (1 - 0.7 * moon) : 0
    out.push({ shower: m, peak: p, start, end, best, bestAlt, bestAz, moonIllum: moon, rate })
  }
  return out.sort((a, b) => a.peak - b.peak)
}

// ---- Gezegen olayları ----

export type PlanetEventKind = 'opposition' | 'elongE' | 'elongW' | 'conjunction'

export interface PlanetEvent {
  kind: PlanetEventKind
  jd: number
  a: string
  b?: string
  /** Karşı konum: Dünya'ya uzaklık (milyon km); uzanım: açı (°); yakınlaşma: aralık (°) */
  value: number
}

const pa = new Vector3()
const pb = new Vector3()
const earth = new Vector3()

function geoDir(id: string, jd: number, out: Vector3) {
  return planetDirection(id, jd, out)
}

function elong(id: string, jd: number) {
  geoDir(id, jd, pa)
  planetDirection('sun', jd, sun)
  return Math.acos(Math.max(-1, Math.min(1, pa.dot(sun)))) / DEG
}

function refineMax(fn: (t: number) => number, lo: number, hi: number) {
  const g = (Math.sqrt(5) - 1) / 2
  let x1 = hi - g * (hi - lo), x2 = lo + g * (hi - lo)
  let f1 = fn(x1), f2 = fn(x2)
  for (let k = 0; k < 30; k++) {
    if (f1 > f2) { hi = x2; x2 = x1; f2 = f1; x1 = hi - g * (hi - lo); f1 = fn(x1) }
    else { lo = x1; x1 = x2; f1 = f2; x2 = lo + g * (hi - lo); f2 = fn(x2) }
  }
  return (lo + hi) / 2
}

const OUTER = ['mars', 'jupiter', 'saturn', 'uranus', 'neptune']
const INNER = ['mercury', 'venus']
const BRIGHT = ['mercury', 'venus', 'mars', 'jupiter', 'saturn']

export function planetEvents(jdFrom: number, days = 370): PlanetEvent[] {
  const out: PlanetEvent[] = []
  const step = 1
  const n = Math.ceil(days / step)
  // Uzanım ve karşı konum: günlük örneklerde yerel en büyük değerler
  for (const id of [...INNER, ...OUTER]) {
    const e = Array.from({ length: n + 2 }, (_, k) => elong(id, jdFrom + (k - 1) * step))
    for (let k = 1; k <= n; k++) {
      if (e[k] >= e[k - 1] && e[k] > e[k + 1]) {
        const t = refineMax((x) => elong(id, x), jdFrom + (k - 2) * step, jdFrom + k * step)
        if (OUTER.includes(id)) {
          if (elong(id, t) < 170) continue
          heliocentric(BODY_MAP.earth.elements!, t, earth)
          heliocentric(BODY_MAP[id].elements!, t, pb)
          out.push({ kind: 'opposition', jd: t, a: id, value: (pb.distanceTo(earth) * AU_KM) / 1e6 })
        } else {
          // Doğu uzanımı (akşam gökyüzü): gezegen Güneş'in doğusunda (ekliptik boylamı daha büyük)
          geoDir(id, t, pa)
          planetDirection('sun', t, sun)
          const lon = (v: Vector3) => Math.atan2(-v.z, v.x)
          const d = ((lon(pa) - lon(sun)) / DEG + 540) % 360 - 180
          out.push({ kind: d > 0 ? 'elongE' : 'elongW', jd: t, a: id, value: elong(id, t) })
        }
      }
    }
  }
  // Parlak gezegenlerin birbirine yaklaşması (< 1,5°, Güneş'ten en az 15° uzakta)
  const sep = (a: string, b: string, t: number) => {
    geoDir(a, t, pa)
    geoDir(b, t, pb)
    return Math.acos(Math.max(-1, Math.min(1, pa.dot(pb)))) / DEG
  }
  for (let i = 0; i < BRIGHT.length; i++)
    for (let j = i + 1; j < BRIGHT.length; j++) {
      const a = BRIGHT[i], b = BRIGHT[j]
      const s = Array.from({ length: n + 2 }, (_, k) => sep(a, b, jdFrom + (k - 1) * step))
      for (let k = 1; k <= n; k++) {
        if (s[k] <= s[k - 1] && s[k] < s[k + 1] && s[k] < 2.5) {
          const t = refineMax((x) => -sep(a, b, x), jdFrom + (k - 2) * step, jdFrom + k * step)
          const v = sep(a, b, t)
          if (v < 1.5 && elong(a, t) > 15) out.push({ kind: 'conjunction', jd: t, a, b, value: v })
        }
      }
    }
  return out.sort((x, y) => x.jd - y.jd)
}

/** Olay anında cismin gözlemciye göre yeri (bakış için) */
export function bodySkyPos(id: string, jd: number, lat: number, lon: number) {
  const f = horizonFrame(lat, lon, jd)
  return altAz(planetDirection(id, jd, pa), f)
}

/** Olay gecesinde/akşamında cismin en iyi görüldüğü an: Güneş −8°'nin altında, cisim en yüksekte (±14 saat) */
export function bestViewing(id: string, jd: number, lat: number, lon: number) {
  let best = jd, bestAlt = -90, bestAz = 0
  for (let t = jd - 0.6; t <= jd + 0.6; t += 1 / 96) {
    const f = horizonFrame(lat, lon, t)
    planetDirection('sun', t, sun)
    if (altAz(sun, f).alt > -8) continue
    const r = altAz(planetDirection(id, t, pa), f)
    if (r.alt > bestAlt) { bestAlt = r.alt; bestAz = r.az; best = t }
  }
  return { jd: best, alt: bestAlt, az: bestAz }
}
