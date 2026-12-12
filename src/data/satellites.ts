import { Vector3 } from 'three'
import { eqToScene } from '../lib/orbit'
import type { L } from './bodies'

// Yörünge elemanları: CelesTrak GP verisi (NORAD). Uygulama güncel listeyi CelesTrak'tan almayı dener,
// ulaşamazsa public/data/satellites.csv yedeğini kullanır (scripts/fetch-satellites.mjs).
//
// Yayılım: iki cisim Kepler yörüngesi + J2 basıklığının kalıcı etkileri (düğüm ve günberi kayması)
// + atmosfer sürtünmesiyle ortalama hareketin değişimi. SGP4'ün sadeleştirilmiş bir hâli: veri tarihinden
// birkaç gün içinde alçak yörüngede onlarca km, yer eşzamanlı yörüngede daha az hata beklenir.

export const EARTH_RADIUS_KM = 6378.137
const MU = 398600.4418 // km³/s²
const J2 = 1.08262668e-3
const TWO_PI = Math.PI * 2
const DEG = Math.PI / 180

export interface SatElements {
  name: string
  norad: number
  /** Verinin tarihi (JD) */
  epoch: number
  /** Ortalama hareket (rad/gün), dışmerkezlik, eğiklik (rad) */
  n: number
  e: number
  i: number
  /** Veri tarihindeki çıkış düğümü, günberi argümanı ve ortalama anomali (rad) */
  node: number
  peri: number
  M: number
  /** J2 kaynaklı kalıcı değişim hızları (rad/gün) */
  nodeDot: number
  periDot: number
  /** Ortalama anomali hızı (rad/gün) ve sürtünme terimi (rad/gün²) */
  Mdot: number
  Mddot: number
  /** Yarı büyük eksen (km) */
  a: number
}

export type OrbitClass = 'leo' | 'meo' | 'geo' | 'heo'

export function orbitClass(s: SatElements): OrbitClass {
  const revPerDay = s.n / TWO_PI
  if (s.e > 0.25) return 'heo'
  if (revPerDay > 11) return 'leo'
  if (revPerDay > 0.95 && revPerDay < 1.05) return 'geo'
  return 'meo'
}

const isoToJD = (iso: string) => Date.parse(iso.endsWith('Z') ? iso : iso + 'Z') / 86400000 + 2440587.5

function fromRow(name: string, f: Record<string, string>): SatElements | null {
  const revPerDay = +f.MEAN_MOTION
  const e = +f.ECCENTRICITY
  if (!(revPerDay > 0.05) || !(e >= 0 && e < 1)) return null
  const n = revPerDay * TWO_PI // rad/gün
  const nSec = n / 86400
  const a = Math.cbrt(MU / (nSec * nSec))
  const i = +f.INCLINATION * DEG
  const p = a * (1 - e * e)
  const k = 1.5 * J2 * (EARTH_RADIUS_KM / p) ** 2 * n
  const si2 = Math.sin(i) ** 2
  return {
    name,
    norad: +f.NORAD_CAT_ID,
    epoch: isoToJD(f.EPOCH),
    n, e, i, a,
    node: +f.RA_OF_ASC_NODE * DEG,
    peri: +f.ARG_OF_PERICENTER * DEG,
    M: +f.MEAN_ANOMALY * DEG,
    nodeDot: -k * Math.cos(i),
    periDot: k * (2 - 2.5 * si2),
    Mdot: n + k * Math.sqrt(1 - e * e) * (1 - 1.5 * si2),
    // TLE'deki MEAN_MOTION_DOT, ortalama hareketin türevinin yarısıdır (dev/gün²)
    Mddot: (+f.MEAN_MOTION_DOT || 0) * TWO_PI,
  }
}

function parseCsv(text: string) {
  const lines = text.trim().split(/\r?\n/)
  const cols = lines[0].split(',')
  if (!cols.includes('MEAN_MOTION') || !cols.includes('OBJECT_NAME')) return null
  const out: SatElements[] = []
  for (let r = 1; r < lines.length; r++) {
    const line = lines[r]
    if (line.includes('"')) continue
    const v = line.split(',')
    const f: Record<string, string> = {}
    cols.forEach((c, k) => (f[c] = v[k]))
    const s = fromRow(f.OBJECT_NAME, f)
    if (s) out.push(s)
  }
  return out
}

export interface SatCatalog {
  sats: SatElements[]
  byNorad: Map<number, SatElements>
  /** Veri CelesTrak'tan canlı mı geldi, yoksa yedek mi */
  live: boolean
  /** En yeni veri tarihi (JD) */
  epoch: number
}

let promise: Promise<SatCatalog> | null = null

