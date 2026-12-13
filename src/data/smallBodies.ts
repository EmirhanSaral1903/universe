import { Vector3 } from 'three'
import { DEG, orbitalToScene } from '../lib/orbit'
import type { L } from './bodies'
import ORBITS from './smallBodyOrbits.json'

// Yörünge elemanları: JPL SBDB (scripts/build-small-bodies.mjs). İki cisim problemiyle ilerletilir.

export type SmallBodyGroup = 'dwarf' | 'asteroid' | 'comet' | 'interstellar'

export interface SmallBody {
  id: keyof typeof ORBITS
  group: SmallBodyGroup
  name: L
  type: L
  /** Boyut metni (düzensiz cisimlerde aralık ya da eksenler) */
  size: L
  discovered: L
  /** Kuyruk çizilsin mi (aktif kuyruklu yıldızlar) */
  tail?: boolean
  description: L
  facts: { tr: string[]; en: string[] }
}

const s = (tr: string, en: string): L => ({ tr, en })
const km = (n: string) => s(`${n} km`, `${n} km`)

export const GROUP_COLOR: Record<SmallBodyGroup, string> = {
  dwarf: '#e6d2b0',
  asteroid: '#c9b79c',
  comet: '#9fdcff',
  interstellar: '#ff9fd6',
}

