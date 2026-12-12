import { CONSTELLATIONS } from './constellations'
import type { L } from './bodies'

// Messier kataloğu: konumlar, uzaklıklar (bin ışık yılı), parlaklıklar ve boyutlar
// Wikipedia "Messier object" tablosundan (kaynakları SEDS Messier kataloğu); Türkçe adlar uygulamaya özel.

export type MessierKind = 'gc' | 'oc' | 'gal' | 'pn' | 'neb' | 'snr'

export interface Messier {
  m: number
  id: string
  ngc: string
  name: L
  kind: MessierKind
  /** Uzaklık, ışık yılı */
  distLy: number
  mag: number | null
  /** En büyük görünen boyut (yay dakikası) */
  sizeArcmin: number
  /** Takımyıldız kısaltması */
  con: string
  ra: number
  dec: number
}

type Row = [number, string, string, string, MessierKind, number, number | null, number, string, number, number]

const ROWS: Row[] = [
  [1, "NGC 1952", "Yengeç Bulutsusu", "Crab Nebula", 'snr', 6.5, 8.4, 7.0, "Taurus", 83.6329, 22.0145],
  [2, "NGC 7089", "", "", 'gc', 33.0, 6.5, 16.0, "Aquarius", 323.3625, -0.8233],
  [3, "NGC 5272", "", "", 'gc', 33.9, 6.2, 18.0, "Canes Venatici", 205.5483, 28.3773],
  [4, "NGC 6121", "Örümcek Küresel Kümesi", "Spider Globular Cluster", 'gc', 7.2, 5.6, 26.0, "Scorpius", 245.8967, -26.5257],
  [5, "NGC 5904", "Gül Kümesi", "Rose Cluster", 'gc', 24.5, 5.6, 23.0, "Serpens", 229.6383, 2.081],
  [6, "NGC 6405", "Kelebek Kümesi", "Butterfly Cluster", 'oc', 1.6, 4.2, 25.0, "Scorpius", 265.025, -32.2167],
  [7, "NGC 6475", "Ptolemaios Kümesi", "Ptolemy's Cluster", 'oc', 0.98, 3.3, 80.0, "Scorpius", 268.4633, -34.7928],
  [8, "NGC 6523", "Lagün Bulutsusu", "Lagoon Nebula", 'neb', 4.1, 4.6, 90.0, "Sagittarius", 270.9042, -24.3867],
  [9, "NGC 6333", "", "", 'gc', 25.8, 7.7, 9.3, "Ophiuchus", 259.7992, -18.5162],
  [10, "NGC 6254", "", "", 'gc', 14.3, 6.6, 20.0, "Ophiuchus", 254.2871, -4.0995],
  [11, "NGC 6705", "Yaban Ördeği Kümesi", "Wild Duck Cluster", 'oc', 6.2, 5.8, 22.8, "Scutum", 282.775, -6.2667],
  [12, "NGC 6218", "", "", 'gc', 15.7, 6.7, 16.0, "Ophiuchus", 251.8092, -1.9485],
  [13, "NGC 6205", "Herkül Küresel Kümesi", "Hercules Globular Cluster", 'gc', 22.2, 5.8, 20.0, "Hercules", 250.4217, 36.4599],
  [14, "NGC 6402", "", "", 'gc', 30.3, 7.6, 11.0, "Ophiuchus", 264.4008, -3.2459],
  [15, "NGC 7078", "Kanatlı At Küresel Kümesi", "Pegasus Globular Cluster", 'gc', 33.0, 6.2, 18.0, "Pegasus", 322.4929, 12.167],
  [16, "NGC 6611", "Kartal Bulutsusu", "Eagle Nebula", 'neb', 7.0, 6.4, 70.0, "Serpens", 274.7, -13.8167],
  [17, "NGC 6618", "Omega Bulutsusu", "Omega Nebula", 'neb', 5.5, 6.0, 11.0, "Sagittarius", 275.1083, -16.1767],
  [18, "NGC 6613", "Kara Kuğu Kümesi", "Black Swan Cluster", 'oc', 4.9, 7.5, 9.8, "Sagittarius", 274.975, -17.1333],
  [19, "NGC 6273", "", "", 'gc', 28.7, 6.8, 17.0, "Ophiuchus", 255.6571, -26.2679],
  [20, "NGC 6514", "Trifid Bulutsusu", "Trifid Nebula", 'neb', 5.2, 6.3, 28.0, "Sagittarius", 270.5958, -23.03],
  [21, "NGC 6531", "Webb Haçı Kümesi", "Webb's Cross Cluster", 'oc', 4.25, 6.5, 14.0, "Sagittarius", 271.15, -22.5],
  [22, "NGC 6656", "Büyük Yay Kümesi", "Great Sagittarius Cluster", 'gc', 10.6, 5.1, 32.0, "Sagittarius", 279.0996, -23.9047],
  [23, "NGC 6494", "", "", 'oc', 2.15, 5.5, 35.0, "Sagittarius", 269.2, -19.0167],
  [24, "IC 4715", "Küçük Yay Yıldız Bulutu", "Small Sagittarius Star Cloud", 'oc', 10.0, 2.5, 120.0, "Sagittarius", 274.25, -18.55],
  [25, "IC 4725", "", "", 'oc', 2.0, 4.6, 36.0, "Sagittarius", 277.9, -19.25],
  [26, "NGC 6694", "", "", 'oc', 5.0, 8.0, 14.0, "Scutum", 281.3, -9.4],
  [27, "NGC 6853", "Halter Bulutsusu", "Dumbbell Nebula", 'pn', 1.334, 7.4, 8.0, "Vulpecula", 299.9013, 22.7211],
  [28, "NGC 6626", "", "", 'gc', 17.9, 6.8, 11.2, "Sagittarius", 276.1371, -24.8698],
  [29, "NGC 6913", "Soğutma Kulesi Kümesi", "Cooling Tower Cluster", 'oc', 7.2, 7.1, 7.0, "Cygnus", 305.9833, 38.5233],
  [30, "NGC 7099", "Denizanası Kümesi", "Jellyfish Cluster", 'gc', 29.4, 7.2, 12.0, "Capricornus", 325.0921, -23.1799],
  [31, "NGC 224", "Andromeda Galaksisi", "Andromeda Galaxy", 'gal', 2540.0, 3.4, 190.2, "Andromeda", 10.6846, 41.2692],
  [32, "NGC 221", "", "", 'gal', 2490.0, 8.1, 8.7, "Andromeda", 10.6742, 40.8653],
  [33, "NGC 598", "Üçgen Galaksisi", "Triangulum Galaxy", 'gal', 2725.0, 5.7, 70.8, "Triangulum", 23.4583, 30.6602],
  [34, "NGC 1039", "Sarmal Küme", "Spiral Cluster", 'oc', 1.5, 5.5, 35.0, "Perseus", 40.525, 42.7667],
  [35, "NGC 2168", "Ayakkabı Tokası Kümesi", "Shoe-Buckle Cluster", 'oc', 2.8, 5.3, 28.0, "Gemini", 92.275, 24.35],
  [36, "NGC 1960", "Fırıldak Kümesi", "Pinwheel Cluster", 'oc', 4.1, 6.3, 12.0, "Auriga", 84.05, 34.1344],
  [37, "NGC 2099", "Tuz ve Biber Kümesi", "Salt and Pepper Cluster", 'oc', 4.511, 6.2, 24.0, "Auriga", 88.075, 32.5506],
  [38, "NGC 1912", "Denizyıldızı Kümesi", "Starfish Cluster", 'oc', 4.2, 7.4, 21.0, "Auriga", 82.175, 35.855],
  [39, "NGC 7092", "Piramit Kümesi", "Pyramid Cluster", 'oc', 0.8244, 4.6, 29.0, "Cygnus", 322.925, 48.4333],
  [40, "{{sdash|sort=z}}", "Winnecke 4", "Winnecke 4", 'oc', 0.51, 8.4, 0.9, "Ursa Major", 185.5521, 58.0831],
  [41, "NGC 2287", "Küçük Arı Kovanı Kümesi", "Little Beehive Cluster", 'oc', 2.3, 4.5, 38.0, "Canis Major", 101.5, -20.7667],
  [42, "NGC 1976", "Orion Bulutsusu", "Orion Nebula", 'neb', 1.344, 4.0, 65.0, "Orion", 83.8221, -5.3911],
  [43, "NGC 1982", "De Mairan Bulutsusu", "De Mairan's Nebula", 'neb', 1.3, 9.0, 20.0, "Orion", 83.9, -5.2667],
  [44, "NGC 2632", "Arı Kovanı Kümesi", "Beehive Cluster", 'oc', 0.577, 3.7, 95.0, "Cancer", 130.1, 19.9833],
  [45, "{{sdash|sort=z}}", "Ülker (Pleiades)", "Pleiades", 'oc', 0.425, 1.6, 120.0, "Taurus", 56.85, 24.1167],
  [46, "NGC 2437", "", "", 'oc', 5.4, 6.0, 22.8, "Puppis", 115.45, -14.8167],
  [47, "NGC 2422", "", "", 'oc', 1.6, 4.4, 30.0, "Puppis", 114.15, -14.5],
  [48, "NGC 2548", "", "", 'oc', 1.5, 5.5, 30.0, "Hydra", 123.425, -5.75],
  [49, "NGC 4472", "", "", 'gal', 55900.0, 8.4, 10.2, "Virgo", 187.4446, 8.0006],
  [50, "NGC 2323", "Kalp Kümesi", "Heart-Shaped Cluster", 'oc', 3.2, 5.9, 16.0, "Monoceros", 105.8, -8.3333],
  [51, "NGC 5194,{{br}}NGC 5195", "Girdap Galaksisi", "Whirlpool Galaxy", 'gal', 23000.0, 8.4, 11.2, "Canes Venatici", 202.4696, 47.1953],
  [52, "NGC 7654", "Akrep Kümesi", "Scorpion Cluster", 'oc', 5.0, 7.3, 13.0, "Cassiopeia", 351.05, 61.5833],
  [53, "NGC 5024", "", "", 'gc', 58.0, 7.6, 13.0, "Coma Berenices", 198.2304, 18.1682],
  [54, "NGC 6715", "", "", 'gc', 87.4, 7.6, 12.0, "Sagittarius", 283.7638, -30.4799],
  [55, "NGC 6809", "Hayalet Kümesi", "Specter Cluster", 'gc', 17.6, 6.3, 19.0, "Sagittarius", 294.9987, -30.9647],
  [56, "NGC 6779", "", "", 'gc', 32.9, 8.3, 8.8, "Lyra", 289.1483, 30.1835],
  [57, "NGC 6720", "Halka Bulutsusu", "Ring Nebula", 'pn', 2.7, 8.8, 3.8, "Lyra", 283.3963, 33.0292],
  [58, "NGC 4579", "", "", 'gal', 63000.0, 9.7, 5.9, "Virgo", 189.4313, 11.8181],
  [59, "NGC 4621", "", "", 'gal', 60000.0, 9.6, 5.4, "Virgo", 190.5096, 11.6469],
  [60, "NGC 4649", "", "", 'gal', 55000.0, 8.8, 7.4, "Virgo", 190.915, 11.5525],
  [61, "NGC 4303", "Şişkin Sarmal Galaksi", "Swelling Spiral Galaxy", 'gal', 52500.0, 9.7, 6.5, "Virgo", 185.4787, 4.4736],
  [62, "NGC 6266", "Titreyen Küresel Küme", "Flickering Globular", 'gc', 22.2, 6.5, 15.0, "Ophiuchus", 255.3025, -30.1124],
  [63, "NGC 5055", "Ayçiçeği Galaksisi", "Sunflower Galaxy", 'gal', 37000.0, 8.6, 12.6, "Canes Venatici", 198.9554, 42.0292],
  [64, "NGC 4826", "Kara Göz Galaksisi", "Black Eye Galaxy", 'gal', 24000.0, 8.5, 10.7, "Coma Berenices", 194.1821, 21.6828],
  [65, "NGC 3623", "Aslan Üçlüsü", "Leo Triplet", 'gal', 41500.0, 9.3, 8.7, "Leo", 169.7329, 13.0922],
  [66, "NGC 3627", "Aslan Üçlüsü", "Leo Triplet", 'gal', 36000.0, 8.9, 9.1, "Leo", 170.0625, 12.9917],
  [67, "NGC 2682", "Kral Kobra Kümesi", "King Cobra Cluster", 'oc', 2.77, 6.1, 30.0, "Cancer", 132.825, 11.8167],
  [68, "NGC 4590", "", "", 'gc', 33.6, 7.8, 11.0, "Hydra", 189.8667, -26.7441],
  [69, "NGC 6637", "", "", 'gc', 29.7, 7.6, 10.8, "Sagittarius", 277.8462, -32.3481],
  [70, "NGC 6681", "", "", 'gc', 29.4, 7.9, 8.0, "Sagittarius", 280.8033, -32.2921],
  [71, "NGC 6838", "Melek Balığı Kümesi", "Angelfish Cluster", 'gc', 13.0, 8.2, 7.2, "Sagitta", 298.4437, 18.7792],
  [72, "NGC 6981", "", "", 'gc', 54.57, 9.3, 6.6, "Aquarius", 313.3654, -12.5373],
  [73, "NGC 6994", "", "", 'oc', 2.5, 9.0, 2.8, "Aquarius", 314.725, -12.6333],
  [74, "NGC 628", "Hayalet Galaksi", "Phantom Galaxy", 'gal', 30000.0, 9.4, 10.5, "Pisces", 24.1742, 15.7836],
  [75, "NGC 6864", "", "", 'gc', 67.5, 8.5, 6.8, "Sagittarius", 301.52, -21.9212],
  [76, "NGC 650,{{br}}NGC 651", "Küçük Halter Bulutsusu", "Little Dumbbell Nebula", 'pn', 2.5, 10.1, 2.7, "Perseus", 25.6, 51.5753],
  [77, "NGC 1068", "Mürekkep Balığı Galaksisi", "Squid Galaxy", 'gal', 47000.0, 8.9, 7.1, "Cetus", 40.6696, -0.0133],
  [78, "NGC 2068", "", "", 'neb', 1.6, 8.3, 8.0, "Orion", 86.6946, 0.0139],
  [79, "NGC 1904", "", "", 'gc', 41.0, 7.7, 8.7, "Lepus", 81.0442, -24.5242],
  [80, "NGC 6093", "", "", 'gc', 32.6, 7.3, 10.0, "Scorpius", 244.26, -22.9761],
  [81, "NGC 3031", "Bode Galaksisi", "Bode's Galaxy", 'gal', 11800.0, 6.9, 26.9, "Ursa Major", 148.8883, 69.0653],
  [82, "NGC 3034", "Puro Galaksisi", "Cigar Galaxy", 'gal', 11500.0, 8.4, 11.2, "Ursa Major", 148.9675, 69.6797],
  [83, "NGC 5236", "Güney Fırıldak Galaksisi", "Southern Pinwheel Galaxy", 'gal', 14700.0, 7.6, 12.9, "Hydra", 204.2537, -29.8658],
  [84, "NGC 4374", "", "", 'gal', 60000.0, 9.1, 6.5, "Virgo", 186.2654, 12.8869],
  [85, "NGC 4382", "", "", 'gal', 60000.0, 9.1, 7.1, "Coma Berenices", 186.35, 18.1911],
  [86, "NGC 4406", "", "", 'gal', 52000.0, 8.9, 8.9, "Virgo", 186.5487, 12.9461],
  [87, "NGC 4486", "Başak A", "Virgo A", 'gal', 53500.0, 8.6, 7.2, "Virgo", 187.7058, 12.3911],
  [88, "NGC 4501", "", "", 'gal', 47500.0, 9.6, 6.9, "Coma Berenices", 187.9967, 14.4206],
  [89, "NGC 4552", "", "", 'gal', 50000.0, 9.8, 5.1, "Virgo", 188.9158, 12.5564],
  [90, "NGC 4569", "Carabin Galaksisi", "Carabin Galaxy", 'gal', 58700.0, 9.5, 9.5, "Virgo", 189.2075, 13.1628],
  [91, "NGC 4548", "", "", 'gal', 63000.0, 10.2, 5.4, "Coma Berenices", 188.86, 14.4964],
  [92, "NGC 6341", "", "", 'gc', 26.7, 6.4, 14.0, "Hercules", 259.2808, 43.1359],
  [93, "NGC 2447", "Böcek Kümesi", "Critter Cluster", 'oc', 3.6, 6.0, 10.0, "Puppis", 116.15, -23.8667],
  [94, "NGC 4736", "Timsah Gözü Galaksisi", "Crocodile Eye Galaxy", 'gal', 16000.0, 8.2, 11.2, "Canes Venatici", 192.7212, 41.1206],
  [95, "NGC 3351", "", "", 'gal', 32600.0, 9.7, 3.1, "Leo", 160.9904, 11.7039],
  [96, "NGC 3368", "", "", 'gal', 31000.0, 9.2, 7.6, "Leo", 161.6904, 11.82],
  [97, "NGC 3587", "Baykuş Bulutsusu", "Owl Nebula", 'pn', 2.03, 9.9, 3.4, "Ursa Major", 168.6987, 55.019],
  [98, "NGC 4192", "", "", 'gal', 44400.0, 10.1, 9.8, "Coma Berenices", 183.4512, 14.9005],
  [99, "NGC 4254", "Aziz Katerina Çarkı", "St. Catherine's Wheel", 'gal', 50200.0, 9.9, 5.4, "Coma Berenices", 184.7067, 14.4164],
  [100, "NGC 4321", "Ayna Galaksisi", "Mirror Galaxy", 'gal', 55000.0, 9.3, 7.4, "Coma Berenices", 185.7288, 15.8225],
  [101, "NGC 5457", "Fırıldak Galaksisi", "Pinwheel Galaxy", 'gal', 20750.0, 7.9, 28.8, "Ursa Major", 210.8025, 54.3492],
  [102, "NGC 5866", "İğ Galaksisi", "Spindle Galaxy", 'gal', 50000.0, 9.9, 4.7, "Draco", 226.6229, 55.7633],
  [103, "NGC 581", "", "", 'oc', 10.0, 7.4, 6.0, "Cassiopeia", 23.3, 60.7],
  [104, "NGC 4594", "Sombrero Galaksisi", "Sombrero Galaxy", 'gal', 29800.0, 8.0, 9.0, "Virgo", 189.9975, -11.6231],
  [105, "NGC 3379", "", "", 'gal', 32000.0, 9.3, 5.4, "Leo", 161.9567, 12.5817],
  [106, "NGC 4258", "", "", 'gal', 23700.0, 8.4, 18.6, "Canes Venatici", 184.7396, 47.3039],
  [107, "NGC 6171", "Haç Kümesi", "Crucifix Cluster", 'gc', 20.9, 7.9, 10.0, "Ophiuchus", 248.1329, -13.0538],
  [108, "NGC 3556", "Sörf Tahtası Galaksisi", "Surfboard Galaxy", 'gal', 46000.0, 10.0, 8.7, "Ursa Major", 167.8792, 55.6742],
  [109, "NGC 3992", "Elektrikli Süpürge Galaksisi", "Vacuum Cleaner Galaxy", 'gal', 83500.0, 9.8, 7.6, "Ursa Major", 179.4, 53.3744],
  [110, "NGC 205", "", "", 'gal', 2690.0, 8.5, 21.9, "Andromeda", 10.0921, 41.6853],
]

