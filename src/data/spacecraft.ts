import { Vector3 } from 'three'
import { AU_KM, dateToJD, eclToScene, heliocentric } from '../lib/orbit'
import { BODY_MAP, type L } from './bodies'

export interface Spacecraft {
  id: string
  name: L
  type: L
  color: string
  launch: string
  agency: string
  description: L
  /** Görev durumu */
  status: L
  facts: { tr: string[]; en: string[] }
}

const s = (tr: string, en: string): L => ({ tr, en })

export const SPACECRAFT: Spacecraft[] = [
  {
    id: 'voyager1',
    name: s('Voyager 1', 'Voyager 1'),
    type: s('Yıldızlararası uzay aracı', 'Interstellar spacecraft'),
    color: '#9fe0ff',
    launch: '1977-09-05',
    agency: 'NASA',
    description: s(
      'İnsan yapımı en uzak nesne. Jüpiter ve Satürn’ü inceledikten sonra Güneş Sistemi’nden çıkış yoluna girdi ve 2012’de Güneş rüzgârının sınırını (heliopoz) geçerek yıldızlararası uzaya ulaştı.',
      'The most distant human-made object. After studying Jupiter and Saturn it headed out of the Solar System, and in 2012 it crossed the edge of the solar wind (the heliopause) into interstellar space.',
    ),
    status: s('Hâlâ veri gönderiyor; enerjisi azaldıkça cihazları tek tek kapatılıyor', 'Still sending data; instruments are being switched off one by one as its power fades'),
    facts: {
      tr: [
        '1990’da çektiği “Soluk Mavi Nokta” fotoğrafında Dünya, 6 milyar km öteden bir pikselden küçük görünür.',
        'Üzerindeki Altın Plak, Dünya’dan sesler, müzikler ve 55 dilde selamlar taşır.',
        'Bir radyo sinyalinin ona ulaşması yaklaşık bir gün sürüyor.',
      ],
      en: [
        'In its 1990 “Pale Blue Dot” photo, Earth appears smaller than a pixel from 6 billion km away.',
        'Its Golden Record carries sounds, music and greetings in 55 languages from Earth.',
        'A radio signal takes about a full day to reach it.',
      ],
    },
  },
  {
    id: 'voyager2',
    name: s('Voyager 2', 'Voyager 2'),
    type: s('Yıldızlararası uzay aracı', 'Interstellar spacecraft'),
    color: '#b5f0d0',
    launch: '1977-08-20',
    agency: 'NASA',
    description: s(
      'Dört dev gezegenin hepsini (Jüpiter, Satürn, Uranüs, Neptün) ziyaret eden tek araç. Uranüs ve Neptün’ün yakından görülmüş tek fotoğrafları ondan geldi. 2018’de yıldızlararası uzaya geçti.',
      'The only spacecraft to visit all four giant planets — Jupiter, Saturn, Uranus and Neptune. The only close-up images of Uranus and Neptune came from it. It entered interstellar space in 2018.',
    ),
    status: s('Hâlâ veri gönderiyor', 'Still sending data'),
    facts: {
      tr: ['Gezegenlerin 176 yılda bir gelen dizilişinden yararlanan “Büyük Tur” yörüngesini izledi.', 'Uranüs’te 10, Neptün’de 6 yeni uydu keşfetti.'],
      en: ['It followed the “Grand Tour” trajectory, using a planetary alignment that recurs every 176 years.', 'It discovered 10 new moons at Uranus and 6 at Neptune.'],
    },
  },
  {
    id: 'pioneer10',
    name: s('Pioneer 10', 'Pioneer 10'),
    type: s('Uzay aracı (sessiz)', 'Spacecraft (silent)'),
    color: '#d8c3ff',
    launch: '1972-03-03',
    agency: 'NASA',
    description: s(
      'Asteroit kuşağını geçen ve Jüpiter’i yakından inceleyen ilk araç. Şimdi Boğa takımyıldızındaki Aldebaran yönünde sessizce ilerliyor.',
      'The first spacecraft to cross the asteroid belt and fly past Jupiter. It now drifts silently toward Aldebaran in Taurus.',
    ),
    status: s('Son sinyal 2003’te alındı', 'Last signal received in 2003'),
    facts: {
      tr: ['Üzerindeki plaket, olası bir uygarlığa insanları ve Dünya’nın yerini anlatan bir çizim taşır.'],
      en: ['It carries a plaque with a drawing of humans and the location of Earth for any civilization that finds it.'],
    },
  },
  {
    id: 'pioneer11',
    name: s('Pioneer 11', 'Pioneer 11'),
    type: s('Uzay aracı (sessiz)', 'Spacecraft (silent)'),
    color: '#ffc3e6',
    launch: '1973-04-06',
    agency: 'NASA',
    description: s(
      'Satürn’ü ziyaret eden ilk araç (1979). Jüpiter’in çekimini kullanarak Satürn’e yöneldi; yolu, Voyager’lar için zemin hazırladı.',
      'The first spacecraft to visit Saturn (1979). It used Jupiter’s gravity to swing toward Saturn, paving the way for the Voyagers.',
    ),
    status: s('Son sinyal 1995’te alındı', 'Last signal received in 1995'),
    facts: {
      tr: ['Satürn’ün F halkasını ve yeni bir uydusunu keşfetti.'],
      en: ['It discovered Saturn’s F ring and a new moon.'],
    },
  },
  {
    id: 'newhorizons',
    name: s('New Horizons', 'New Horizons'),
    type: s('Kuiper Kuşağı aracı', 'Kuiper Belt spacecraft'),
    color: '#ffd27a',
    launch: '2006-01-19',
    agency: 'NASA',
    description: s(
      '2015’te Plüton’un yanından geçerek onun kalp biçimli buzul ovasını görüntüledi; 2019’da Kuiper Kuşağı cismi Arrokoth’u ziyaret etti. Ziyaret edilen en uzak cisim budur.',
      'It flew past Pluto in 2015, imaging its heart-shaped glacier, and visited the Kuiper Belt object Arrokoth in 2019 — the most distant object ever explored.',
    ),
    status: s('Kuiper Kuşağı’nda görevine devam ediyor', 'Continuing its mission in the Kuiper Belt'),
    facts: {
      tr: ['Fırlatıldığında Dünya’dan ayrılan en hızlı araçtı: Ay’ın yörüngesini 9 saatte geçti.', 'Plüton’un keşfedicisi Clyde Tombaugh’un küllerinin bir kısmını taşıyor.'],
      en: ['At launch it was the fastest spacecraft to leave Earth, passing the Moon’s orbit in 9 hours.', 'It carries some of the ashes of Clyde Tombaugh, who discovered Pluto.'],
    },
  },
  {
    id: 'parker',
    name: s('Parker Güneş Sondası', 'Parker Solar Probe'),
    type: s('Güneş sondası', 'Solar probe'),
    color: '#ff9a6b',
    launch: '2018-08-12',
    agency: 'NASA',
    description: s(
      'Güneş’in dış atmosferine (koronaya) dalan ilk araç. En yakın geçişlerinde Güneş yüzeyine 6,2 milyon km’ye kadar yaklaşır; ısı kalkanı 1.000 °C’yi aşan sıcaklığa dayanır.',
      'The first spacecraft to fly through the Sun’s outer atmosphere (the corona). At closest approach it comes within 6.2 million km of the surface, its heat shield enduring more than 1,000 °C.',
    ),
    status: s('Güneş’in çevresinde dolanmaya devam ediyor', 'Still orbiting the Sun'),
    facts: {
      tr: ['Saniyede ~190 km ile insan yapımı en hızlı nesnedir.', 'Görsel ölçekte Güneş büyütüldüğü için, en yakın geçişlerde işareti Güneş’in yüzeyinde durur.'],
      en: ['At ~190 km/s it is the fastest human-made object.', 'Because the Sun is enlarged in the visual scale, its marker sits on the Sun’s surface at closest approach.'],
    },
  },
  {
    id: 'europaclipper',
    name: s('Europa Clipper', 'Europa Clipper'),
    type: s('Gezegenler arası araç', 'Interplanetary spacecraft'),
    color: '#9fd0ff',
    launch: '2024-10-14',
    agency: 'NASA',
    description: s(
      'Jüpiter’in uydusu Europa’nın buz kabuğunun altındaki okyanusun yaşama uygun olup olmadığını araştırmak için yolda. Mars ve Dünya’dan çekim yardımı alarak 2030’da Jüpiter’e varacak.',
      'On its way to find out whether the ocean beneath the icy shell of Jupiter’s moon Europa could support life. After gravity assists from Mars and Earth it arrives at Jupiter in 2030.',
    ),
    status: s('Jüpiter yolunda', 'En route to Jupiter'),
    facts: {
      tr: ['NASA’nın gezegen görevleri için yaptığı en büyük araç: güneş panelleri açıkken bir basketbol sahası genişliğinde.'],
      en: ['NASA’s largest planetary spacecraft: with its solar arrays deployed it is as wide as a basketball court.'],
    },
  },
  {
    id: 'jwst',
    name: s('James Webb Uzay Teleskobu', 'James Webb Space Telescope'),
    type: s('Kızılötesi uzay teleskobu', 'Infrared space telescope'),
    color: '#ffe08a',
    launch: '2021-12-25',
    agency: 'NASA · ESA · CSA',
    description: s(
      'Dünya’dan 1,5 milyon km uzaktaki L2 noktası çevresinde, Dünya ile birlikte Güneş’i dolanır. 6,5 m’lik altın kaplı aynasıyla evrenin ilk galaksilerini ve ötegezegen atmosferlerini inceliyor.',
      'It circles the L2 point 1.5 million km from Earth, orbiting the Sun along with Earth. With its 6.5 m gold-coated mirror it studies the first galaxies and the atmospheres of exoplanets.',
    ),
    status: s('Bilimsel gözlemlerde', 'Conducting science observations'),
    facts: {
      tr: ['Tenis kortu büyüklüğündeki güneş kalkanı, aynayı −230 °C’ye kadar soğuk tutar.', 'Görsel ölçekte Dünya’ya olan uzaklığı, uyduların uzaklıkları gibi sıkıştırılmıştır.'],
      en: ['Its tennis-court-sized sunshield keeps the mirror as cold as −230 °C.', 'In the visual scale its distance from Earth is compressed, like the moons’ distances.'],
    },
  },
]