export const SMALL_BODIES: SmallBody[] = [
  // ---- Cüce gezegenler ----
  {
    id: 'ceres', group: 'dwarf', name: s('Ceres', 'Ceres'), type: s('Cüce gezegen · ana kuşak', 'Dwarf planet · main belt'),
    size: km('939'), discovered: s('1801 · Giuseppe Piazzi', '1801 · Giuseppe Piazzi'),
    description: s(
      'Asteroit kuşağının en büyük cismi ve kuşağın kütlesinin yaklaşık üçte biri. Keşfedildiğinde gezegen sayıldı; bugün iç Güneş Sistemi’ndeki tek cüce gezegen.',
      'The largest body in the asteroid belt, holding about a third of its mass. It was counted as a planet when discovered; today it is the only dwarf planet in the inner Solar System.',
    ),
    facts: {
      tr: ['Dawn aracı 2015–2018 arasında Ceres’in yörüngesinde kaldı.', 'Occator kraterindeki parlak lekeler, yüzeye sızmış tuzlu sudan kalan tuz birikintileridir.'],
      en: ['NASA’s Dawn orbited Ceres from 2015 to 2018.', 'The bright spots in Occator crater are salt deposits left by briny water seeping to the surface.'],
    },
  },
  {
    id: 'pluto', group: 'dwarf', name: s('Plüton', 'Pluto'), type: s('Cüce gezegen · Kuiper kuşağı', 'Dwarf planet · Kuiper belt'),
    size: km('2.377'), discovered: s('1930 · Clyde Tombaugh', '1930 · Clyde Tombaugh'),
    description: s(
      '76 yıl boyunca dokuzuncu gezegen sayıldı; 2006’da cüce gezegen sınıfına alındı. Kalp biçimli azot buzulu Sputnik Planitia, New Horizons’un 2015’teki geçişinde görüntülendi.',
      'Counted as the ninth planet for 76 years, it was reclassified as a dwarf planet in 2006. Its heart-shaped nitrogen glacier, Sputnik Planitia, was imaged during New Horizons’ 2015 flyby.',
    ),
    facts: {
      tr: ['En büyük uydusu Charon, Plüton’un yarısı kadar büyüktür; ikisi ortak bir noktanın çevresinde döner.', 'Neptün ile 3:2 yörünge rezonansındadır: Neptün 3 tur atarken Plüton 2 tur atar, bu yüzden hiç çarpışmazlar.'],
      en: ['Its largest moon Charon is half Pluto’s size; the two orbit a common point between them.', 'It is in a 3:2 resonance with Neptune — Neptune makes 3 orbits for every 2 of Pluto’s — so they never collide.'],
    },
  },
  {
    id: 'haumea', group: 'dwarf', name: s('Haumea', 'Haumea'), type: s('Cüce gezegen · Kuiper kuşağı', 'Dwarf planet · Kuiper belt'),
    size: s('≈ 2.100 × 1.680 × 1.070 km', '≈ 2,100 × 1,680 × 1,070 km'), discovered: s('2004–2005', '2004–2005'),
    description: s(
      'Kendi çevresinde 3,9 saatte bir dönen, bu yüzden yumurta gibi basıklaşmış bir dünya. Güneş Sistemi’nin bu boyuttaki en hızlı dönen cismidir.',
      'A world spinning once every 3.9 hours, so fast that it has stretched into an egg shape — the fastest-rotating body of its size in the Solar System.',
    ),
    facts: {
      tr: ['2017’de çevresinde bir halka keşfedildi.', 'İki küçük uydusu var: Hiʻiaka ve Namaka.'],
      en: ['A ring around it was discovered in 2017.', 'It has two small moons: Hiʻiaka and Namaka.'],
    },
  },
  {
    id: 'makemake', group: 'dwarf', name: s('Makemake', 'Makemake'), type: s('Cüce gezegen · Kuiper kuşağı', 'Dwarf planet · Kuiper belt'),
    size: km('≈ 1.430'), discovered: s('2005 · Brown, Trujillo, Rabinowitz', '2005 · Brown, Trujillo, Rabinowitz'),
    description: s(
      'Paskalya Adası halkının yaratıcı tanrısının adını taşır. Yüzeyi donmuş metan ve etanla kaplı, kırmızımsı bir dünyadır.',
      'Named after the creator god of the Rapa Nui people of Easter Island. Its reddish surface is covered in frozen methane and ethane.',
    ),
    facts: { tr: ['2016’da küçük, karanlık bir uydusu bulundu.'], en: ['A small, dark moon was found in 2016.'] },
  },
  {
    id: 'eris', group: 'dwarf', name: s('Eris', 'Eris'), type: s('Cüce gezegen · dağınık disk', 'Dwarf planet · scattered disc'),
    size: km('2.326'), discovered: s('2005 · Brown, Trujillo, Rabinowitz', '2005 · Brown, Trujillo, Rabinowitz'),
    description: s(
      'Plüton’dan %27 daha ağır. Keşfi “gezegen nedir?” tartışmasını başlattı ve 2006’da Plüton’un cüce gezegen sayılmasına yol açtı.',
      '27% more massive than Pluto. Its discovery started the “what is a planet?” debate that led to Pluto’s reclassification in 2006.',
    ),
    facts: {
      tr: ['Adını anlaşmazlık tanrıçasından alır; uydusu Dysnomia da kanunsuzluğun kişileştirilmiş hâlidir.', 'Şu an Güneş’e Plüton’dan yaklaşık üç kat daha uzak.'],
      en: ['It is named after the goddess of discord; its moon Dysnomia personifies lawlessness.', 'It is currently about three times farther from the Sun than Pluto.'],
    },
  },
  {
    id: 'sedna', group: 'dwarf', name: s('Sedna', 'Sedna'), type: s('Uzak Neptün ötesi cisim', 'Distant trans-Neptunian object'),
    size: km('≈ 1.000'), discovered: s('2003 · Brown, Trujillo, Rabinowitz', '2003 · Brown, Trujillo, Rabinowitz'),
    description: s(
      'Bilinen en uzak yörüngelerden birinde: Güneş’e en fazla 76 AU yaklaşır, en uzakta ~1.000 AU’ya çıkar. Bir turu 11–12 bin yıl sürer.',
      'On one of the most distant known orbits: it comes no closer than 76 AU and swings out to ~1,000 AU. One orbit takes 11,000–12,000 years.',
    ),
    facts: {
      tr: ['Neptün’ün çekiminden etkilenmeyecek kadar uzakta; yörüngesini neyin biçimlendirdiği hâlâ tartışmalı.'],
      en: ['It stays too far out to be shaped by Neptune; what sculpted its orbit is still debated.'],
    },
  },
  {
    id: 'arrokoth', group: 'dwarf', name: s('Arrokoth', 'Arrokoth'), type: s('Kuiper kuşağı cismi', 'Kuiper belt object'),
    size: s('36 × 20 × 10 km', '36 × 20 × 10 km'), discovered: s('2014 · New Horizons ekibi (Hubble)', '2014 · New Horizons team (Hubble)'),
    description: s(
      'Bir uzay aracının ziyaret ettiği en uzak cisim: New Horizons 1 Ocak 2019’da yanından geçti. Birbirine yavaşça yapışmış iki loptan oluşan, Güneş Sistemi’nin doğuşundan kalma bir yapı taşı.',
      'The most distant object ever visited: New Horizons flew past it on 1 January 2019. Two lobes that gently stuck together — a building block left over from the birth of the Solar System.',
    ),
    facts: { tr: ['Adı Powhatan dilinde “gökyüzü” anlamına gelir.'], en: ['Its name means “sky” in the Powhatan language.'] },
  },
  // ---- Asteroitler ----
  {
    id: 'vesta', group: 'asteroid', name: s('Vesta', 'Vesta'), type: s('Asteroit · ana kuşak', 'Asteroid · main belt'),
    size: km('525'), discovered: s('1807 · Heinrich Olbers', '1807 · Heinrich Olbers'),
    description: s(
      'Kuşağın en parlak, kütlece ikinci büyük asteroidi. Dünya’ya düşen göktaşlarının yaklaşık %5’i (HED göktaşları) Vesta’dan kopmuştur.',
      'The brightest asteroid and the second most massive in the belt. About 5% of meteorites that fall on Earth (the HED meteorites) were chipped off Vesta.',
    ),
    facts: {
      tr: ['Güney kutbundaki Rheasilvia krateri 500 km çapında; merkez tepesi Everest’in iki buçuk katı yüksekliğinde.', 'Dawn aracı 2011–2012’de Vesta’nın yörüngesindeydi.'],
      en: ['Rheasilvia crater at its south pole is 500 km wide; its central peak is two and a half times the height of Everest.', 'Dawn orbited Vesta in 2011–2012.'],
    },
  },
  {
    id: 'pallas', group: 'asteroid', name: s('Pallas', 'Pallas'), type: s('Asteroit · ana kuşak', 'Asteroid · main belt'),
    size: km('513'), discovered: s('1802 · Heinrich Olbers', '1802 · Heinrich Olbers'),
    description: s('Kuşağın üçüncü büyük cismi; yörüngesi ekliptiğe 35° eğik olduğu için kuşağın düzleminin çok üstüne ve altına çıkar.', 'The third-largest body in the belt; its orbit is tilted 35° to the ecliptic, carrying it far above and below the belt.'),
    facts: { tr: ['Paladyum elementi adını bu asteroitten alır.'], en: ['The element palladium is named after it.'] },
  },
  {
    id: 'hygiea', group: 'asteroid', name: s('Hygiea', 'Hygiea'), type: s('Asteroit · ana kuşak', 'Asteroid · main belt'),
    size: km('434'), discovered: s('1849 · Annibale de Gasparis', '1849 · Annibale de Gasparis'),
    description: s('Kuşağın dördüncü büyük cismi. 2019’daki VLT gözlemleri neredeyse küresel olduğunu gösterdi; cüce gezegen adayıdır.', 'The fourth-largest body in the belt. 2019 VLT observations showed it is nearly round, making it a dwarf-planet candidate.'),
    facts: { tr: ['Karanlık, karbonca zengin bir yüzeyi var.'], en: ['It has a dark, carbon-rich surface.'] },
  },
  {
    id: 'psyche', group: 'asteroid', name: s('Psyche', 'Psyche'), type: s('Metal asteroit · ana kuşak', 'Metal asteroid · main belt'),
    size: km('≈ 220'), discovered: s('1852 · Annibale de Gasparis', '1852 · Annibale de Gasparis'),
    description: s('Büyük kısmı metal olduğu düşünülen ender bir asteroit: erken bir gezegen çekirdeğinin kalıntısı olabilir.', 'A rare asteroid thought to be largely metal — possibly the exposed core of an early planet.'),
    facts: { tr: ['NASA’nın Psyche aracı 2023’te fırlatıldı; 2029’da varması bekleniyor.'], en: ['NASA’s Psyche spacecraft launched in 2023 and is due to arrive in 2029.'] },
  },
  {
    id: 'hektor', group: 'asteroid', name: s('Hektor', 'Hektor'), type: s('Jüpiter Truva asteroidi', 'Jupiter trojan'),
    size: s('≈ 400 × 200 km', '≈ 400 × 200 km'), discovered: s('1907 · August Kopff', '1907 · August Kopff'),
    description: s(
      'Jüpiter’in yörüngesini 60° önden paylaşan Truva asteroitlerinin en büyüğü. Truvalılar, Jüpiter’in önünde ve arkasında iki kalabalık sürü hâlinde dolaşır.',
      'The largest of the Jupiter trojans, sharing Jupiter’s orbit 60° ahead of it. The trojans travel in two swarms, ahead of and behind Jupiter.',
    ),
    facts: {
      tr: ['İki loplu bir gövdesi ve Skamandrios adlı küçük bir uydusu var.', 'NASA’nın Lucy aracı 2027’den itibaren birkaç Truva asteroidini ziyaret edecek.'],
      en: ['It has a two-lobed body and a small moon named Skamandrios.', 'NASA’s Lucy will visit several trojans from 2027 on.'],
    },
  },
  {
    id: 'eros', group: 'asteroid', name: s('Eros', 'Eros'), type: s('Dünya’ya yakın asteroit', 'Near-Earth asteroid'),
    size: s('34 × 11 × 11 km', '34 × 11 × 11 km'), discovered: s('1898 · Gustav Witt', '1898 · Gustav Witt'),
    description: s('Keşfedilen ilk Dünya’ya yakın asteroit. 2001’de NEAR Shoemaker, bir asteroide iniş yapan ilk araç oldu.', 'The first near-Earth asteroid discovered. In 2001 NEAR Shoemaker became the first spacecraft to land on an asteroid, on Eros.'),
    facts: { tr: ['Güneş–Dünya uzaklığının ölçülmesinde, Dünya’ya yaklaştığı 1900–1901 gözlemleri kullanıldı.'], en: ['Observations during its 1900–1901 close approach were used to measure the Earth–Sun distance.'] },
  },
  {
    id: 'itokawa', group: 'asteroid', name: s('Itokawa', 'Itokawa'), type: s('Dünya’ya yakın asteroit', 'Near-Earth asteroid'),
    size: s('535 × 294 × 209 m', '535 × 294 × 209 m'), discovered: s('1998 · LINEAR', '1998 · LINEAR'),
    description: s('Japonya’nın Hayabusa aracı 2010’da Itokawa’dan Dünya’ya ilk asteroit örneğini getirdi.', 'Japan’s Hayabusa brought back the first asteroid sample to Earth from Itokawa in 2010.'),
    facts: { tr: ['Tek parça kaya değil, kütle çekimiyle bir arada duran bir moloz yığını.'], en: ['It is not a solid rock but a rubble pile held together by gravity.'] },
  },
  {
    id: 'ryugu', group: 'asteroid', name: s('Ryugu', 'Ryugu'), type: s('Dünya’ya yakın asteroit', 'Near-Earth asteroid'),
    size: km('0,9'), discovered: s('1999 · LINEAR', '1999 · LINEAR'),
    description: s('Hayabusa2’nin 2020’de Dünya’ya örnek getirdiği, karbonca zengin, topaç biçimli asteroit. Örneklerde amino asitler bulundu.', 'A carbon-rich, spinning-top asteroid from which Hayabusa2 returned samples in 2020. Amino acids were found in them.'),
    facts: { tr: ['Hayabusa2 yüzeye bir mermi ateşleyerek yapay bir krater açtı.'], en: ['Hayabusa2 fired a projectile into the surface to dig an artificial crater.'] },
  },
  {
    id: 'bennu', group: 'asteroid', name: s('Bennu', 'Bennu'), type: s('Dünya’ya yakın asteroit', 'Near-Earth asteroid'),
    size: km('0,49'), discovered: s('1999 · LINEAR', '1999 · LINEAR'),
    description: s('OSIRIS-REx 2023’te Bennu’dan 121 g örnek getirdi. Örneklerde su ile oluşmuş mineraller ve yaşamın yapı taşlarından bazıları bulundu.', 'OSIRIS-REx returned 121 g of Bennu to Earth in 2023. The samples contain water-formed minerals and some of the building blocks of life.'),
    facts: { tr: ['2182’de Dünya’ya çarpma olasılığı yaklaşık 2.700’de 1 olarak hesaplanıyor.'], en: ['Its chance of hitting Earth in 2182 is estimated at about 1 in 2,700.'] },
  },
  {
    id: 'apophis', group: 'asteroid', name: s('Apophis', 'Apophis'), type: s('Dünya’ya yakın asteroit', 'Near-Earth asteroid'),
    size: km('≈ 0,34'), discovered: s('2004 · Kitt Peak', '2004 · Kitt Peak'),
    description: s(
      '13 Nisan 2029’da Dünya’nın 32.000 km yakınından, yani yer eşzamanlı uyduların içinden geçecek; çıplak gözle görülebilecek. Çarpma riski yok.',
      'On 13 April 2029 it will pass 32,000 km from Earth — inside the orbit of geostationary satellites — visible to the naked eye. There is no risk of impact.',
    ),
    facts: { tr: ['OSIRIS-REx aracı OSIRIS-APEX adıyla 2029’da Apophis’i inceleyecek.'], en: ['The OSIRIS-REx spacecraft, renamed OSIRIS-APEX, will study Apophis in 2029.'] },
  },
  {
    id: 'didymos', group: 'asteroid', name: s('Didymos', 'Didymos'), type: s('Dünya’ya yakın çift asteroit', 'Near-Earth binary asteroid'),
    size: s('780 m · uydusu Dimorphos 160 m', '780 m · moon Dimorphos 160 m'), discovered: s('1996 · Spacewatch', '1996 · Spacewatch'),
    description: s(
      'NASA’nın DART aracı 26 Eylül 2022’de uydusu Dimorphos’a çarptı ve yörünge süresini 32 dakika kısalttı: insanlığın bir gök cisminin yörüngesini değiştirdiği ilk deney.',
      'NASA’s DART slammed into its moon Dimorphos on 26 September 2022 and shortened its orbit by 32 minutes — the first time humanity changed the orbit of a celestial body.',
    ),
    facts: { tr: ['ESA’nın Hera aracı çarpmanın sonuçlarını yerinde incelemek için gönderildi.'], en: ['ESA’s Hera was sent to study the aftermath up close.'] },
  },
  // ---- Kuyruklu yıldızlar ----
  {
    id: 'halley', group: 'comet', tail: true, name: s('Halley Kuyruklu Yıldızı', 'Halley’s Comet'), type: s('Kısa dönemli kuyruklu yıldız · 1P', 'Short-period comet · 1P'),
    size: s('15 × 8 km', '15 × 8 km'), discovered: s('Antik çağdan beri · dönemi Edmond Halley (1705)', 'Since antiquity · period found by Edmond Halley (1705)'),
    description: s(
      'Her ~76 yılda bir dönen ve bir insan ömründe iki kez görülebilen tek parlak kuyruklu yıldız. Son kez 1986’da geldi; bir sonraki Güneş’e en yakın geçişi 28 Temmuz 2061’de.',
      'The only bright comet that returns every ~76 years, so it can be seen twice in a lifetime. It last came in 1986; its next perihelion is on 28 July 2061.',
    ),
    facts: {
      tr: ['Yörüngesi geriye doğrudur: gezegenlerin ters yönünde döner.', 'Her yıl mayısta Eta Akuaritler, ekimde Orionitler meteor yağmurları Halley’in bıraktığı tozdan gelir.', '1986’da ESA’nın Giotto aracı çekirdeğini 600 km’den fotoğrafladı.'],
      en: ['Its orbit is retrograde: it travels opposite to the planets.', 'The Eta Aquariids in May and the Orionids in October are made of dust it left behind.', 'In 1986 ESA’s Giotto photographed its nucleus from 600 km.'],
    },
  },
  {
    id: 'encke', group: 'comet', tail: true, name: s('Encke Kuyruklu Yıldızı', 'Comet Encke'), type: s('Kısa dönemli kuyruklu yıldız · 2P', 'Short-period comet · 2P'),
    size: km('4,8'), discovered: s('1786 · dönemi Johann Encke (1819)', '1786 · period found by Johann Encke (1819)'),
    description: s('Büyük kuyruklu yıldızlar arasında en kısa dönemli olanı: Güneş’in çevresini 3,3 yılda dolaşır.', 'The shortest-period of the major comets: it goes around the Sun every 3.3 years.'),
    facts: { tr: ['Kasımdaki Torid meteor yağmuru Encke’nin tozundan gelir.'], en: ['The Taurid meteor shower in November comes from its dust.'] },
  },
  {
    id: 'churyumov', group: 'comet', tail: true, name: s('67P/Çuryumov–Gerasimenko', '67P/Churyumov–Gerasimenko'), type: s('Kısa dönemli kuyruklu yıldız · 67P', 'Short-period comet · 67P'),
    size: s('4,1 × 3,3 km', '4.1 × 3.3 km'), discovered: s('1969 · Klim Çuryumov, Svetlana Gerasimenko', '1969 · Klim Churyumov, Svetlana Gerasimenko'),
    description: s('ESA’nın Rosetta aracı 2014–2016’da yörüngesinde kaldı ve Philae, bir kuyruklu yıldıza inen ilk araç oldu.', 'ESA’s Rosetta orbited it from 2014 to 2016, and its lander Philae became the first spacecraft to land on a comet.'),
    facts: { tr: ['Plastik ördek oyuncağına benzeyen iki loplu bir çekirdeği var.'], en: ['Its two-lobed nucleus looks like a rubber duck.'] },
  },
  {
    id: 'halebopp', group: 'comet', tail: true, name: s('Hale–Bopp', 'Hale–Bopp'), type: s('Uzun dönemli kuyruklu yıldız', 'Long-period comet'),
    size: km('≈ 60'), discovered: s('1995 · Alan Hale, Thomas Bopp', '1995 · Alan Hale, Thomas Bopp'),
    description: s('1996–1997’de rekor sayılan 18 ay boyunca çıplak gözle görüldü; 20. yüzyılın en çok izlenen kuyruklu yıldızı. Yaklaşık 2.400 yıl sonra dönecek.', 'Visible to the naked eye for a record 18 months in 1996–1997, the most widely watched comet of the 20th century. It will be back in about 2,400 years.'),
    facts: { tr: ['Çekirdeği Halley’inkinin birkaç katı büyüklüğünde.'], en: ['Its nucleus is several times larger than Halley’s.'] },
  },
  {
    id: 'neowise', group: 'comet', tail: true, name: s('NEOWISE', 'NEOWISE'), type: s('Uzun dönemli kuyruklu yıldız', 'Long-period comet'),
    size: km('≈ 5'), discovered: s('2020 · NEOWISE uzay teleskobu', '2020 · NEOWISE space telescope'),
    description: s('Temmuz 2020’de kuzey yarımkürede Hale–Bopp’tan bu yana görülen en parlak kuyruklu yıldız oldu. Bir sonraki dönüşü yaklaşık 6.800 yıl sonra.', 'In July 2020 it became the brightest comet seen from the northern hemisphere since Hale–Bopp. Its next return is about 6,800 years away.'),
    facts: { tr: ['Güneş’e Merkür’den daha çok yaklaştı (0,29 AU).'], en: ['It passed closer to the Sun than Mercury does (0.29 AU).'] },
  },
  // ---- Yıldızlararası ziyaretçiler ----
  {
    id: 'oumuamua', group: 'interstellar', name: s('ʻOumuamua', 'ʻOumuamua'), type: s('Yıldızlararası cisim · 1I', 'Interstellar object · 1I'),
    size: s('≈ 100–400 m, çok uzun', '≈ 100–400 m, highly elongated'), discovered: s('2017 · Pan-STARRS', '2017 · Pan-STARRS'),
    description: s(
      'Güneş Sistemi’nden geçtiği görülen ilk yıldızlararası cisim. Yörüngesi hiperboliktir: Güneş’e bağlı değil, bir kez geçip gitti.',
      'The first interstellar object seen passing through the Solar System. Its orbit is hyperbolic — not bound to the Sun, it passed through once and left.',
    ),
    facts: {
      tr: ['Görünür bir kuyruğu yoktu ama Güneş’ten uzaklaşırken çekimle açıklanamayan küçük bir ivme kazandı.', 'Adı Hawaii dilinde “uzaktan ilk gelen haberci” anlamına gelir.'],
      en: ['It had no visible tail, yet it showed a small non-gravitational acceleration as it left the Sun.', 'Its name means “a messenger from afar arriving first” in Hawaiian.'],
    },
  },
  {
    id: 'borisov', group: 'interstellar', tail: true, name: s('2I/Borisov', '2I/Borisov'), type: s('Yıldızlararası kuyruklu yıldız · 2I', 'Interstellar comet · 2I'),
    size: km('≈ 0,4–1'), discovered: s('2019 · Gennadiy Borisov', '2019 · Gennadiy Borisov'),
    description: s('Bilinen ilk yıldızlararası kuyruklu yıldız. Başka bir yıldız sisteminde oluşmuş olmasına rağmen Güneş Sistemi’nin kuyruklu yıldızlarına çok benziyordu.', 'The first known interstellar comet. Although it formed around another star, it looked strikingly like our own comets.'),
    facts: { tr: ['Bir amatör gökbilimci tarafından, kendi yaptığı teleskopla keşfedildi.'], en: ['It was discovered by an amateur astronomer with a telescope he built himself.'] },
  },
  {
    id: 'atlas3i', group: 'interstellar', tail: true, name: s('3I/ATLAS', '3I/ATLAS'), type: s('Yıldızlararası kuyruklu yıldız · 3I', 'Interstellar comet · 3I'),
    size: s('≈ 0,3–5 km', '≈ 0.3–5 km'), discovered: s('2025 · ATLAS (Şili)', '2025 · ATLAS (Chile)'),
    description: s(
      'Temmuz 2025’te bulunan üçüncü yıldızlararası ziyaretçi. Ekim 2025’te Mars yörüngesinin içinden geçerek Güneş’e en çok yaklaştı ve şimdi Güneş Sistemi’nden ayrılıyor.',
      'The third interstellar visitor, found in July 2025. It passed inside Mars’ orbit at perihelion in October 2025 and is now leaving the Solar System.',
    ),
    facts: {
      tr: ['Hızı ~58 km/s: şimdiye kadar görülen en hızlı yıldızlararası cisim.', 'Samanyolu’nun kalın diskinden geliyor olabilir; bu durumda Güneş Sistemi’nden milyarlarca yıl yaşlıdır.'],
      en: ['At ~58 km/s it is the fastest interstellar object yet seen.', 'It may come from the Milky Way’s thick disk, which would make it billions of years older than the Solar System.'],
    },
  },
]

