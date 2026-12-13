import { Vector3 } from 'three'
import { AU_KM, dateToJD, eclToScene, heliocentric } from '../lib/orbit'
import { BODY_MAP, type L } from './bodies'
import { isSmallBody, smallBodyHelioAU } from './smallBodies'

/** Görev çizelgesindeki olay: tarih 'YYYY-MM-DD' ya da yalnızca ay biliniyorsa 'YYYY-MM' */
export interface Milestone {
  date: string
  text: L
}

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
  milestones?: Milestone[]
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
    milestones: [
      { date: '1979-03-05', text: s('Jüpiter yakın geçişi', 'Jupiter flyby') },
      { date: '1980-11-12', text: s('Satürn ve Titan yakın geçişi', 'Saturn and Titan flyby') },
      { date: '1990-02-14', text: s('“Soluk Mavi Nokta” fotoğrafı', '“Pale Blue Dot” photo') },
      { date: '2012-08-25', text: s('Heliopozu geçerek yıldızlararası uzaya girdi', 'Crossed the heliopause into interstellar space') },
    ],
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
    milestones: [
      { date: '1979-07-09', text: s('Jüpiter yakın geçişi', 'Jupiter flyby') },
      { date: '1981-08-25', text: s('Satürn yakın geçişi', 'Saturn flyby') },
      { date: '1986-01-24', text: s('Uranüs yakın geçişi (tek ziyaret)', 'Uranus flyby (the only visit)') },
      { date: '1989-08-25', text: s('Neptün yakın geçişi (tek ziyaret)', 'Neptune flyby (the only visit)') },
      { date: '2018-11-05', text: s('Yıldızlararası uzaya girdi', 'Entered interstellar space') },
    ],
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
    milestones: [
      { date: '1973-12-03', text: s('Jüpiter’e ilk yakın geçiş', 'First flyby of Jupiter') },
      { date: '2003-01-23', text: s('Son sinyal alındı', 'Last signal received') },
    ],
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
    milestones: [
      { date: '1974-12-02', text: s('Jüpiter yakın geçişi', 'Jupiter flyby') },
      { date: '1979-09-01', text: s('Satürn’e ilk yakın geçiş', 'First flyby of Saturn') },
      { date: '1995-09-30', text: s('Son iletişim', 'Last contact') },
    ],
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
    milestones: [
      { date: '2007-02-28', text: s('Jüpiter’den kütleçekim desteği', 'Jupiter gravity assist') },
      { date: '2015-07-14', text: s('Plüton yakın geçişi', 'Pluto flyby') },
      { date: '2019-01-01', text: s('Arrokoth yakın geçişi: incelenen en uzak cisim', 'Arrokoth flyby: the most distant object ever explored') },
    ],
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
    milestones: [
      { date: '2018-10-03', text: s('İlk Venüs yakın geçişi', 'First Venus flyby') },
      { date: '2021-04-28', text: s('Güneş’in koronasına giren ilk araç', 'First spacecraft to fly through the Sun’s corona') },
      { date: '2024-12-24', text: s('Güneş’e en yakın geçiş: 6,1 milyon km, ~192 km/s', 'Closest approach to the Sun: 6.1 million km, ~192 km/s') },
    ],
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
    milestones: [
      { date: '2025-03-01', text: s('Mars’tan kütleçekim desteği', 'Mars gravity assist') },
      { date: '2026-12', text: s('Dünya’dan kütleçekim desteği', 'Earth gravity assist') },
      { date: '2030-04', text: s('Jüpiter yörüngesine giriş (plan)', 'Jupiter orbit insertion (planned)') },
      { date: '2031', text: s('Europa’ya yakın geçişler başlıyor (plan)', 'Europa flybys begin (planned)') },
    ],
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
    milestones: [
      { date: '2022-01-24', text: s('L2 noktasına vardı', 'Arrived at L2') },
      { date: '2022-07-12', text: s('İlk renkli görüntüler yayımlandı', 'First full-color images released') },
    ],
  },
  {
    id: 'juno',
    name: s('Juno', 'Juno'),
    type: s('Jüpiter yörünge aracı', 'Jupiter orbiter'),
    color: '#ffcf8a',
    launch: '2011-08-05',
    agency: 'NASA',
    description: s(
      'Jüpiter’in kutuplarının üzerinden geçen uzun, eliptik bir yörüngede gezegenin iç yapısını, manyetik alanını ve kutup ışıklarını inceliyor. Güneş paneliyle bu kadar uzağa giden ilk araç.',
      'From a long, elliptical orbit passing over Jupiter’s poles it studies the planet’s interior, magnetic field and auroras. The first solar-powered spacecraft to travel this far.',
    ),
    status: s('Jüpiter yörüngesinde', 'In orbit around Jupiter'),
    facts: {
      tr: ['Jüpiter’in kutuplarında Dünya büyüklüğünde siklon kümeleri keşfetti.', 'Görevin uzatılmış bölümünde Ganymede, Europa ve Io’ya yakın geçişler yaptı.'],
      en: ['It discovered clusters of Earth-sized cyclones at Jupiter’s poles.', 'In its extended mission it flew close to Ganymede, Europa and Io.'],
    },
    milestones: [
      { date: '2013-10-09', text: s('Dünya’dan kütleçekim desteği', 'Earth gravity assist') },
      { date: '2016-07-04', text: s('Jüpiter yörüngesine giriş', 'Jupiter orbit insertion') },
      { date: '2021-06-07', text: s('Ganymede yakın geçişi', 'Ganymede flyby') },
      { date: '2022-09-29', text: s('Europa yakın geçişi', 'Europa flyby') },
      { date: '2023-12-30', text: s('Io’ya 1.500 km’den yakın geçiş', 'Io flyby at 1,500 km') },
    ],
  },
  {
    id: 'juice',
    name: s('JUICE', 'JUICE'),
    type: s('Jüpiter ve buzlu uydular kâşifi', 'Jupiter icy moons explorer'),
    color: '#9fb8ff',
    launch: '2023-04-14',
    agency: 'ESA',
    description: s(
      'Avrupa’nın Jüpiter görevi. Ganymede, Callisto ve Europa’nın buz kabukları altındaki okyanusları araştıracak; sonunda Ganymede’nin yörüngesine girerek başka bir gezegenin uydusunun yörüngesine giren ilk araç olacak.',
      'Europe’s Jupiter mission. It will investigate the oceans beneath the ice shells of Ganymede, Callisto and Europa, and finally enter orbit around Ganymede — the first spacecraft to orbit another planet’s moon.',
    ),
    status: s('Jüpiter yolunda; kütleçekim destekli dolaşım sürüyor', 'En route to Jupiter on a series of gravity assists'),
    facts: {
      tr: ['Ay ve Dünya’dan art arda kütleçekim desteği alan ilk araç oldu (Ağustos 2024).', 'Güneş panelleri 85 m²: Jüpiter’de güneş ışığı Dünya’dakinin yalnızca 1/25’i.'],
      en: ['It was the first spacecraft to use back-to-back Moon and Earth gravity assists (August 2024).', 'Its solar arrays cover 85 m²: sunlight at Jupiter is only 1/25 of that at Earth.'],
    },
    milestones: [
      { date: '2024-08-20', text: s('Ay ve Dünya’dan art arda kütleçekim desteği', 'Back-to-back lunar–Earth flyby') },
      { date: '2025-08-31', text: s('Venüs’ten kütleçekim desteği', 'Venus gravity assist') },
      { date: '2026-09', text: s('Dünya’dan kütleçekim desteği', 'Earth gravity assist') },
      { date: '2029-01', text: s('Son Dünya yakın geçişi', 'Final Earth flyby') },
      { date: '2031-07', text: s('Jüpiter’e varış (plan)', 'Jupiter arrival (planned)') },
      { date: '2034-12', text: s('Ganymede yörüngesine giriş (plan)', 'Ganymede orbit insertion (planned)') },
    ],
  },
  {
    id: 'bepicolombo',
    name: s('BepiColombo', 'BepiColombo'),
    type: s('Merkür görevi', 'Mercury mission'),
    color: '#c7a4ff',
    launch: '2018-10-20',
    agency: 'ESA / JAXA',
    description: s(
      'Avrupa ve Japonya’nın ortak görevi: iki ayrı yörünge aracı birlikte yolculuk ediyor ve Merkür’e varınca ayrılacak. Güneş’e yakın bir gezegene yavaşlayarak varmak, Plüton’a gitmekten daha çok yakıt ister; bu yüzden yolculuk dokuz gezegen yakın geçişi sürdü.',
      'A joint European–Japanese mission: two orbiters travel stacked together and will separate at Mercury. Slowing down to reach a planet so close to the Sun takes more energy than going to Pluto, so the trip used nine planetary flybys.',
    ),
    status: s('Merkür yörüngesine giriyor', 'Arriving in orbit around Mercury'),
    facts: {
      tr: ['Merkür’e 6 kez yakın geçiş yaptı; Merkür’ün kutuplarını yakından gören ilk araç oldu.', 'Merkür’ün yörüngesindeki ikinci görev; ilki NASA’nın MESSENGER’ıydı.'],
      en: ['It made six Mercury flybys and was the first to see Mercury’s poles up close.', 'The second mission to orbit Mercury, after NASA’s MESSENGER.'],
    },
    milestones: [
      { date: '2020-04-10', text: s('Dünya’dan kütleçekim desteği', 'Earth flyby') },
      { date: '2021-10-01', text: s('İlk Merkür yakın geçişi', 'First Mercury flyby') },
      { date: '2025-01-08', text: s('Altıncı ve son Merkür yakın geçişi', 'Sixth and final Mercury flyby') },
      { date: '2026-11', text: s('Merkür yörüngesine varış (plan)', 'Mercury orbit arrival (planned)') },
    ],
  },
  {
    id: 'psyche',
    name: s('Psyche', 'Psyche'),
    type: s('Asteroit görevi', 'Asteroid mission'),
    color: '#e6c3a0',
    launch: '2023-10-13',
    agency: 'NASA',
    description: s(
      'Büyük bölümü metal olabilecek 16 Psyche asteroidine gidiyor: bir gezegen çekirdeğinin açığa çıkmış kalıntısı olabilir. Elektrikli (Hall etkili) iticilerle yol alıyor.',
      'Heading to the asteroid 16 Psyche, which may be largely metal — possibly the exposed core of a planetesimal. It travels on electric (Hall-effect) thrusters.',
    ),
    status: s('Psyche asteroidine yolda', 'En route to asteroid Psyche'),
    facts: {
      tr: ['Taşıdığı DSOC deneyi, Mars’tan uzak mesafelerden lazerle veri göndermeyi denedi.', 'Varışında Psyche’nin yörüngesinde 26 ay kalacak.'],
      en: ['Its DSOC experiment tested laser data links from beyond Mars’ distance.', 'It will orbit Psyche for 26 months after arrival.'],
    },
    milestones: [
      { date: '2026-05', text: s('Mars’tan kütleçekim desteği', 'Mars gravity assist') },
      { date: '2029-08', text: s('Psyche asteroidine varış (plan)', 'Arrival at Psyche (planned)') },
    ],
  },
  {
    id: 'lucy',
    name: s('Lucy', 'Lucy'),
    type: s('Truva asteroitleri görevi', 'Trojan asteroids mission'),
    color: '#ffe17a',
    launch: '2021-10-16',
    agency: 'NASA',
    description: s(
      'Jüpiter’in yörüngesini önden ve arkadan izleyen Truva asteroitlerini ziyaret eden ilk görev. Bu cisimler gezegenleri oluşturan malzemenin “fosilleri” sayılıyor; adını insan atası fosili Lucy’den alıyor.',
      'The first mission to the Trojan asteroids, which lead and trail Jupiter in its orbit. They are thought of as “fossils” of planet formation — hence the name, after the Lucy hominin fossil.',
    ),
    status: s('Truva asteroitlerine yolda', 'En route to the Trojans'),
    facts: {
      tr: ['İlk hedefi Dinkinesh’in yanında küçük bir uydu (Selam) keşfetti.', 'Rekor sayıda farklı asteroidi ziyaret edecek.'],
      en: ['At its first target, Dinkinesh, it discovered a tiny moon (Selam).', 'It will visit a record number of different asteroids.'],
    },
    milestones: [
      { date: '2023-11-01', text: s('Dinkinesh yakın geçişi', 'Dinkinesh flyby') },
      { date: '2025-04-20', text: s('Donaldjohanson yakın geçişi', 'Donaldjohanson flyby') },
      { date: '2027-08', text: s('İlk Truva asteroidi: Eurybates (plan)', 'First Trojan: Eurybates (planned)') },
      { date: '2033-03', text: s('Patroclus–Menoetius ikilisi (plan)', 'Patroclus–Menoetius binary (planned)') },
    ],
  },
  {
    id: 'hera',
    name: s('Hera', 'Hera'),
    type: s('Gezegen savunması görevi', 'Planetary defense mission'),
    color: '#8af0e0',
    launch: '2024-10-07',
    agency: 'ESA',
    description: s(
      'NASA’nın DART aracının 2022’de çarptığı Didymos–Dimorphos ikili asteroidine gidiyor. Çarpmanın Dimorphos’u nasıl değiştirdiğini ölçerek, Dünya’ya yönelen bir asteroidin yolunun nasıl saptırılabileceğini öğrenmemizi sağlayacak.',
      'Heading to the Didymos–Dimorphos binary asteroid that NASA’s DART struck in 2022. By measuring how the impact changed Dimorphos, it will show how an Earth-bound asteroid could be deflected.',
    ),
    status: s('Didymos’a varıyor', 'Arriving at Didymos'),
    facts: {
      tr: ['Mars yakın geçişinde küçük uydu Deimos’u yakından görüntüledi.', 'Yanında iki küçük CubeSat (Milani ve Juventas) taşıyor.'],
      en: ['During its Mars flyby it imaged the small moon Deimos up close.', 'It carries two small CubeSats, Milani and Juventas.'],
    },
    milestones: [
      { date: '2025-03-12', text: s('Mars ve Deimos yakın geçişi', 'Mars and Deimos flyby') },
      { date: '2026-12', text: s('Didymos’a varış (plan)', 'Arrival at Didymos (planned)') },
    ],
  },
  {
    id: 'solarorbiter',
    name: s('Solar Orbiter', 'Solar Orbiter'),
    type: s('Güneş gözlemevi', 'Solar observatory'),
    color: '#ffb36b',
    launch: '2020-02-10',
    agency: 'ESA / NASA',
    description: s(
      'Güneş’e Merkür’ün yörüngesinin içine kadar yaklaşıp yüzeyini yakından fotoğraflıyor. Venüs yakın geçişleriyle yörüngesini giderek eğiyor ve Güneş’in kutuplarını görebilen ilk araç oldu.',
      'It swoops inside Mercury’s orbit to image the Sun up close. Venus flybys tilt its orbit step by step, and it became the first spacecraft to see the Sun’s poles.',
    ),
    status: s('Güneş çevresinde, yörünge eğikliği artıyor', 'Orbiting the Sun with increasing inclination'),
    facts: {
      tr: ['Güneş yüzeyinde “kamp ateşi” adı verilen küçük patlamaları keşfetti.', 'Isı kalkanı 500 °C’ye kadar ısınıyor.'],
      en: ['It discovered tiny flares on the Sun nicknamed “campfires”.', 'Its heat shield reaches about 500 °C.'],
    },
    milestones: [
      { date: '2022-03-26', text: s('İlk yakın günberi: 0,32 AU', 'First close perihelion: 0.32 AU') },
      { date: '2025-02-18', text: s('Venüs geçişiyle yörünge 17°’ye eğildi', 'Venus flyby tilts orbit to 17°') },
      { date: '2025-06', text: s('Güneş’in kutbunun ilk görüntüleri', 'First images of the Sun’s pole') },
    ],
  },
  {
    id: 'osirisapex',
    name: s('OSIRIS-APEX', 'OSIRIS-APEX'),
    type: s('Asteroit örnek getirme ve kâşif', 'Asteroid sample return and explorer'),
    color: '#ff9fb2',
    launch: '2016-09-08',
    agency: 'NASA',
    description: s(
      'OSIRIS-REx adıyla Bennu asteroidinden 121 g örnek alıp 2023’te Dünya’ya bıraktı. Şimdi OSIRIS-APEX adıyla, 2029’da Dünya’nın çok yakınından geçecek olan Apophis asteroidine gidiyor.',
      'As OSIRIS-REx it collected 121 g of samples from asteroid Bennu and dropped them off at Earth in 2023. Renamed OSIRIS-APEX, it is now headed for Apophis, which will pass very close to Earth in 2029.',
    ),
    status: s('Apophis’e yolda', 'En route to Apophis'),
    facts: {
      tr: ['Bennu örneklerinde su içeren mineraller ve amino asitler bulundu.', 'Apophis 13 Nisan 2029’da yerdurağan uydulardan daha yakından geçecek.'],
      en: ['Bennu samples contain water-bearing minerals and amino acids.', 'On 13 April 2029 Apophis will pass closer than geostationary satellites.'],
    },
    milestones: [
      { date: '2018-12-03', text: s('Bennu’ya varış', 'Arrival at Bennu') },
      { date: '2020-10-20', text: s('Bennu’dan örnek alındı', 'Sample collected from Bennu') },
      { date: '2023-09-24', text: s('Örnek kapsülü Utah’a indi', 'Sample capsule landed in Utah') },
      { date: '2029-04', text: s('Apophis’e varış (plan)', 'Arrival at Apophis (planned)') },
    ],
  },
]

