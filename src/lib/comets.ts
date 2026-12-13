import { Vector3 } from 'three'
import { BODY_MAP } from '../data/bodies'
import { helioFromElements, type Elements } from '../data/smallBodies'
import { altAz, horizonFrame, planetDirection } from './sky'
import { heliocentric } from './orbit'

// Güncel kuyruklu yıldızlar (public/data/comets.json, scripts/fetch-comets.mjs).
// Toplam parlaklık: m = M1 + 5 log10(Δ) + K1 log10(r)  (Δ Dünya'ya, r Güneş'e uzaklık, AU)

export interface Comet extends Elements {
  id: string
  name: string
  designation: string
  discoverer: string
  M1: number
  K1: number
  /** Ünlülerde gözlenen en yüksek parlaklık: M1 buna göre ayarlanır */
  peakObs?: number
}

export interface CometData {
  generated: string
  comets: Comet[]
  /** Geçmişin parlak kuyruklu yıldızları */
  famous: Comet[]
}

export const allComets = (d: CometData) => [...d.comets, ...d.famous]
export const cometShortName = (c: Comet) => c.discoverer || c.designation

let promise: Promise<CometData> | null = null
export function loadComets() {
  promise ??= fetch(`${import.meta.env.BASE_URL}data/comets.json`)
    .then((r) => {
      if (!r.ok) throw new Error(String(r.status))
      return r.json() as Promise<CometData>
    })
    .then((d) => {
      d.famous.forEach(calibrate)
      return d
    })
  return promise
}

const earth = new Vector3()
const helio = new Vector3()

/**
 * Halley gibi kısa dönemli kuyruklu yıldızlarda gezegen pertürbasyonları günberi zamanını aylarca kaydırır;
 * tek bir yörüngeyle geçmiş geçişler yanlış çıkar. Bilinen günberi anlarından tarihe en yakını kullanılır
 * (diğer elemanlar yüzyılda birkaç derece değişir; görünüm için yeterli).
 */
const dayJD = (y: number, m: number, d: number) => Date.UTC(y, m - 1, 1) / 86400000 + 2440587.5 + d - 1
const APPARITIONS: Record<string, number[]> = {
  '1p': [dayJD(1759, 3, 13.06), dayJD(1835, 11, 16.44), dayJD(1910, 4, 20.18), dayJD(1986, 2, 9.46), dayJD(2061, 7, 28.3)],
}
const apparitionCache = new Map<string, Comet>()
function atApparition(c: Comet, jd: number): Comet {
  const list = APPARITIONS[c.id]
  if (!list) return c
  const tp = list.reduce((a, b) => (Math.abs(b - jd) < Math.abs(a - jd) ? b : a))
  if (Math.abs(tp - c.tp) < 30) return c
  const key = `${c.id}:${tp}`
  let v = apparitionCache.get(key)
  if (!v) apparitionCache.set(key, (v = { ...c, tp }))
  return v
}

/** Dünya merkezli yön (birim vektör, sahne eksenleri), Güneş ve Dünya uzaklığı (AU) */
export function cometGeo(c: Comet, jd: number, out = new Vector3()) {
  heliocentric(BODY_MAP.earth.elements!, jd, earth)
  helioFromElements(atApparition(c, jd), jd, helio)
  const r = helio.length()
  out.copy(helio).sub(earth)
  const delta = out.length()
  out.divideScalar(delta)
  return { r, delta, dir: out }
}

export const cometMag = (c: Comet, r: number, delta: number) => c.M1 + 5 * Math.log10(delta) + c.K1 * Math.log10(r)

/** Güneş'ten açısal uzaklık (derece): küçükse kuyruklu yıldız gün ışığında kaybolur */
const sunDir = new Vector3()
export function elongation(dir: Vector3, jd: number) {
  planetDirection('sun', jd, sunDir)
  return (Math.acos(Math.max(-1, Math.min(1, dir.dot(sunDir)))) * 180) / Math.PI
}

