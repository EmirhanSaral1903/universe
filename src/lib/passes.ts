import { Vector3 } from 'three'
import { EARTH_RADIUS_KM, satellitePositionKm, type SatElements } from '../data/satellites'
import { altAz, horizonFrame, planetDirection, type HorizonFrame } from './sky'

// Uydu geçiş tahmini: uydu gözlemcinin ufkunun üstüne çıktığı aralıkları bulur.
// Görünürlük: uydu Güneş ışığında (Dünya'nın gölge silindiri dışında) ve gözlemci için
// gökyüzü yeterince karanlık (Güneş ufkun 6° altında) olmalı.

export interface PassPoint {
  jd: number
  alt: number
  az: number
}

export interface SatPass {
  start: PassPoint
  max: PassPoint
  end: PassPoint
  /** Görünür olduğu kısım (Güneş ışığında, gökyüzü karanlık), yoksa null */
  visStart: PassPoint | null
  visEnd: PassPoint | null
  /** En yüksek noktadaki yaklaşık parlaklık (kadir) */
  mag: number | null
}

const STEP = 15 / 86400 // 15 sn
const MIN_ALT = 10

const satKm = new Vector3()
const obsKm = new Vector3()
const topo = new Vector3()
const sun = new Vector3()
const frame: HorizonFrame = { up: new Vector3(), north: new Vector3(), east: new Vector3() }

/** Uydu Dünya'nın gölgesinde mi (silindir yaklaşımı) */
function inShadow(r: Vector3, s: Vector3) {
  const d = r.dot(s)
  if (d > 0) return false
  return r.lengthSq() - d * d < EARTH_RADIUS_KM * EARTH_RADIUS_KM
}

interface Sample extends PassPoint {
  lit: boolean
  dark: boolean
  range: number
}

function sample(sat: SatElements, lat: number, lon: number, jd: number, sunJd: { jd: number }): Sample {
  // Güneş yönü yavaş değişir: 10 dakikada bir güncelle
  if (Math.abs(jd - sunJd.jd) > 10 / 1440) {
    planetDirection('sun', jd, sun)
    sunJd.jd = jd
  }
  horizonFrame(lat, lon, jd, frame)
  satellitePositionKm(sat, jd, satKm)
  obsKm.copy(frame.up).multiplyScalar(EARTH_RADIUS_KM)
  topo.copy(satKm).sub(obsKm)
  const { alt, az } = altAz(topo, frame)
  return { jd, alt, az, lit: !inShadow(satKm, sun), dark: sun.dot(frame.up) < Math.sin(-6 * (Math.PI / 180)), range: topo.length() }
}

/** Ufuk geçişini ikiye bölme ile saniye düzeyinde bul */
function refine(sat: SatElements, lat: number, lon: number, a: number, b: number, sunJd: { jd: number }) {
  let lo = a, hi = b
  const aboveAtLo = sample(sat, lat, lon, lo, sunJd).alt >= MIN_ALT
  for (let k = 0; k < 10; k++) {
    const mid = (lo + hi) / 2
    if ((sample(sat, lat, lon, mid, sunJd).alt >= MIN_ALT) === aboveAtLo) lo = mid
    else hi = mid
  }
  return sample(sat, lat, lon, (lo + hi) / 2, sunJd)
}

/**
 * jdFrom'dan itibaren `days` gün içindeki geçişler (ufkun 10° üstü).
 * stdMag: uydunun 1000 km uzaklıktaki, yarı aydınlanmış hâldeki standart parlaklığı.
 */
export function findPasses(sat: SatElements, lat: number, lon: number, jdFrom: number, days: number, stdMag: number | null) {
  const out: SatPass[] = []
  const sunJd = { jd: -1e9 }
  // Yer eşzamanlı ya da çok yüksek yörüngede "geçiş" kavramı anlamsız
  if (sat.n / (2 * Math.PI) < 4) return out
  let prev = sample(sat, lat, lon, jdFrom, sunJd)
  let cur: { start: Sample; max: Sample; samples: Sample[] } | null = prev.alt >= MIN_ALT ? { start: prev, max: prev, samples: [prev] } : null
  for (let jd = jdFrom + STEP; jd <= jdFrom + days; jd += STEP) {
    const s = sample(sat, lat, lon, jd, sunJd)
    const up = s.alt >= MIN_ALT
    if (up && !cur) {
      const start = refine(sat, lat, lon, prev.jd, s.jd, sunJd)
      cur = { start, max: s, samples: [start, s] }
    } else if (up && cur) {
      cur.samples.push(s)
      if (s.alt > cur.max.alt) cur.max = s
    } else if (!up && cur) {
      const end = refine(sat, lat, lon, prev.jd, s.jd, sunJd)
      cur.samples.push(end)
      out.push(finish(cur.start, cur.max, end, cur.samples, stdMag))
      cur = null
    }
    prev = s
  }
  return out
}

function finish(start: Sample, max: Sample, end: Sample, samples: Sample[], stdMag: number | null): SatPass {
  const vis = samples.filter((s) => s.lit && s.dark)
  const strip = ({ jd, alt, az }: Sample): PassPoint => ({ jd, alt, az })
  // Görünür kısmın en parlak (en yakın) anı
  let best: Sample | null = null
  for (const s of vis) if (!best || s.range < best.range) best = s
  const mag = best && stdMag != null ? stdMag + 5 * Math.log10(best.range / 1000) : null
  return {
    start: strip(start),
    max: strip(max),
    end: strip(end),
    visStart: vis.length ? strip(vis[0]) : null,
    visEnd: vis.length ? strip(vis[vis.length - 1]) : null,
    mag,
  }
}

/** Geçiş boyunca gökyüzündeki iz (yükseklik/azimut noktaları) */
export function passTrack(sat: SatElements, lat: number, lon: number, start: number, end: number, n = 60) {
  const sunJd = { jd: -1e9 }
  const pts: Sample[] = []
  for (let k = 0; k <= n; k++) pts.push(sample(sat, lat, lon, start + ((end - start) * k) / n, sunJd))
  return pts
}

/** Anlık durum (gökyüzünde çizmek için) */
export function satSkyState(sat: SatElements, lat: number, lon: number, jd: number) {
  return sample(sat, lat, lon, jd, { jd: -1e9 })
}
