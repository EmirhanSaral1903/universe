// Fiziksel veriler: NASA Planetary Fact Sheet.
import { MOONS } from './moons'

// Kutup yönleri: IAU WGCCRE 2015 (Archinal ve ark. 2018), J2000 değerleri.
// Yörünge elemanları: JPL "Approximate Positions of the Planets" (Standish), 1800–2050 tablosu.

export type Lang = 'tr' | 'en'
export type L = Record<Lang, string>

export interface OrbitalElements {
  // J2000 değerleri ve yüzyıl başına değişim oranları
  a: number; e: number; I: number; L: number; peri: number; node: number
  da: number; de: number; dI: number; dL: number; dperi: number; dnode: number
}

export interface Body {
  id: string
  kind: 'star' | 'planet' | 'moon'
  name: L
  type: L
  color: string
  radiusKm: number
  elements?: OrbitalElements
  parent?: string
  /** Uydular için yörünge bilgisi (konumlar src/lib/moonPosition.ts ile hesaplanır) */
  moonOrbit?: {
    semiMajorKm: number
    periodDays: number
    retrograde?: boolean
  }
  /** Kuzey dönme kutbu (IAU, ICRF): [sağ açıklık, dik açıklık] derece */
  pole?: [number, number]
  /** Düzensiz cisimler için eksen ölçekleri (Phobos, Deimos) */
  shape?: [number, number, number]
  tiltDeg: number
  rotationHours: number
  tidallyLocked?: boolean
  stats: {
    massKg: number
    gravity: number
    distanceKm: number
    orbitalPeriodDays?: number
    meanTempC: number
    moons?: number
  }
  atmosphere?: { color: string; intensity: number }
  ring?: 'saturn' | 'uranus'
  clouds?: boolean
  description: L
  facts: Record<Lang, string[]>
}

const el = (
  a: number, e: number, I: number, L: number, peri: number, node: number,
  da: number, de: number, dI: number, dL: number, dperi: number, dnode: number,
): OrbitalElements => ({ a, e, I, L, peri, node, da, de, dI, dL, dperi, dnode })