export interface CometOutlook {
  comet: Comet
  /** Şimdiki parlaklık ve uzaklıklar */
  mag: number
  r: number
  delta: number
  /** Önümüzdeki dönemde en parlak olduğu an ve parlaklığı */
  peakJd: number
  peakMag: number
  /** Buradan görmek için en iyi gece: karanlıkta en yüksek konumu ve o geceki parlaklığı */
  best: { jd: number; alt: number; az: number }
  bestMag: number
}

const tmp = new Vector3()
const sun = new Vector3()

/** Karanlık saatte (Güneş −12°'nin altında) en yüksek konum, ±14 saat içinde */
function darkBest(c: Comet, jd: number, lat: number, lon: number) {
  let best = jd, bestAlt = -90, bestAz = 0
  for (let t = jd - 0.6; t <= jd + 0.6; t += 1 / 96) {
    const f = horizonFrame(lat, lon, t)
    planetDirection('sun', t, sun)
    if (altAz(sun, f).alt > -12) continue
    const p = altAz(cometGeo(c, t, tmp).dir, f)
    if (p.alt > bestAlt) { bestAlt = p.alt; bestAz = p.az; best = t }
  }
  return { jd: best, alt: bestAlt, az: bestAz }
}

/**
 * [from, to] aralığında kuyruklu yıldızı görmek için en iyi gece: parlaklık ile karanlıktaki yükseklik birlikte tartılır.
 * Önce en parlak an bulunur; ondan en çok 2,5 kadir sönük gecelerde buradan yüksekte olan seçilir.
 */
export function bestWindow(c: Comet, from: number, to: number, step: number, lat: number, lon: number) {
  const mags: [number, number][] = []
  let peakJd = from, peakMag = Infinity
  for (let t = from; t <= to; t += step) {
    const g = cometGeo(c, t, tmp)
    if (elongation(g.dir, t) < 18) continue
    const m = cometMag(c, g.r, g.delta)
    mags.push([t, m])
    if (m < peakMag) { peakMag = m; peakJd = t }
  }
  let best = darkBest(c, peakJd, lat, lon)
  let bestScore = best.alt > 5 ? -peakMag + Math.min(best.alt, 30) / 10 : -Infinity
  for (const [t, m] of mags) {
    if (m > peakMag + 2.5 || t === peakJd) continue
    const d = darkBest(c, t, lat, lon)
    if (d.alt <= 5) continue
    const score = -m + Math.min(d.alt, 30) / 10
    if (score > bestScore) { bestScore = score; best = d }
  }
  const g = cometGeo(c, best.jd, tmp)
  return { peakJd, peakMag, best, bestMag: cometMag(c, g.r, g.delta) }
}

/** M1'i, hesaplanan en yüksek parlaklık gözlenene eşit olacak biçimde kaydırır */
export function calibrate(c: Comet) {
  if (c.peakObs == null) return
  let peak = Infinity
  for (let t = c.tp - 150; t <= c.tp + 150; t += 0.5) {
    const g = cometGeo(c, t, tmp)
    if (elongation(g.dir, t) < 5) continue
    peak = Math.min(peak, cometMag(c, g.r, g.delta))
  }
  if (Number.isFinite(peak)) c.M1 += c.peakObs - peak
}

/** Ünlü bir kuyruklu yıldızın günberi çevresinde (±150 gün) en iyi görüldüğü gece */
export const famousPeak = (c: Comet, lat: number, lon: number) => bestWindow(c, c.tp - 150, c.tp + 150, 2, lat, lon)

/** 12. kadirden parlak olacak kuyruklu yıldızlar, en parlak oldukları tarihe göre */
export function cometOutlook(data: CometData, jd: number, lat: number, lon: number, days = 730, limit = 12): CometOutlook[] {
  const out: CometOutlook[] = []
  for (const c of data.comets) {
    const w = bestWindow(c, jd, jd + days, 3, lat, lon)
    if (w.peakMag > limit) continue
    const now = cometGeo(c, jd, tmp)
    out.push({ comet: c, mag: cometMag(c, now.r, now.delta), r: now.r, delta: now.delta, ...w })
  }
  return out.sort((a, b) => a.peakJd - b.peakJd)
}
