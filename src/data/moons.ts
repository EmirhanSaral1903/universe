// Büyük uydular. Fiziksel ve yörünge verileri: NASA Solar System Exploration / JPL Planetary Satellite Physical Parameters.
// Not: Uyduların yörüngedeki başlangıç konumları (phase) temsilidir; gerçek efemeris değildir.
import type { Body, L, Lang } from './bodies'

type Frame = 'equatorial' | 'ecliptic'

const PARENT: Record<string, { tr: string; en: string }> = {
  earth: { tr: 'Dünya’nın', en: 'Earth' },
  mars: { tr: 'Mars’ın', en: 'Mars' },
  jupiter: { tr: 'Jüpiter’in', en: 'Jupiter' },
  saturn: { tr: 'Satürn’ün', en: 'Saturn' },
  uranus: { tr: 'Uranüs’ün', en: 'Uranus' },
  neptune: { tr: 'Neptün’ün', en: 'Neptune' },
}

interface MoonSpec {
  id: string
  parent: string
  name: L
  color: string
  radiusKm: number
  semiMajorKm: number
  periodDays: number
  inclinationDeg?: number
  frame?: Frame
  retrograde?: boolean
  phase: number
  massKg: number
  gravity: number
  meanTempC: number
  shape?: [number, number, number]
  atmosphere?: Body['atmosphere']
  description: L
  facts: Record<Lang, string[]>
}

function moon(m: MoonSpec): Body {
  return {
    id: m.id,
    kind: 'moon',
    parent: m.parent,
    name: m.name,
    type: { tr: `${PARENT[m.parent].tr} uydusu`, en: `Moon of ${PARENT[m.parent].en}` },
    color: m.color,
    radiusKm: m.radiusKm,
    moonOrbit: {
      semiMajorKm: m.semiMajorKm,
      periodDays: m.periodDays,
      inclinationDeg: m.inclinationDeg ?? 0,
      phase: m.phase,
      frame: m.frame ?? 'equatorial',
      retrograde: m.retrograde,
    },
    tiltDeg: 0,
    rotationHours: m.periodDays * 24,
    tidallyLocked: true,
    shape: m.shape,
    atmosphere: m.atmosphere,
    stats: {
      massKg: m.massKg,
      gravity: m.gravity,
      distanceKm: m.semiMajorKm,
      orbitalPeriodDays: m.periodDays,
      meanTempC: m.meanTempC,
    },
    description: m.description,
    facts: m.facts,
  }
}