export const SPACECRAFT_MAP = Object.fromEntries(SPACECRAFT.map((c) => [c.id, c])) as Record<string, Spacecraft>
export const isSpacecraft = (id: string | null): id is string => id != null && id in SPACECRAFT_MAP

interface Track {
  center: 'sun' | 'earth'
  unit: 'au' | 'km'
  /** Son örnekten sonra: düz devam, gizle ya da bir cismin yörüngesinde kal */
  after?: string
  /** [başlangıç JD, adım (gün), düz konum dizisi] */
  segments: [number, number, number[]][]
}

/**
 * spacecraft.bin çözücü (biçim: scripts/spacecraft-pack.mjs): JSON üstbilgi + her eksende
 * ikinci farkları zigzag-varint olarak tutan tamsayı akışı. AU değerleri 10⁵ ile ölçeklenmiştir.
 */
export function unpackSpacecraft(buf: ArrayBuffer): Record<string, Track> {
  const view = new DataView(buf)
  const magic = String.fromCharCode(...new Uint8Array(buf, 0, 4))
  if (magic !== 'SCB1') throw new Error('spacecraft.bin: bilinmeyen biçim')
  const hLen = view.getUint32(4, true)
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, hLen))) as Record<
    string,
    Omit<Track, 'segments'> & { segments: [number, number, number][] }
  >
  const bytes = new Uint8Array(buf, 8 + hLen)
  let pos = 0
  const varint = () => {
    let z = 0, mul = 1, b: number
    do {
      b = bytes[pos++]
      z += (b & 127) * mul
      mul *= 128
    } while (b & 128)
    return z % 2 ? -(z + 1) / 2 : z / 2
  }
  const out: Record<string, Track> = {}
  for (const [id, h] of Object.entries(head)) {
    const inv = h.unit === 'au' ? 1e-5 : 1
    const segments: Track['segments'] = h.segments.map(([jd0, dt, n]) => {
      const p = new Array<number>(n * 3)
      for (let k = 0; k < 3; k++) {
        let a = 0, b = 0
        for (let i = 0; i < n; i++) {
          const q = varint() + (i === 0 ? 0 : i === 1 ? a : 2 * a - b)
          p[i * 3 + k] = q * inv
          b = a
          a = q
        }
      }
      return [jd0, dt, p]
    })
    out[id] = { center: h.center, unit: h.unit, after: h.after, segments }
  }
  return out
}