export const SMALL_BODY_MAP: Record<string, SmallBody> = Object.fromEntries(SMALL_BODIES.map((b) => [b.id, b]))
export const isSmallBody = (id: string | null): id is string => !!id && id in SMALL_BODY_MAP

// ---- Yörünge ----

/** Gauss kütle çekim sabiti (rad/gün, a = 1 AU) */
const K = 0.01720209895

export interface Elements { e: number; q: number; i: number; om: number; w: number; tp: number; diameter?: number }

export const smallBodyElements = (id: string) => (ORBITS as Record<string, Elements>)[id]

/** Yarı büyük eksen (AU); hiperbolik yörüngelerde negatif */
export const semiMajor = (el: Elements) => el.q / (1 - el.e)
/** Yörünge dönemi (gün); bağlı olmayan yörüngelerde null */
export const periodDays = (el: Elements) => (el.e < 1 ? (2 * Math.PI) / (K / Math.pow(semiMajor(el), 1.5)) : null)

/** Eliptik Kepler denklemi, Danby başlangıcıyla (e → 1 için de kararlı) */
function solveElliptic(M: number, e: number) {
  M = M - 2 * Math.PI * Math.floor((M + Math.PI) / (2 * Math.PI))
  let E = M + 0.85 * e * Math.sign(Math.sin(M) || 1)
  for (let k = 0; k < 50; k++) {
    const f = E - e * Math.sin(E) - M
    const d = f / (1 - e * Math.cos(E))
    E -= d
    if (Math.abs(d) < 1e-12) break
  }
  return E
}