export const MOONS: Body[] = [
  // ---------- Dünya ----------
  {
    ...moon({
      id: 'moon', parent: 'earth', name: { tr: 'Ay', en: 'Moon' }, color: '#cfcfcf',
      radiusKm: 1737.4, semiMajorKm: 384400, periodDays: 27.3217, inclinationDeg: 5.14, frame: 'ecliptic', phase: 2.1,
      massKg: 7.35e22, gravity: 1.62, meanTempC: -20,
      description: {
        tr: 'Dünya’nın tek doğal uydusu ve Güneş Sistemi’nin beşinci büyük uydusudur. Büyük olasılıkla yaklaşık 4,5 milyar yıl önce Dünya ile Mars büyüklüğünde bir cismin çarpışmasıyla oluştu.',
        en: 'Earth’s only natural satellite and the fifth-largest moon in the Solar System. It most likely formed about 4.5 billion years ago when a Mars-sized body collided with Earth.',
      },
      facts: {
        tr: [
          'Kütleçekimsel kilitlenme nedeniyle Dünya’ya hep aynı yüzünü gösterir.',
          'Her yıl Dünya’dan yaklaşık 3,8 cm uzaklaşır.',
          '1969–1972 yılları arasında 12 astronot Ay’da yürüdü.',
        ],
        en: [
          'Tidal locking means it always shows the same face to Earth.',
          'It drifts about 3.8 cm farther from Earth every year.',
          'Twelve astronauts walked on the Moon between 1969 and 1972.',
        ],
      },
    }),
    type: { tr: 'Dünya’nın doğal uydusu', en: 'Earth’s natural satellite' },
    tiltDeg: 6.68,
  },

  // ---------- Mars ----------
  moon({
    id: 'phobos', parent: 'mars', name: { tr: 'Phobos', en: 'Phobos' }, color: '#a08c7a',
    radiusKm: 11.08, semiMajorKm: 9376, periodDays: 0.31891, inclinationDeg: 1.08, phase: 0.4,
    massKg: 1.0659e16, gravity: 0.0057, meanTempC: -40, shape: [1, 0.82, 0.7],
    description: {
      tr: 'Mars’ın iki uydusundan büyük ve içteki olanıdır. Düzensiz, patates biçimli bir cisimdir; yakalanmış bir asteroit ya da eski bir çarpışmanın kalıntısı olabilir.',
      en: 'The larger and inner of Mars’s two moons. It is an irregular, potato-shaped body — possibly a captured asteroid or debris from an ancient impact.',
    },
    facts: {
      tr: [
        'Mars’ın etrafını günde üç kez dolanır; bu yüzden Mars’tan bakınca batıdan doğar.',
        'Mars’a her yüzyılda yaklaşık 1,8 m yaklaşıyor; on milyonlarca yıl içinde parçalanıp bir halka oluşturabilir.',
        'Adı Yunanca “korku” anlamına gelir.',
      ],
      en: [
        'It circles Mars three times a day, so from Mars it rises in the west.',
        'It moves about 1.8 m closer to Mars every century and may break apart into a ring within tens of millions of years.',
        'Its name means “fear” in Greek.',
      ],
    },
  }),
  moon({
    id: 'deimos', parent: 'mars', name: { tr: 'Deimos', en: 'Deimos' }, color: '#b3a08c',
    radiusKm: 6.2, semiMajorKm: 23463, periodDays: 1.263, inclinationDeg: 1.79, phase: 3.3,
    massKg: 1.4762e15, gravity: 0.003, meanTempC: -40, shape: [1, 0.8, 0.72],
    description: {
      tr: 'Mars’ın küçük ve dıştaki uydusudur. Yüzeyi kalın bir toz (regolit) tabakasıyla örtülü olduğu için Phobos’tan daha pürüzsüz görünür.',
      en: 'The smaller, outer moon of Mars. A thick layer of dust (regolith) makes its surface look smoother than Phobos.',
    },
    facts: {
      tr: [
        'Mars yüzeyinden bakıldığında parlak bir yıldız gibi görünür.',
        'Adı Yunanca “dehşet” anlamına gelir.',
      ],
      en: [
        'Seen from the surface of Mars, it looks like a bright star.',
        'Its name means “dread” in Greek.',
      ],
    },
  }),

  // ---------- Jüpiter (Galileo uyduları) ----------
  moon({
    id: 'io', parent: 'jupiter', name: { tr: 'Io', en: 'Io' }, color: '#e8d25a',
    radiusKm: 1821.6, semiMajorKm: 421700, periodDays: 1.769, inclinationDeg: 0.05, phase: 0.2,
    massKg: 8.93e22, gravity: 1.8, meanTempC: -143,
    description: {
      tr: 'Güneş Sistemi’nin volkanik olarak en etkin cismidir. Jüpiter’in kütleçekiminin yarattığı gelgit ısınması, yüzeyindeki yüzlerce aktif yanardağı besler.',
      en: 'The most volcanically active body in the Solar System. Tidal heating from Jupiter’s gravity powers hundreds of active volcanoes on its surface.',
    },
    facts: {
      tr: [
        'Bazı volkanik püskürmeleri yüzlerce kilometre yüksekliğe ulaşır.',
        'Sarı-turuncu rengini yüzeyindeki kükürt bileşikleri verir.',
      ],
      en: [
        'Some of its volcanic plumes reach hundreds of kilometres high.',
        'Sulphur compounds give its surface a yellow-orange colour.',
      ],
    },
  }),
  moon({
    id: 'europa', parent: 'jupiter', name: { tr: 'Europa', en: 'Europa' }, color: '#d9cdb4',
    radiusKm: 1560.8, semiMajorKm: 671034, periodDays: 3.551, inclinationDeg: 0.47, phase: 2.0,
    massKg: 4.8e22, gravity: 1.31, meanTempC: -160,
    description: {
      tr: 'Buzla kaplı yüzeyinin altında, Dünya’daki tüm okyanuslardan daha fazla su içerdiği düşünülen tuzlu bir okyanus bulunur. Yaşam aramak için en umut verici yerlerden biridir.',
      en: 'Beneath its icy crust lies a salty ocean thought to hold more water than all of Earth’s oceans. It is one of the most promising places to search for life.',
    },
    facts: {
      tr: [
        'Güneş Sistemi’nin en pürüzsüz yüzeylerinden birine sahiptir.',
        'NASA’nın Europa Clipper aracı bu uyduyu incelemek için 2024’te fırlatıldı.',
      ],
      en: [
        'It has one of the smoothest surfaces in the Solar System.',
        'NASA’s Europa Clipper spacecraft launched in 2024 to study it.',
      ],
    },
  }),
  moon({
    id: 'ganymede', parent: 'jupiter', name: { tr: 'Ganymede', en: 'Ganymede' }, color: '#a89a88',
    radiusKm: 2634.1, semiMajorKm: 1070412, periodDays: 7.155, inclinationDeg: 0.2, phase: 4.1,
    massKg: 1.48e23, gravity: 1.43, meanTempC: -163,
    description: {
      tr: 'Güneş Sistemi’nin en büyük uydusudur; Merkür gezegeninden bile büyüktür. Kendi manyetik alanı olduğu bilinen tek uydudur.',
      en: 'The largest moon in the Solar System — bigger even than the planet Mercury. It is the only moon known to have its own magnetic field.',
    },
    facts: {
      tr: [
        'Buz kabuğunun altında tuzlu su okyanusu olduğu düşünülüyor.',
        'ESA’nın JUICE aracı 2034’te Ganymede yörüngesine girmeyi planlıyor.',
      ],
      en: [
        'A salty ocean is thought to lie beneath its icy crust.',
        'ESA’s JUICE spacecraft plans to enter orbit around Ganymede in 2034.',
      ],
    },
  }),
  moon({
    id: 'callisto', parent: 'jupiter', name: { tr: 'Callisto', en: 'Callisto' }, color: '#7d7062',
    radiusKm: 2410.3, semiMajorKm: 1882709, periodDays: 16.689, inclinationDeg: 0.19, phase: 5.4,
    massKg: 1.08e23, gravity: 1.24, meanTempC: -139,
    description: {
      tr: 'Güneş Sistemi’nde en yoğun kraterli yüzeye sahip cisimlerden biridir. Yüzeyi yaklaşık 4 milyar yıldır pek değişmemiştir.',
      en: 'One of the most heavily cratered bodies in the Solar System. Its surface has changed little in about 4 billion years.',
    },
    facts: {
      tr: [
        'Boyutu Merkür’e yakındır, ama kütlesi onun yaklaşık üçte biri kadardır.',
        'Jüpiter’in güçlü radyasyon kuşaklarının dışında kaldığı için gelecekteki insanlı görevler için aday gösterilir.',
      ],
      en: [
        'It is nearly the size of Mercury but has only about a third of its mass.',
        'Lying outside Jupiter’s intense radiation belts, it is a candidate for future crewed missions.',
      ],
    },
  }),

  // ---------- Satürn ----------
  moon({
    id: 'mimas', parent: 'saturn', name: { tr: 'Mimas', en: 'Mimas' }, color: '#c4c4c4',
    radiusKm: 198.2, semiMajorKm: 185539, periodDays: 0.942, inclinationDeg: 1.57, phase: 1.1,
    massKg: 3.75e19, gravity: 0.064, meanTempC: -209,
    description: {
      tr: 'Satürn’ün büyük uydularının en küçüğü ve en içtekidir. Çapı yaklaşık 139 km olan dev Herschel kraterine sahiptir.',
      en: 'The smallest and innermost of Saturn’s major moons. It bears the giant Herschel crater, about 139 km across.',
    },
    facts: {
      tr: [
        'Dev krateri nedeniyle Star Wars’taki “Ölüm Yıldızı”na benzetilir.',
        '2024’te yayımlanan bir çalışma, buz kabuğunun altında genç bir okyanus olabileceğini öne sürdü.',
      ],
      en: [
        'Its huge crater makes it look like the “Death Star” from Star Wars.',
        'A study published in 2024 suggested a young ocean may lie beneath its icy shell.',
      ],
    },
  }),
  moon({
    id: 'enceladus', parent: 'saturn', name: { tr: 'Enceladus', en: 'Enceladus' }, color: '#eef6fb',
    radiusKm: 252.1, semiMajorKm: 237948, periodDays: 1.37, inclinationDeg: 0.02, phase: 3.9,
    massKg: 1.08e20, gravity: 0.113, meanTempC: -198,
    description: {
      tr: 'Güneş Sistemi’nin en parlak cisimlerinden biridir; temiz buz yüzeyi güneş ışığının neredeyse tamamını yansıtır. Güney kutbundaki çatlaklardan uzaya su buharı fışkırır.',
      en: 'One of the brightest objects in the Solar System — its clean icy surface reflects almost all sunlight. Jets of water vapour erupt into space from cracks at its south pole.',
    },
    facts: {
      tr: [
        'Bu fışkırmalar Satürn’ün E halkasını besler.',
        'Cassini aracı fışkırmalarda tuz ve organik moleküller tespit etti.',
      ],
      en: [
        'These plumes feed Saturn’s E ring.',
        'The Cassini spacecraft detected salts and organic molecules in the plumes.',
      ],
    },
  }),
  moon({
    id: 'rhea', parent: 'saturn', name: { tr: 'Rhea', en: 'Rhea' }, color: '#bdb8b0',
    radiusKm: 763.8, semiMajorKm: 527108, periodDays: 4.518, inclinationDeg: 0.35, phase: 0.7,
    massKg: 2.31e21, gravity: 0.264, meanTempC: -195,
    description: {
      tr: 'Satürn’ün ikinci büyük uydusudur. Çoğunlukla su buzundan oluşan, yoğun kraterli ve soğuk bir dünyadır.',
      en: 'Saturn’s second-largest moon: a cold, heavily cratered world made mostly of water ice.',
    },
    facts: {
      tr: [
        'Cassini, çok ince bir oksijen ve karbondioksit ekzosferi tespit etti.',
        'Kütlesinin yaklaşık dörtte biri kaya, geri kalanı buzdur.',
      ],
      en: [
        'Cassini detected a very thin exosphere of oxygen and carbon dioxide.',
        'About a quarter of its mass is rock; the rest is ice.',
      ],
    },
  }),
  moon({
    id: 'titan', parent: 'saturn', name: { tr: 'Titan', en: 'Titan' }, color: '#e0a850',
    radiusKm: 2574.7, semiMajorKm: 1221870, periodDays: 15.945, inclinationDeg: 0.33, phase: 2.6,
    massKg: 1.345e23, gravity: 1.35, meanTempC: -179,
    atmosphere: { color: '#ffb35c', intensity: 1.4 },
    description: {
      tr: 'Satürn’ün en büyük uydusu ve kalın bir atmosfere sahip tek uydudur. Yüzeyinde sıvı metan ve etandan oluşan göller, nehirler ve denizler bulunur.',
      en: 'Saturn’s largest moon and the only moon with a thick atmosphere. Lakes, rivers and seas of liquid methane and ethane cover parts of its surface.',
    },
    facts: {
      tr: [
        'Yüzey basıncı Dünya’nınkinin yaklaşık 1,5 katıdır.',
        'Huygens sondası 2005’te Titan’a indi: dış Güneş Sistemi’nde bir yüzeye yapılan ilk iniş.',
        'NASA’nın Dragonfly döner kanatlı aracının 2028’de fırlatılması planlanıyor.',
      ],
      en: [
        'Its surface pressure is about 1.5 times that of Earth.',
        'The Huygens probe landed on Titan in 2005 — the first landing in the outer Solar System.',
        'NASA’s Dragonfly rotorcraft is planned to launch in 2028.',
      ],
    },
  }),
  moon({
    id: 'iapetus', parent: 'saturn', name: { tr: 'Iapetus', en: 'Iapetus' }, color: '#9c8f7c',
    radiusKm: 734.5, semiMajorKm: 3560820, periodDays: 79.32, inclinationDeg: 15.5, phase: 4.8,
    massKg: 1.81e21, gravity: 0.223, meanTempC: -170,
    description: {
      tr: 'İki tonlu görünümüyle ünlüdür: bir yarıküresi kömür kadar koyu, diğeri kar kadar parlaktır. Ekvatoru boyunca 20 km’ye varan yükseklikte bir sırt uzanır.',
      en: 'Famous for its two-tone appearance: one hemisphere is as dark as coal, the other as bright as snow. A ridge up to 20 km high runs along its equator.',
    },
    facts: {
      tr: [
        'Yörüngesi Satürn’ün ekvator düzlemine göre belirgin biçimde eğiktir.',
        'Giovanni Cassini 1671’de keşfettiğinde, uydunun yörüngenin bir yanında görünüp diğer yanında kaybolduğunu fark etti.',
      ],
      en: [
        'Its orbit is noticeably tilted relative to Saturn’s equator.',
        'When Giovanni Cassini discovered it in 1671, he noticed it was visible on one side of its orbit but vanished on the other.',
      ],
    },
  }),

  // ---------- Uranüs ----------
  moon({
    id: 'miranda', parent: 'uranus', name: { tr: 'Miranda', en: 'Miranda' }, color: '#b8b8b8',
    radiusKm: 235.8, semiMajorKm: 129390, periodDays: 1.413, inclinationDeg: 4.34, phase: 1.5,
    massKg: 6.4e19, gravity: 0.079, meanTempC: -187,
    description: {
      tr: 'Uranüs’ün beş büyük uydusunun en küçüğü ve en içtekidir. Yüzeyi, farklı arazi türlerinin yamalı bohça gibi birleştiği tuhaf bir görünüme sahiptir.',
      en: 'The smallest and innermost of Uranus’s five major moons. Its surface is a bizarre patchwork of very different terrains.',
    },
    facts: {
      tr: [
        'Verona Rupes uçurumunun yüksekliğinin 20 km’ye kadar çıktığı tahmin edilir; bilinen en yüksek uçurumdur.',
        'Voyager 2, 1986’da yanından geçerek ayrıntılı görüntülerini çekti.',
      ],
      en: [
        'The Verona Rupes cliff is estimated to be up to 20 km high — the tallest known cliff.',
        'Voyager 2 photographed it in detail during its 1986 flyby.',
      ],
    },
  }),
  moon({
    id: 'titania', parent: 'uranus', name: { tr: 'Titania', en: 'Titania' }, color: '#b5aca2',
    radiusKm: 788.4, semiMajorKm: 435910, periodDays: 8.706, inclinationDeg: 0.08, phase: 3.0,
    massKg: 3.4e21, gravity: 0.367, meanTempC: -203,
    description: {
      tr: 'Uranüs’ün en büyük uydusudur. Buz ve kayadan oluşur; yüzeyinde dev kanyonlar ve faylar vardır.',
      en: 'The largest moon of Uranus. Made of ice and rock, its surface is cut by huge canyons and faults.',
    },
    facts: {
      tr: [
        'Adını Shakespeare’in “Bir Yaz Gecesi Rüyası”ndaki peri kraliçesinden alır.',
        'Uranüs’ün uyduları İngiliz edebiyatındaki karakterlerin adlarını taşır.',
      ],
      en: [
        'It is named after the fairy queen in Shakespeare’s “A Midsummer Night’s Dream”.',
        'Uranus’s moons are named after characters from English literature.',
      ],
    },
  }),
  moon({
    id: 'oberon', parent: 'uranus', name: { tr: 'Oberon', en: 'Oberon' }, color: '#a39890',
    radiusKm: 761.4, semiMajorKm: 583520, periodDays: 13.463, inclinationDeg: 0.07, phase: 5.2,
    massKg: 3.08e21, gravity: 0.346, meanTempC: -198,
    description: {
      tr: 'Uranüs’ün en dıştaki büyük uydusu ve ikinci büyüğüdür. Yoğun kraterli, eski bir yüzeye sahiptir.',
      en: 'The outermost major moon of Uranus and its second largest. It has an old, heavily cratered surface.',
    },
    facts: {
      tr: [
        'Adını “Bir Yaz Gecesi Rüyası”ndaki peri kralından alır.',
        'Titania ile birlikte 1787’de William Herschel tarafından keşfedildi.',
      ],
      en: [
        'It is named after the fairy king in “A Midsummer Night’s Dream”.',
        'It was discovered together with Titania by William Herschel in 1787.',
      ],
    },
  }),

  // ---------- Neptün ----------
  moon({
    id: 'triton', parent: 'neptune', name: { tr: 'Triton', en: 'Triton' }, color: '#d8c0b4',
    radiusKm: 1353.4, semiMajorKm: 354759, periodDays: 5.877, inclinationDeg: 156.9, retrograde: true, phase: 0.9,
    massKg: 2.14e22, gravity: 0.779, meanTempC: -235,
    atmosphere: { color: '#c8d8ff', intensity: 0.35 },
    description: {
      tr: 'Neptün’ün en büyük uydusudur ve gezegenin dönüşüne ters yönde dolanır; bu da onun Kuiper kuşağından yakalanmış bir cisim olduğunu düşündürür.',
      en: 'Neptune’s largest moon, orbiting opposite to the planet’s spin — a sign that it was captured from the Kuiper Belt.',
    },
    facts: {
      tr: [
        'Yaklaşık −235 °C ile Güneş Sistemi’nin en soğuk yüzeylerinden birine sahiptir.',
        'Voyager 2, yüzeyinden azot gazı fışkırtan gayzerler gözlemledi.',
      ],
      en: [
        'At about −235 °C, it has one of the coldest surfaces in the Solar System.',
        'Voyager 2 observed geysers erupting nitrogen gas from its surface.',
      ],
    },
  }),
]
