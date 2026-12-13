import type { L } from '../data/bodies'

// Bortle karanlık gökyüzü ölçeği (J. Bortle, Sky & Telescope, 2001).
// Çıplak gözle görülebilen en sönük yıldız (NELM) her sınıf için yaklaşık değerdir.

export interface BortleClass {
  n: number
  nelm: number
  name: L
  note: L
}

const s = (tr: string, en: string): L => ({ tr, en })

export const BORTLE: BortleClass[] = [
  { n: 1, nelm: 7.6, name: s('Kusursuz karanlık', 'Excellent dark site'), note: s('Samanyolu gölge düşürecek kadar parlak; zodyak ışığı ve gegenschein görünür', 'The Milky Way casts shadows; zodiacal light and gegenschein are visible') },
  { n: 2, nelm: 7.1, name: s('Tipik karanlık alan', 'Typical dark site'), note: s('Samanyolu’nda ayrıntılar seçilir; ufukta ışık kubbesi yok', 'Detail in the Milky Way; no light domes on the horizon') },
  { n: 3, nelm: 6.6, name: s('Kırsal', 'Rural sky'), note: s('Ufukta uzak şehirlerin hafif ışığı; Samanyolu hâlâ belirgin', 'Faint light domes on the horizon; the Milky Way still striking') },
  { n: 4, nelm: 6.1, name: s('Kırsal–banliyö geçişi', 'Rural/suburban transition'), note: s('Samanyolu görünür ama ayrıntısız; ufuk yönünde soluklaşır', 'The Milky Way is visible but lacks detail and fades toward the horizon') },
  { n: 5, nelm: 5.6, name: s('Banliyö', 'Suburban sky'), note: s('Samanyolu yalnızca tepede, çok soluk', 'The Milky Way is only faintly seen overhead') },
  { n: 6, nelm: 5.1, name: s('Aydınlık banliyö', 'Bright suburban sky'), note: s('Samanyolu görünmez; gökyüzü grimsi', 'The Milky Way is invisible; the sky looks greyish') },
  { n: 7, nelm: 4.6, name: s('Banliyö–şehir geçişi', 'Suburban/urban transition'), note: s('Gökyüzü turuncu-gri; yalnızca parlak takımyıldızlar seçilir', 'Orange-grey sky; only bright constellations stand out') },
  { n: 8, nelm: 4.1, name: s('Şehir', 'City sky'), note: s('Birçok takımyıldızın tanınması zor', 'Many constellations are hard to recognise') },
  { n: 9, nelm: 4.0, name: s('Şehir merkezi', 'Inner-city sky'), note: s('Ay, gezegenler ve en parlak birkaç yıldız', 'The Moon, planets and a few of the brightest stars') },
]

export const bortleClass = (n: number) => BORTLE[Math.max(1, Math.min(9, Math.round(n))) - 1]