/** Hiperbolik Kepler denklemi: e sinh H − H = M */
function solveHyperbolic(M: number, e: number) {
  let H = Math.sign(M) * Math.log((2 * Math.abs(M)) / e + 1.8)
  for (let k = 0; k < 60; k++) {
    const d = (e * Math.sinh(H) - H - M) / (e * Math.cosh(H) - 1)
    H -= d
    if (Math.abs(d) < 1e-12) break
  }
  return H
}

/** Eksantrik (ya da hiperbolik) anomaliden yörünge düzlemi konumu */
function planeXY(el: Elements, E: number): [number, number] {
  const a = semiMajor(el)
  if (el.e < 1) return [a * (Math.cos(E) - el.e), a * Math.sqrt(1 - el.e * el.e) * Math.sin(E)]
  const A = -a
  return [A * (el.e - Math.cosh(E)), A * Math.sqrt(el.e * el.e - 1) * Math.sinh(E)]
}

function place(el: Elements, E: number, out: Vector3) {
  const [x, y] = planeXY(el, E)
  return orbitalToScene(x, y, el.i * DEG, el.om * DEG, el.w * DEG, out)
}

/** Güneş merkezli konum (AU, sahne eksenleri) */
export function smallBodyHelioAU(id: string, jd: number, out = new Vector3()) {
  return helioFromElements(smallBodyElements(id), jd, out)
}

