import { Vector3 } from 'three'
import { poleToScene } from '../lib/orbit'
import type { L } from './bodies'

/**
 * Kozmos görünümü: 1 sahne birimi = 1 milyon ışık yılı, Samanyolu orijinde.
 * Eksenler diğer görünümlerle aynı (ekliptik); yönler RA/Dec'ten.
 */

export type CosmosKind = 'here' | 'galaxy' | 'cluster' | 'supercluster' | 'void' | 'edge'

export interface CosmosObject {
  id: string
  name: L
  type: L
  kind: CosmosKind
  ra: number
  dec: number
  /** Uzaklık (milyon ışık yılı) */
  dist: number
  /** Yapının yaklaşık yarıçapı (milyon ışık yılı); küre/halka olarak çizilir */
  radius?: number
  color: string
  /** Uçuş uzaklığı (milyon ışık yılı) */
  view: number
  description: L
  stats: [L, L][]
  facts: { tr: string[]; en: string[] }
}

/** Gözlemlenebilir evrenin (eş hareketli) yarıçapı, milyon ışık yılı */
export const OBSERVABLE_RADIUS = 46_500

const s = (tr: string, en: string): L => ({ tr, en })

export const COSMOS_OBJECTS: CosmosObject[] = [
  {
    id: 'here',
    name: s('Samanyolu (buradasınız)', 'Milky Way (you are here)'),
    type: s('Çubuklu sarmal galaksi', 'Barred spiral galaxy'),
    kind: 'here', ra: 0, dec: 0, dist: 0, color: '#ffd27a', view: 4,
    description: s(
      'Bu ölçekte galaksimiz tek bir ışık noktası. Çevrenizdeki her nokta, her biri milyarlarca yıldız barındıran bir galaksi.',
      'At this scale our galaxy is a single point of light. Every dot around you is a galaxy holding billions of stars.',
    ),
    stats: [
      [s('Çap', 'Diameter'), s('~100.000 ışık yılı', '~100,000 light-years')],
      [s('Yıldız sayısı', 'Number of stars'), s('100–400 milyar', '100–400 billion')],
    ],
    facts: {
      tr: ['Galaksimiz, saniyede ~600 km hızla Büyük Çekici yönüne doğru, kozmik mikrodalga arka plana göre hareket ediyor.'],
      en: ['Relative to the cosmic microwave background, our galaxy moves at ~600 km/s toward the Great Attractor region.'],
    },
  },
  {
    id: 'localgroup',
    name: s('Yerel Grup', 'Local Group'),
    type: s('Galaksi grubu', 'Galaxy group'),
    kind: 'cluster', ra: 10.68, dec: 41.27, dist: 1.1, radius: 5, color: '#9fb4d8', view: 14,
    description: s(
      'Samanyolu, Andromeda ve Üçgen galaksisiyle 80’den fazla cüce galaksiden oluşan küçük grubumuz. Galaksi görünümünde ayrıntılı olarak gezilebilir.',
      'Our small group: the Milky Way, Andromeda, Triangulum and more than 80 dwarf galaxies. It can be explored in detail in the Galaxy view.',
    ),
    stats: [
      [s('Çap', 'Diameter'), s('~10 milyon ışık yılı', '~10 million light-years')],
      [s('Galaksi sayısı', 'Number of galaxies'), s('80’den fazla', 'more than 80')],
    ],
    facts: {
      tr: ['Yerel Grup, Başak Kümesi’ne doğru düşen küçük gruplardan biridir.'],
      en: ['The Local Group is one of many small groups falling toward the Virgo Cluster.'],
    },
  },
  {
    id: 'm81',
    name: s('Bode Galaksisi (M81)', 'Bode’s Galaxy (M81)'),
    type: s('Sarmal galaksi', 'Spiral galaxy'),
    kind: 'galaxy', ra: 148.888, dec: 69.065, dist: 11.8, color: '#e8d2a8', view: 3,
    description: s(
      'En yakın galaksi gruplarından birinin lideri. Komşusu Puro Galaksisi (M82) ile kütle çekimsel etkileşimi, M82’de şiddetli yıldız oluşumunu tetikliyor.',
      'The leader of one of the nearest galaxy groups. Its gravitational tug-of-war with the Cigar Galaxy (M82) drives a burst of star formation in M82.',
    ),
    stats: [[s('Takımyıldız', 'Constellation'), s('Büyükayı', 'Ursa Major')]],
    facts: {
      tr: ['İyi bir dürbünle görülebilen en parlak galaksilerdendir.'],
      en: ['One of the brightest galaxies visible with good binoculars.'],
    },
  },
  {
    id: 'cena',
    name: s('Erboğa A (NGC 5128)', 'Centaurus A (NGC 5128)'),
    type: s('Dev eliptik / radyo galaksi', 'Giant elliptical / radio galaxy'),
    kind: 'galaxy', ra: 201.366, dec: -43.019, dist: 12, color: '#ffcf9a', view: 3,
    description: s(
      'Bir sarmal galaksiyi yutmuş dev bir eliptik galaksi; ortasından geçen toz şeridi bu birleşmenin izi. Merkezindeki kara delikten çıkan jetler bir milyon ışık yılı boyunca uzanır.',
      'A giant elliptical galaxy that swallowed a spiral; the dust lane across its middle is the scar of that merger. Jets from its central black hole stretch for a million light-years.',
    ),
    stats: [[s('Merkezdeki kara delik', 'Central black hole'), s('~55 milyon Güneş', '~55 million Suns')]],
    facts: {
      tr: ['Gökyüzündeki en parlak radyo kaynaklarından biridir.'],
      en: ['It is one of the brightest radio sources in the sky.'],
    },
  },
  {
    id: 'm101',
    name: s('Fırıldak Galaksisi (M101)', 'Pinwheel Galaxy (M101)'),
    type: s('Sarmal galaksi', 'Spiral galaxy'),
    kind: 'galaxy', ra: 210.802, dec: 54.349, dist: 20.9, color: '#cfe0ff', view: 3,
    description: s(
      'Yüzünü bize dönmüş, Samanyolu’ndan neredeyse iki kat büyük bir sarmal galaksi.',
      'A face-on spiral galaxy almost twice the size of the Milky Way.',
    ),
    stats: [[s('Çap', 'Diameter'), s('~170.000 ışık yılı', '~170,000 light-years')]],
    facts: {
      tr: ['2011’de içinde patlayan SN 2011fe, son on yılların en yakın Ia türü süpernovasıydı.'],
      en: ['SN 2011fe, which exploded in it in 2011, was the nearest type Ia supernova in decades.'],
    },
  },
  {
    id: 'm51',
    name: s('Girdap Galaksisi (M51)', 'Whirlpool Galaxy (M51)'),
    type: s('Etkileşen sarmal galaksi', 'Interacting spiral galaxy'),
    kind: 'galaxy', ra: 202.47, dec: 47.195, dist: 23, color: '#cfe0ff', view: 3,
    description: s(
      'Sarmal yapısı keşfedilen ilk galaksi (Lord Rosse, 1845). Küçük komşusu NGC 5195’in çekimi kollarını belirginleştiriyor.',
      'The first galaxy whose spiral structure was recognised (Lord Rosse, 1845). Its small companion NGC 5195 sharpens its arms with its pull.',
    ),
    stats: [[s('Takımyıldız', 'Constellation'), s('Av Köpekleri', 'Canes Venatici')]],
    facts: { tr: ['İki galaksi yüz milyonlarca yıl içinde birleşecek.'], en: ['The two galaxies will merge over hundreds of millions of years.'] },
  },
  {
    id: 'm104',
    name: s('Sombrero Galaksisi (M104)', 'Sombrero Galaxy (M104)'),
    type: s('Sarmal galaksi', 'Spiral galaxy'),
    kind: 'galaxy', ra: 189.998, dec: -11.623, dist: 31.1, color: '#ffe0b0', view: 3,
    description: s(
      'Neredeyse yan duran diskindeki kalın toz halkası ve parlak şişkinliğiyle şapkaya benzeyen galaksi.',
      'Seen almost edge-on, its thick ring of dust and bright bulge make it look like a hat.',
    ),
    stats: [[s('Merkezdeki kara delik', 'Central black hole'), s('~1 milyar Güneş', '~1 billion Suns')]],
    facts: { tr: ['Yaklaşık 2.000 küresel yıldız kümesine sahip.'], en: ['It has around 2,000 globular star clusters.'] },
  },
  {
    id: 'm87',
    name: s('M87 (Başak A)', 'M87 (Virgo A)'),
    type: s('Dev eliptik galaksi', 'Giant elliptical galaxy'),
    kind: 'galaxy', ra: 187.706, dec: 12.391, dist: 53.5, color: '#ffcf9a', view: 4,
    description: s(
      'Başak Kümesi’nin merkezindeki dev galaksi. 2019’da Olay Ufku Teleskobu, ilk kara delik görüntüsünü bu galaksinin merkezinden elde etti.',
      'The giant galaxy at the heart of the Virgo Cluster. In 2019 the Event Horizon Telescope captured the first image of a black hole at its center.',
    ),
    stats: [[s('Merkezdeki kara delik', 'Central black hole'), s('~6,5 milyar Güneş', '~6.5 billion Suns')]],
    facts: {
      tr: ['Merkezinden çıkan madde jeti 5.000 ışık yılı uzunluğunda ve ışık hızına yakın hızla ilerliyor.'],
      en: ['A jet of matter 5,000 light-years long shoots from its core at nearly the speed of light.'],
    },
  },
  {
    id: 'virgo',
    name: s('Başak Kümesi', 'Virgo Cluster'),
    type: s('Galaksi kümesi', 'Galaxy cluster'),
    kind: 'cluster', ra: 187.7, dec: 12.4, dist: 54, radius: 7.5, color: '#ffb347', view: 70,
    description: s(
      'Bize en yakın büyük galaksi kümesi: 1.300’den fazla, belki 2.000 galaksi. Yerel Grup dahil çevredeki tüm gruplar ona doğru çekiliyor.',
      'The nearest large galaxy cluster, with more than 1,300 and perhaps 2,000 galaxies. Every group around it, the Local Group included, is being pulled toward it.',
    ),
    stats: [
      [s('Galaksi sayısı', 'Number of galaxies'), s('1.300–2.000', '1,300–2,000')],
      [s('Toplam kütle', 'Total mass'), s('~1,2 × 10¹⁵ Güneş', '~1.2 × 10¹⁵ Suns')],
    ],
    facts: {
      tr: ['Haritada kümenin üyeleri ortak uzaklığa toplandı: aksi hâlde hızlı hareketleri onları görüş doğrultusunda uzun bir “parmak” gibi gösterir.'],
      en: ['On this map the cluster’s members are gathered at a common distance; otherwise their fast motions would smear them into a long “finger” along the line of sight.'],
    },
  },
  {
    id: 'fornax',
    name: s('Fırın Kümesi', 'Fornax Cluster'),
    type: s('Galaksi kümesi', 'Galaxy cluster'),
    kind: 'cluster', ra: 54.62, dec: -35.45, dist: 62, radius: 4, color: '#ffb347', view: 40,
    description: s(
      'Güney gökyüzündeki yakın, sıkı bir küme. Galaksileri Başak Kümesi’ndekinden daha yoğun biçimde merkeze toplanmıştır.',
      'A nearby, compact cluster in the southern sky. Its galaxies are packed more tightly toward the center than in the Virgo Cluster.',
    ),
    stats: [[s('Galaksi sayısı', 'Number of galaxies'), s('~60 büyük + yüzlerce cüce', '~60 large + hundreds of dwarfs')]],
    facts: { tr: ['En parlak üyesi NGC 1316 (Fırın A), güçlü bir radyo galaksidir.'], en: ['Its brightest member, NGC 1316 (Fornax A), is a powerful radio galaxy.'] },
  },
  {
    id: 'localvoid',
    name: s('Yerel Boşluk', 'Local Void'),
    type: s('Kozmik boşluk', 'Cosmic void'),
    kind: 'void', ra: 279.5, dec: 18, dist: 75, radius: 75, color: '#7f8fb0', view: 320,
    description: s(
      'Yerel Grup’un hemen yanında başlayan, galaksiden neredeyse yoksun dev bir bölge. Boşluğun genişlemesi bizi ondan uzağa itiyor.',
      'A vast, nearly galaxy-free region that begins right next to the Local Group. Its expansion is pushing us away from it.',
    ),
    stats: [[s('Çap', 'Diameter'), s('en az ~150 milyon ışık yılı (yaklaşık)', 'at least ~150 million light-years (approx.)')]],
    facts: {
      tr: ['Samanyolu’nun diski arkasında kaldığı için uzun süre fark edilmedi; sınırları hâlâ tartışmalı.'],
      en: ['Hidden behind the disk of the Milky Way, it went unnoticed for a long time; its boundaries are still debated.'],
    },
  },
  {
    id: 'hydra',
    name: s('Suyılanı Kümesi (Abell 1060)', 'Hydra Cluster (Abell 1060)'),
    type: s('Galaksi kümesi', 'Galaxy cluster'),
    kind: 'cluster', ra: 159.18, dec: -27.53, dist: 158, radius: 5, color: '#ffb347', view: 60,
    description: s('Laniakea içindeki büyük kümelerden biri; Hidra–Erboğa Üstkümesi’nin parçası.', 'One of the large clusters within Laniakea, part of the Hydra–Centaurus Supercluster.'),
    stats: [[s('Galaksi sayısı', 'Number of galaxies'), s('~150', '~150')]],
    facts: { tr: ['Sıcak X ışını yayan gazla dolu, oldukça düzenli bir kümedir.'], en: ['A fairly regular cluster filled with hot, X-ray-emitting gas.'] },
  },
  {
    id: 'centaurus',
    name: s('Erboğa Kümesi (Abell 3526)', 'Centaurus Cluster (Abell 3526)'),
    type: s('Galaksi kümesi', 'Galaxy cluster'),
    kind: 'cluster', ra: 192.2, dec: -41.31, dist: 170, radius: 5, color: '#ffb347', view: 60,
    description: s('Hidra–Erboğa Üstkümesi’nin merkezlerinden biri; yüzlerce galaksi barındırır.', 'One of the hubs of the Hydra–Centaurus Supercluster, home to hundreds of galaxies.'),
    stats: [[s('Galaksi sayısı', 'Number of galaxies'), s('yüzlerce', 'hundreds')]],
    facts: { tr: ['Merkezindeki gaz, ağır elementlerce zengindir: milyarlarca yıllık süpernova birikimi.'], en: ['Its central gas is rich in heavy elements, built up by billions of years of supernovae.'] },
  },
  {
    id: 'attractor',
    name: s('Büyük Çekici (Norma Kümesi)', 'Great Attractor (Norma Cluster)'),
    type: s('Kütle yoğunlaşması', 'Mass concentration'),
    kind: 'cluster', ra: 243.89, dec: -60.87, dist: 222, radius: 8, color: '#ff8f6b', view: 80,
    description: s(
      'Yerel evrendeki galaksilerin hareketini yönlendiren kütle yoğunlaşması. Samanyolu’nun diski arkasında, “kaçınma bölgesinde” kaldığı için ancak X ışını ve kızılötesiyle incelenebiliyor.',
      'A concentration of mass that steers the motion of galaxies in the local universe. It lies behind the Milky Way’s disk, in the “zone of avoidance”, so it can only be studied in X-rays and infrared.',
    ),
    stats: [[s('Kütle', 'Mass'), s('~10¹⁶ Güneş (bölge)', '~10¹⁶ Suns (region)')]],
    facts: {
      tr: ['Laniakea Üstkümesi’nin “havzasının” dibine yakın yer alır: çevredeki galaksi akışları buraya yönelir.'],
      en: ['It lies near the bottom of the Laniakea Supercluster’s “basin”, where the surrounding galaxy flows converge.'],
    },
  },
  {
    id: 'laniakea',
    name: s('Laniakea Üstkümesi', 'Laniakea Supercluster'),
    type: s('Üstküme (bizim evimiz)', 'Supercluster (our home)'),
    kind: 'supercluster', ra: 243.89, dec: -60.87, dist: 220, radius: 260, color: '#ffd27a', view: 900,
    description: s(
      '2014’te galaksilerin hareketlerinden tanımlanan, yaklaşık 100.000 galaksiyi içine alan üstkümemiz. Adı Hawaii dilinde “ölçülemez cennet” demek. Burada sınırı yaklaşık bir küre olarak gösteriliyor; gerçek şekli düzensizdir.',
      'Our home supercluster, defined in 2014 from the motions of galaxies, containing about 100,000 galaxies. Its name means “immeasurable heaven” in Hawaiian. Its boundary is drawn here as a rough sphere; its true shape is irregular.',
    ),
    stats: [
      [s('Çap', 'Diameter'), s('~520 milyon ışık yılı', '~520 million light-years')],
      [s('Galaksi sayısı', 'Number of galaxies'), s('~100.000', '~100,000')],
      [s('Kütle', 'Mass'), s('~10¹⁷ Güneş', '~10¹⁷ Suns')],
    ],
    facts: {
      tr: [
        'Samanyolu, Laniakea’nın kenarına yakın, Başak Kümesi çevresindeki Yerel Üstküme’de bulunur.',
        'Laniakea’nın sınırı, galaksi akışlarının hangi “havzaya” döküldüğüne göre çizilir — tıpkı su havzaları gibi.',
      ],
      en: [
        'The Milky Way lies near Laniakea’s outskirts, in the Local Supercluster around the Virgo Cluster.',
        'Laniakea’s boundary is drawn by which “basin” the flows of galaxies drain into — just like a watershed.',
      ],
    },
  },
  {
    id: 'perseus',
    name: s('Perseus Kümesi (Abell 426)', 'Perseus Cluster (Abell 426)'),
    type: s('Galaksi kümesi', 'Galaxy cluster'),
    kind: 'cluster', ra: 49.95, dec: 41.51, dist: 240, radius: 6, color: '#ffb347', view: 70,
    description: s(
      'Laniakea’nın komşusu Perseus–Balık Üstkümesi’nin en parlak kümesi; X ışınlarında gökyüzünün en parlak kümesidir.',
      'The brightest cluster of the Perseus–Pisces Supercluster, Laniakea’s neighbor, and the brightest cluster in the X-ray sky.',
    ),
    stats: [[s('Galaksi sayısı', 'Number of galaxies'), s('binlerce', 'thousands')]],
    facts: {
      tr: ['Merkezindeki kara deliğin gaz içinde oluşturduğu basınç dalgaları, orta do’nun 57 oktav altında bir “ses” olarak ölçüldü.'],
      en: ['Pressure waves from its central black hole ripple through its gas as a “sound” 57 octaves below middle C.'],
    },
  },
  {
    id: 'coma',
    name: s('Saç Kümesi (Abell 1656)', 'Coma Cluster (Abell 1656)'),
    type: s('Zengin galaksi kümesi', 'Rich galaxy cluster'),
    kind: 'cluster', ra: 194.95, dec: 27.98, dist: 321, radius: 10, color: '#ffb347', view: 90,
    description: s(
      'Binlerce galaksiden oluşan, çoğunluğu eliptik yoğun bir küme. Fritz Zwicky 1933’te buradaki galaksilerin hızlarından karanlık maddenin ilk işaretini buldu.',
      'A dense cluster of thousands of galaxies, mostly ellipticals. In 1933 Fritz Zwicky found the first hint of dark matter in the speeds of its galaxies.',
    ),
    stats: [[s('Galaksi sayısı', 'Number of galaxies'), s('1.000’den fazla', 'more than 1,000')]],
    facts: { tr: ['Saç Üstkümesi’nin merkezidir ve Büyük Duvar’ın bir parçasıdır.'], en: ['It is the core of the Coma Supercluster and part of the CfA Great Wall.'] },
  },
  {
    id: 'shapley',
    name: s('Shapley Üstkümesi', 'Shapley Supercluster'),
    type: s('Üstküme', 'Supercluster'),
    kind: 'supercluster', ra: 201.99, dec: -31.5, dist: 650, radius: 60, color: '#ff8f6b', view: 380,
    description: s(
      'Yerel evrendeki en büyük kütle yoğunlaşması. Büyük Çekici’nin ardında yer alır ve Samanyolu’nun hareketinin bir kısmından sorumludur.',
      'The largest concentration of mass in the local universe. It lies beyond the Great Attractor and accounts for part of the Milky Way’s motion.',
    ),
    stats: [[s('Galaksi kümesi', 'Galaxy clusters'), s('25’ten fazla', 'more than 25')]],
    facts: { tr: ['Harlow Shapley 1930’larda bu bölgede alışılmadık bir galaksi yığılması fark etti.'], en: ['Harlow Shapley noticed an unusual crowding of galaxies here in the 1930s.'] },
  },
  {
    id: 'bootes',
    name: s('Çoban Boşluğu', 'Boötes Void'),
    type: s('Dev kozmik boşluk', 'Giant cosmic void'),
    kind: 'void', ra: 222.5, dec: 46, dist: 700, radius: 165, color: '#7f8fb0', view: 700,
    description: s(
      'Bilinen en büyük boşluklardan biri. Samanyolu bu boşluğun ortasında olsaydı, 1960’lara kadar başka bir galaksi olduğunu bilemezdik.',
      'One of the largest known voids. Had the Milky Way sat in its middle, we would not have known other galaxies existed until the 1960s.',
    ),
    stats: [
      [s('Çap', 'Diameter'), s('~330 milyon ışık yılı', '~330 million light-years')],
      [s('Bilinen galaksi', 'Known galaxies'), s('~60', '~60')],
    ],
    facts: { tr: ['Normal yoğunlukta bir bölgede bu hacimde binlerce galaksi olurdu.'], en: ['A region of average density this size would hold thousands of galaxies.'] },
  },
  {
    id: 'sgw',
    name: s('Sloan Büyük Duvarı', 'Sloan Great Wall'),
    type: s('Galaksi duvarı', 'Galaxy wall'),
    kind: 'supercluster', ra: 195, dec: 2, dist: 1000, radius: 300, color: '#ff8f6b', view: 1500,
    description: s(
      '2003’te Sloan Dijital Gökyüzü Taraması’nda keşfedilen, 1,4 milyar ışık yılı uzunluğunda bir galaksi duvarı. Burada çizilen galaksi kataloğunun sınırına yakındır.',
      'A wall of galaxies 1.4 billion light-years long, found in the Sloan Digital Sky Survey in 2003. It lies near the edge of the galaxy catalog shown here.',
    ),
    stats: [[s('Uzunluk', 'Length'), s('~1,4 milyar ışık yılı', '~1.4 billion light-years')]],
    facts: { tr: ['Gerçekten bağlı bir yapı mı, yoksa yan yana duran üstkümeler mi olduğu tartışmalıdır.'], en: ['Whether it is a truly bound structure or just superclusters lined up is debated.'] },
  },
  {
    id: 'observable',
    name: s('Gözlemlenebilir evren', 'Observable universe'),
    type: s('Kozmik mikrodalga arka plan', 'Cosmic microwave background'),
    kind: 'edge', ra: 0, dec: 0, dist: 0, radius: OBSERVABLE_RADIUS, color: '#ff9a6b', view: 150_000,
    description: s(
      'Evren 13,8 milyar yaşında, ama genişlediği için ışığı bize ulaşabilmiş en uzak bölge bugün 46,5 milyar ışık yılı uzakta. Sınırdaki kabuk, Büyük Patlama’dan 380.000 yıl sonra salınan ışığı, kozmik mikrodalga arka planı (KMA) temsil eder.',
      'The universe is 13.8 billion years old, but because it has expanded, the most distant region whose light has reached us is now 46.5 billion light-years away. The shell at the edge stands for the light released 380,000 years after the Big Bang: the cosmic microwave background (CMB).',
    ),
    stats: [
      [s('Yarıçap', 'Radius'), s('~46,5 milyar ışık yılı', '~46.5 billion light-years')],
      [s('Yaş', 'Age'), s('13,8 milyar yıl', '13.8 billion years')],
      [s('Galaksi sayısı', 'Number of galaxies'), s('~2 trilyon (tahmini)', '~2 trillion (estimated)')],
      [s('KMA sıcaklığı', 'CMB temperature'), s('2,725 K', '2.725 K')],
    ],
    facts: {
      tr: [
        'Haritadaki gerçek galaksiler yalnızca merkezdeki küçük bölgeyi (~2 milyar ışık yılı) kapsar; dışındaki ağ yapısı temsilidir.',
        'Kabuktaki benekler, KMA’daki 1/100.000 düzeyindeki sıcaklık dalgalanmalarını simgeler; galaksiler bu tohumlardan büyüdü. Desen temsilidir, gerçek Planck haritası değildir.',
      ],
      en: [
        'The real galaxies on this map cover only the small central region (~2 billion light-years); the web outside it is illustrative.',
        'The speckles on the shell stand for the one-part-in-100,000 temperature ripples in the CMB, the seeds galaxies grew from. The pattern is illustrative, not the actual Planck map.',
      ],
    },
  },
]

