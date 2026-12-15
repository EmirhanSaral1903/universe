import { Vector3 } from 'three'
import { BODY_MAP } from '../data/bodies'
import { AU_KM, eclToScene, heliocentric, solveKepler } from './orbit'

// Hohmann transferi: Dünya'nın yörüngesinden hedef gezegenin yörüngesine en az yakıtla giden
// yarım elips. Fırlatma anı uygulamanın efemerisinden çözülür: araç elipsin karşı ucuna vardığında
// gezegen de orada olmalı. Yörüngeler aynı düzlemde ve o anki uzaklıklarında dairesel varsayılır.

const MU_SUN = 1.32712440018e11 // km³/s²
const MU_EARTH = 398600.4418
const R_EARTH = 6371
const PARK = 200 // km: alçak Dünya yörüngesi

/** Hedefler: kütle çekim parametresi (km³/s²), yarıçap (km), yakalama yörüngesi yüksekliği (km) */
export const TARGETS: Record<string, { mu: number; r: number; park: number }> = {
  venus: { mu: 324858.6, r: 6051.8, park: 300 },
  mars: { mu: 42828.37, r: 3389.5, park: 300 },
  jupiter: { mu: 126686534, r: 71492, park: 0 },
  saturn: { mu: 37931187, r: 60268, park: 0 },
}

/** Güneş merkezli ekliptik boylam (radyan) */
const lon = (v: Vector3) => Math.atan2(-v.z, v.x)
const wrap = (x: number) => Math.atan2(Math.sin(x), Math.cos(x))

const vE = new Vector3(), vT = new Vector3()

export interface Transfer {
  target: string
  launch: number
  arrive: number
  /** Gün */
  days: number
  /** AU */
  r1: number
  r2: number
  a: number
  e: number
  /** Fırlatma yönü (ekliptik boylam, radyan) */
  theta0: number
  inward: boolean
  /** Varışta hedefin ekliptik dışındaki yüksekliği (AU): yay buna doğru yumuşakça eğilir */
  zArr: number
  /** Fırlatma anında hedefin Dünya'nın önündeki açısı (°) */
  phase: number
  /** km/s: güneş merkezli ayrılış/varış farkları, alçak Dünya yörüngesinden ayrılış, hedefte yörüngeye giriş */
  dv1: number
  dv2: number
  vInfDep: number
  vInfArr: number
  dvLeo: number
  dvCapture: number | null
}

function transferTime(r1: number, r2: number) {
  const a = (r1 + r2) / 2
  return 0.5 * Math.pow(a, 1.5) * 365.25636
}

/** jd'de fırlatılırsa varışta hedefin elipsin ucundan sapması (radyan) */
function mismatch(target: string, jd: number) {
  const elT = BODY_MAP[target].elements!
  heliocentric(BODY_MAP.earth.elements!, jd, vE)
  const r1 = vE.length()
  let r2 = heliocentric(elT, jd, vT).length()
  let T = transferTime(r1, r2)
  // Varış uzaklığı ↔ yolculuk süresi: birkaç adımda yakınsar
  for (let k = 0; k < 8; k++) {
    r2 = heliocentric(elT, jd + T, vT).length()
    const T2 = transferTime(r1, r2)
    if (Math.abs(T2 - T) < 1e-4) break
    T = T2
  }
  r2 = heliocentric(elT, jd + T, vT).length()
  return { d: wrap(lon(vT) - lon(vE) - Math.PI), T, r1, r2 }
}

/** jdFrom'dan sonraki ilk fırlatma penceresi */
export function nextTransfer(target: string, jdFrom: number): Transfer | null {
  const elT = BODY_MAP[target]?.elements
  if (!elT || !TARGETS[target]) return null
  const step = 2
  let prev = mismatch(target, jdFrom).d
  for (let jd = jdFrom + step; jd < jdFrom + 900; jd += step) {
    const cur = mismatch(target, jd).d
    // Sıfırdan geçiş (±π sarmasını atla)
    if (Math.sign(cur) !== Math.sign(prev) && Math.abs(cur - prev) < 1) {
      let lo = jd - step, hi = jd
      for (let k = 0; k < 40; k++) {
        const mid = (lo + hi) / 2
        if (Math.sign(mismatch(target, mid).d) === Math.sign(prev)) lo = mid
        else hi = mid
      }
      return build(target, (lo + hi) / 2)
    }
    prev = cur
  }
  return null
}

