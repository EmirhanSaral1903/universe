import { Vector3 } from 'three'
import { BODY_MAP } from '../data/bodies'
import { moonPositionKm } from './moonPosition'
import { AU_KM, heliocentric } from './orbit'
import { altAz, horizonFrame } from './sky'

// Güneş ve Ay tutulmaları, uygulamanın kendi Güneş ve Ay konumlarından hesaplanır.
// Ay konumunun hatası ~0,05° olduğundan dokunma anları birkaç dakika kayabilir;
// sınırda kalan (çok sığ) tutulmalar kaçabilir ya da fazladan çıkabilir.

const R_EARTH = 6378.137
const R_SUN = 696_000
const R_MOON = 1737.4
const SYNODIC = 29.530588853

const sunKm = new Vector3()
const moonKm = new Vector3()
const earthAU = new Vector3()
const a = new Vector3()
const b = new Vector3()

/** Dünya merkezli Güneş ve Ay konumları (km, sahne eksenlerinde) */
function geo(jd: number) {
  heliocentric(BODY_MAP.earth.elements!, jd, earthAU)
  sunKm.copy(earthAU).multiplyScalar(-AU_KM)
  moonPositionKm('moon', jd, moonKm)
}

/** Ay'ın Güneş'e göre ekliptik boylam farkı (rad, −π..π): 0 yeni ay, ±π dolunay */
function elongation(jd: number) {
  geo(jd)
  const lon = (v: Vector3) => Math.atan2(-v.z, v.x)
  let d = lon(moonKm) - lon(sunKm)
  while (d > Math.PI) d -= 2 * Math.PI
  while (d < -Math.PI) d += 2 * Math.PI
  return d
}