export const COSMOS_MAP = Object.fromEntries(COSMOS_OBJECTS.map((o) => [o.id, o])) as Record<string, CosmosObject>

export function cosmosPosition(o: CosmosObject, out = new Vector3()) {
  if (o.dist === 0) return out.set(0, 0, 0)
  return poleToScene(o.ra, o.dec, out).multiplyScalar(o.dist)
}

export const COSMOS_GROUPS: { key: 'cosmosNear' | 'cosmosLaniakea' | 'cosmosLarge'; ids: string[] }[] = [
  { key: 'cosmosNear', ids: ['here', 'localgroup', 'm81', 'cena', 'm101', 'm51', 'm104', 'm87'] },
  { key: 'cosmosLaniakea', ids: ['virgo', 'fornax', 'localvoid', 'hydra', 'centaurus', 'attractor', 'laniakea'] },
  { key: 'cosmosLarge', ids: ['perseus', 'coma', 'shapley', 'bootes', 'sgw', 'observable'] },
]

/** Kozmos görünümünün galaksi kataloğu (2MRS); ikili dosyadan bir kez yüklenir */
export interface GalaxyCatalog {
  n: number
  /** Sahne konumları, milyon ışık yılı */
  pos: Float32Array
  /** Mutlak K kadiri */
  absK: Float32Array
  /** Hubble T-türü (−7…10) */
  type: Int8Array
}

let promise: Promise<GalaxyCatalog> | null = null
export function loadGalaxies() {
  promise ??= fetch(`${import.meta.env.BASE_URL}data/galaxies.bin`)
    .then((r) => r.arrayBuffer())
    .then((buf) => {
      const dv = new DataView(buf)
      const n = dv.getUint32(0, true)
      const pos = new Float32Array(n * 3)
      for (let i = 0; i < n * 3; i++) pos[i] = dv.getInt16(4 + i * 2, true) * 0.1
      const absK = new Float32Array(n)
      const type = new Int8Array(n)
      for (let i = 0; i < n; i++) {
        absK[i] = dv.getUint8(4 + n * 6 + i) / 10 - 28
        type[i] = dv.getUint8(4 + n * 7 + i) - 8
      }
      return { n, pos, absK, type }
    })
  return promise
}