export const SPACECRAFT_MAP = Object.fromEntries(SPACECRAFT.map((c) => [c.id, c])) as Record<string, Spacecraft>
export const isSpacecraft = (id: string | null): id is string => id != null && id in SPACECRAFT_MAP

interface Track {
  center: 'sun' | 'earth'
  unit: 'au' | 'km'
  /** [başlangıç JD, adım (gün), düz konum dizisi] */
  segments: [number, number, number[]][]
}

let tracks: Record<string, Track> | null = null
let promise: Promise<Record<string, Track>> | null = null
export function loadSpacecraft() {
  promise ??= fetch(`${import.meta.env.BASE_URL}data/spacecraft.json`)
    .then((r) => r.json())
    .then((t) => (tracks = t))
  return promise
}
export const spacecraftReady = () => tracks != null

const earth = new Vector3()
const tmp = new Vector3()

/** Örnek dizisindeki ham konum (ekliptik x, y, z), doğrusal ara değerle; kapsam dışındaysa null */
function rawAt(t: Track, jd: number, out: number[]) {
  const first = t.segments[0]
  if (jd < first[0]) return null
  for (let s = 0; s < t.segments.length; s++) {
    const [jd0, dt, p] = t.segments[s]
    const n = p.length / 3
    const end = jd0 + (n - 1) * dt
    const last = s === t.segments.length - 1
    if (jd > end && !last) continue
    // Son örnekten sonra: son hızla doğrusal devam (kaçış yörüngeleri neredeyse düz)
    let f = (jd - jd0) / dt
    let i = Math.min(Math.floor(f), n - 2)
    if (i < 0) i = 0
    f -= i
    for (let k = 0; k < 3; k++) out[k] = p[i * 3 + k] + (p[(i + 1) * 3 + k] - p[i * 3 + k]) * f
    return out
  }
  return null
}

