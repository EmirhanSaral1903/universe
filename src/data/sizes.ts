// Boyut karşılaştırması için cisimler. Yarıçaplar km cinsinden.
// Gezegen/uydu: NASA gezegen bilgi sayfaları. Yıldızlar: interferometri ve modellere dayanan
// yayımlanmış değerler; dev yıldızların yarıçapları belirsizdir (± %10–30).

export const R_SUN = 695_700
export const R_EARTH = 6371

export type SizeKind = 'planet' | 'moon' | 'dwarf' | 'star' | 'remnant'

export interface SizeBody {
  id: string
  tr: string
  en: string
  kind: SizeKind
  radiusKm: number
  /** Doku (gezegenler) */
  tex?: string
  /** Yıldızlar: yüzey sıcaklığı (K) */
  teff?: number
  /** Doku yoksa düz renk */
  color?: string
  rings?: boolean
  noteTr: string
  noteEn: string
}

const T = (f: string) => `/textures/${f}`
const rs = (x: number) => Math.round(x * R_SUN)

export const SIZE_BODIES: SizeBody[] = [
  { id: 'neutron', tr: 'Nötron yıldızı', en: 'Neutron star', kind: 'remnant', radiusKm: 12, teff: 600000,
    noteTr: 'Güneş’ten ağır bir kütle bir şehir büyüklüğünde: bir çay kaşığı malzemesi milyarlarca ton gelir.',
    noteEn: 'More mass than the Sun packed into a city-sized ball: a teaspoon weighs billions of tonnes.' },
  { id: 'ceres', tr: 'Ceres', en: 'Ceres', kind: 'dwarf', radiusKm: 469.7, color: '#8d8a84',
    noteTr: 'Asteroit kuşağının en büyük cismi ve en içteki cüce gezegen.',
    noteEn: 'The largest body in the asteroid belt and the innermost dwarf planet.' },
  { id: 'pluto', tr: 'Plüton', en: 'Pluto', kind: 'dwarf', radiusKm: 1188.3, color: '#c9a88a',
    noteTr: 'Ay’dan küçük; yüzeyinde kalp biçimli bir azot buzu ovası var.',
    noteEn: 'Smaller than our Moon, with a heart-shaped plain of nitrogen ice.' },
  { id: 'moon', tr: 'Ay', en: 'Moon', kind: 'moon', radiusKm: 1737.4, tex: T('2k_moon.webp'),
    noteTr: 'Dünya’nın çapının yaklaşık dörtte biri.',
    noteEn: 'About a quarter of Earth’s diameter.' },
  { id: 'mercury', tr: 'Merkür', en: 'Mercury', kind: 'planet', radiusKm: 2439.7, tex: T('2k_mercury.webp'),
    noteTr: 'En küçük gezegen; Jüpiter’in uydusu Ganymede ondan büyüktür.',
    noteEn: 'The smallest planet; Jupiter’s moon Ganymede is larger.' },
  { id: 'ganymede', tr: 'Ganymede', en: 'Ganymede', kind: 'moon', radiusKm: 2634.1, color: '#9b9286',
    noteTr: 'Güneş Sistemi’nin en büyük uydusu.',
    noteEn: 'The largest moon in the Solar System.' },
  { id: 'mars', tr: 'Mars', en: 'Mars', kind: 'planet', radiusKm: 3389.5, tex: T('2k_mars.webp'),
    noteTr: 'Dünya’nın yarısı kadar; yüzey alanı Dünya’daki karalara yakın.',
    noteEn: 'Half Earth’s size; its surface area is close to Earth’s land area.' },
  { id: 'venus', tr: 'Venüs', en: 'Venus', kind: 'planet', radiusKm: 6051.8, tex: T('2k_venus_atmosphere.webp'),
    noteTr: 'Boyutça Dünya’nın ikizi, ama yüzeyi 465 °C.',
    noteEn: 'Earth’s twin in size, but its surface is 465 °C.' },
  { id: 'earth', tr: 'Dünya', en: 'Earth', kind: 'planet', radiusKm: 6371, tex: T('2k_earth_daymap.webp'),
    noteTr: 'Kayalık gezegenlerin en büyüğü.',
    noteEn: 'The largest of the rocky planets.' },
  { id: 'siriusb', tr: 'Sirius B (beyaz cüce)', en: 'Sirius B (white dwarf)', kind: 'remnant', radiusKm: 5850, teff: 25000,
    noteTr: 'Dünya büyüklüğünde ama Güneş kadar kütleli bir yıldız kalıntısı.',
    noteEn: 'An Earth-sized stellar remnant with the mass of the Sun.' },
  { id: 'neptune', tr: 'Neptün', en: 'Neptune', kind: 'planet', radiusKm: 24622, tex: T('2k_neptune.webp'),
    noteTr: 'İçine yaklaşık 57 Dünya sığar.',
    noteEn: 'About 57 Earths would fit inside.' },
  { id: 'uranus', tr: 'Uranüs', en: 'Uranus', kind: 'planet', radiusKm: 25362, tex: T('2k_uranus.webp'),
    noteTr: 'Yan yatmış dönen buz devi.',
    noteEn: 'The ice giant that spins on its side.' },
  { id: 'saturn', tr: 'Satürn', en: 'Saturn', kind: 'planet', radiusKm: 58232, tex: T('2k_saturn.webp'), rings: true,
    noteTr: 'Halkaları 280 bin km genişliğinde, ama çoğu yerde 10 metreden ince.',
    noteEn: 'Its rings span 280,000 km yet are mostly thinner than 10 metres.' },
  { id: 'jupiter', tr: 'Jüpiter', en: 'Jupiter', kind: 'planet', radiusKm: 69911, tex: T('2k_jupiter.webp'),
    noteTr: 'İçine 1.300’den fazla Dünya sığar; Büyük Kırmızı Leke Dünya’dan geniş.',
    noteEn: 'Over 1,300 Earths would fit inside; the Great Red Spot is wider than Earth.' },
  { id: 'trappist1', tr: 'TRAPPIST-1', en: 'TRAPPIST-1', kind: 'star', radiusKm: rs(0.1192), teff: 2566,
    noteTr: 'Jüpiter’den biraz büyük kırmızı cüce; yedi Dünya boyutlu gezegeni var.',
    noteEn: 'A red dwarf barely larger than Jupiter, with seven Earth-sized planets.' },
  { id: 'proxima', tr: 'Proxima Centauri', en: 'Proxima Centauri', kind: 'star', radiusKm: rs(0.1542), teff: 3042,
    noteTr: 'Güneş’ten sonra en yakın yıldız; küçük bir kırmızı cüce.',
    noteEn: 'The nearest star after the Sun, a small red dwarf.' },
  { id: 'sun', tr: 'Güneş', en: 'Sun', kind: 'star', radiusKm: R_SUN, tex: T('2k_sun.webp'), teff: 5772,
    noteTr: 'İçine yaklaşık 1,3 milyon Dünya sığar. Sıradan, orta boy bir yıldız.',
    noteEn: 'About 1.3 million Earths would fit inside. An ordinary, mid-sized star.' },
  { id: 'sirius', tr: 'Sirius A', en: 'Sirius A', kind: 'star', radiusKm: rs(1.711), teff: 9940,
    noteTr: 'Gece gökyüzünün en parlak yıldızı.',
    noteEn: 'The brightest star in the night sky.' },
  { id: 'vega', tr: 'Vega', en: 'Vega', kind: 'star', radiusKm: rs(2.5), teff: 9600,
    noteTr: 'Çok hızlı döndüğü için ekvatoru basık.',
    noteEn: 'Spins so fast that its equator bulges.' },
  { id: 'pollux', tr: 'Pollux', en: 'Pollux', kind: 'star', radiusKm: rs(9.06), teff: 4586,
    noteTr: 'En yakın dev yıldız; bir gezegeni var.',
    noteEn: 'The nearest giant star; it hosts a planet.' },
  { id: 'arcturus', tr: 'Arcturus', en: 'Arcturus', kind: 'star', radiusKm: rs(25.4), teff: 4286,
    noteTr: 'Turuncu dev; Güneş de 5 milyar yıl sonra böyle şişecek.',
    noteEn: 'An orange giant: the Sun will swell like this in 5 billion years.' },
  { id: 'aldebaran', tr: 'Aldebaran', en: 'Aldebaran', kind: 'star', radiusKm: rs(44.1), teff: 3910,
    noteTr: 'Boğa’nın kırmızı gözü.',
    noteEn: 'The red eye of Taurus.' },
  { id: 'polaris', tr: 'Kutup Yıldızı', en: 'Polaris', kind: 'star', radiusKm: rs(46), teff: 6015,
    noteTr: 'Zonklayan bir sarı üstdev.',
    noteEn: 'A pulsating yellow supergiant.' },
  { id: 'rigel', tr: 'Rigel', en: 'Rigel', kind: 'star', radiusKm: rs(78.9), teff: 12100,
    noteTr: 'Avcı’nın mavi-beyaz ayağı; Güneş’ten 100 bin kat parlak.',
    noteEn: 'Orion’s blue-white foot, 100,000 times brighter than the Sun.' },
  { id: 'deneb', tr: 'Deneb', en: 'Deneb', kind: 'star', radiusKm: rs(203), teff: 8525,
    noteTr: 'Çıplak gözle görülen en uzak parlak yıldızlardan.',
    noteEn: 'One of the most distant stars visible to the naked eye.' },
  { id: 'antares', tr: 'Antares', en: 'Antares', kind: 'star', radiusKm: rs(680), teff: 3660,
    noteTr: 'Güneş’in yerinde olsa yüzeyi Mars’ın yörüngesini aşardı.',
    noteEn: 'In the Sun’s place its surface would reach past Mars’s orbit.' },
  { id: 'betelgeuse', tr: 'Betelgeuse', en: 'Betelgeuse', kind: 'star', radiusKm: rs(764), teff: 3600,
    noteTr: 'Süpernova olmaya aday kırmızı üstdev; Güneş’in yerinde olsa asteroit kuşağını aşardı.',
    noteEn: 'A red supergiant bound for supernova; in the Sun’s place it would extend past the asteroid belt.' },
  { id: 'uyscuti', tr: 'UY Scuti', en: 'UY Scuti', kind: 'star', radiusKm: rs(909), teff: 3365,
    noteTr: 'Bir zamanlar bilinen en büyük yıldız sanılıyordu; Gaia ölçümleri onu küçülttü.',
    noteEn: 'Once thought the largest known star; Gaia measurements shrank it.' },
  { id: 'vycma', tr: 'VY Canis Majoris', en: 'VY Canis Majoris', kind: 'star', radiusKm: rs(1420), teff: 3490,
    noteTr: 'Bilinen en büyük yıldızlardan; ışık yüzeyini yaklaşık 6 saatte dolanır.',
    noteEn: 'Among the largest known stars; light takes almost 6 hours to circle its surface.' },
]

export const SIZE_MAP = Object.fromEntries(SIZE_BODIES.map((b) => [b.id, b])) as Record<string, SizeBody>