const LATIN_TO_ABBR = Object.fromEntries(Object.values(CONSTELLATIONS).map((c) => [c.latin, c.abbr]))

export const MESSIER: Messier[] = ROWS.map(([m, ngc, tr, en, kind, kly, mag, size, con, ra, dec]) => ({
  m,
  id: 'm' + m,
  ngc,
  name: { tr, en },
  kind,
  distLy: kly * 1000,
  mag,
  sizeArcmin: size,
  con: LATIN_TO_ABBR[con] ?? con,
  ra,
  dec,
}))

export const MESSIER_MAP: Record<string, Messier> = Object.fromEntries(MESSIER.map((o) => [o.id, o]))

export const KIND_NAME: Record<MessierKind, L> = {
  gc: { tr: 'Küresel yıldız kümesi', en: 'Globular cluster' },
  oc: { tr: 'Açık yıldız kümesi', en: 'Open cluster' },
  gal: { tr: 'Galaksi', en: 'Galaxy' },
  pn: { tr: 'Gezegenimsi bulutsu', en: 'Planetary nebula' },
  neb: { tr: 'Bulutsu', en: 'Nebula' },
  snr: { tr: 'Süpernova kalıntısı', en: 'Supernova remnant' },
}

export const KIND_COLOR: Record<MessierKind, string> = {
  gc: '#ffd27f',
  oc: '#9fd0ff',
  gal: '#e3b5ff',
  pn: '#7ff0d0',
  neb: '#ff9fb0',
  snr: '#ffb27f',
}