/** Günberi elemanlarından (e, q, i, Ω, ω, tp) Güneş merkezli konum (AU, sahne eksenleri) */
export function helioFromElements(el: Elements, jd: number, out = new Vector3()) {
  if (Math.abs(el.e - 1) < 1e-6) {
    // Parabolik yörünge: Barker denklemi s³ + 3s = B, s = tan(ν/2)
    const B = (3 * K * (jd - el.tp)) / Math.sqrt(2 * el.q ** 3)
    const R = Math.sqrt(B * B / 4 + 1)
    const sv = Math.cbrt(B / 2 + R) + Math.cbrt(B / 2 - R)
    return orbitalToScene(el.q * (1 - sv * sv), 2 * el.q * sv, el.i * DEG, el.om * DEG, el.w * DEG, out)
  }
  const a = Math.abs(semiMajor(el))
  const M = (K / Math.pow(a, 1.5)) * (jd - el.tp)
  return place(el, el.e < 1 ? solveElliptic(M, el.e) : solveHyperbolic(M, el.e), out)
}

/** Çizim için yörünge noktaları (AU); günberi yakınında sık örneklenir. Hiperbolik yörüngeler `maxR` AU'da kesilir. */
export function smallBodyPath(id: string, n = 480, maxR = 60) {
  const el = smallBodyElements(id)
  const pts: Vector3[] = []
  let Emax = Math.PI
  if (el.e >= 1) {
    const A = -semiMajor(el)
    Emax = Math.acosh((maxR / A + 1) / el.e)
  }
  for (let k = 0; k <= n; k++) {
    const u = (k / n) * 2 - 1
    pts.push(place(el, Emax * Math.sign(u) * Math.pow(Math.abs(u), el.e > 0.6 ? 2.2 : 1), new Vector3()))
  }
  return pts
}

