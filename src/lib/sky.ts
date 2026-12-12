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
  eqToScene(cl * ct, cl * st, sl, f.up)
  eqToScene(-sl * ct, -sl * st, cl, f.north)
  eqToScene(-st, ct, 0, f.east)
  return f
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
