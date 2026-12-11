import { Vector3 } from 'three'
import { DEG } from '../lib/orbit'
import { GAL, galToScene } from '../lib/galactic'
import type { L } from './bodies'

/** Galaksi görünümünde 1 sahne birimi = 100 ışık yılı */
export const GLY = 0.01
export const KPC_LY = 3261.56
/** Güneş'in galaktik merkeze uzaklığı (GRAVITY 2019: 8,178 kpc) */
export const R0_LY = 26_670

/** Güneş'ten bakınca (l, b, uzaklık ly) → sahne konumu (Güneş orijinde) */
export function galPosition(l: number, b: number, distLy: number, out = new Vector3()) {
  return galToScene(l, b, out).multiplyScalar(distLy * GLY)
}

export const GC_POS = galPosition(359.944, -0.046, R0_LY)
/** Galaktik merkezden Güneş'e doğru birim vektör */
const U = GAL.center.clone().negate()
const W = GAL.y
const N = GAL.north

/**
 * Galaktosentrik silindirik koordinat → sahne. β: merkezden bakınca Güneş yönünden itibaren,
 * galaksinin dönüş yönünde (l = 90° tarafına) ölçülen açı. Güneş: R = R0, β = 0.
 */
export function galactocentric(Rkpc: number, betaDeg: number, zKpc: number, out = new Vector3()) {
  const R = Rkpc * KPC_LY * GLY
  const b = betaDeg * DEG
  return out
    .copy(GC_POS)
    .addScaledVector(U, R * Math.cos(b))
    .addScaledVector(W, R * Math.sin(b))
    .addScaledVector(N, zKpc * KPC_LY * GLY)
}

export interface Arm {
  id: string
  name: L
  /** Log-spiral referans noktası (kpc, derece) ve eğim açısı */
  Rref: number
  betaRef: number
  pitch: number
  /** Çizilen yarıçap aralığı (kpc) — gözlenmeyen uzak taraf görsel olarak tamamlanmıştır */
  Rin: number
  Rout: number
  /** Kolun göreli parlaklığı / yıldız yoğunluğu */
  weight: number
  /** Etiket konumu (β) */
  labelBeta: number
  /** Sınırlı β aralığı (yalnız kısa kollar için) */
  betaRange?: [number, number]
}

/**
 * Sarmal kollar: ln(R / Rref) = −(β − βref)·tan ψ
 * Parametreler Reid ve ark. (2019, ApJ 885, 131) maser ölçümlerine dayanır; kırılma noktalarındaki
 * iki farklı eğim, görsel bütünlük için tek bir ortalama eğimle birleştirildi.
 */
export const ARMS: Arm[] = [
  {
    id: 'scutum', name: { tr: 'Kalkan–Erboğa Kolu', en: 'Scutum–Centaurus Arm' },
    Rref: 4.91, betaRef: 23, pitch: 13, Rin: 3.6, Rout: 16, weight: 1, labelBeta: -95,
  },
  {
    id: 'perseus', name: { tr: 'Perseus Kolu', en: 'Perseus Arm' },
    Rref: 8.87, betaRef: 40, pitch: 9.5, Rin: 4.2, Rout: 16, weight: 1, labelBeta: 10,
  },
  {
    id: 'sagittarius', name: { tr: 'Yay–Karina Kolu', en: 'Sagittarius–Carina Arm' },
    Rref: 6.04, betaRef: 24, pitch: 12, Rin: 4.2, Rout: 12.5, weight: 0.55, labelBeta: -40,
  },
  {
    id: 'norma', name: { tr: 'Norma–Dış Kol', en: 'Norma–Outer Arm' },
    Rref: 4.46, betaRef: 18, pitch: 12, Rin: 3.6, Rout: 17, weight: 0.55, labelBeta: -230,
  },
  {
    id: 'local', name: { tr: 'Orion Kolu (Yerel Kol)', en: 'Orion Spur (Local Arm)' },
    Rref: 8.26, betaRef: 9, pitch: 11.4, Rin: 7.5, Rout: 9.5, weight: 0.3, labelBeta: 22, betaRange: [-25, 45],
  },
]

export function armRadius(arm: Arm, beta: number) {
  return arm.Rref * Math.exp(-(beta - arm.betaRef) * DEG * Math.tan(arm.pitch * DEG))
}

/** Kolun Rin–Rout aralığına karşılık gelen β aralığı */
export function armBetaRange(arm: Arm): [number, number] {
  if (arm.betaRange) return arm.betaRange
  const k = Math.tan(arm.pitch * DEG) * DEG
  const b = (R: number) => arm.betaRef - Math.log(R / arm.Rref) / k
  return [b(arm.Rout), b(arm.Rin)]
}

/** Galaktik çubuk: yarı uzunluk ~4,5 kpc, yakın ucu birinci çeyrekte (l > 0), Güneş–merkez doğrultusuna ~28° */
export const BAR = { halfLength: 4.5, angle: 28 }

/** Galaksi biçimi: parçacık modeli bu tanımdan üretilir */
export type GalaxyModel =
  | {
      kind: 'spiral'
      /** Disk yarıçapı ve üstel ölçek uzunluğu (kpc) */
      radius: number
      scale: number
      arms: number
      /** Sarmal eğimi (derece) */
      pitch: number
      bulge: number
      /** Gökyüzündeki yönelim: eğiklik ve konum açısı (derece), RA/Dec (derece) */
      inc: number
      pa: number
      ra: number
      dec: number
      n: number
      /** Kollar ne kadar düzenli (1 = belirgin, 0 = pamuksu) */
      grand: number
    }
  | { kind: 'elliptical'; axes: [number, number, number]; n: number; bright: number }
  | { kind: 'irregular'; radius: number; n: number; bar?: boolean }

