import type { L } from './bodies'
import type { SkyWorld } from '../lib/sky'

const s = (tr: string, en: string): L => ({ tr, en })

export interface WorldPlace {
  id: string
  name: L
  /** Gezegen merkezli enlem ve doğu boylamı (derece) */
  lat: number
  lon: number
}

export interface WorldInfo {
  id: SkyWorld
  name: L
  icon: string
  note: L
  places: WorldPlace[]
}

/** Gökyüzü görünümünde gözlemcinin durabileceği dünyalar ve hazır yerleri (Dünya'nınkiler places.ts'te) */
export const WORLDS: WorldInfo[] = [
  { id: 'earth', name: s('Dünya', 'Earth'), icon: '🌍', note: s('', ''), places: [] },
  {
    id: 'moon',
    name: s('Ay', 'Moon'),
    icon: '🌕',
    note: s(
      'Hava yok: gökyüzü gündüz de kapkara, yıldızlar hiç titremez. Dünya yakın yüzde gökte hep aynı yerde durur, evreleri değişir; uzak yüzden hiç görünmez. Bir gün ~29,5 Dünya günü.',
      'No air: the sky is black even by day and stars never twinkle. From the near side Earth hangs in the same spot and goes through phases; from the far side it never rises. A day lasts ~29.5 Earth days.',
    ),
    places: [
      { id: 'apollo11', name: s('Apollo 11 – Huzur Denizi', 'Apollo 11 – Sea of Tranquility'), lat: 0.674, lon: 23.473 },
      { id: 'apollo17', name: s('Apollo 17 – Taurus-Littrow', 'Apollo 17 – Taurus-Littrow'), lat: 20.19, lon: 30.77 },
      { id: 'change4', name: s("Chang'e 4 – uzak yüz", "Chang'e 4 – far side"), lat: -45.44, lon: 177.6 },
      { id: 'shackleton', name: s('Güney kutbu – Shackleton', 'South pole – Shackleton'), lat: -89.6, lon: 130 },
    ],
  },
  {
    id: 'mars',
    name: s('Mars', 'Mars'),
    icon: '🔴',
    note: s(
      'İnce, tozlu hava gündüzü sarı-kahve boyar; gün batımı ise mavidir (ince toz mavi ışığı Güneş yönüne saçar). Güneş Dünya’dakinin üçte ikisi kadar görünür; Phobos günde iki kez batıdan doğar. Bir sol 24 sa 40 dk.',
      'Thin, dusty air turns the day sky butterscotch while sunsets are blue (fine dust scatters blue light toward the Sun). The Sun looks two-thirds its Earth size; Phobos rises in the west twice a day. A sol lasts 24 h 40 min.',
    ),
    places: [
      { id: 'jezero', name: s('Jezero – Perseverance', 'Jezero – Perseverance'), lat: 18.44, lon: 77.45 },
      { id: 'gale', name: s('Gale – Curiosity', 'Gale – Curiosity'), lat: -4.59, lon: 137.44 },
      { id: 'utopia', name: s('Utopia – Zhurong', 'Utopia – Zhurong'), lat: 25.07, lon: 109.93 },
      { id: 'olympus', name: s('Olympus Dağı', 'Olympus Mons'), lat: 18.65, lon: 226.2 },
      { id: 'hellas', name: s('Hellas Havzası', 'Hellas Basin'), lat: -42.4, lon: 70.5 },
    ],
  },
  {
    id: 'titan',
    name: s('Titan', 'Titan'),
    icon: '🟠',
    note: s(
      'Kalın turuncu pus yıldızları tümüyle gizler; öğle vakti bile Dünya’daki alacakaranlık kadar loştur. Satürn hep aynı yerde durur ama pustan görünmez — burada soluk bir hayalet olarak çizildi. Titan Satürn’e hep aynı yüzünü döner: Huygens’in indiği yarıkürede Satürn hiç doğmaz, Kraken ya da Ligeia denizinden bakın. Bir gün ~16 Dünya günü.',
      'Thick orange haze hides every star; even noon is only as bright as twilight on Earth. Saturn hangs fixed in the sky but cannot be seen through the haze — drawn here as a faint ghost. Titan always shows Saturn the same face: from the Huygens hemisphere Saturn never rises — try Kraken or Ligeia Mare. A day lasts ~16 Earth days.',
    ),
    places: [
      { id: 'huygens', name: s('Huygens iniş yeri', 'Huygens landing site'), lat: -10.57, lon: 167.66 },
      { id: 'selk', name: s('Selk – Dragonfly hedefi', 'Selk – Dragonfly target'), lat: 7, lon: 161 },
      { id: 'kraken', name: s('Kraken Denizi', 'Kraken Mare'), lat: 68, lon: 50 },
      { id: 'ligeia', name: s('Ligeia Denizi', 'Ligeia Mare'), lat: 79, lon: 112 },
    ],
  },
]

export const WORLD_MAP = Object.fromEntries(WORLDS.map((w) => [w.id, w])) as Record<SkyWorld, WorldInfo>