/** jd'den sonraki ilk yeni ay (phase=0) ya da dolunay (phase=π) */
function nextPhase(jd: number, phase: 0 | 1) {
  const target = phase === 0 ? 0 : Math.PI
  const f = (t: number) => {
    let d = elongation(t) - target
    while (d > Math.PI) d -= 2 * Math.PI
    while (d < -Math.PI) d += 2 * Math.PI
    return d
  }
  // Ay Güneş'e göre günde ~12,2° ilerler
  let t = jd + ((-f(jd) + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI) * SYNODIC
  for (let k = 0; k < 6; k++) t -= f(t) / ((2 * Math.PI) / SYNODIC)
  return t
}

/** Bir fonksiyonun [lo, hi] aralığındaki en küçük değeri (altın oran araması) */
function minimize(fn: (t: number) => number, lo: number, hi: number, iters = 40) {
  const g = (Math.sqrt(5) - 1) / 2
  let x1 = hi - g * (hi - lo), x2 = lo + g * (hi - lo)
  let f1 = fn(x1), f2 = fn(x2)
  for (let k = 0; k < iters; k++) {
    if (f1 < f2) { hi = x2; x2 = x1; f2 = f1; x1 = hi - g * (hi - lo); f1 = fn(x1) }
    else { lo = x1; x1 = x2; f1 = f2; x2 = lo + g * (hi - lo); f2 = fn(x2) }
  }
  return (lo + hi) / 2
}

/** fn(t) = 0 olan anı [lo, hi] arasında ikiye bölmeyle bul (işaret değişmeli) */
function root(fn: (t: number) => number, lo: number, hi: number) {
  let flo = fn(lo)
  for (let k = 0; k < 30; k++) {
    const mid = (lo + hi) / 2
    const fm = fn(mid)
    if (Math.sign(fm) === Math.sign(flo)) { lo = mid; flo = fm } else hi = mid
  }
  return (lo + hi) / 2
}

// ---- Ay tutulması ----

/** Ay merkezinin gölge ekseninden uzaklığı ve gölge yarıçapları (radyan) */
function lunarGeometry(jd: number) {
  geo(jd)
  const dS = sunKm.length(), dM = moonKm.length()
  a.copy(sunKm).negate().normalize()
  b.copy(moonKm).normalize()
  const d = Math.acos(Math.min(1, a.dot(b)))
  const piM = Math.asin(R_EARTH / dM), piS = Math.asin(R_EARTH / dS), sS = Math.asin(R_SUN / dS)
  const sM = Math.asin(R_MOON / dM)
  // Danjon kuralı: atmosfer gölgeyi ~%2 büyütür
  const umbra = 1.02 * (piM + piS - sS)
  const penumbra = 1.02 * (piM + piS + sS)
  return { d, sM, umbra, penumbra }
}

/** Ay'ın gölgeye girme oranı: 0 dışarıda, 1 tam gölgede (Ay'ı kırmızıya boyamak için) */
export function lunarShade(jd: number) {
  const g = lunarGeometry(jd)
  const umbral = Math.min(1, Math.max(0, (g.umbra + g.sM - g.d) / (2 * g.sM)))
  const penumbral = Math.min(1, Math.max(0, (g.penumbra + g.sM - g.d) / (2 * g.sM)))
  return { umbral, penumbral }
}

// ---- Güneş tutulması (gözlemciye göre) ----

/** Gözlemciden Güneş ve Ay: açısal uzaklık ve görünen yarıçaplar (radyan) */
function solarTopo(jd: number, lat: number, lon: number) {
  geo(jd)
  const f = horizonFrame(lat, lon, jd)
  const obs = f.up.clone().multiplyScalar(R_EARTH)
  a.copy(sunKm).sub(obs)
  b.copy(moonKm).sub(obs)
  const rS = Math.asin(R_SUN / a.length()), rM = Math.asin(R_MOON / b.length())
  const sep = Math.acos(Math.min(1, a.clone().normalize().dot(b.clone().normalize())))
  return { sep, rS, rM, sunAlt: altAz(a, f).alt, sunAz: altAz(a, f).az }
}

/** İki dairenin kesişim alanının küçük dairenin... değil, Güneş diskine oranı (örtülme) */
function obscuration(sep: number, rS: number, rM: number) {
  if (sep >= rS + rM) return 0
  if (sep <= Math.abs(rM - rS)) return rM >= rS ? 1 : (rM * rM) / (rS * rS)
  const d = sep
  const a1 = rS * rS * Math.acos((d * d + rS * rS - rM * rM) / (2 * d * rS))
  const a2 = rM * rM * Math.acos((d * d + rM * rM - rS * rS) / (2 * d * rM))
  const a3 = 0.5 * Math.sqrt((-d + rS + rM) * (d + rS - rM) * (d - rS + rM) * (d + rS + rM))
  return (a1 + a2 - a3) / (Math.PI * rS * rS)
}

/** O anda gözlemci için Güneş diskinin örtülen oranı (gökyüzünü karartmak için) */
export function solarObscuration(jd: number, lat: number, lon: number) {
  const s = solarTopo(jd, lat, lon)
  return obscuration(s.sep, s.rS, s.rM)
}

// ---- Liste ----

export type EclipseKind = 'total' | 'annular' | 'hybrid' | 'partial' | 'penumbral'

export interface LocalView {
  /** Yerel en büyük an, büyüklük ve (Güneş için) örtülme */
  max: number
  magnitude: number
  obscuration?: number
  /** Başlangıç ve bitiş (Güneş: 1. ve 4. dokunma; Ay: gölgeye giriş/çıkış) */
  start: number
  end: number
  /** En büyük anda cismin yüksekliği ve azimutu */
  alt: number
  az: number
  /** Gözlemciden görünüyor mu (en büyük anda ya da bir kısmında ufkun üstünde) */
  visible: boolean
  /** Yerelde tam ya da halkalı evre görülüyor mu */
  central?: boolean
}

export interface Eclipse {
  body: 'sun' | 'moon'
  kind: EclipseKind
  /** Dünya genelinde en büyük an */
  greatest: number
  /** Ay tutulmasında gölge büyüklüğü; Güneş tutulmasında gamma (gölge ekseninin Dünya merkezine uzaklığı) */
  magnitude: number
  local: LocalView | null
}

function solarEclipseNear(tNew: number, lat: number, lon: number): Eclipse | null {
  // Gölge ekseninin Dünya merkezine en yakın geçtiği an: Güneş–Ay doğrultusuna dik uzaklık
  const gammaAt = (t: number) => {
    geo(t)
    const axis = a.copy(moonKm).sub(sunKm).normalize()
    // Dünya merkezinin eksene dik uzaklığı (Dünya yarıçapı cinsinden)
    const w = b.copy(moonKm).negate()
    const along = w.dot(axis)
    return Math.sqrt(Math.max(0, w.lengthSq() - along * along)) / R_EARTH
  }
  const tg = minimize(gammaAt, tNew - 0.3, tNew + 0.3)
  const gamma = gammaAt(tg)
  if (gamma > 1.57) return null
  geo(tg)
  const dM = moonKm.length(), dS = sunKm.length()
  // Gölge eksenin Dünya'ya değdiği noktadan Ay ve Güneş'in görünen yarıçapları
  const h = R_EARTH * Math.sqrt(Math.max(0, 1 - gamma * gamma))
  const rM = Math.asin(R_MOON / (dM - h)), rS = Math.asin(R_SUN / (dS - h))
  const rM2 = Math.asin(R_MOON / dM), rS2 = Math.asin(R_SUN / dS)
  let kind: EclipseKind = 'partial'
  if (gamma < 0.9972) {
    if (rM > rS && rM2 > rS2) kind = 'total'
    else if (rM < rS && rM2 < rS2) kind = 'annular'
    else kind = rM > rS ? 'hybrid' : 'annular'
  }
  // Yerel görünüm
  const sepAt = (t: number) => solarTopo(t, lat, lon).sep
  const tm = minimize(sepAt, tg - 0.15, tg + 0.15)
  const m = solarTopo(tm, lat, lon)
  let local: LocalView | null = null
  if (m.sep < m.rS + m.rM) {
    const touch = (t: number) => {
      const s = solarTopo(t, lat, lon)
      return s.sep - (s.rS + s.rM)
    }
    const start = root(touch, tm - 0.2, tm)
    const end = root(touch, tm, tm + 0.2)
    const altStart = solarTopo(start, lat, lon).sunAlt
    const altEnd = solarTopo(end, lat, lon).sunAlt
    local = {
      max: tm,
      magnitude: (m.rS + m.rM - m.sep) / (2 * m.rS),
      obscuration: obscuration(m.sep, m.rS, m.rM),
      start, end,
      alt: m.sunAlt, az: m.sunAz,
      visible: m.sunAlt > -0.8 || altStart > -0.8 || altEnd > -0.8,
      central: m.sep < Math.abs(m.rM - m.rS),
    }
  }
  return { body: 'sun', kind, greatest: tg, magnitude: gamma, local }
}

function lunarEclipseNear(tFull: number, lat: number, lon: number): Eclipse | null {
  const dAt = (t: number) => lunarGeometry(t).d
  const tg = minimize(dAt, tFull - 0.3, tFull + 0.3)
  const g = lunarGeometry(tg)
  const umag = (g.umbra + g.sM - g.d) / (2 * g.sM)
  const pmag = (g.penumbra + g.sM - g.d) / (2 * g.sM)
  if (pmag <= 0) return null
  const kind: EclipseKind = umag >= 1 ? 'total' : umag > 0 ? 'partial' : 'penumbral'
  // Gölgeye giriş/çıkış: parçalı ve tam tutulmada tam gölge (umbra), yoksa yarı gölge
  const radius = umag > 0 ? 'umbra' : 'penumbra'
  const touch = (t: number) => {
    const x = lunarGeometry(t)
    return x.d - (x[radius] + x.sM)
  }
  const start = root(touch, tg - 0.25, tg)
  const end = root(touch, tg, tg + 0.25)
  const moonAlt = (t: number) => {
    moonPositionKm('moon', t, moonKm)
    const f = horizonFrame(lat, lon, t)
    return altAz(moonKm.clone().addScaledVector(f.up, -R_EARTH), f)
  }
  const m = moonAlt(tg)
  // Tutulmanın herhangi bir kısmı ufkun üstünde mi (birkaç noktaya bak)
  let visible = false
  for (let k = 0; k <= 8; k++) if (moonAlt(start + ((end - start) * k) / 8).alt > 0) visible = true
  return {
    body: 'moon', kind, greatest: tg, magnitude: umag > 0 ? umag : pmag,
    local: { max: tg, magnitude: umag > 0 ? umag : pmag, start, end, alt: m.alt, az: m.az, visible },
  }
}

const cache = new Map<string, Eclipse[]>()

/** jdFrom'dan itibaren `years` yıl içindeki tutulmalar */
export function findEclipses(jdFrom: number, years: number, lat: number, lon: number) {
  const key = `${Math.floor(jdFrom)}:${years}:${lat}:${lon}`
  const hit = cache.get(key)
  if (hit) return hit
  const out: Eclipse[] = []
  const end = jdFrom + years * 365.25
  for (let t = jdFrom - 1; t < end; ) {
    const tNew = nextPhase(t, 0)
    const tFull = nextPhase(t, 1)
    const first = Math.min(tNew, tFull)
    const e = first === tNew ? solarEclipseNear(tNew, lat, lon) : lunarEclipseNear(tFull, lat, lon)
    if (e && e.greatest >= jdFrom - 0.2 && e.greatest < end) out.push(e)
    t = first + 3
  }
  cache.set(key, out)
  return out
}
