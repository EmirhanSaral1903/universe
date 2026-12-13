import type { Mode } from '../store'
import type { L } from './bodies'
import { tonightSteps } from '../lib/tonight'
import { dateToJD } from '../lib/orbit'

/**
 * Rehberli turlar: her adım bir görünüme geçer, bir şey seçer (kamera uçuşunu mevcut görünümler yapar)
 * ve kısa bir açıklama gösterir.
 */
export type TourTarget =
  | { mode: 'solar'; body?: string; home?: boolean }
  | { mode: 'stars'; hip?: number; host?: string; planet?: string; sun?: boolean; home?: boolean }
  | { mode: 'galaxy'; object?: string; home?: boolean }
  | { mode: 'cosmos'; object?: string; home?: boolean }
  /** Gökyüzü: saati ayarla, bir yöne bak, isteğe bağlı bir Messier nesnesini seç */
  | {
      mode: 'sky'; jd?: number; az?: number; alt?: number; fov?: number; follow?: 'sun' | 'moon'; dso?: string
      /** Gözlem yeri (kaydedilmeden; tur bitince kullanıcının yeri geri gelir) */
      place?: { lat: number; lon: number; name: L }
      /** Bakılacak gezegen/uydu ya da gök koordinatı (J2000, derece): yön adım anında hesaplanır */
      body?: string
      ra?: number
      dec?: number
      /** İşaretlenecek kuyruklu yıldız (comets.json kimliği) */
      comet?: string
      /** Bugün görülmeyen tarihî bir yıldız (süpernova) */
      guest?: { ra: number; dec: number; mag: number; name: L }
    }
  /** Boyut karşılaştırma penceresinde iki cisim */
  | { mode: 'compare'; a: string; b: string }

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
  /** Tur başlarken adımları o anki tarihe ve konuma göre üreten işlev (ör. "Bu gece gökyüzü") */
  build?: () => TourStep[]
}

const s = (tr: string, en: string): L => ({ tr, en })
const at = (iso: string) => dateToJD(new Date(iso))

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