export interface GalaxyObject {
  id: string
  name: L
  type: L
  /** Galaktik boylam/enlem (derece) ve Güneş'e uzaklık (ışık yılı); milkyway için yok */
  l?: number
  b?: number
  distLy?: number
  color: string
  /** Uçuş uzaklığı (sahne birimi) */
  view: number
  description: L
  stats: [L, L][]
  facts: { tr: string[]; en: string[] }
  model?: GalaxyModel
}


export const GALAXY_OBJECTS: GalaxyObject[] = [
  {
    id: 'milkyway',
    name: { tr: 'Samanyolu', en: 'Milky Way' },
    type: { tr: 'Çubuklu sarmal galaksi (SBbc)', en: 'Barred spiral galaxy (SBbc)' },
    color: '#cdb98f',
    view: 0,
    description: {
      tr: 'Güneş’in de içinde bulunduğu galaksi. Merkezinde parlak bir çubuk, çevresinde gaz, toz ve genç yıldızlarla dolu sarmal kollar bulunur. Galaksimizi içeriden gördüğümüz için bu görünüm, yıldız ve gaz bulutu ölçümlerinden kurulmuş bir modeldir.',
      en: 'The galaxy that contains the Sun. A bright central bar is surrounded by spiral arms full of gas, dust and young stars. Because we see our galaxy from the inside, this view is a model built from measurements of stars and gas clouds.',
    },
    stats: [
      [{ tr: 'Disk çapı', en: 'Disk diameter' }, { tr: '~100.000 ışık yılı', en: '~100,000 light-years' }],
      [{ tr: 'Yıldız sayısı', en: 'Number of stars' }, { tr: '100–400 milyar', en: '100–400 billion' }],
      [{ tr: 'Toplam kütle', en: 'Total mass' }, { tr: '~1–1,5 trilyon Güneş', en: '~1–1.5 trillion Suns' }],
      [{ tr: 'Yaş', en: 'Age' }, { tr: '~13,6 milyar yıl', en: '~13.6 billion years' }],
      [{ tr: 'İnce disk kalınlığı', en: 'Thin disk thickness' }, { tr: '~1.000 ışık yılı', en: '~1,000 light-years' }],
      [{ tr: 'Güneş’in yörünge süresi', en: 'Sun’s orbital period' }, { tr: '~230 milyon yıl', en: '~230 million years' }],
    ],
    facts: {
      tr: [
        'Gökyüzündeki soluk Samanyolu şeridi, galaksinin diskine kendi içimizden bakınca görünen yıldızların toplu ışığıdır.',
        'Kütlenin büyük kısmı görünmez karanlık maddedir; yıldızlar ve gaz toplam kütlenin yalnızca yaklaşık %10’udur.',
        'Samanyolu ile Andromeda galaksisi yaklaşık 4–5 milyar yıl sonra çarpışıp birleşebilir.',
      ],
      en: [
        'The faint band of the Milky Way in the night sky is the combined light of the disk’s stars, seen from inside.',
        'Most of its mass is invisible dark matter; stars and gas make up only about 10% of the total.',
        'The Milky Way and the Andromeda galaxy may collide and merge in about 4–5 billion years.',
      ],
    },
  },
  {
    id: 'sun',
    name: { tr: 'Güneş', en: 'Sun' },
    type: { tr: 'Buradasınız', en: 'You are here' },
    l: 0, b: 0, distLy: 0,
    color: '#ffd27a',
    view: 45,
    description: {
      tr: 'Güneş, Orion Kolu adlı küçük bir sarmal kol parçasının iç kenarında, galaksinin merkezinden yaklaşık 26.700 ışık yılı uzakta yer alır. Çevresindeki halka, Yıldızlar görünümündeki yıldızların çoğunun bulunduğu ~1.000 ışık yıllık bölgeyi gösterir.',
      en: 'The Sun lies on the inner edge of a small arm segment called the Orion Spur, about 26,700 light-years from the Galactic center. The ring around it marks the ~1,000-light-year region that holds most of the stars in the Stars view.',
    },
    stats: [
      [{ tr: 'Merkeze uzaklık', en: 'Distance to center' }, { tr: '~26.700 ışık yılı', en: '~26,700 light-years' }],
      [{ tr: 'Galaktik yörünge hızı', en: 'Orbital speed' }, { tr: '~230 km/s', en: '~230 km/s' }],
      [{ tr: 'Bir tur (galaktik yıl)', en: 'One orbit (galactic year)' }, { tr: '~230 milyon yıl', en: '~230 million years' }],
      [{ tr: 'Disk düzleminin üstünde', en: 'Above the disk plane' }, { tr: '~55 ışık yılı', en: '~55 light-years' }],
    ],
    facts: {
      tr: [
        'Güneş oluştuğundan bu yana galaksinin merkezi etrafında yaklaşık 20 tur attı.',
        'Son turu tamamladığında Dünya’da henüz dinozorlar yoktu.',
        'Güneş, yörüngesinde dolanırken diskin altına ve üstüne doğru hafifçe salınır.',
      ],
      en: [
        'Since its formation the Sun has completed about 20 orbits around the Galactic center.',
        'When it last completed an orbit, there were not yet any dinosaurs on Earth.',
        'As it orbits, the Sun gently bobs above and below the disk.',
      ],
    },
  },
  {
    id: 'sgra',
    name: { tr: 'Sagittarius A*', en: 'Sagittarius A*' },
    type: { tr: 'Süper kütleli kara delik', en: 'Supermassive black hole' },
    l: 359.944, b: -0.046, distLy: R0_LY,
    color: '#ffb46b',
    view: 270,
    description: {
      tr: 'Galaksinin tam merkezindeki süper kütleli kara delik. Yakınındaki yıldızların yörüngeleri, bu kadar büyük bir kütlenin Güneş Sistemi’nden küçük bir hacme sığdığını gösterir.',
      en: 'The supermassive black hole at the very center of the Galaxy. The orbits of nearby stars show that this enormous mass fits within a volume smaller than the Solar System.',
    },
    stats: [
      [{ tr: 'Kütle', en: 'Mass' }, { tr: '~4,3 milyon Güneş', en: '~4.3 million Suns' }],
      [{ tr: 'Olay ufku çapı', en: 'Event horizon diameter' }, { tr: '~25 milyon km', en: '~25 million km' }],
      [{ tr: 'Takımyıldız', en: 'Constellation' }, { tr: 'Yay (Sagittarius)', en: 'Archer (Sagittarius)' }],
    ],
    facts: {
      tr: [
        'Event Horizon Telescope, 2022’de Sgr A*’nın ilk görüntüsünü yayımladı.',
        'S2 yıldızı kara deliğin çevresini 16 yılda bir dolanır; ölçümleri 2020 Nobel Fizik Ödülü’ne katkı sağladı.',
        'Merkezle aramızdaki toz, görünür ışığı neredeyse tamamen soğurur; merkez kızılötesi ve radyo dalgalarıyla incelenir.',
      ],
      en: [
        'The Event Horizon Telescope released the first image of Sgr A* in 2022.',
        'The star S2 orbits the black hole every 16 years; its measurements contributed to the 2020 Nobel Prize in Physics.',
        'Dust between us and the center absorbs almost all visible light; the center is studied in infrared and radio.',
      ],
    },
  },
  {
    id: 'orion',
    name: { tr: 'Orion Bulutsusu (M42)', en: 'Orion Nebula (M42)' },
    type: { tr: 'Yıldız doğum bölgesi', en: 'Star-forming region' },
    l: 209.01, b: -19.38, distLy: 1344,
    color: '#ff7fb0',
    view: 8,
    description: {
      tr: 'Bize en yakın büyük yıldız doğum bölgesi. Avcı takımyıldızının kılıcında çıplak gözle bulanık bir leke olarak görülür.',
      en: 'The nearest large star-forming region. It is visible to the naked eye as a fuzzy patch in the sword of Orion.',
    },
    stats: [
      [{ tr: 'Çap', en: 'Diameter' }, { tr: '~24 ışık yılı', en: '~24 light-years' }],
      [{ tr: 'Yaş', en: 'Age' }, { tr: '~2 milyon yıl', en: '~2 million years' }],
      [{ tr: 'Takımyıldız', en: 'Constellation' }, { tr: 'Avcı (Orion)', en: 'Hunter (Orion)' }],
    ],
    facts: {
      tr: [
        'Merkezindeki Trapez kümesinin sıcak genç yıldızları bulutsuyu aydınlatır.',
        'Bulutsuda, çevresinde gezegen oluşan yüzlerce genç yıldız diski görüntülendi.',
      ],
      en: [
        'The hot young stars of the Trapezium cluster at its heart light up the nebula.',
        'Hundreds of young stars with planet-forming disks have been imaged in the nebula.',
      ],
    },
  },
  {
    id: 'pleiades',
    name: { tr: 'Ülker (M45)', en: 'Pleiades (M45)' },
    type: { tr: 'Açık yıldız kümesi', en: 'Open star cluster' },
    l: 166.57, b: -23.52, distLy: 444,
    color: '#9cc4ff',
    view: 6,
    description: {
      tr: 'Boğa takımyıldızında, çıplak gözle görülen en tanınmış yıldız kümesi. Aynı gaz bulutundan birlikte doğmuş genç, sıcak mavi yıldızlardan oluşur.',
      en: 'The best-known naked-eye star cluster, in Taurus. It consists of young, hot blue stars born together from the same gas cloud.',
    },
    stats: [
      [{ tr: 'Yıldız sayısı', en: 'Number of stars' }, { tr: '1.000’den fazla', en: 'more than 1,000' }],
      [{ tr: 'Yaş', en: 'Age' }, { tr: '~100 milyon yıl', en: '~100 million years' }],
      [{ tr: 'Takımyıldız', en: 'Constellation' }, { tr: 'Boğa (Taurus)', en: 'Bull (Taurus)' }],
    ],
    facts: {
      tr: [
        'Yıldızları saran mavi ışıltı, kümenin içinden geçtiği bir toz bulutundan yansıyan ışıktır.',
        'Kümenin yıldızları birkaç yüz milyon yıl içinde birbirinden uzaklaşarak dağılacak.',
      ],
      en: [
        'The blue glow around the stars is light reflected from a dust cloud the cluster is passing through.',
        'Its stars will drift apart and disperse within a few hundred million years.',
      ],
    },
  },
  {
    id: 'eagle',
    name: { tr: 'Kartal Bulutsusu (M16)', en: 'Eagle Nebula (M16)' },
    type: { tr: 'Yıldız doğum bölgesi', en: 'Star-forming region' },
    l: 16.95, b: 0.79, distLy: 5700,
    color: '#ff9a7a',
    view: 10,
    description: {
      tr: 'Yay–Karina Kolu’nda, genç bir yıldız kümesini saran gaz bulutu. İçindeki “Yaratılış Sütunları” astronominin en ünlü görüntülerinden biridir.',
      en: 'A gas cloud surrounding a young star cluster in the Sagittarius–Carina Arm. Its “Pillars of Creation” are among the most famous images in astronomy.',
    },
    stats: [
      [{ tr: 'Sütunların boyu', en: 'Pillar length' }, { tr: '~4–5 ışık yılı', en: '~4–5 light-years' }],
      [{ tr: 'Takımyıldız', en: 'Constellation' }, { tr: 'Yılan (Serpens)', en: 'Serpent (Serpens)' }],
    ],
    facts: {
      tr: [
        'Yaratılış Sütunları 1995’te Hubble, 2022’de James Webb tarafından görüntülendi.',
        'Sütunlar, yakındaki sıcak yıldızların ışınımıyla yavaş yavaş aşınıyor.',
      ],
      en: [
        'The Pillars of Creation were imaged by Hubble in 1995 and by James Webb in 2022.',
        'The pillars are slowly being eroded by radiation from nearby hot stars.',
      ],
    },
  },
  {
    id: 'lagoon',
    name: { tr: 'Lagün Bulutsusu (M8)', en: 'Lagoon Nebula (M8)' },
    type: { tr: 'Yıldız doğum bölgesi', en: 'Star-forming region' },
    l: 6.0, b: -1.2, distLy: 4100,
    color: '#ff86a8',
    view: 9,
    description: {
      tr: 'Yay takımyıldızında, karanlık bir gökyüzünde çıplak gözle görülebilen büyük bir yıldız doğum bölgesi.',
      en: 'A large star-forming region in Sagittarius, visible to the naked eye under dark skies.',
    },
    stats: [
      [{ tr: 'Boyut', en: 'Size' }, { tr: '~110 × 50 ışık yılı', en: '~110 × 50 light-years' }],
      [{ tr: 'Takımyıldız', en: 'Constellation' }, { tr: 'Yay (Sagittarius)', en: 'Archer (Sagittarius)' }],
    ],
    facts: {
      tr: ['Ortasından geçen karanlık toz şeridi ona “lagün” adını kazandırdı.'],
      en: ['The dark dust lane crossing its middle earned it the name “lagoon”.'],
    },
  },
  {
    id: 'carina',
    name: { tr: 'Karina Bulutsusu', en: 'Carina Nebula' },
    type: { tr: 'Yıldız doğum bölgesi', en: 'Star-forming region' },
    l: 287.6, b: -0.6, distLy: 8500,
    color: '#ff8f6b',
    view: 10,
    description: {
      tr: 'Galaksinin en büyük ve en parlak bulutsularından biri. Bilinen en kütleli yıldızlardan bazılarına, bu arada Eta Carinae’ye ev sahipliği yapar.',
      en: 'One of the largest and brightest nebulae in the Galaxy, home to some of the most massive stars known, including Eta Carinae.',
    },
    stats: [
      [{ tr: 'Çap', en: 'Diameter' }, { tr: '~300 ışık yılı', en: '~300 light-years' }],
      [{ tr: 'Takımyıldız', en: 'Constellation' }, { tr: 'Karina (Carina)', en: 'Keel (Carina)' }],
    ],
    facts: {
      tr: [
        'Eta Carinae 1843’teki “Büyük Patlama”sında birkaç yıl boyunca gökyüzünün en parlak yıldızlarından biri oldu.',
        'Orion Bulutsusu’ndan yaklaşık dört kat büyüktür.',
      ],
      en: [
        'During its 1843 “Great Eruption”, Eta Carinae briefly became one of the brightest stars in the sky.',
        'It is about four times larger than the Orion Nebula.',
      ],
    },
  },
  {
    id: 'crab',
    name: { tr: 'Yengeç Bulutsusu (M1)', en: 'Crab Nebula (M1)' },
    type: { tr: 'Süpernova kalıntısı', en: 'Supernova remnant' },
    l: 184.56, b: -5.78, distLy: 6500,
    color: '#8fd3ff',
    view: 8,
    description: {
      tr: '1054 yılında gözlenen bir süpernova patlamasının genişleyen kalıntısı. Merkezinde hızla dönen bir nötron yıldızı (pulsar) bulunur.',
      en: 'The expanding remains of a supernova observed in the year 1054. A rapidly spinning neutron star (pulsar) lies at its center.',
    },
    stats: [
      [{ tr: 'Çap', en: 'Diameter' }, { tr: '~11 ışık yılı', en: '~11 light-years' }],
      [{ tr: 'Pulsar dönüşü', en: 'Pulsar spin' }, { tr: 'saniyede ~30 tur', en: '~30 turns per second' }],
      [{ tr: 'Takımyıldız', en: 'Constellation' }, { tr: 'Boğa (Taurus)', en: 'Bull (Taurus)' }],
    ],
    facts: {
      tr: [
        'Çinli gökbilimciler 1054’teki patlamayı kaydetti; yıldız haftalarca gündüz bile görülebildi.',
        'Bulutsu hâlâ saniyede yaklaşık 1.500 km hızla genişliyor.',
      ],
      en: [
        'Chinese astronomers recorded the 1054 explosion; the star was visible even in daylight for weeks.',
        'The nebula is still expanding at about 1,500 km per second.',
      ],
    },
  },
  {
    id: 'cygx1',
    name: { tr: 'Cygnus X-1', en: 'Cygnus X-1' },
    type: { tr: 'Yıldız kütleli kara delik', en: 'Stellar-mass black hole' },
    l: 71.33, b: 3.07, distLy: 7200,
    color: '#b59cff',
    view: 8,
    description: {
      tr: 'Mavi bir süperdev yıldızla çift sistem oluşturan bir kara delik. Varlığı genel kabul gören ilk kara delik oldu.',
      en: 'A black hole in a binary system with a blue supergiant star. It was the first black hole to be widely accepted as real.',
    },
    stats: [
      [{ tr: 'Kütle', en: 'Mass' }, { tr: '~21 Güneş', en: '~21 Suns' }],
      [{ tr: 'Yörünge süresi', en: 'Orbital period' }, { tr: '5,6 gün', en: '5.6 days' }],
      [{ tr: 'Takımyıldız', en: 'Constellation' }, { tr: 'Kuğu (Cygnus)', en: 'Swan (Cygnus)' }],
    ],
    facts: {
      tr: ['Stephen Hawking, 1974’te Cygnus X-1’in kara delik olmadığına dair Kip Thorne ile iddiaya girdi — ve 1990’da kaybettiğini kabul etti.'],
      en: ['In 1974 Stephen Hawking bet Kip Thorne that Cygnus X-1 was not a black hole — and conceded in 1990.'],
    },
  },
  {
    id: 'omegacen',
    name: { tr: 'Omega Centauri', en: 'Omega Centauri' },
    type: { tr: 'Küresel yıldız kümesi', en: 'Globular cluster' },
    l: 309.1, b: 14.97, distLy: 17_090,
    color: '#ffe3a8',
    view: 12,
    description: {
      tr: 'Samanyolu’nun en büyük küresel kümesi: yaklaşık 10 milyon yaşlı yıldız. Galaksimizin yuttuğu bir cüce galaksinin çekirdeği olabilir.',
      en: 'The Milky Way’s largest globular cluster: about 10 million old stars. It may be the core of a dwarf galaxy our Galaxy swallowed.',
    },
    stats: [
      [{ tr: 'Yıldız sayısı', en: 'Number of stars' }, { tr: '~10 milyon', en: '~10 million' }],
      [{ tr: 'Çap', en: 'Diameter' }, { tr: '~150 ışık yılı', en: '~150 light-years' }],
      [{ tr: 'Yaş', en: 'Age' }, { tr: '~11,5 milyar yıl', en: '~11.5 billion years' }],
    ],
    facts: {
      tr: ['2024’te merkezindeki hızlı yıldızlar, orta kütleli bir kara deliğin varlığına güçlü kanıt sağladı.'],
      en: ['In 2024, fast-moving stars at its center provided strong evidence for an intermediate-mass black hole.'],
    },
  },
  {
    id: 'm13',
    name: { tr: 'Herkül Kümesi (M13)', en: 'Hercules Cluster (M13)' },
    type: { tr: 'Küresel yıldız kümesi', en: 'Globular cluster' },
    l: 59.01, b: 40.91, distLy: 22_200,
    color: '#ffe9b8',
    view: 12,
    description: {
      tr: 'Kuzey gökyüzünün en parlak küresel kümesi; galaksinin diskinin çok üstünde, halede dolanan yüz binlerce yaşlı yıldız.',
      en: 'The brightest globular cluster in the northern sky: hundreds of thousands of old stars orbiting in the halo, far above the disk.',
    },
    stats: [
      [{ tr: 'Yıldız sayısı', en: 'Number of stars' }, { tr: '~300.000', en: '~300,000' }],
      [{ tr: 'Çap', en: 'Diameter' }, { tr: '~145 ışık yılı', en: '~145 light-years' }],
    ],
    facts: {
      tr: ['1974’te Arecibo radyo teleskobuyla insanlığın tanıtım mesajı M13’e doğru gönderildi; mesaj oraya ~22.000 yıl sonra ulaşacak.'],
      en: ['In 1974 the Arecibo radio telescope beamed humanity’s message toward M13; it will arrive in ~22,000 years.'],
    },
  },
  {
    id: 'lmc',
    name: { tr: 'Büyük Macellan Bulutu', en: 'Large Magellanic Cloud' },
    type: { tr: 'Uydu galaksi', en: 'Satellite galaxy' },
    l: 280.47, b: -32.89, distLy: 163_000,
    color: '#a9c8ff',
    view: 260,
    model: { kind: 'irregular', radius: 4.9, n: 9000, bar: true },
    description: {
      tr: 'Samanyolu’nun en büyük uydu galaksisi. Güney yarımkürede çıplak gözle bulut gibi görülür.',
      en: 'The largest satellite galaxy of the Milky Way. From the Southern Hemisphere it looks like a detached cloud to the naked eye.',
    },
    stats: [
      [{ tr: 'Çap', en: 'Diameter' }, { tr: '~32.000 ışık yılı', en: '~32,000 light-years' }],
      [{ tr: 'Yıldız sayısı', en: 'Number of stars' }, { tr: '~30 milyar', en: '~30 billion' }],
    ],
    facts: {
      tr: [
        'İçindeki Tarantula Bulutsusu, Yerel Grup’taki en aktif yıldız doğum bölgesidir.',
        '1987’de burada patlayan SN 1987A, teleskop çağında çıplak gözle görülen ilk süpernovaydı.',
      ],
      en: [
        'Its Tarantula Nebula is the most active star-forming region in the Local Group.',
        'SN 1987A, which exploded here in 1987, was the first naked-eye supernova of the telescope era.',
      ],
    },
  },
  {
    id: 'smc',
    name: { tr: 'Küçük Macellan Bulutu', en: 'Small Magellanic Cloud' },
    type: { tr: 'Uydu galaksi', en: 'Satellite galaxy' },
    l: 302.8, b: -44.3, distLy: 200_000,
    color: '#b8d0ff',
    view: 200,
    model: { kind: 'irregular', radius: 2.9, n: 4000 },
    description: {
      tr: 'Büyük Macellan Bulutu’nun küçük komşusu; iki bulut birbirine bir gaz köprüsüyle bağlıdır.',
      en: 'The smaller neighbor of the Large Magellanic Cloud; the two clouds are linked by a bridge of gas.',
    },
    stats: [
      [{ tr: 'Çap', en: 'Diameter' }, { tr: '~19.000 ışık yılı', en: '~19,000 light-years' }],
      [{ tr: 'Yıldız sayısı', en: 'Number of stars' }, { tr: 'birkaç yüz milyon', en: 'a few hundred million' }],
    ],
    facts: {
      tr: ['Adını, 1519–1522 dünya turunda bulutları kaydeden Macellan seferinden alır; ama güney halkları onları çok daha önce biliyordu.'],
      en: ['It is named after Magellan’s 1519–1522 circumnavigation, which recorded the clouds — though southern peoples had known them for far longer.'],
    },
  },
  {
    id: 'localgroup',
    name: { tr: 'Yerel Grup', en: 'Local Group' },
    type: { tr: 'Galaksi grubu', en: 'Galaxy group' },
    color: '#9fb4d8',
    view: 31000,
    description: {
      tr: 'Samanyolu, Andromeda ve Üçgen galaksisinin başını çektiği, kütle çekimiyle birbirine bağlı 80’den fazla galaksiden oluşan topluluk. Galaksilerin çoğu, iki büyük sarmalın çevresinde dolanan sönük cüce galaksilerdir.',
      en: 'A gravitationally bound family of more than 80 galaxies, led by the Milky Way, Andromeda and Triangulum. Most of its members are faint dwarf galaxies orbiting the two large spirals.',
    },
    stats: [
      [{ tr: 'Çap', en: 'Diameter' }, { tr: '~10 milyon ışık yılı', en: '~10 million light-years' }],
      [{ tr: 'Galaksi sayısı', en: 'Number of galaxies' }, { tr: '80’den fazla', en: 'more than 80' }],
      [{ tr: 'Toplam kütle', en: 'Total mass' }, { tr: '~2–3 trilyon Güneş', en: '~2–3 trillion Suns' }],
    ],
    facts: {
      tr: [
        'Yerel Grup, Başak Kümesi’nin çevresindeki Yerel Üstküme’nin (Laniakea’nın bir parçası) küçük bir üyesidir.',
        'Yeni cüce galaksiler hâlâ keşfediliyor: çoğu birkaç bin yıldızdan oluşacak kadar sönük.',
      ],
      en: [
        'The Local Group is a small member of the Local Supercluster around the Virgo Cluster, part of Laniakea.',
        'New dwarf galaxies are still being discovered — many are so faint they contain only a few thousand stars.',
      ],
    },
  },
  {
    id: 'andromeda',
    name: { tr: 'Andromeda Galaksisi (M31)', en: 'Andromeda Galaxy (M31)' },
    type: { tr: 'Sarmal galaksi (SA(s)b)', en: 'Spiral galaxy (SA(s)b)' },
    l: 121.17, b: -21.57, distLy: 2_500_000,
    color: '#e8d2a8',
    view: 2600,
    description: {
      tr: 'Yerel Grup’un en büyük galaksisi ve en yakın büyük komşumuz. Karanlık bir gökyüzünde, çıplak gözle görülebilen en uzak cisimlerden biridir: gördüğünüz ışık 2,5 milyon yıl önce yola çıktı.',
      en: 'The largest galaxy in the Local Group and our nearest large neighbor. Under dark skies it is one of the most distant objects visible to the naked eye: its light left 2.5 million years ago.',
    },
    stats: [
      [{ tr: 'Disk çapı', en: 'Disk diameter' }, { tr: '~150.000 ışık yılı', en: '~150,000 light-years' }],
      [{ tr: 'Yıldız sayısı', en: 'Number of stars' }, { tr: '~1 trilyon', en: '~1 trillion' }],
      [{ tr: 'Yaklaşma hızı', en: 'Approach speed' }, { tr: '~110 km/s', en: '~110 km/s' }],
      [{ tr: 'Takımyıldız', en: 'Constellation' }, { tr: 'Andromeda', en: 'Andromeda' }],
    ],
    facts: {
      tr: [
        'Edwin Hubble 1923’te Andromeda’daki değişen yıldızların uzaklığını ölçerek onun ayrı bir galaksi olduğunu kanıtladı.',
        'Samanyolu ile Andromeda yaklaşık 4–5 milyar yıl sonra çarpışıp tek bir dev eliptik galaksiye dönüşebilir.',
        'Gökyüzünde Ay’ın yaklaşık altı katı genişliğinde yer kaplar, ama yalnızca parlak çekirdeği çıplak gözle seçilebilir.',
      ],
      en: [
        'In 1923 Edwin Hubble measured the distance to variable stars in Andromeda, proving it is a separate galaxy.',
        'The Milky Way and Andromeda may collide in about 4–5 billion years and merge into one giant elliptical galaxy.',
        'It spans about six full Moons across the sky, but only its bright core is visible to the naked eye.',
      ],
    },
    model: { kind: 'spiral', radius: 24, scale: 5.3, arms: 2, pitch: 7, bulge: 1.6, inc: 77, pa: 38, ra: 10.6847, dec: 41.269, n: 70000, grand: 0.75 },
  },
  {
    id: 'm32',
    name: { tr: 'M32', en: 'M32' },
    type: { tr: 'Cüce eliptik galaksi', en: 'Dwarf elliptical galaxy' },
    l: 121.15, b: -21.98, distLy: 2_490_000,
    color: '#ffdcae',
    view: 140,
    description: {
      tr: 'Andromeda’nın yanı başında, küçük ama çok yoğun bir eliptik galaksi. Andromeda’nın kütle çekimi dış yıldızlarını sıyırmış olabilir.',
      en: 'A small but very dense elliptical galaxy right next to Andromeda. Andromeda’s gravity may have stripped away its outer stars.',
    },
    stats: [
      [{ tr: 'Çap', en: 'Diameter' }, { tr: '~6.500 ışık yılı', en: '~6,500 light-years' }],
      [{ tr: 'Yıldız sayısı', en: 'Number of stars' }, { tr: '~3 milyar', en: '~3 billion' }],
    ],
    facts: {
      tr: ['Merkezinde yaklaşık 2,5 milyon Güneş kütlesinde bir kara delik olduğu düşünülüyor.'],
      en: ['It is thought to host a black hole of about 2.5 million solar masses at its center.'],
    },
    model: { kind: 'elliptical', axes: [0.7, 0.55, 0.55], n: 3000, bright: 1.2 },
  },
  {
    id: 'm110',
    name: { tr: 'M110', en: 'M110' },
    type: { tr: 'Cüce eliptik galaksi', en: 'Dwarf elliptical galaxy' },
    l: 120.72, b: -21.14, distLy: 2_690_000,
    color: '#f2dcb8',
    view: 260,
    description: {
      tr: 'Andromeda’nın en parlak uydularından biri; sönük ve yaygın bir eliptik galaksi.',
      en: 'One of Andromeda’s brightest satellites, a faint and diffuse elliptical galaxy.',
    },
    stats: [
      [{ tr: 'Çap', en: 'Diameter' }, { tr: '~17.000 ışık yılı', en: '~17,000 light-years' }],
      [{ tr: 'Yıldız sayısı', en: 'Number of stars' }, { tr: '~10 milyar', en: '~10 billion' }],
    ],
    facts: {
      tr: ['Charles Messier 1773’te gözlemlemesine rağmen kataloğuna eklenmedi; M110 numarası 1967’de verildi.'],
      en: ['Charles Messier observed it in 1773 but never added it to his catalog; it was numbered M110 in 1967.'],
    },
    model: { kind: 'elliptical', axes: [2.6, 1.4, 1.2], n: 3500, bright: 0.6 },
  },
  {
    id: 'm33',
    name: { tr: 'Üçgen Galaksisi (M33)', en: 'Triangulum Galaxy (M33)' },
    type: { tr: 'Sarmal galaksi (SA(s)cd)', en: 'Spiral galaxy (SA(s)cd)' },
    l: 133.61, b: -31.33, distLy: 2_730_000,
    color: '#b9cdf5',
    view: 700,
    description: {
      tr: 'Yerel Grup’un üçüncü büyük galaksisi. Gevşek sarmal kolları, yoğun yıldız doğum bölgeleriyle doludur.',
      en: 'The third-largest galaxy in the Local Group. Its loosely wound arms are full of intense star-forming regions.',
    },
    stats: [
      [{ tr: 'Disk çapı', en: 'Disk diameter' }, { tr: '~60.000 ışık yılı', en: '~60,000 light-years' }],
      [{ tr: 'Yıldız sayısı', en: 'Number of stars' }, { tr: '~40 milyar', en: '~40 billion' }],
      [{ tr: 'Takımyıldız', en: 'Constellation' }, { tr: 'Üçgen (Triangulum)', en: 'Triangle (Triangulum)' }],
    ],
    facts: {
      tr: [
        'Çok karanlık bir gökyüzünde çıplak gözle görülebilen en uzak cisim olarak kabul edilir.',
        'İçindeki NGC 604, Orion Bulutsusu’ndan yaklaşık 40 kat büyük bir yıldız doğum bölgesidir.',
      ],
      en: [
        'Under exceptionally dark skies it is considered the most distant object visible to the naked eye.',
        'Its NGC 604 is a star-forming region about 40 times larger than the Orion Nebula.',
      ],
    },
    model: { kind: 'spiral', radius: 9, scale: 1.8, arms: 2, pitch: 24, bulge: 0.3, inc: 55, pa: 23, ra: 23.4621, dec: 30.6599, n: 26000, grand: 0.6 },
  },
  {
    id: 'sgrdsph',
    name: { tr: 'Yay Cüce Galaksisi', en: 'Sagittarius Dwarf Galaxy' },
    type: { tr: 'Cüce küresel galaksi', en: 'Dwarf spheroidal galaxy' },
    l: 5.6, b: -14.2, distLy: 65_000,
    color: '#e6cfa6',
    view: 220,
    description: {
      tr: 'Samanyolu’na en yakın galaksilerden biri; galaksimizin kütle çekimiyle parçalanıyor ve yıldızları gökyüzünü saran uzun bir akıntıya yayılıyor.',
      en: 'One of the closest galaxies to the Milky Way. It is being torn apart by our galaxy’s gravity, its stars spread into a long stream that wraps around the sky.',
    },
    stats: [
      [{ tr: 'Boyut', en: 'Size' }, { tr: '~10.000 ışık yılı (gövde)', en: '~10,000 light-years (main body)' }],
      [{ tr: 'Keşif', en: 'Discovered' }, { tr: '1994', en: '1994' }],
    ],
    facts: {
      tr: ['Galaksimizin merkezinin tam arkasında kaldığı için ancak 1994’te fark edildi.'],
      en: ['Because it lies behind the center of our galaxy, it was only noticed in 1994.'],
    },
    model: { kind: 'elliptical', axes: [4.5, 1.2, 1.2], n: 2500, bright: 0.25 },
  },
  {
    id: 'sculptor',
    name: { tr: 'Heykeltıraş Cücesi', en: 'Sculptor Dwarf' },
    type: { tr: 'Cüce küresel galaksi', en: 'Dwarf spheroidal galaxy' },
    l: 287.53, b: -83.16, distLy: 290_000,
    color: '#e2d3b6',
    view: 90,
    description: {
      tr: 'Samanyolu’nun çevresinde dolanan, yaşlı ve sönük yıldızlardan oluşan küçük bir uydu galaksi.',
      en: 'A small satellite galaxy of old, faint stars orbiting the Milky Way.',
    },
    stats: [[{ tr: 'Çap', en: 'Diameter' }, { tr: '~3.000 ışık yılı', en: '~3,000 light-years' }]],
    facts: {
      tr: ['1937’de keşfedilen ilk cüce küresel galaksidir.'],
      en: ['Discovered in 1937, it was the first dwarf spheroidal galaxy ever found.'],
    },
    model: { kind: 'elliptical', axes: [0.6, 0.45, 0.45], n: 900, bright: 0.35 },
  },
  {
    id: 'fornax',
    name: { tr: 'Ocak Cücesi', en: 'Fornax Dwarf' },
    type: { tr: 'Cüce küresel galaksi', en: 'Dwarf spheroidal galaxy' },
    l: 237.1, b: -65.7, distLy: 460_000,
    color: '#e8d6b4',
    view: 120,
    description: {
      tr: 'Samanyolu’nun en parlak cüce küresel uydularından biri; kendine ait altı küresel kümesi vardır.',
      en: 'One of the Milky Way’s brightest dwarf spheroidal satellites, with six globular clusters of its own.',
    },
    stats: [[{ tr: 'Çap', en: 'Diameter' }, { tr: '~6.000 ışık yılı', en: '~6,000 light-years' }]],
    facts: {
      tr: ['Kendi küresel kümelerine sahip olması, karanlık madde dağılımı hakkında ipuçları verir.'],
      en: ['Its own globular clusters offer clues about how its dark matter is distributed.'],
    },
    model: { kind: 'elliptical', axes: [1.0, 0.7, 0.7], n: 1400, bright: 0.35 },
  },
  {
    id: 'leo1',
    name: { tr: 'Aslan I', en: 'Leo I' },
    type: { tr: 'Cüce küresel galaksi', en: 'Dwarf spheroidal galaxy' },
    l: 225.99, b: 49.11, distLy: 820_000,
    color: '#e8d8bb',
    view: 80,
    description: {
      tr: 'Samanyolu’nun en uzak uydularından biri. Gökyüzünde parlak Regulus yıldızının hemen yanında görünür.',
      en: 'One of the Milky Way’s most distant satellites, appearing right next to the bright star Regulus.',
    },
    stats: [[{ tr: 'Çap', en: 'Diameter' }, { tr: '~2.000 ışık yılı', en: '~2,000 light-years' }]],
    facts: {
      tr: ['Regulus’un parlaklığı yüzünden gözlemlenmesi zordur; 1950’de keşfedildi.'],
      en: ['The glare of Regulus makes it hard to observe; it was discovered in 1950.'],
    },
    model: { kind: 'elliptical', axes: [0.45, 0.35, 0.35], n: 700, bright: 0.35 },
  },
  {
    id: 'ngc6822',
    name: { tr: 'Barnard Galaksisi (NGC 6822)', en: 'Barnard’s Galaxy (NGC 6822)' },
    type: { tr: 'Düzensiz cüce galaksi', en: 'Irregular dwarf galaxy' },
    l: 25.34, b: -18.4, distLy: 1_600_000,
    color: '#b7cdf2',
    view: 180,
    description: {
      tr: 'Yay takımyıldızı yönünde, parlak yıldız doğum bölgelerine sahip düzensiz bir cüce galaksi.',
      en: 'An irregular dwarf galaxy toward Sagittarius, with bright star-forming regions.',
    },
    stats: [[{ tr: 'Çap', en: 'Diameter' }, { tr: '~7.000 ışık yılı', en: '~7,000 light-years' }]],
    facts: {
      tr: ['Hubble, Andromeda’dan önce, 1925’te bu galaksinin de Samanyolu dışında olduğunu gösterdi.'],
      en: ['In 1925 Hubble showed that this galaxy, too, lies outside the Milky Way.'],
    },
    model: { kind: 'irregular', radius: 1.1, n: 1800 },
  },
  {
    id: 'ic1613',
    name: { tr: 'IC 1613', en: 'IC 1613' },
    type: { tr: 'Düzensiz cüce galaksi', en: 'Irregular dwarf galaxy' },
    l: 129.73, b: -60.58, distLy: 2_380_000,
    color: '#bccff0',
    view: 220,
    description: {
      tr: 'Balina takımyıldızı yönünde, sönük ve düzensiz bir cüce galaksi. Arada çok az toz olduğu için yıldızları net incelenebilir.',
      en: 'A faint irregular dwarf galaxy toward Cetus. Little dust lies in the way, so its stars can be studied clearly.',
    },
    stats: [[{ tr: 'Çap', en: 'Diameter' }, { tr: '~10.000 ışık yılı', en: '~10,000 light-years' }]],
    facts: {
      tr: ['Gökbilimciler bu galaksiyi değişen yıldızlarla uzaklık ölçümlerini sınamak için sıkça kullanır.'],
      en: ['Astronomers often use it to test distance measurements based on variable stars.'],
    },
    model: { kind: 'irregular', radius: 1.5, n: 1800 },
  },
  {
    id: 'wlm',
    name: { tr: 'WLM', en: 'WLM' },
    type: { tr: 'Düzensiz cüce galaksi', en: 'Irregular dwarf galaxy' },
    l: 75.86, b: -73.62, distLy: 3_040_000,
    color: '#c1d2ef',
    view: 220,
    description: {
      tr: 'Yerel Grup’un dış kenarında, tek başına duran bir cüce galaksi. Adı keşfine katkıda bulunan Wolf, Lundmark ve Melotte’den gelir.',
      en: 'A dwarf galaxy standing alone at the outer edge of the Local Group, named after Wolf, Lundmark and Melotte.',
    },
    stats: [[{ tr: 'Çap', en: 'Diameter' }, { tr: '~8.000 ışık yılı', en: '~8,000 light-years' }]],
    facts: {
      tr: ['Başka hiçbir galaksiyle etkileşmediği için “bozulmamış” bir cüce galaksinin örneği sayılır.'],
      en: ['Having never interacted with another galaxy, it is considered an example of a “pristine” dwarf galaxy.'],
    },
    model: { kind: 'irregular', radius: 1.3, n: 1500 },
  },
]

export const GALAXY_MAP = Object.fromEntries(GALAXY_OBJECTS.map((o) => [o.id, o]))

/** Nesnenin sahne konumu */
export function objectPosition(o: GalaxyObject, out = new Vector3()) {
  if (o.id === 'milkyway') return out.copy(GC_POS)
  // Yerel Grup'un ağırlık merkezi: Samanyolu ile Andromeda arasında, Andromeda'ya biraz daha yakın
  if (o.id === 'localgroup') return galPosition(121.17, -21.57, 2_500_000, out).lerp(GC_POS, 0.45)
  return galPosition(o.l!, o.b!, o.distLy!, out)
}

