import { Vector3 } from 'three'
import type { Body, OrbitalElements } from '../data/bodies'
import { sceneDistance } from './scale'

export const DEG = Math.PI / 180
export const AU_KM = 149_597_870.7
const J2000 = 2451545.0

export const dateToJD = (d: Date) => d.getTime() / 86400000 + 2440587.5
export const jdToDate = (jd: number) => new Date((jd - 2440587.5) * 86400000)

function elementsAt(el: OrbitalElements, jd: number) {
  const T = (jd - J2000) / 36525
  return {
    a: el.a + el.da * T,
    e: el.e + el.de * T,
    I: (el.I + el.dI * T) * DEG,
    L: (el.L + el.dL * T) * DEG,
    peri: (el.peri + el.dperi * T) * DEG,
    node: (el.node + el.dnode * T) * DEG,
  }
}

export function solveKepler(M: number, e: number) {
  let E = M + e * Math.sin(M)
  for (let i = 0; i < 8; i++) {
    const dE = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E))
    E -= dE
    if (Math.abs(dE) < 1e-10) break
  }
  return E
}

/** Ekliptik koordinatları (AU) three.js uzayına çevirir: ekliptik düzlem = XZ, kuzey = +Y */
export function eclToScene(x: number, y: number, z: number, out: Vector3) {
  return out.set(x, z, -y)
}

function positionFromE(k: ReturnType<typeof elementsAt>, E: number, out: Vector3) {
  return keplerPoint(k.a, k.e, k.I, k.node, k.peri - k.node, E, out)
}

/** Eksantrik anomaliden ekliptik konum (sahne eksenlerinde). Açılar radyan: I eğiklik, node düğüm boylamı, w periapsis argümanı. */
export function keplerPoint(a: number, e: number, I: number, node: number, w: number, E: number, out: Vector3) {
  return orbitalToScene(a * (Math.cos(E) - e), a * Math.sqrt(1 - e * e) * Math.sin(E), I, node, w, out)
}

/** Yörünge düzlemindeki konumu (x: periapsis yönü) ekliptik sahne eksenlerine döndürür */
export function orbitalToScene(xp: number, yp: number, I: number, node: number, w: number, out: Vector3) {
  const cw = Math.cos(w), sw = Math.sin(w)
  const cO = Math.cos(node), sO = Math.sin(node)
  const cI = Math.cos(I), sI = Math.sin(I)
  const x = (cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp
  const y = (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp
  const z = sw * sI * xp + cw * sI * yp
  return eclToScene(x, y, z, out)
}

/** Güneş merkezli konum, AU cinsinden (sahne eksenlerinde) */
export function heliocentric(el: OrbitalElements, jd: number, out = new Vector3()) {
  const k = elementsAt(el, jd)
  let M = (k.L - k.peri) % (2 * Math.PI)
  if (M > Math.PI) M -= 2 * Math.PI
  if (M < -Math.PI) M += 2 * Math.PI
  return positionFromE(k, solveKepler(M, k.e), out)
}

export function orbitPathAU(el: OrbitalElements, jd: number, segments = 360) {
  const k = elementsAt(el, jd)
  const pts: Vector3[] = []
  for (let i = 0; i <= segments; i++) {
    pts.push(positionFromE(k, (i / segments) * Math.PI * 2, new Vector3()))
  }
  return pts
}

// ---- Görsel ölçek ----
// Gerçek ölçekte gezegenler görünmez; mesafeler ve yarıçaplar sıkıştırılır.
export const visualDistance = (au: number) => 40 * Math.pow(au, 0.6)

/** AU cinsinden konumu o anki ölçekte (görsel/gerçek) sahne konumuna çevirir */
export function toVisual(vAU: Vector3, out = new Vector3()) {
  const r = vAU.length()
  return out.copy(vAU).multiplyScalar(r > 0 ? sceneDistance(r) / r : 0)
}

export function visualRadius(body: Body) {
  if (body.kind === 'star') return 6
  const r = Math.pow(body.radiusKm / 6371, 0.55)
  // Çok küçük uydular (Phobos, Deimos) görünür kalsın
  return body.kind === 'moon' ? Math.max(r, 0.07) : r
}

/**
 * Uydunun gezegene görsel uzaklığı: gerçek a/R oranı logaritmik sıkıştırılır,
 * böylece sıralama korunur ama dış uydular ekrandan taşmaz.
 */
export function moonVisualDistance(moon: Body, parent: Body) {
  const ratio = moon.moonOrbit!.semiMajorKm / parent.radiusKm
  return visualRadius(parent) * (1.4 + 1.25 * Math.log(ratio))
}

/** J2000 ekliptik eğikliği */
export const OBLIQUITY = 23.4392911 * DEG

/** Ekvatoral (ICRF/TEME) dik koordinatları sahne eksenlerine çevirir (birim korunur) */
export function eqToScene(xe: number, ye: number, ze: number, out = new Vector3()) {
  const c = Math.cos(OBLIQUITY), s = Math.sin(OBLIQUITY)
  return eclToScene(xe, c * ye + s * ze, -s * ye + c * ze, out)
}

/** Greenwich ortalama yıldız zamanı (radyan); UT yerine JD kullanılır (fark < 1 dk) */
export function gmst(jd: number) {
  const d = jd - J2000
  const deg = 280.46061837 + 360.98564736629 * d
  return (((deg % 360) + 360) % 360) * DEG
}

/** Ekvatoral (ICRF) RA/Dec kutup yönünü sahne eksenlerine çevirir. */
export function poleToScene(raDeg: number, decDeg: number, out = new Vector3()) {
  const ra = raDeg * DEG, dec = decDeg * DEG
  const xe = Math.cos(dec) * Math.cos(ra), ye = Math.cos(dec) * Math.sin(ra), ze = Math.sin(dec)
  const c = Math.cos(OBLIQUITY), s = Math.sin(OBLIQUITY)
  return eclToScene(xe, c * ye + s * ze, -s * ye + c * ze, out).normalize()
}