let tracks: Record<string, Track> | null = null
let promise: Promise<Record<string, Track>> | null = null
export function loadSpacecraft() {
  promise ??= fetch(`${import.meta.env.BASE_URL}data/spacecraft.bin`)
    .then((r) => {
      if (!r.ok) throw new Error(String(r.status))
      return r.arrayBuffer()
    })
    .then((b) => (tracks = unpackSpacecraft(b)))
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
    if (jd > end && t.after && t.after !== 'linear') return null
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
  if (!t) return null
  if (!rawAt(t, jd, raw)) {
    // Kapsamın sonunda bir cismin yörüngesine girmiş araç: o cisme son göreli konumuyla eşlik eder
    const body = t.after
    const endJd = trackEnd(t)
    if (!body || body === 'hide' || body === 'linear' || jd <= endJd || !rawAt(t, endJd, raw)) return null
    const last = eclToScene(raw[0], raw[1], raw[2], tmp2)
    const at = (j: number, o: Vector3) => (isSmallBody(body) ? smallBodyHelioAU(body, j, o) : heliocentric(BODY_MAP[body].elements!, j, o))
    at(endJd, earth)
    last.sub(earth)
    return at(jd, out).add(last)
  }
  if (t.center === 'sun') return eclToScene(raw[0], raw[1], raw[2], out)
  heliocentric(BODY_MAP.earth.elements!, jd, earth)
  return out.copy(earth).add(eclToScene(raw[0] / AU_KM, raw[1] / AU_KM, raw[2] / AU_KM, tmp))
}

function trackEnd(t: Track) {
  const [jd0, dt, p] = t.segments[t.segments.length - 1]
  return jd0 + (p.length / 3 - 1) * dt
}
const tmp2 = new Vector3()

/** Örneklerin bittiği an (yörünge tahmininin sonu) */
export function spacecraftEnd(id: string) {
  const t = tracks?.[id]
  return t ? { jd: trackEnd(t), after: t.after ?? 'linear' } : null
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