/** "M 42 · Orion Bulutsusu" gibi görünen ad */
export const messierLabel = (o: Messier, lang: 'tr' | 'en') => (o.name[lang] ? `M${o.m} · ${o.name[lang]}` : `M${o.m}`)

/** Kısa açıklama: türüne göre ne olduğu */
export const KIND_ABOUT: Record<MessierKind, L> = {
  gc: {
    tr: 'Yüz binlerce yaşlı yıldızın kütle çekimiyle top biçiminde toplandığı bir küme. Samanyolu’nun çevresindeki halede dolaşır; çoğu 10 milyar yıldan yaşlıdır.',
    en: 'A ball of hundreds of thousands of old stars held together by gravity. These orbit in the Milky Way’s halo; most are over 10 billion years old.',
  },
  oc: {
    tr: 'Aynı gaz bulutundan birlikte doğmuş genç yıldızların gevşek topluluğu. Samanyolu’nun diskinde bulunur ve zamanla dağılır.',
    en: 'A loose group of young stars born together from the same gas cloud. Found in the Milky Way’s disk, they drift apart over time.',
  },
  gal: {
    tr: 'Samanyolu’nun dışında, milyarlarca yıldızdan oluşan başka bir galaksi. Işığı bize milyonlarca yılda ulaşır.',
    en: 'Another galaxy beyond the Milky Way, made of billions of stars. Its light takes millions of years to reach us.',
  },
  pn: {
    tr: 'Güneş benzeri bir yıldızın ömrünün sonunda dışarı attığı, merkezdeki sıcak beyaz cücenin aydınlattığı gaz kabuğu. Güneş de ~5 milyar yıl sonra böyle bir bulutsu bırakacak.',
    en: 'A shell of gas cast off by a Sun-like star at the end of its life, lit by the hot white dwarf at its center. The Sun will leave one in ~5 billion years.',
  },
  neb: {
    tr: 'Yeni yıldızların doğduğu, genç yıldızların ışığıyla parlayan gaz ve toz bulutu.',
    en: 'A cloud of gas and dust where new stars are born, glowing in the light of young stars.',
  },
  snr: {
    tr: 'Patlayan bir yıldızın (süpernova) saçtığı, hâlâ genişleyen sıcak gaz.',
    en: 'The still-expanding hot gas thrown out by an exploded star (supernova).',
  },
}
