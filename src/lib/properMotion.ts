import { eqToScene } from './orbit'
import type { Catalog } from '../data/stars'
import { Vector3 } from 'three'

// Yıldızların öz hareketi: her yıldız uzayda kendi hızıyla düz bir çizgide ilerler.
// Uzaklığı bilinenlerde 3B hareket (öz hareket + dikine hız) — yön ve parlaklık birlikte değişir;
// bilinmeyenlerde yalnızca gökteki açısal kayma. Yerin presesyonu (eksen salınımı) bilerek dahil edilmedi:
// takımyıldızların biçim değişimi J2000 göğünde, sabit bir çerçevede görülür.

const MAS = Math.PI / 180 / 3600 / 1000
const KMS_TO_PC_YR = 1.0227122e-6

export interface Drift {
  years: number
  /** Sahne eksenlerinde birim yönler (katalog sırasıyla) */
  dir: Float32Array
  /** Görünür parlaklıklar */
  mag: Float32Array
}

const v = new Vector3()

/** Kataloğu `years` yıl ileri (eksi: geri) taşır */
export function driftCatalog(cat: Catalog, years: number): Drift {
  const n = cat.stars.length
  const dir = new Float32Array(n * 3)
  const mag = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const st = cat.stars[i]
    mag[i] = st.mag
    if (!years || st.sun || (!st.pmra && !st.pmdec && !st.rv)) {
      dir[i * 3] = cat.dir[i * 3]
      dir[i * 3 + 1] = cat.dir[i * 3 + 1]
      dir[i * 3 + 2] = cat.dir[i * 3 + 2]
      continue
    }
    const a = (st.ra * Math.PI) / 180, d = (st.dec * Math.PI) / 180
    const ca = Math.cos(a), sa = Math.sin(a), cd = Math.cos(d), sd = Math.sin(d)
    const ma = (st.pmra ?? 0) * MAS, md = (st.pmdec ?? 0) * MAS
    // Ekvator çerçevesinde: r̂, doğu (ê) ve kuzey (n̂) birim vektörleri
    let x: number, y: number, z: number
    if (st.distPc > 0) {
      const D = st.distPc
      const vr = (st.rv ?? 0) * KMS_TO_PC_YR
      x = D * cd * ca + years * (vr * cd * ca + D * ma * -sa + D * md * -sd * ca)
      y = D * cd * sa + years * (vr * cd * sa + D * ma * ca + D * md * -sd * sa)
      z = D * sd + years * (vr * sd + D * md * cd)
      const r = Math.hypot(x, y, z)
      mag[i] = st.mag + 5 * Math.log10(Math.max(r, 1e-4) / D)
    } else {
      x = cd * ca + years * (ma * -sa + md * -sd * ca)
      y = cd * sa + years * (ma * ca + md * -sd * sa)
      z = sd + years * md * cd
    }
    eqToScene(x, y, z, v).normalize()
    dir[i * 3] = v.x
    dir[i * 3 + 1] = v.y
    dir[i * 3 + 2] = v.z
  }
  return { years, dir, mag }
}

/**
 * Takımyıldız çizgilerinin köşelerini kataloktaki en yakın parlak yıldıza bağlar (0,3° içinde),
 * böylece çizgiler yıldızlarla birlikte kayar. Eşleşmeyen köşe −1.
 */
export function lineStarIndex(cat: Catalog): Int32Array[][] {
  const bright: number[] = []
  for (let i = 1; i < cat.stars.length; i++) if (cat.stars[i].mag < 6.6) bright.push(i)
  const tol = Math.cos((0.3 * Math.PI) / 180)
  const p = new Vector3()
  const find = (ra: number, dec: number) => {
    const a = (ra * Math.PI) / 180, d = (dec * Math.PI) / 180
    eqToScene(Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d), p)
    let best = -1, bestDot = tol, bestMag = 99
    for (const i of bright) {
      const dot = p.x * cat.dir[i * 3] + p.y * cat.dir[i * 3 + 1] + p.z * cat.dir[i * 3 + 2]
      // En yakın; neredeyse aynı yakınlıkta olanlardan parlak olanı
      if (dot > bestDot + 1e-7 || (dot > tol && Math.abs(dot - bestDot) < 1e-7 && cat.stars[i].mag < bestMag)) {
        best = i
        bestDot = dot
        bestMag = cat.stars[i].mag
      }
    }
    return best
  }
  return cat.lines.map(([, polys]) => polys.map((poly) => Int32Array.from(poly, ([ra, dec]) => find(ra, dec))))
}