const raw = [0, 0, 0]
/** Aracın Güneş merkezli konumu (AU, sahne eksenleri); fırlatma öncesi null */
export function spacecraftHelioAU(id: string, jd: number, out = new Vector3()) {
  const t = tracks?.[id]
  if (!t || !rawAt(t, jd, raw)) return null
  if (t.center === 'sun') return eclToScene(raw[0], raw[1], raw[2], out)
  heliocentric(BODY_MAP.earth.elements!, jd, earth)
  return out.copy(earth).add(eclToScene(raw[0] / AU_KM, raw[1] / AU_KM, raw[2] / AU_KM, tmp))
}

/** Dünya merkezli araçlar (JWST) için Dünya'ya göre konum (km, sahne eksenleri) */
export function spacecraftGeoKm(id: string, jd: number, out = new Vector3()) {
  const t = tracks?.[id]
  if (!t || t.center !== 'earth' || !rawAt(t, jd, raw)) return null
  return eclToScene(raw[0], raw[1], raw[2], out)
}

/** Yörünge çizimi için tüm örnekler; Güneş merkezliler AU, Dünya merkezliler km (sahne eksenleri) */
export function spacecraftPath(id: string) {
  const t = tracks?.[id]
  if (!t) return null
  const pts: { jd: number; v: Vector3 }[] = []
  for (const [jd0, dt, p] of t.segments) {
    for (let i = 0; i < p.length / 3; i++) pts.push({ jd: jd0 + i * dt, v: eclToScene(p[i * 3], p[i * 3 + 1], p[i * 3 + 2], new Vector3()) })
  }
  return { center: t.center, pts }
}

export const launchJD = (c: Spacecraft) => dateToJD(new Date(c.launch + 'T12:00:00Z'))
