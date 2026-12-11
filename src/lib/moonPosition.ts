import { Vector3 } from 'three'
import ephemeris from '../data/moonEphemeris.json'
import { DEG, eclToScene, keplerPoint, solveKepler } from './orbit'

// Uyduların gezegen merkezli gerçek konumları (sahne eksenlerinde, km).
//
// • Ay: P. Schlyter'in "How to compute planetary positions" yöntemi — ortalama elemanlar +
//   en büyük 12 boylam, 5 enlem ve 2 uzaklık pertürbasyon terimi (evection, variation, yıllık denklem...).
//   Doğruluk ~1–2 yay dakikası; her tarih için geçerli.
// • Diğer uydular: JPL Horizons'tan alınan yıllık epok elemanları (2000–2050) + uydurulmuş ortalama hareket
//   (scripts/fetch-moon-ephemeris.mjs). En yakın epoktan Kepler yörüngesiyle ilerletilir.

// [t0 (JD TDB), a (km), e, i, node, peri, M0] — açılar derece
type Epoch = [number, number, number, number, number, number, number]
const MOONS = ephemeris.moons as unknown as Record<string, { n: number; epochs: Epoch[] }>

/** Verilen tarihe en yakın epok (epoklar yıllık ve sıralı) */
function nearestEpoch(id: string, jdTT: number): Epoch {
  const list = MOONS[id].epochs
  const first = list[0][0]
  const step = (list[list.length - 1][0] - first) / (list.length - 1)
  const k = Math.round((jdTT - first) / step)
  return list[Math.max(0, Math.min(list.length - 1, k))]
}

const TT_MINUS_UTC = 69.184 / 86400 // gün; simülasyon saati UTC tabanlı
const EARTH_RADIUS_KM = 6378.14

export function hasEphemeris(id: string) {
  return id === 'moon' || id in MOONS
}

/** Uydunun ortalama yörünge yarı büyük ekseni (km) — görsel ölçekleme için */
export function ephemerisSemiMajorKm(id: string) {
  return id === 'moon' ? 60.2666 * EARTH_RADIUS_KM : MOONS[id].epochs[0][1]
}

const rev = (x: number) => x - Math.floor(x / 360) * 360

/** Ay'ın ortalama elemanları (Schlyter), d = JD − 2451543.5 */
function lunarMeanElements(d: number) {
  return {
    N: rev(125.1228 - 0.0529538083 * d),
    i: 5.1454,
    w: rev(318.0634 + 0.1643573223 * d),
    a: 60.2666, // Dünya yarıçapı
    e: 0.0549,
    M: rev(115.3654 + 13.0649929509 * d),
  }
}

function earthMoon(jd: number, out: Vector3) {
  const d = jd + TT_MINUS_UTC - 2451543.5
  const { N, i, w, a, e, M } = lunarMeanElements(d)
  const E = solveKepler(M * DEG, e)
  const xv = a * (Math.cos(E) - e)
  const yv = a * Math.sqrt(1 - e * e) * Math.sin(E)
  const v = Math.atan2(yv, xv) / DEG
  let r = Math.hypot(xv, yv)

  const vw = (v + w) * DEG, Nr = N * DEG, ir = i * DEG
  const xh = r * (Math.cos(Nr) * Math.cos(vw) - Math.sin(Nr) * Math.sin(vw) * Math.cos(ir))
  const yh = r * (Math.sin(Nr) * Math.cos(vw) + Math.cos(Nr) * Math.sin(vw) * Math.cos(ir))
  const zh = r * Math.sin(vw) * Math.sin(ir)
  let lon = Math.atan2(yh, xh) / DEG
  let lat = Math.atan2(zh, Math.hypot(xh, yh)) / DEG

  // Pertürbasyonlar
  const Ms = rev(356.047 + 0.9856002585 * d)
  const ws = rev(282.9404 + 4.70935e-5 * d)
  const Ls = Ms + ws
  const Lm = M + w + N
  const D = Lm - Ls
  const F = Lm - N
  const s = (x: number) => Math.sin(x * DEG)
  const c = (x: number) => Math.cos(x * DEG)
  lon +=
    -1.274 * s(M - 2 * D) + // evection
    0.658 * s(2 * D) + // variation
    -0.186 * s(Ms) + // yıllık denklem
    -0.059 * s(2 * M - 2 * D) +
    -0.057 * s(M - 2 * D + Ms) +
    0.053 * s(M + 2 * D) +
    0.046 * s(2 * D - Ms) +
    0.041 * s(M - Ms) +
    -0.035 * s(D) + // paralaktik eşitsizlik
    -0.031 * s(M + Ms) +
    -0.015 * s(2 * F - 2 * D) +
    0.011 * s(M - 4 * D)
  lat +=
    -0.173 * s(F - 2 * D) +
    -0.055 * s(M - F - 2 * D) +
    -0.046 * s(M + F - 2 * D) +
    0.033 * s(F + 2 * D) +
    0.017 * s(2 * M + F)
  r += -0.58 * c(M - 2 * D) - 0.46 * c(2 * D)

  // Tarihin ekinoksundan J2000 ekinoksuna (presesyon)
  lon -= 1.396971 * (d / 36525)

  const rkm = r * EARTH_RADIUS_KM
  const cl = Math.cos(lat * DEG)
  return eclToScene(rkm * cl * Math.cos(lon * DEG), rkm * cl * Math.sin(lon * DEG), rkm * Math.sin(lat * DEG), out)
}

/** Uydunun gezegene göre konumu (km, sahne eksenlerinde). */
export function moonPositionKm(id: string, jd: number, out = new Vector3()) {
  if (id === 'moon') return earthMoon(jd, out)
  const jdTT = jd + TT_MINUS_UTC
  const [t0, a, e, i, node, peri, M0] = nearestEpoch(id, jdTT)
  const M = (M0 + MOONS[id].n * (jdTT - t0)) * DEG
  const E = solveKepler(Math.atan2(Math.sin(M), Math.cos(M)), e)
  return keplerPoint(a, e, i * DEG, node * DEG, peri * DEG, E, out)
}

/** Yörünge çizgisi için noktalar (km, sahne eksenlerinde). */
export function moonOrbitPathKm(id: string, jd: number, segments = 180) {
  const pts: Vector3[] = []
  if (id === 'moon') {
    const { N, i, w, a, e } = lunarMeanElements(jd - 2451543.5)
    const k = EARTH_RADIUS_KM
    for (let s = 0; s <= segments; s++) {
      const E = (s / segments) * Math.PI * 2
      // Ortalama yörünge (tarihin ekinoksu; çizgi için presesyon önemsiz)
      pts.push(keplerPoint(a * k, e, i * DEG, N * DEG, w * DEG, E, new Vector3()))
    }
    return pts
  }
  const [, a, e, i, node, peri] = nearestEpoch(id, jd)
  for (let s = 0; s <= segments; s++) {
    pts.push(keplerPoint(a, e, i * DEG, node * DEG, peri * DEG, (s / segments) * Math.PI * 2, new Vector3()))
  }
  return pts
}