function build(target: string, launch: number): Transfer {
  const { T, r1, r2 } = mismatch(target, launch)
  heliocentric(BODY_MAP.earth.elements!, launch, vE)
  const theta0 = lon(vE)
  heliocentric(BODY_MAP[target].elements!, launch, vT)
  const zArr = heliocentric(BODY_MAP[target].elements!, launch + T, new Vector3()).y
  const phase = (((lon(vT) - theta0) * 180) / Math.PI + 540) % 360 - 180
  const a = (r1 + r2) / 2
  const e = Math.abs(r2 - r1) / (r1 + r2)
  const inward = r2 < r1
  // Hızlar km/s
  const R1 = r1 * AU_KM, R2 = r2 * AU_KM, A = a * AU_KM
  const vc1 = Math.sqrt(MU_SUN / R1), vc2 = Math.sqrt(MU_SUN / R2)
  const vt1 = Math.sqrt(MU_SUN * (2 / R1 - 1 / A)), vt2 = Math.sqrt(MU_SUN * (2 / R2 - 1 / A))
  const dv1 = Math.abs(vt1 - vc1), dv2 = Math.abs(vc2 - vt2)
  // Alçak Dünya yörüngesinden kaçış: hiperbolik fazla hız dv1 olmalı
  const rp = R_EARTH + PARK
  const dvLeo = Math.sqrt(dv1 * dv1 + (2 * MU_EARTH) / rp) - Math.sqrt(MU_EARTH / rp)
  const t = TARGETS[target]
  const dvCapture = t.park > 0 ? Math.sqrt(dv2 * dv2 + (2 * t.mu) / (t.r + t.park)) - Math.sqrt(t.mu / (t.r + t.park)) : null
  return { target, launch, arrive: launch + T, days: T, r1, r2, a, e, theta0, inward, zArr, phase, dv1, dv2, vInfDep: dv1, vInfArr: dv2, dvLeo, dvCapture }
}

/** Transfer elipsinde t anındaki konum (AU, sahne eksenleri); 0 ≤ u ≤ 1 yolculuk oranı */
export function transferPoint(tr: Transfer, u: number, out = new Vector3()) {
  const M = Math.PI * Math.min(1, Math.max(0, u))
  // Dışa giderken günberiden (E = 0), içe giderken günöteden (E = π) başlanır
  const E = solveKepler(tr.inward ? Math.PI + M : M, tr.e)
  const x = tr.a * (Math.cos(E) - tr.e)
  const y = tr.a * Math.sqrt(1 - tr.e * tr.e) * Math.sin(E)
  const peri = tr.inward ? tr.theta0 + Math.PI : tr.theta0
  const nu = Math.atan2(y, x)
  const r = Math.hypot(x, y)
  // Varışta hedef ekliptiğin biraz dışında: yay ona doğru eğilir, düzlemdeki yarıçap da o kadar kısalır
  const w = (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, u)))) / 2
  const rr = r * (1 + w * (Math.sqrt(Math.max(0, tr.r2 * tr.r2 - tr.zArr * tr.zArr)) / tr.r2 - 1))
  return eclToScene(rr * Math.cos(peri + nu), rr * Math.sin(peri + nu), tr.zArr * w, out)
}

/** Sinodik dönem (gün): aynı pencerenin tekrar gelmesi */
export function synodicDays(target: string) {
  const a = BODY_MAP[target].elements!.a
  const P = Math.pow(a, 1.5) * 365.25636
  return 1 / Math.abs(1 / 365.25636 - 1 / P)
}