/** Güncel listeyi CelesTrak'tan almayı dener; olmazsa yedek dosyayı kullanır */
export function loadSatellites() {
  promise ??= (async () => {
    let sats: SatElements[] | null = null
    let live = false
    try {
      const ctl = new AbortController()
      const timer = setTimeout(() => ctl.abort(), 8000)
      const r = await fetch('https://celestrak.org/NORAD/elements/gp.php?GROUP=active&FORMAT=csv', { signal: ctl.signal })
      clearTimeout(timer)
      // CelesTrak aynı istemciye 2 saat içinde aynı veriyi vermez, yerine düz bir mesaj döner
      if (r.ok) sats = parseCsv(await r.text())
      live = !!sats && sats.length > 1000
    } catch {
      /* çevrimdışı ya da engellenmiş: yedeğe geç */
    }
    if (!live) sats = parseCsv(await (await fetch(`${import.meta.env.BASE_URL}data/satellites.csv`)).text()) ?? []
    const list = sats!
    let epoch = 0
    for (const s of list) epoch = Math.max(epoch, s.epoch)
    return { sats: list, byNorad: new Map(list.map((s) => [s.norad, s])), live, epoch }
  })()
  return promise
}

/** Verinin anlamlı olduğu aralık: veri tarihinden bu kadar gün uzaklaşınca konumlar gösterilmez */
export const SAT_VALID_DAYS = 45

