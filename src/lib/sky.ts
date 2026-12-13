import { Vector3 } from 'three'
import { BODY_MAP } from '../data/bodies'
import { moonPositionKm } from './moonPosition'
import { AU_KM, DEG, eqToScene, gmst, heliocentric } from './orbit'

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))

/**
 * Gözlemcinin ufuk çerçevesi, sahne (ekliptik) eksenlerinde.
 *   up    : başucu (zenit)
 *   north : ufuktaki kuzey noktası
 *   east  : ufuktaki doğu noktası
 * Yerel yıldız zamanı = GMST + boylam.
 */
export interface HorizonFrame {
  up: Vector3
  north: Vector3
  east: Vector3
}

export function horizonFrame(latDeg: number, lonDeg: number, jd: number, out?: HorizonFrame): HorizonFrame {
  const f = out ?? { up: new Vector3(), north: new Vector3(), east: new Vector3() }
  const lat = latDeg * DEG
  const lst = gmst(jd) + lonDeg * DEG
  const cl = Math.cos(lat), sl = Math.sin(lat), ct = Math.cos(lst), st = Math.sin(lst)
  // Yerel yıldız zamanı tarihin ekinoksuna göredir: ufuk vektörleri J2000 çerçevesine presesyonla taşınır
  const P = precessionMatrix(jd)
  const toJ2000 = (x: number, y: number, z: number, o: Vector3) =>
    eqToScene(P[0] * x + P[3] * y + P[6] * z, P[1] * x + P[4] * y + P[7] * z, P[2] * x + P[5] * y + P[8] * z, o)
  toJ2000(cl * ct, cl * st, sl, f.up)
  toJ2000(-sl * ct, -sl * st, cl, f.north)
  toJ2000(-st, ct, 0, f.east)
  return f
}

let precJd = NaN
const precM = new Float64Array(9)
/**
 * J2000 → tarihin ortalama ekvatoru presesyon matrisi (Lieske 1977; satır sıralı).
 * Birkaç bin yıl için yeterince doğru: 1054'te Yer'in kutbu bugünkünden ~5,5° uzaktaydı.
 */
export function precessionMatrix(jd: number) {
  if (jd === precJd) return precM
  const T = (jd - 2451545) / 36525
  const as = Math.PI / 180 / 3600
  const zeta = (2306.2181 * T + 0.30188 * T * T + 0.017998 * T ** 3) * as
  const z = (2306.2181 * T + 1.09468 * T * T + 0.018203 * T ** 3) * as
  const th = (2004.3109 * T - 0.42665 * T * T - 0.041833 * T ** 3) * as
  const cz = Math.cos(zeta), sz = Math.sin(zeta), cZ = Math.cos(z), sZ = Math.sin(z), ct = Math.cos(th), st = Math.sin(th)
  precM.set([
    cz * ct * cZ - sz * sZ, -sz * ct * cZ - cz * sZ, -st * cZ,
    cz * ct * sZ + sz * cZ, -sz * ct * sZ + cz * cZ, -st * sZ,
    cz * st, -sz * st, ct,
  ])
  precJd = jd
  return precM
}

/** Sahne yönünden yükseklik ve azimut (derece; azimut kuzeyden doğuya doğru) */
export function altAz(dir: Vector3, f: HorizonFrame) {
  const len = dir.length() || 1
  const u = dir.dot(f.up) / len
  const n = dir.dot(f.north) / len
  const e = dir.dot(f.east) / len
  const az = (Math.atan2(e, n) / DEG + 360) % 360
  return { alt: Math.asin(Math.max(-1, Math.min(1, u))) / DEG, az }
}

/** Yükseklik/azimuttan sahne yönü */
export function dirFromAltAz(altDeg: number, azDeg: number, f: HorizonFrame, out = new Vector3()) {
  const a = altDeg * DEG, z = azDeg * DEG
  return out
    .copy(f.north).multiplyScalar(Math.cos(a) * Math.cos(z))
    .addScaledVector(f.east, Math.cos(a) * Math.sin(z))
    .addScaledVector(f.up, Math.sin(a))
}

/** Azimutu pusula yönü adına çevirir (8 yön) */
export function compass(az: number, lang: 'tr' | 'en') {
  const tr = ['K', 'KD', 'D', 'GD', 'G', 'GB', 'B', 'KB']
  const en = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
  return (lang === 'tr' ? tr : en)[Math.round(az / 45) % 8]
}

