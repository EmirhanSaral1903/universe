import type { Body } from '../data/bodies'
import { visualDistance, visualRadius } from './orbit'

// Görsel ölçek ↔ gerçek ölçek arasında yumuşak geçiş.
// view.s: 0 = görsel (sıkıştırılmış) ölçek, 1 = gerçek ölçek. Her karede ScaleDriver tarafından güncellenir.
export const view = { s: 0, version: 0 }

/** Gerçek ölçekte 1 AU kaç sahne birimi */
export const REAL_AU = 100
// orbit.ts ile döngüsel içe aktarma olduğundan sabit burada yerel tanımlı (modül yüklenme sırası)
const KM = REAL_AU / 149_597_870.7

const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** Güneş'e uzaklığı (AU) sahne birimine çevirir */
export const sceneDistance = (au: number) => mix(visualDistance(au), au * REAL_AU, view.s)

/** Cismin o anki ölçekteki yarıçapı (sahne birimi) */
export function effectiveRadius(body: Body) {
  return mix(visualRadius(body), body.radiusKm * KM, view.s)
}

/** Uydu konumu (km) → sahne birimi katsayısı; görsel ölçekte gezegene göre sıkıştırılmış */
export function moonScaleFactor(visualFactor: number) {
  return mix(visualFactor, KM, view.s)
}

/** Ölçek geçişi animasyonu: ~1,6 sn, yumuşak başlangıç/bitiş */
let progress = 0
export function stepScale(target: 0 | 1, dt: number) {
  const before = view.s
  progress += (target === 1 ? 1 : -1) * dt / 1.6
  progress = Math.max(0, Math.min(1, progress))
  // Yumuşak başlangıç ve bitiş (smoothstep)
  const t = progress * progress * (3 - 2 * progress)
  view.s = t
  if (view.s !== before) view.version++
  return view.s !== before
}