TOURS.push(
  {
    id: 'sizes',
    name: s('Küçükten büyüğe', 'From small to huge'),
    summary: s('Ay’dan bilinen en büyük yıldızlara, boyutların baş döndüren merdiveni.', 'From the Moon to the largest known stars: the dizzying ladder of sizes.'),
    steps: [
      { target: { mode: 'compare', a: 'moon', b: 'earth' }, title: s('Ay ve Dünya', 'The Moon and Earth'), text: s('Ay, Dünya’nın çapının dörtte biri kadar. İçine yaklaşık 50 Ay sığar.', 'The Moon is a quarter of Earth’s diameter. About 50 Moons would fit inside Earth.') },
      { target: { mode: 'compare', a: 'earth', b: 'jupiter' }, title: s('Dünya ve Jüpiter', 'Earth and Jupiter'), text: s('Jüpiter’in çapı Dünya’nınkinin 11 katı; içine 1.300’den fazla Dünya sığar.', 'Jupiter is 11 times wider than Earth; more than 1,300 Earths would fit inside.') },
      { target: { mode: 'compare', a: 'jupiter', b: 'sun' }, title: s('Jüpiter ve Güneş', 'Jupiter and the Sun'), text: s('Güneş’in çapı Jüpiter’inkinin 10 katı. Yine de Güneş sıradan, orta boy bir yıldız.', 'The Sun is 10 times wider than Jupiter. Still, it is an ordinary, mid-sized star.') },
      { target: { mode: 'compare', a: 'sun', b: 'sirius' }, title: s('Güneş ve Sirius', 'The Sun and Sirius'), text: s('Gece gökyüzünün en parlak yıldızı Sirius, Güneş’ten yalnızca 1,7 kat geniş ama 25 kat daha parlak.', 'Sirius, the brightest star in the night sky, is only 1.7 times wider than the Sun but 25 times brighter.') },
      { target: { mode: 'compare', a: 'sun', b: 'arcturus' }, title: s('Bir kırmızı dev: Arcturus', 'A red giant: Arcturus'), text: s('Yakıtı azalan yıldızlar şişer. Güneş de 5 milyar yıl sonra böyle bir deve dönüşecek.', 'Stars swell as they run low on fuel. The Sun will become a giant like this in 5 billion years.') },
      { target: { mode: 'compare', a: 'arcturus', b: 'rigel' }, title: s('Mavi üstdev Rigel', 'Blue supergiant Rigel'), text: s('Avcı’nın ayağındaki Rigel, Güneş’ten 79 kat geniş ve 100.000 kat parlak.', 'Rigel, at Orion’s foot, is 79 times wider than the Sun and 100,000 times brighter.') },
      { target: { mode: 'compare', a: 'rigel', b: 'betelgeuse' }, title: s('Betelgeuse', 'Betelgeuse'), text: s('Güneş’in yerinde olsaydı yüzeyi asteroit kuşağını aşardı. Önümüzdeki 100.000 yıl içinde süpernova olarak patlayacak.', 'In the Sun’s place its surface would reach past the asteroid belt. It will explode as a supernova within the next 100,000 years.'), seconds: 9 },
      { target: { mode: 'compare', a: 'betelgeuse', b: 'vycma' }, title: s('VY Canis Majoris', 'VY Canis Majoris'), text: s('Bilinen en büyük yıldızlardan. Işık, yüzeyini yaklaşık 6 saatte dolanır; içine 3 milyar Güneş sığar.', 'One of the largest known stars. Light takes almost 6 hours to circle its surface; 3 billion Suns would fit inside.'), seconds: 10 },
      { target: { mode: 'compare', a: 'neutron', b: 'vycma' }, title: s('İki uç', 'The two extremes'), text: s('Bir şehir büyüklüğündeki nötron yıldızı ile dev bir yıldız arasında 80 milyon kat fark var. İkisi de yıldızların yaşam öyküsünün parçası.', 'A city-sized neutron star and a giant star differ 80 million times in size. Both are chapters in the life story of stars.'), seconds: 10 },
    ],
  },
  {
    id: 'history',
    name: s('Tarihî gök olayları', 'Historic sky events'),
    summary: s('Geçmişin göğüne dön: 1054 süpernovası, Galileo’nun Jüpiter uyduları, Halley 1910 ve 1999 tam Güneş tutulması.', 'Step back into past skies: the 1054 supernova, Galileo’s moons of Jupiter, Halley in 1910 and the 1999 total solar eclipse.'),
    steps: [
      {
        target: {
          mode: 'sky', jd: at('1054-07-09T20:30Z'), ra: 83.633, dec: 22.0145, fov: 60,
          place: { lat: 34.8, lon: 114.35, name: s('Kaifeng, Song Çini (1054)', 'Kaifeng, Song China (1054)') },
          guest: { ra: 83.633, dec: 22.0145, mag: -6, name: s('Konuk yıldız · SN 1054', 'Guest star · SN 1054') },
        },
        title: s('4 Temmuz 1054: konuk yıldız', '4 July 1054: the guest star'),
        text: s(
          'Song sarayının gökbilimcileri şafaktan önce Boğa’da yeni bir yıldız gördü: Venüs’ten parlaktı, 23 gün gündüz bile seçildi. Bu, 6.500 ışık yılı ötede patlayan bir süpernovaydı; kalıntısı bugünkü Yengeç Bulutsusu (M1).',
          'Astronomers of the Song court saw a new star in Taurus before dawn: brighter than Venus, visible in daylight for 23 days. It was a supernova 6,500 light-years away; its remnant is today’s Crab Nebula (M1).',
        ),
        seconds: 12,
      },
      {
        target: {
          mode: 'sky', jd: at('1610-01-07T17:00Z'), body: 'jupiter', fov: 1,
          place: { lat: 45.41, lon: 11.88, name: s('Padova, İtalya (1610)', 'Padua, Italy (1610)') },
        },
        title: s('7 Ocak 1610: Galileo ve Jüpiter', '7 January 1610: Galileo and Jupiter'),
        text: s(
          'Galileo yeni teleskobunu Jüpiter’e çevirdi ve yanında üç “yıldız” gördü: ikisi doğuda, biri batıda. Sonraki gecelerde yer değiştirdiklerini fark etti — her şey Dünya’nın çevresinde dönmüyordu. Burada dördü de görünür; Io ile Europa onun teleskobunda tek nokta gibiydi.',
          'Galileo turned his new telescope to Jupiter and saw three “stars” beside it: two to the east, one to the west. Over the next nights they moved — not everything circled the Earth. All four are shown here; Io and Europa merged into one dot in his telescope.',
        ),
        seconds: 13,
      },
      {
        target: {
          mode: 'sky', jd: at('1910-05-10T01:30Z'), comet: '1p', az: 95, alt: 18, fov: 75,
          place: { lat: 41.01, lon: 28.98, name: s('İstanbul (1910)', 'Istanbul (1910)') },
        },
        title: s('Mayıs 1910: Halley kuyruklu yıldızı', 'May 1910: Halley’s Comet'),
        text: s(
          'Halley şafaktan önce doğuda, Venüs’ün hemen yanında parlıyordu; kuyruğu günler geçtikçe uzayıp ay ortasında göğün yarısını kapladı. 19 Mayıs’ta Dünya bu kuyruğun içinden geçti. Gazetelerdeki “zehirli gaz” haberleri paniğe yol açtı, “kuyruklu yıldız hapı” satanlar bile çıktı. Halley 2061’de dönecek.',
          'Halley shone in the east before dawn, right beside Venus; its tail grew day by day until mid-month it spanned half the sky. On 19 May the Earth passed through that tail. Newspaper stories of “poison gas” caused panic, and some even sold “comet pills”. Halley returns in 2061.',
        ),
        seconds: 13,
      },
      {
        target: {
          mode: 'sky', jd: at('1999-08-11T11:35:10Z'), follow: 'sun', fov: 12,
          place: { lat: 38.35, lon: 38.31, name: s('Malatya (1999)', 'Malatya (1999)') },
        },
        title: s('11 Ağustos 1999: tam Güneş tutulması', '11 August 1999: total solar eclipse'),
        text: s(
          'Yüzyılın son tam tutulması Avrupa’dan geçip Türkiye’yi boydan boya kesti. Malatya, Elazığ ve Diyarbakır’da gün iki dakikalığına geceye döndü; gökte Güneş tacı, Venüs ve parlak yıldızlar belirdi.',
          'The last total eclipse of the century crossed Europe and cut right across Turkey. In Malatya, Elazığ and Diyarbakır day turned to night for two minutes; the solar corona, Venus and bright stars appeared.',
        ),
        seconds: 14,
      },
    ],
  },
  {
    id: 'tonight',
    name: s('Bu gece gökyüzü', 'Tonight’s sky'),
    summary: s('Bulunduğun yerden bu gece çıplak gözle görebileceklerin: Ay, gezegenler, parlak yıldızlar ve derin uzay.', 'What you can see with the naked eye tonight from where you are: the Moon, planets, bright stars and deep sky.'),
    steps: [],
    build: () => tonightSteps(),
  },
)

export const TOUR_MAP = Object.fromEntries(TOURS.map((t) => [t.id, t])) as Record<string, Tour>

export type { Mode }