// ---- Gök cisimlerinin yönleri ----

const earthAU = new Vector3()

/** Gezegenin Dünya merkezli yönü (birim vektör) */
export function planetDirection(id: string, jd: number, out: Vector3) {
  heliocentric(BODY_MAP.earth.elements!, jd, earthAU)
  if (id === 'sun') return out.copy(earthAU).negate().normalize()
  heliocentric(BODY_MAP[id].elements!, jd, out)
  return out.sub(earthAU).normalize()
}

/** Ay'ın gözlemciye göre yönü (yerel paralaks dahil: Ay'da ~1°) */
export function moonDirection(jd: number, f: HorizonFrame, out: Vector3) {
  moonPositionKm('moon', jd, out)
  return out.addScaledVector(f.up, -6371).normalize()
}

/** Panel için: cismin şu anki yüksekliği ve azimutu */
export function bodyAltAz(id: string, jd: number, f: HorizonFrame) {
  const v = new Vector3()
  if (id === 'moon') moonDirection(jd, f, v)
  else planetDirection(id, jd, v)
  return altAz(v, f)
}

/** Ay'ın aydınlanma oranı (0–1) ve evre açısı (0 yeni ay, 180 dolunay) */
export function moonPhase(jd: number) {
  const m = new Vector3()
  const s = new Vector3()
  moonPositionKm('moon', jd, m)
  planetDirection('sun', jd, s)
  heliocentric(BODY_MAP.earth.elements!, jd, earthAU)
  const sunKm = s.clone().multiplyScalar(earthAU.length() * AU_KM)
  // Ay'dan Güneş'e ve Ay'dan Dünya'ya yönler arasındaki açı → aydınlanan kesir
  const toSun = sunKm.sub(m).normalize()
  const toEarth = m.clone().negate().normalize()
  const phaseAngle = Math.acos(clamp(toSun.dot(toEarth), -1, 1))
  const illum = (1 + Math.cos(phaseAngle)) / 2
  // Büyüyen mi küçülen mi: Ay ile Güneş arasındaki ekliptik boylam farkı (sahne: x, −z)
  const lon = (v: Vector3) => Math.atan2(-v.z, v.x)
  const d = (((lon(m) - lon(s)) * 180) / Math.PI + 360) % 360
  return { illum, waxing: d < 180, age: (d / 360) * 29.53 }
}

// ---- Başka dünyalardan gökyüzü ----

export type SkyWorld = 'earth' | 'moon' | 'mars' | 'titan'

/**
 * IAU dönme elemanları: kutup (RA, Dec; J2000 ekvatoru) ve ana meridyen açısı W = W0 + Wd·d (d = JD − 2451545).
 * Ay için librasyon terimleri ihmal edildi (birkaç derecelik salınım).
 */
export const ROTATION: Record<string, { ra: number; dec: number; W0: number; Wd: number; radiusKm: number }> = {
  moon: { ra: 269.9949, dec: 66.5392, W0: 38.3213, Wd: 13.17635815, radiusKm: 1737.4 },
  mars: { ra: 317.68143, dec: 52.8865, W0: 176.63, Wd: 350.89198226, radiusKm: 3389.5 },
  titan: { ra: 39.4827, dec: 83.4279, W0: 186.5855, Wd: 22.5769768, radiusKm: 2574.7 },
  saturn: { ra: 40.589, dec: 83.537, W0: 38.9, Wd: 810.7939024, radiusKm: 58232 },
  phobos: { ra: 317.68, dec: 52.9, W0: 35.06, Wd: 1128.8445850, radiusKm: 11.1 },
  deimos: { ra: 316.65, dec: 53.52, W0: 79.41, Wd: 285.1618970, radiusKm: 6.2 },
}

/** Cismin kutbu ve ana meridyeninin (0° boylam, ekvatorda) sahne yönleri */
export function bodyAxes(id: string, jd: number, pole: Vector3, prime: Vector3) {
  if (id === 'earth') {
    const g = gmst(jd)
    eqToScene(0, 0, 1, pole)
    eqToScene(Math.cos(g), Math.sin(g), 0, prime)
    return
  }
  const r = ROTATION[id]
  const a = r.ra * DEG, d = r.dec * DEG
  const W = (r.W0 + r.Wd * (jd - 2451545)) * DEG
  // Düğüm: ekvatorun J2000 ekvatorunu kestiği nokta (RA α0 + 90°); E2 = kutup × düğüm
  const ca = Math.cos(a), sa = Math.sin(a), cd = Math.cos(d), sd = Math.sin(d)
  const px = cd * ca, py = cd * sa, pz = sd
  const nx = -sa, ny = ca, nz = 0
  const ex = py * nz - pz * ny, ey = pz * nx - px * nz, ez = px * ny - py * nx
  const cw = Math.cos(W), sw = Math.sin(W)
  eqToScene(px, py, pz, pole)
  eqToScene(cw * nx + sw * ex, cw * ny + sw * ey, cw * nz + sw * ez, prime)
}

