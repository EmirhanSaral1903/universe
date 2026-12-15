import { Vector3 } from 'three'
import type { L } from '../data/bodies'
import { BODY_MAP } from '../data/bodies'
import { MESSIER } from '../data/messier'
import { starName, type Catalog } from '../data/stars'
import { poleToScene } from './orbit'
import { altAz, observerAU, worldDirection, worldSkyBodies, type HorizonFrame, type SkyWorld } from './sky'

// "Gökte bul" oyunu: ufkun üstündeki bir yıldızı, gezegeni ya da Messier nesnesini bakışı (ya da telefonu)
// ona çevirerek bulmaca. Hedef görüşün ortasındaki halkada kısa bir süre tutulunca bulunmuş sayılır.

export interface GameTarget {
  kind: 'star' | 'planet' | 'dso'
  /** Yıldızda katalog indeksi, diğerlerinde kimlik */
  id: string
  name: L
  /** Yıldız ve derin uzay nesneleri için sabit yön (sahne, birim); gezegenlerde her karede hesaplanır */
  dir: Vector3 | null
  /** Zorluk puanı çarpanı: sönük/küçük olan daha değerli */
  weight: number
}

export const ROUND = 8

/** Ufkun en az 12° üstündeki adaylardan karışık bir tur seçer */
export function pickTargets(cat: Catalog | null, world: SkyWorld, f: HorizonFrame, jd: number, nightish: boolean): GameTarget[] {
  const out: GameTarget[] = []
  const high = (v: Vector3) => altAz(v, f).alt > 12
  const obs = observerAU(world, f, jd)
  for (const id of worldSkyBodies(world)) {
    if (id === 'sun') continue
    const v = new Vector3()
    worldDirection(id, jd, obs, v)
    const b = BODY_MAP[id]
    if (b && high(v)) out.push({ kind: 'planet', id, name: b.name, dir: null, weight: 1 })
  }
  // Gündüz yalnızca gezegenler ve en parlak yıldızlar anlamlı
  if (cat) {
    for (let i = 1; i < cat.stars.length; i++) {
      const st = cat.stars[i]
      if (!st.proper || st.mag > (nightish ? 2.3 : 0.5)) continue
      const v = new Vector3(cat.dir[i * 3], cat.dir[i * 3 + 1], cat.dir[i * 3 + 2])
      if (high(v)) out.push({ kind: 'star', id: String(i), name: { tr: starName(st, 'tr'), en: starName(st, 'en') }, dir: v, weight: 1 + Math.max(0, st.mag) * 0.3 })
    }
  }
  if (nightish) {
    for (const o of MESSIER) {
      if ((o.mag ?? 99) > 6.5) continue
      const v = poleToScene(o.ra, o.dec)
      if (high(v)) out.push({ kind: 'dso', id: o.id, name: o.name.tr ? o.name : { tr: `M${o.m}`, en: `M${o.m}` }, dir: v, weight: 1.6 })
    }
  }
  // Karıştır, aynı türden çok fazla üst üste gelmesin diye türleri serpiştir
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out.slice(0, ROUND)
}

/** Sahnedeki izleyicinin her karede doldurduğu anlık durum (React dışı, karede bir yazılır) */
export const gameNow = {
  /** Bakış merkezi ile hedef arası açı (derece) */
  sep: 180,
  /** Hedefin ekrandaki yeri (piksel, kapsayıcıya göre) ya da ekran dışındaysa null */
  screen: null as { x: number; y: number } | null,
  /** Ekran dışındaysa yön oku açısı (radyan; 0 sağ, saat yönünün tersine) */
  arrow: 0,
  /** Hedef halkada tutuluyor: 0–1 dolum */
  hold: 0,
  /** Hedefin yüksekliği ve azimutu (ipucu için) */
  alt: 0,
  az: 0,
}

/** Bulunma süresinden puan: hızlı bulmak ve zor hedefler daha değerli */
export const pointsFor = (seconds: number, weight: number) => Math.round(Math.max(10, 100 - seconds * 3) * weight)