// ---- Toplu asteroit verisi ----

export interface AsteroidData {
  n: number
  refJD: number
  /** Normalize uint16 dizileri: ln a, e, i, Ω, ω, M */
  lnA: Uint16Array; e: Uint16Array; i: Uint16Array; node: Uint16Array; peri: Uint16Array; M: Uint16Array
  cls: Uint8Array
  H: Uint8Array
}

export const LN_A0 = Math.log(0.3)
export const LN_A1 = Math.log(3000)

let promise: Promise<AsteroidData> | null = null

export function loadAsteroids() {
  promise ??= fetch(`${import.meta.env.BASE_URL}data/asteroids.bin`, { priority: 'low' })
    .then((r) => r.arrayBuffer())
    .then((buf) => {
      const dv = new DataView(buf)
      const n = dv.getUint32(0, true)
      const refJD = dv.getFloat64(4, true)
      let o = 12
      const u16 = () => {
        const a = new Uint16Array(buf.slice(o, o + n * 2))
        o += n * 2
        return a
      }
      const lnA = u16(), e = u16(), i = u16(), node = u16(), peri = u16(), M = u16()
      const cls = new Uint8Array(buf, o, n)
      const H = new Uint8Array(buf, o + n, n)
      return { n, refJD, lnA, e, i, node, peri, M, cls, H }
    })
  return promise
}
