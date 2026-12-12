import type { Mode } from '../store'
import type { L } from './bodies'

/**
 * Rehberli turlar: her adım bir görünüme geçer, bir şey seçer (kamera uçuşunu mevcut görünümler yapar)
 * ve kısa bir açıklama gösterir.
 */
export type TourTarget =
  | { mode: 'solar'; body?: string; home?: boolean }
  | { mode: 'stars'; hip?: number; host?: string; planet?: string; sun?: boolean; home?: boolean }
  | { mode: 'galaxy'; object?: string; home?: boolean }
  | { mode: 'cosmos'; object?: string; home?: boolean }

export interface TourStep {
  target: TourTarget
  title: L
  text: L
  /** Saniye; uzun uçuşlarda daha uzun */
  seconds?: number
}

export interface Tour {
  id: string
  name: L
  summary: L
  steps: TourStep[]
}

const s = (tr: string, en: string): L => ({ tr, en })

export const TOURS: Tour[] = [
  {
    id: 'edge',
    name: s('Dünya’dan evrenin sınırına', 'From Earth to the edge of the universe'),
    summary: s('12 adımda, evimizden gözlemlenebilir evrenin sınırına uzanan bir yolculuk.', 'A journey in 12 steps from our home to the edge of the observable universe.'),
    steps: [
      { target: { mode: 'solar', body: 'earth' }, title: s('Ev', 'Home'), text: s('Her şey burada başlıyor: 12.742 km çapında, kayalık bir gezegen.', 'It all starts here: a rocky planet 12,742 km across.') },
      { target: { mode: 'solar', body: 'moon' }, title: s('Ay', 'The Moon'), text: s('Işık, Ay’a 1,3 saniyede ulaşır. İnsanların ayak bastığı en uzak yer.', 'Light reaches the Moon in 1.3 seconds. It is the farthest place people have walked.') },
      { target: { mode: 'solar', home: true }, title: s('Güneş Sistemi', 'The Solar System'), text: s('Sekiz gezegen, Güneş’in çevresinde. Işık Neptün’e 4 saatte varır.', 'Eight planets around the Sun. Light takes 4 hours to reach Neptune.'), seconds: 9 },
      { target: { mode: 'solar', body: 'voyager1' }, title: s('Voyager 1', 'Voyager 1'), text: s('1977’de fırlatılan bu araç, insan yapımı en uzak nesne: sinyali bize bir günde ulaşıyor.', 'Launched in 1977, it is the most distant human-made object: its signal takes a day to reach us.'), seconds: 9 },
      { target: { mode: 'stars', hip: 70890 }, title: s('En yakın yıldız', 'The nearest star'), text: s('Proxima Centauri 4,2 ışık yılı uzakta. Voyager’ın hızıyla oraya varmak 70.000 yıl sürerdi.', 'Proxima Centauri is 4.2 light-years away. At Voyager’s speed the trip would take 70,000 years.'), seconds: 10 },
      { target: { mode: 'stars', host: 'TRAPPIST-1', planet: 'TRAPPIST-1 e' }, title: s('Başka dünyalar', 'Other worlds'), text: s('40 ışık yılı ötede, yedi Dünya boyutunda gezegen. TRAPPIST-1 e, yaşanabilir bölgede.', 'Forty light-years away: seven Earth-sized planets. TRAPPIST-1 e lies in the habitable zone.'), seconds: 10 },
      { target: { mode: 'galaxy', object: 'sun' }, title: s('Galaksideki yerimiz', 'Our place in the Galaxy'), text: s('Güneş, Samanyolu’nun Orion Kolu’nda, merkeze 26.700 ışık yılı uzakta.', 'The Sun sits in the Orion Spur of the Milky Way, 26,700 light-years from the center.'), seconds: 10 },
      { target: { mode: 'galaxy', object: 'milkyway' }, title: s('Samanyolu', 'The Milky Way'), text: s('100–400 milyar yıldızlı çubuklu sarmal galaksimiz. Güneş, merkezin çevresindeki bir turunu 230 milyon yılda tamamlar.', 'Our barred spiral galaxy of 100–400 billion stars. The Sun takes 230 million years to circle its center once.'), seconds: 10 },
      { target: { mode: 'galaxy', object: 'andromeda' }, title: s('Andromeda', 'Andromeda'), text: s('2,5 milyon ışık yılı ötedeki en yakın büyük komşumuz. Milyarlarca yıl sonra Samanyolu ile birleşecek.', 'Our nearest large neighbor, 2.5 million light-years away. Billions of years from now it will merge with the Milky Way.'), seconds: 10 },
      { target: { mode: 'cosmos', object: 'virgo' }, title: s('Başak Kümesi', 'The Virgo Cluster'), text: s('Her nokta bir galaksi. 54 milyon ışık yılı ötedeki bu küme, çevresindeki tüm grupları kendine çekiyor.', 'Every dot is a galaxy. This cluster, 54 million light-years away, pulls in all the groups around it.'), seconds: 11 },
      { target: { mode: 'cosmos', object: 'laniakea' }, title: s('Laniakea', 'Laniakea'), text: s('100.000 galaksilik üstkümemiz. Samanyolu onun kenarına yakın bir yerde.', 'Our home supercluster of 100,000 galaxies. The Milky Way lies near its edge.'), seconds: 11 },
      { target: { mode: 'cosmos', object: 'observable' }, title: s('Gözlemlenebilir evren', 'The observable universe'), text: s('46,5 milyar ışık yılı yarıçapında, ~2 trilyon galaksi. Sınırdaki ışık, Büyük Patlama’dan 380.000 yıl sonra yola çıktı.', 'A radius of 46.5 billion light-years and ~2 trillion galaxies. The light at the edge set out 380,000 years after the Big Bang.'), seconds: 14 },
    ],
  },
  {
    id: 'planets',
    name: s('Gezegenler turu', 'Tour of the planets'),
    summary: s('Güneş’ten Neptün’e, sekiz gezegenin her birine kısa bir ziyaret.', 'A short visit to each of the eight planets, from the Sun to Neptune.'),
    steps: [
      { target: { mode: 'solar', body: 'sun' }, title: s('Güneş', 'The Sun'), text: s('Güneş Sistemi’nin kütlesinin %99,86’sı burada.', 'It holds 99.86% of the Solar System’s mass.') },
      { target: { mode: 'solar', body: 'mercury' }, title: s('Merkür', 'Mercury'), text: s('En küçük ve en hızlı gezegen: bir yılı 88 gün.', 'The smallest and fastest planet: a year lasts 88 days.') },
      { target: { mode: 'solar', body: 'venus' }, title: s('Venüs', 'Venus'), text: s('Kalın CO₂ atmosferi yüzeyi 465 °C’ye ısıtıyor: en sıcak gezegen.', 'Its thick CO₂ atmosphere heats the surface to 465 °C — the hottest planet.') },
      { target: { mode: 'solar', body: 'earth' }, title: s('Dünya', 'Earth'), text: s('Yüzeyinde sıvı su ve bildiğimiz tek yaşam.', 'Liquid water on its surface, and the only life we know of.') },
      { target: { mode: 'solar', body: 'mars' }, title: s('Mars', 'Mars'), text: s('Güneş Sistemi’nin en yüksek yanardağı Olympus Mons burada.', 'Home to Olympus Mons, the tallest volcano in the Solar System.') },
      { target: { mode: 'solar', body: 'jupiter' }, title: s('Jüpiter', 'Jupiter'), text: s('Diğer tüm gezegenlerin toplamından iki kat ağır. Büyük Kırmızı Leke, Dünya’dan büyük bir fırtına.', 'Twice as massive as all the other planets combined. The Great Red Spot is a storm larger than Earth.') },
      { target: { mode: 'solar', body: 'saturn' }, title: s('Satürn', 'Saturn'), text: s('Halkaları 280.000 km genişliğinde ama çoğu yerde yalnızca 10 m kalınlığında.', 'Its rings are 280,000 km wide but mostly only about 10 m thick.') },
      { target: { mode: 'solar', body: 'uranus' }, title: s('Uranüs', 'Uranus'), text: s('Yan yatmış bir dev: ekseni 98° eğik.', 'A giant tipped on its side: its axis is tilted 98°.') },
      { target: { mode: 'solar', body: 'neptune' }, title: s('Neptün', 'Neptune'), text: s('Güneş Sistemi’nin en güçlü rüzgârları: saatte 2.000 km.', 'The strongest winds in the Solar System: 2,000 km/h.') },
    ],
  },
  {
    id: 'worlds',
    name: s('Başka dünyalar', 'Other worlds'),
    summary: s('Ötegezegen keşfinin en ünlü sistemleri.', 'The most famous systems in the hunt for exoplanets.'),
    steps: [
      { target: { mode: 'stars', host: 'PSR B1257+12' }, title: s('İlk ötegezegenler (1992)', 'The first exoplanets (1992)'), text: s('İlk ötegezegenler, ölü bir yıldızın, bir atarcanın çevresinde bulundu.', 'The first exoplanets were found circling a dead star — a pulsar.'), seconds: 10 },
      { target: { mode: 'stars', hip: 113357, planet: '51 Peg b' }, title: s('51 Pegasi b (1995)', '51 Pegasi b (1995)'), text: s('Güneş benzeri bir yıldızın çevresinde bulunan ilk gezegen: 4 günde bir dolanan “sıcak Jüpiter”. Keşif 2019 Nobel Fizik Ödülü’nü getirdi.', 'The first planet found around a Sun-like star: a “hot Jupiter” orbiting every 4 days. The discovery won the 2019 Nobel Prize in Physics.'), seconds: 11 },
      { target: { mode: 'stars', host: 'HD 209458', planet: 'HD 209458 b' }, title: s('Osiris (HD 209458 b)', 'Osiris (HD 209458 b)'), text: s('Yıldızının önünden geçerken görülen ilk gezegen; atmosferi ölçülen de ilk.', 'The first planet seen passing in front of its star, and the first whose atmosphere was measured.'), seconds: 10 },
      { target: { mode: 'stars', host: 'HR 8799' }, title: s('HR 8799', 'HR 8799'), text: s('Doğrudan fotoğraflanabilen dört dev gezegen: yıldızlarını onlarca yılda dolanıyorlar.', 'Four giant planets imaged directly, circling their star over decades.'), seconds: 10 },
      { target: { mode: 'stars', host: 'Kepler-452', planet: 'Kepler-452 b' }, title: s('Kepler-452 b', 'Kepler-452 b'), text: s('Güneş benzeri bir yıldızın yaşanabilir bölgesinde, yılı 385 gün süren bir süper Dünya.', 'A super-Earth in the habitable zone of a Sun-like star, with a 385-day year.'), seconds: 10 },
      { target: { mode: 'stars', host: 'TRAPPIST-1', planet: 'TRAPPIST-1 e' }, title: s('TRAPPIST-1', 'TRAPPIST-1'), text: s('Yedi Dünya boyutunda gezegen, Merkür’ün yörüngesinden küçük bir alana sığmış.', 'Seven Earth-sized planets packed into a space smaller than Mercury’s orbit.'), seconds: 11 },
      { target: { mode: 'stars', hip: 70890, planet: 'Proxima Cen b' }, title: s('Proxima b', 'Proxima b'), text: s('En yakın ötegezegen: 4,2 ışık yılı ötede, yaşanabilir bölgede kayalık bir dünya.', 'The nearest exoplanet: a rocky world in the habitable zone, 4.2 light-years away.'), seconds: 11 },
    ],
  },
]

export const TOUR_MAP = Object.fromEntries(TOURS.map((t) => [t.id, t])) as Record<string, Tour>

export type { Mode }