/** Uydunun Dünya merkezli konumu (km, sahne eksenlerinde) */
export function satellitePositionKm(s: SatElements, jd: number, out = new Vector3()) {
  const dt = jd - s.epoch
  const M = s.M + s.Mdot * dt + s.Mddot * dt * dt
  const node = s.node + s.nodeDot * dt
  const w = s.peri + s.periDot * dt
  // Kepler denklemi
  const Mm = M - TWO_PI * Math.floor(M / TWO_PI)
  let E = Mm + s.e * Math.sin(Mm)
  for (let k = 0; k < 8; k++) E -= (E - s.e * Math.sin(E) - Mm) / (1 - s.e * Math.cos(E))
  const xp = s.a * (Math.cos(E) - s.e)
  const yp = s.a * Math.sqrt(1 - s.e * s.e) * Math.sin(E)
  const cw = Math.cos(w), sw = Math.sin(w), cO = Math.cos(node), sO = Math.sin(node)
  const cI = Math.cos(s.i), sI = Math.sin(s.i)
  const x = (cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp
  const y = (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp
  const z = sw * sI * xp + cw * sI * yp
  return eqToScene(x, y, z, out)
}

/**
 * Görsel ölçekte uydu yörüngeleri sıkıştırılır (yer eşzamanlı yörünge Ay'ın görsel yörüngesine karışmasın):
 * Dünya yarıçapı cinsinden uzaklık x → 1 + 0,75·ln x. Gerçek ölçekte x olduğu gibi kalır.
 */
export const satVisualRadii = (x: number, s: number) => (1 + 0.75 * Math.log(Math.max(x, 1))) * (1 - s) + x * s

// ---- Öne çıkan uydular ----

export interface FeaturedSat {
  id: string
  norad: number
  name: L
  type: L
  operator: string
  launch: string
  color: string
  description: L
  facts: { tr: string[]; en: string[] }
}

const s = (tr: string, en: string): L => ({ tr, en })

export const FEATURED_SATS: FeaturedSat[] = [
  {
    id: 'iss', norad: 25544, name: s('Uluslararası Uzay İstasyonu', 'International Space Station'), type: s('Uzay istasyonu · alçak yörünge', 'Space station · low Earth orbit'),
    operator: 'NASA · Roscosmos · ESA · JAXA · CSA', launch: '1998', color: '#ffffff',
    description: s(
      'İnsanlığın yaptığı en büyük uzay aracı: bir futbol sahası büyüklüğünde, 2000’den beri kesintisiz olarak insanların yaşadığı bir laboratuvar.',
      'The largest spacecraft ever built: a laboratory the size of a football field, continuously inhabited since 2000.',
    ),
    facts: {
      tr: ['Dünya’nın çevresini ~92 dakikada bir dolaşır; mürettebat günde 16 kez gün doğumu görür.', 'Güneş panelleri sayesinde, uygun geçişlerde gökyüzündeki en parlak yıldızlardan daha parlak görünür.'],
      en: ['It circles Earth every ~92 minutes; the crew sees 16 sunrises a day.', 'Thanks to its solar arrays it outshines the brightest stars on a good pass.'],
    },
  },
  {
    id: 'tiangong', norad: 48274, name: s('Tiangong Uzay İstasyonu', 'Tiangong Space Station'), type: s('Uzay istasyonu · alçak yörünge', 'Space station · low Earth orbit'),
    operator: 'CMSA (Çin)', launch: '2021', color: '#ffd6a0',
    description: s('Çin’in üç modüllü kalıcı uzay istasyonu. Adı “Gök Sarayı” anlamına gelir.', 'China’s permanent three-module space station. Its name means “Heavenly Palace”.'),
    facts: { tr: ['Çekirdek modülü Tianhe 2021’de, son modülü 2022’de fırlatıldı.'], en: ['Its core module Tianhe launched in 2021 and its last module in 2022.'] },
  },
  {
    id: 'hubble', norad: 20580, name: s('Hubble Uzay Teleskobu', 'Hubble Space Telescope'), type: s('Uzay teleskobu · alçak yörünge', 'Space telescope · low Earth orbit'),
    operator: 'NASA · ESA', launch: '1990', color: '#c9d8ff',
    description: s(
      'Atmosferin bulanıklaştırıcı etkisinin üstünde çalışan ilk büyük optik teleskop. Evrenin genişleme hızını ölçmede ve uzak galaksileri görüntülemede çığır açtı.',
      'The first large optical telescope above the blurring atmosphere. It transformed our measurements of the expansion of the universe and our views of distant galaxies.',
    ),
    facts: { tr: ['1993–2009 arasında uzay mekiği astronotları tarafından beş kez onarıldı ve yenilendi.'], en: ['Space shuttle astronauts repaired and upgraded it five times between 1993 and 2009.'] },
  },
  {
    id: 'turksat6a', norad: 60233, name: s('Türksat 6A', 'Türksat 6A'), type: s('Haberleşme uydusu · yer eşzamanlı', 'Communications satellite · geostationary'),
    operator: 'Türksat', launch: '2024', color: '#ff8a8a',
    description: s(
      'Türkiye’nin yerli olarak tasarlanıp üretilen ilk haberleşme uydusu. Ekvatorun 35.786 km üstünde, Dünya ile aynı hızda döndüğü için gökyüzünde hep aynı noktada durur.',
      'Türkiye’s first domestically designed and built communications satellite. At 35,786 km above the equator it turns with Earth, so it stays fixed at the same point in the sky.',
    ),
    facts: { tr: ['42° Doğu yörünge konumunda hizmet verir.'], en: ['It serves from the 42° East orbital slot.'] },
  },
  {
    id: 'imece', norad: 56178, name: s('İMECE', 'İMECE'), type: s('Yer gözlem uydusu · Güneş eşzamanlı', 'Earth observation satellite · Sun-synchronous'),
    operator: 'TÜBİTAK UZAY', launch: '2023', color: '#ffb3c7',
    description: s(
      'Türkiye’nin yerli olarak geliştirilen ilk yüksek çözünürlüklü yer gözlem uydusu. Güneş eşzamanlı yörüngesi sayesinde her yerin üstünden hep aynı yerel saatte geçer.',
      'Türkiye’s first domestically developed high-resolution Earth observation satellite. Its Sun-synchronous orbit carries it over every place at the same local time.',
    ),
    facts: { tr: ['Kutuplara yakın geçen yörüngesi sayesinde zamanla Dünya’nın her yerini görür.'], en: ['Its near-polar orbit lets it see every part of the globe over time.'] },
  },
  {
    id: 'gps', norad: 64202, name: s('GPS III uydusu (NAVSTAR 84)', 'GPS III satellite (NAVSTAR 84)'), type: s('Konumlama uydusu · orta yörünge', 'Navigation satellite · medium Earth orbit'),
    operator: 'ABD Uzay Kuvvetleri', launch: '2025', color: '#9df0b0',
    description: s(
      'Telefonunuzdaki konumu hesaplamaya yarayan GPS takımının bir üyesi. Takım, 20.200 km yükseklikte, altı yörünge düzlemine dağılmış ~31 uydudan oluşur.',
      'One member of the GPS constellation that your phone uses to find its position. The constellation is ~31 satellites spread over six orbital planes at 20,200 km.',
    ),
    facts: {
      tr: ['Uydulardaki atom saatleri, görelilik nedeniyle yerdeki saatlerden günde ~38 mikrosaniye hızlı işler; bu fark hesaba katılmasa konumlar günde ~10 km kayardı.'],
      en: ['Due to relativity, their atomic clocks run ~38 microseconds a day faster than clocks on the ground; uncorrected, positions would drift by ~10 km a day.'],
    },
  },
  {
    id: 'goes19', norad: 60133, name: s('GOES-19', 'GOES-19'), type: s('Meteoroloji uydusu · yer eşzamanlı', 'Weather satellite · geostationary'),
    operator: 'NOAA · NASA', launch: '2024', color: '#ffe08a',
    description: s('Amerika kıtasının hava durumunu her birkaç dakikada bir görüntüleyen yer eşzamanlı meteoroloji uydusu.', 'A geostationary weather satellite imaging the Americas every few minutes.'),
    facts: { tr: ['Yıldırımları uzaydan anlık olarak haritalayan bir aygıt taşır.'], en: ['It carries an instrument that maps lightning from space in real time.'] },
  },
]

export const FEATURED_MAP: Record<string, FeaturedSat> = Object.fromEntries(FEATURED_SATS.map((f) => [f.id, f]))
export const isSatellite = (id: string | null): id is string => !!id && id in FEATURED_MAP