const axP = new Vector3()
const axM = new Vector3()

/** Herhangi bir dünyada (Dünya, Ay, Mars, Titan) gözlemcinin ufuk çerçevesi */
export function worldFrame(world: SkyWorld, latDeg: number, lonDeg: number, jd: number, out?: HorizonFrame): HorizonFrame {
  if (world === 'earth') return horizonFrame(latDeg, lonDeg, jd, out)
  const f = out ?? { up: new Vector3(), north: new Vector3(), east: new Vector3() }
  bodyAxes(world, jd, axP, axM)
  // Ana meridyenden doğuya λ kadar dön (kutup çevresinde), sonra enlem kadar kutba doğru eğ
  const l = lonDeg * DEG, b = latDeg * DEG
  const eq = axM.clone().multiplyScalar(Math.cos(l)).addScaledVector(axP.clone().cross(axM), Math.sin(l))
  f.up.copy(eq).multiplyScalar(Math.cos(b)).addScaledVector(axP, Math.sin(b)).normalize()
  f.north.copy(axP).addScaledVector(f.up, -axP.dot(f.up))
  if (f.north.lengthSq() < 1e-10) f.north.copy(axM) // tam kutupta: ana meridyen "kuzey" sayılır
  f.north.normalize()
  f.east.copy(f.north).cross(f.up).normalize()
  return f
}

const PARENT: Record<string, string> = {
  moon: 'earth', phobos: 'mars', deimos: 'mars', titan: 'saturn',
  io: 'jupiter', europa: 'jupiter', ganymede: 'jupiter', callisto: 'jupiter',
}
const centerTmp = new Vector3()

/** Cismin Güneş merkezli konumu (AU, sahne eksenleri): Güneş, gezegenler ve uydular */
export function helioAU(id: string, jd: number, out = new Vector3()): Vector3 {
  if (id === 'sun') return out.set(0, 0, 0)
  const parent = PARENT[id]
  if (parent) {
    moonPositionKm(id, jd, centerTmp)
    helioAU(parent, jd, out)
    return out.addScaledVector(centerTmp, 1 / AU_KM)
  }
  return heliocentric(BODY_MAP[id].elements!, jd, out)
}

/** Gözlemcinin Güneş merkezli konumu (AU): dünyanın merkezi + yüzeydeki yer */
export function observerAU(world: SkyWorld, f: HorizonFrame, jd: number, out = new Vector3()) {
  helioAU(world, jd, out)
  const r = world === 'earth' ? 6371 : ROTATION[world].radiusKm
  return out.addScaledVector(f.up, r / AU_KM)
}

/** Gözlemciden cisme yön (birim) ve uzaklık (km) */
export function worldDirection(id: string, jd: number, obsAU: Vector3, out: Vector3) {
  helioAU(id, jd, out).sub(obsAU)
  const km = out.length() * AU_KM
  out.normalize()
  return km
}

/** Dünyaya göre gökte görülen cisimler: Güneş, gezegenler (kendi gezegeni hariç), yakın uydular */
export function worldSkyBodies(world: SkyWorld): string[] {
  const planets = BODIES_PLANETS.filter((id) => id !== world && !(world === 'titan' && id === 'saturn'))
  if (world === 'earth') return ['sun', 'moon', ...planets]
  if (world === 'moon') return ['sun', 'earth', ...planets.filter((p) => p !== 'earth')]
  if (world === 'mars') return ['sun', 'phobos', 'deimos', 'earth', 'moon', ...planets.filter((p) => p !== 'earth')]
  return ['sun', 'saturn', 'earth', ...planets.filter((p) => p !== 'earth')]
}
const BODIES_PLANETS = ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune']

/** Bir dünyanın güneş günü (saat): Güneş'in iki ardışık en yüksek noktası arası */
export const SOLAR_DAY_H: Record<SkyWorld, number> = { earth: 24, moon: 708.73, mars: 24.6597, titan: 382.69 }