const BASE: Body[] = [
  {
    id: 'sun',
    pole: [286.13, 63.87],
    kind: 'star',
    name: { tr: 'Güneş', en: 'Sun' },
    type: { tr: 'G2V sarı cüce yıldız', en: 'G2V yellow dwarf star' },
    color: '#ffb347',
    radiusKm: 696340,
    tiltDeg: 7.25,
    rotationHours: 609.12,
    stats: { massKg: 1.989e30, gravity: 274, distanceKm: 0, meanTempC: 5500 },
    description: {
      tr: 'Güneş, Güneş Sistemi’nin merkezindeki G tipi bir ana kol yıldızıdır. Yaklaşık 4,6 milyar yaşındadır ve çekirdeğinde hidrojeni helyuma dönüştürerek enerji üretir.',
      en: 'The Sun is the G-type main-sequence star at the centre of the Solar System. It is about 4.6 billion years old and produces energy by fusing hydrogen into helium in its core.',
    },
    facts: {
      tr: [
        'Güneş Sistemi’nin toplam kütlesinin yaklaşık %99,86’sını oluşturur.',
        'Işığının Dünya’ya ulaşması yaklaşık 8 dakika 20 saniye sürer.',
        'Çekirdek sıcaklığı yaklaşık 15 milyon °C’dir.',
      ],
      en: [
        'It contains about 99.86% of the total mass of the Solar System.',
        'Its light takes about 8 minutes 20 seconds to reach Earth.',
        'Its core temperature is about 15 million °C.',
      ],
    },
  },
  {
    id: 'mercury',
    pole: [281.01, 61.42],
    kind: 'planet',
    name: { tr: 'Merkür', en: 'Mercury' },
    type: { tr: 'Karasal gezegen', en: 'Terrestrial planet' },
    color: '#a8a29e',
    radiusKm: 2439.7,
    elements: el(0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593,
      0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081),
    tiltDeg: 0.034,
    rotationHours: 1407.6,
    stats: { massKg: 3.30e23, gravity: 3.7, distanceKm: 57.9e6, orbitalPeriodDays: 88.0, meanTempC: 167, moons: 0 },
    description: {
      tr: 'Güneş’e en yakın ve en küçük gezegendir. Atmosferi neredeyse yoktur; bu yüzden gündüz 430 °C’ye çıkan sıcaklık gece −180 °C’ye düşer.',
      en: 'The smallest planet and the closest to the Sun. It has almost no atmosphere, so temperatures swing from 430 °C by day to −180 °C at night.',
    },
    facts: {
      tr: [
        'Bir Merkür yılı yalnızca 88 Dünya günüdür.',
        'Gündoğumundan gündoğumuna bir gün 176 Dünya günü sürer — yılından uzundur.',
        'Kutuplarındaki hep gölgede kalan kraterlerde su buzu bulunduğu düşünülüyor.',
      ],
      en: [
        'A year on Mercury lasts only 88 Earth days.',
        'One solar day (sunrise to sunrise) lasts 176 Earth days — longer than its year.',
        'Permanently shadowed craters at its poles are thought to hold water ice.',
      ],
    },
  },
  {
    id: 'venus',
    pole: [272.76, 67.16],
    kind: 'planet',
    name: { tr: 'Venüs', en: 'Venus' },
    type: { tr: 'Karasal gezegen', en: 'Terrestrial planet' },
    color: '#e8c27a',
    radiusKm: 6051.8,
    elements: el(0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255,
      0.0000039, -0.00004107, -0.0007889, 58517.81538729, 0.00268329, -0.27769418),
    tiltDeg: 177.4,
    rotationHours: -5832.5,
    stats: { massKg: 4.87e24, gravity: 8.9, distanceKm: 108.2e6, orbitalPeriodDays: 224.7, meanTempC: 464, moons: 0 },
    atmosphere: { color: '#ffd9a0', intensity: 1.1 },
    description: {
      tr: 'Boyut ve kütle olarak Dünya’ya en çok benzeyen gezegendir; ancak yoğun karbondioksit atmosferi güçlü bir sera etkisi yaratır. Yüzeyi Güneş Sistemi’nin en sıcak yeridir.',
      en: 'The planet most similar to Earth in size and mass, but its thick carbon-dioxide atmosphere creates a runaway greenhouse effect. Its surface is the hottest place in the Solar System.',
    },
    facts: {
      tr: [
        'Kendi ekseni etrafında ters yönde döner; orada Güneş batıdan doğar.',
        'Bir günü (243 Dünya günü) bir yılından (225 Dünya günü) uzundur.',
        'Yüzey basıncı Dünya’nınkinin yaklaşık 92 katıdır.',
      ],
      en: [
        'It spins backwards (retrograde), so the Sun rises in the west.',
        'Its day (243 Earth days) is longer than its year (225 Earth days).',
        'Surface pressure is about 92 times that of Earth.',
      ],
    },
  },
  {
    id: 'earth',
    pole: [0, 90],
    kind: 'planet',
    name: { tr: 'Dünya', en: 'Earth' },
    type: { tr: 'Karasal gezegen', en: 'Terrestrial planet' },
    color: '#4f9dff',
    radiusKm: 6371,
    elements: el(1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0,
      0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0),
    tiltDeg: 23.44,
    rotationHours: 23.93,
    clouds: true,
    stats: { massKg: 5.97e24, gravity: 9.8, distanceKm: 149.6e6, orbitalPeriodDays: 365.25, meanTempC: 15, moons: 1 },
    atmosphere: { color: '#6cb6ff', intensity: 1.3 },
    description: {
      tr: 'Yüzeyinde sıvı su ve yaşam bulunduğu bilinen tek gezegendir. Yüzeyinin yaklaşık %71’i okyanuslarla kaplıdır.',
      en: 'The only planet known to have liquid surface water and life. About 71% of its surface is covered by oceans.',
    },
    facts: {
      tr: [
        'Güneş Sistemi’nin en yoğun gezegenidir.',
        'Atmosferi yaklaşık %78 azot ve %21 oksijenden oluşur.',
        'Manyetik alanı, yüzeyi zararlı Güneş rüzgârından korur.',
      ],
      en: [
        'It is the densest planet in the Solar System.',
        'Its atmosphere is about 78% nitrogen and 21% oxygen.',
        'Its magnetic field shields the surface from the harmful solar wind.',
      ],
    },
  },
  {
    id: 'mars',
    pole: [317.68, 52.89],
    kind: 'planet',
    name: { tr: 'Mars', en: 'Mars' },
    type: { tr: 'Karasal gezegen', en: 'Terrestrial planet' },
    color: '#e0603a',
    radiusKm: 3389.5,
    elements: el(1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891,
      0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343),
    tiltDeg: 25.19,
    rotationHours: 24.62,
    stats: { massKg: 6.42e23, gravity: 3.7, distanceKm: 228.0e6, orbitalPeriodDays: 687.0, meanTempC: -65, moons: 2 },
    atmosphere: { color: '#ff9b6b', intensity: 0.5 },
    description: {
      tr: 'Yüzeyindeki demir oksit nedeniyle “Kızıl Gezegen” olarak bilinir. İnce bir atmosferi, kutup buzulları ve geçmişte sıvı suyun aktığını gösteren vadileri vardır.',
      en: 'Known as the “Red Planet” because of iron oxide on its surface. It has a thin atmosphere, polar ice caps and valleys carved by water that flowed long ago.',
    },
    facts: {
      tr: [
        'Güneş Sistemi’nin en yüksek yanardağı Olympus Mons buradadır; yaklaşık 22 km yüksekliğindedir.',
        'Phobos ve Deimos adında iki küçük uydusu vardır.',
        'Bir Mars günü (sol) 24 saat 37 dakika sürer.',
      ],
      en: [
        'Olympus Mons, the tallest volcano in the Solar System (about 22 km high), is here.',
        'It has two small moons, Phobos and Deimos.',
        'A Martian day (sol) lasts 24 hours 37 minutes.',
      ],
    },
  },
  {
    id: 'jupiter',
    pole: [268.06, 64.5],
    kind: 'planet',
    name: { tr: 'Jüpiter', en: 'Jupiter' },
    type: { tr: 'Gaz devi', en: 'Gas giant' },
    color: '#d9a066',
    radiusKm: 69911,
    elements: el(5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909,
      -0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106),
    tiltDeg: 3.13,
    rotationHours: 9.93,
    stats: { massKg: 1.898e27, gravity: 23.1, distanceKm: 778.5e6, orbitalPeriodDays: 4331, meanTempC: -110, moons: 95 },
    atmosphere: { color: '#ffd8a8', intensity: 0.6 },
    description: {
      tr: 'Güneş Sistemi’nin en büyük gezegenidir; kütlesi diğer tüm gezegenlerin toplamının iki katından fazladır. Çoğunlukla hidrojen ve helyumdan oluşan bir gaz devidir.',
      en: 'The largest planet in the Solar System, more than twice as massive as all the other planets combined. It is a gas giant made mostly of hydrogen and helium.',
    },
    facts: {
      tr: [
        'Büyük Kırmızı Leke, Dünya’dan büyük ve yüzyıllardır süren bir fırtınadır.',
        'En hızlı dönen gezegendir: bir günü yaklaşık 10 saattir.',
        'Uydusu Ganymede, Merkür gezegeninden bile büyüktür.',
      ],
      en: [
        'The Great Red Spot is a storm larger than Earth that has raged for centuries.',
        'It spins faster than any other planet: a day lasts about 10 hours.',
        'Its moon Ganymede is larger than the planet Mercury.',
      ],
    },
  },
  {
    id: 'saturn',
    pole: [40.59, 83.54],
    kind: 'planet',
    name: { tr: 'Satürn', en: 'Saturn' },
    type: { tr: 'Gaz devi', en: 'Gas giant' },
    color: '#e8d08f',
    radiusKm: 58232,
    elements: el(9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448,
      -0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794),
    tiltDeg: 26.73,
    rotationHours: 10.66,
    ring: 'saturn',
    stats: { massKg: 5.68e26, gravity: 9.0, distanceKm: 1432.0e6, orbitalPeriodDays: 10747, meanTempC: -140, moons: 274 },
    atmosphere: { color: '#ffe7b0', intensity: 0.5 },
    description: {
      tr: 'Buz ve kaya parçalarından oluşan görkemli halkalarıyla tanınan bir gaz devidir. Ortalama yoğunluğu sudan düşüktür.',
      en: 'A gas giant famous for its spectacular rings of ice and rock. Its average density is lower than that of water.',
    },
    facts: {
      tr: [
        'Ana halkaları yaklaşık 280.000 km genişliğe yayılır, ama kalınlıkları çoğu yerde 1 km’nin altındadır.',
        'En büyük uydusu Titan’ın yoğun bir atmosferi ve metan gölleri vardır.',
        'Kuzey kutbunda altıgen biçimli dev bir bulut deseni bulunur.',
      ],
      en: [
        'Its main rings span about 280,000 km, yet are mostly less than 1 km thick.',
        'Its largest moon, Titan, has a thick atmosphere and lakes of methane.',
        'A giant hexagon-shaped cloud pattern sits over its north pole.',
      ],
    },
  },
  {
    id: 'uranus',
    pole: [257.31, -15.18],
    kind: 'planet',
    name: { tr: 'Uranüs', en: 'Uranus' },
    type: { tr: 'Buz devi', en: 'Ice giant' },
    color: '#9fe3ec',
    radiusKm: 25362,
    elements: el(19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.9542763, 74.01692503,
      -0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589),
    tiltDeg: 97.77,
    rotationHours: -17.24,
    ring: 'uranus',
    stats: { massKg: 8.68e25, gravity: 8.7, distanceKm: 2867.0e6, orbitalPeriodDays: 30589, meanTempC: -195, moons: 28 },
    atmosphere: { color: '#b8f3ff', intensity: 0.8 },
    description: {
      tr: 'Ekseni yaklaşık 98° eğik olduğu için Güneş’in etrafında adeta yan yatmış hâlde döner. Atmosferindeki metan ona açık mavi-yeşil rengini verir.',
      en: 'Its axis is tilted about 98°, so it orbits the Sun practically on its side. Methane in its atmosphere gives it a pale blue-green colour.',
    },
    facts: {
      tr: [
        'Gözlenmiş en soğuk gezegen atmosferine sahiptir: yaklaşık −224 °C.',
        '1781’de William Herschel tarafından teleskopla keşfedilen ilk gezegendir.',
        'Her kutbu yaklaşık 42 yıl süren bir gündüz ve 42 yıl süren bir gece yaşar.',
      ],
      en: [
        'It has the coldest planetary atmosphere ever measured: about −224 °C.',
        'It was the first planet discovered with a telescope, by William Herschel in 1781.',
        'Each pole gets about 42 years of daylight followed by 42 years of darkness.',
      ],
    },
  },
  {
    id: 'neptune',
    pole: [299.36, 43.46],
    kind: 'planet',
    name: { tr: 'Neptün', en: 'Neptune' },
    type: { tr: 'Buz devi', en: 'Ice giant' },
    color: '#4b70dd',
    radiusKm: 24622,
    elements: el(30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574,
      0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.01262724),
    tiltDeg: 28.32,
    rotationHours: 16.11,
    stats: { massKg: 1.02e26, gravity: 11.0, distanceKm: 4515.0e6, orbitalPeriodDays: 59800, meanTempC: -200, moons: 16 },
    atmosphere: { color: '#7ea6ff', intensity: 0.9 },
    description: {
      tr: 'Güneş’e en uzak gezegendir. Koyu mavi bir buz devidir ve Güneş Sistemi’nin en güçlü rüzgârlarına sahiptir.',
      en: 'The most distant planet from the Sun. It is a deep-blue ice giant with the strongest winds in the Solar System.',
    },
    facts: {
      tr: [
        'Rüzgârları saatte 2.000 km’yi aşabilir.',
        'Gözlemden önce matematiksel hesaplarla öngörüldü ve 1846’da keşfedildi.',
        'En büyük uydusu Triton, gezegenin dönüşüne ters yönde yörüngede dolanır.',
      ],
      en: [
        'Its winds can exceed 2,000 km/h.',
        'It was predicted mathematically before being observed, and found in 1846.',
        'Its largest moon, Triton, orbits in the opposite direction to the planet’s spin.',
      ],
    },
  },
]

/** Gezegenler ve her birinin hemen ardından uyduları */
export const BODIES: Body[] = BASE.flatMap((b) => [b, ...MOONS.filter((m) => m.parent === b.id)])

export const BODY_MAP = Object.fromEntries(BODIES.map((b) => [b.id, b])) as Record<string, Body>
