import { Vector3 } from 'three'
import { BODY_MAP } from '../data/bodies'
import { KIND_NAME, MESSIER_MAP } from '../data/messier'
import { PLACE_MAP } from '../data/places'
import type { TourStep } from '../data/tours'
import { clock, useStore } from '../store'
import { findEclipses } from './eclipses'
import { upcomingShowers } from './events'
import { jdToDate, poleToScene } from './orbit'
import { altAz, compass, horizonFrame, moonDirection, moonPhase, planetDirection } from './sky'

// "Bu gece gökyüzü" turu: adımlar tur başlarken o anki konuma ve tarihe göre üretilir.

type L = { tr: string; en: string }
const s = (tr: string, en: string): L => ({ tr, en })

const PLANET_MAG: Record<string, number> = { venus: -4.2, jupiter: -2.4, mars: 0.6, mercury: -0.2, saturn: 0.7 }

/** Parlak yıldızlar: J2000 konumları ve kısa bilgiler */
const BRIGHT_STARS: { name: L; ra: number; dec: number; fact: L }[] = [
  { name: s('Sirius', 'Sirius'), ra: 101.287, dec: -16.716, fact: s('Gece gökyüzünün en parlak yıldızı, 8,6 ışık yılı uzakta. Yanında Dünya büyüklüğünde bir beyaz cüce dolanır.', 'The brightest star of the night sky, 8.6 light-years away. An Earth-sized white dwarf orbits it.') },
  { name: s('Arcturus', 'Arcturus'), ra: 213.915, dec: 19.182, fact: s('Turuncu bir dev, 37 ışık yılı uzakta. Güneş’in 25 katı genişliğinde.', 'An orange giant 37 light-years away, 25 times wider than the Sun.') },
  { name: s('Vega', 'Vega'), ra: 279.234, dec: 38.784, fact: s('25 ışık yılı uzakta. 12.000 yıl sonra kutup yıldızı olacak.', '25 light-years away. In 12,000 years it will be the pole star.') },
  { name: s('Capella', 'Capella'), ra: 79.172, dec: 45.998, fact: s('Aslında iki sarı dev yıldızdan oluşan bir çift; 43 ışık yılı uzakta.', 'Actually a pair of yellow giant stars, 43 light-years away.') },
  { name: s('Rigel', 'Rigel'), ra: 78.634, dec: -8.202, fact: s('Avcı’nın mavi-beyaz ayağı: Güneş’ten 100.000 kat parlak bir üstdev.', 'Orion’s blue-white foot: a supergiant 100,000 times brighter than the Sun.') },
  { name: s('Betelgeuse', 'Betelgeuse'), ra: 88.793, dec: 7.407, fact: s('Avcı’nın omzundaki kırmızı üstdev; bir gün süpernova olarak patlayacak.', 'The red supergiant on Orion’s shoulder; one day it will explode as a supernova.') },
  { name: s('Procyon', 'Procyon'), ra: 114.825, dec: 5.225, fact: s('11 ışık yılı uzakta, en yakın parlak yıldızlardan.', 'At 11 light-years, one of the nearest bright stars.') },
  { name: s('Aldebaran', 'Aldebaran'), ra: 68.98, dec: 16.509, fact: s('Boğa’nın kırmızı gözü. Ülker yıldız kümesi hemen yakınında.', 'The red eye of Taurus, near the Pleiades star cluster.') },
  { name: s('Altair', 'Altair'), ra: 297.696, dec: 8.868, fact: s('Kendi çevresinde 9 saatte bir döner; bu yüzden ekvatoru basık.', 'It spins once every 9 hours, flattening its equator.') },
  { name: s('Deneb', 'Deneb'), ra: 310.358, dec: 45.28, fact: s('Yaklaşık 2.600 ışık yılı uzakta; çıplak gözle görülen en uzak parlak yıldızlardan.', 'About 2,600 light-years away; one of the most distant stars visible to the naked eye.') },
  { name: s('Antares', 'Antares'), ra: 247.352, dec: -26.432, fact: s('Akrep’in kalbi: Güneş’in yerinde olsa Mars’ın yörüngesini aşan kırmızı bir üstdev.', 'The heart of Scorpius: a red supergiant that would engulf Mars’s orbit.') },
  { name: s('Spica', 'Spica'), ra: 201.298, dec: -11.161, fact: s('Birbirine çok yakın dolanan iki sıcak mavi yıldız.', 'Two hot blue stars in a tight orbit.') },
  { name: s('Pollux', 'Pollux'), ra: 116.329, dec: 28.026, fact: s('İkizler’in parlak yıldızı; çevresinde bir dev gezegen dolanır.', 'The bright star of Gemini; a giant planet orbits it.') },
  { name: s('Regulus', 'Regulus'), ra: 152.093, dec: 11.967, fact: s('Aslan’ın kalbi; çok hızlı döndüğü için yumurta biçiminde.', 'The heart of Leo; spins so fast it is egg-shaped.') },
  { name: s('Fomalhaut', 'Fomalhaut'), ra: 344.413, dec: -29.622, fact: s('Çevresinde dev bir toz halkası olan genç bir yıldız.', 'A young star surrounded by a huge ring of dust.') },
  { name: s('Canopus', 'Canopus'), ra: 95.988, dec: -52.696, fact: s('Gökyüzünün ikinci en parlak yıldızı; uzay araçları yön bulmak için onu kullanır.', 'The second-brightest star; spacecraft use it to navigate.') },
]

/** Çıplak gözle ya da dürbünle güzel görünen Messier nesneleri */
const SHOWCASE = ['m42', 'm45', 'm31', 'm13', 'm8', 'm44', 'm7', 'm22', 'm11', 'm57', 'm27', 'm33', 'm81', 'm6', 'm35']

const SHOWCASE_TEXT: Record<string, L> = {
  m42: s('Orion Bulutsusu: 1.344 ışık yılı ötede yeni yıldızların doğduğu bir gaz bulutu. Çıplak gözle Avcı’nın kılıcında bulanık bir leke.', 'The Orion Nebula: a gas cloud where new stars are being born, 1,344 light-years away. A fuzzy patch in Orion’s sword to the naked eye.'),
  m45: s('Ülker: 444 ışık yılı ötede, yaklaşık 100 milyon yaşındaki genç yıldızların oluşturduğu küme. Çıplak gözle 6–7 yıldız seçilir.', 'The Pleiades: a cluster of young stars about 100 million years old, 444 light-years away. The naked eye picks out 6–7 stars.'),
  m31: s('Andromeda Galaksisi: 2,5 milyon ışık yılı ötede. Çıplak gözle görülebilen en uzak nesne; ışığı yola çıktığında insanlar henüz yoktu.', 'The Andromeda Galaxy, 2.5 million light-years away: the most distant thing visible to the naked eye. Its light set out before humans existed.'),
  m13: s('Herkül Kümesi: yüz binlerce yaşlı yıldızın oluşturduğu bir küresel küme. Dürbünle yumuşak bir ışık topu.', 'The Hercules Cluster: a globular cluster of hundreds of thousands of old stars. A soft ball of light in binoculars.'),
}

const fmtTime = (jd: number, lang: 'tr' | 'en') =>
  jdToDate(jd).toLocaleTimeString(lang === 'tr' ? 'tr-TR' : 'en-US', { hour: '2-digit', minute: '2-digit' })

/** Gece karanlığının başladığı an: şu an karanlıksa şimdi, değilse Güneş −15°'nin altına indikten yarım saat sonra */
function darkStart(lat: number, lon: number) {
  const sun = new Vector3()
  const sunAlt = (t: number) => altAz(planetDirection('sun', t, sun), horizonFrame(lat, lon, t)).alt
  const now = clock.jd
  if (sunAlt(now) < -12) return now
  for (let t = now; t < now + 2; t += 1 / 144) if (sunAlt(t) < -15) return t + 1 / 48
  return now // kutup yazı: karanlık yok
}

export function tonightSteps(): TourStep[] {
  const { observer, lang } = useStore.getState()
  const { lat, lon } = observer
  const place = PLACE_MAP[observer.place]?.name ?? s('bulunduğun yer', 'your location')
  const t0 = darkStart(lat, lon)
  const f = horizonFrame(lat, lon, t0)
  const v = new Vector3()
  const south = lat < 0 ? 0 : 180
  const steps: TourStep[] = []
  const time = fmtTime(t0, lang)

  steps.push({
    target: { mode: 'sky', jd: t0, az: south, alt: 30, fov: 90 },
    title: s(`Bu gece ${place.tr}`, `Tonight from ${place.en}`),
    text: s(
      `Saat ${time}: gökyüzü karanlık. Bu kısa turda bu gece çıplak gözle görebileceklerini geziyoruz.`,
      `${time}: the sky is dark. This short tour visits what you can see with the naked eye tonight.`,
    ),
  })

  // Ay
  const moonAlt = altAz(moonDirection(t0, f, v), f)
  const ph = moonPhase(t0)
  const pct = Math.round(ph.illum * 100)
  if (moonAlt.alt > 5) {
    steps.push({
      target: { mode: 'sky', jd: t0, az: moonAlt.az, alt: moonAlt.alt, fov: 25, follow: 'moon' },
      title: s('Ay', 'The Moon'),
      text: s(
        `Ay ${compass(moonAlt.az, 'tr')} yönünde, ${Math.round(moonAlt.alt)}° yükseklikte; yüzeyinin %${pct}’i aydınlık. ${pct > 60 ? 'Parlak ışığı sönük yıldızları ve bulutsuları bastırır.' : 'Işığı zayıf: sönük cisimler için iyi bir gece.'}`,
        `The Moon is in the ${compass(moonAlt.az, 'en')}, ${Math.round(moonAlt.alt)}° up, ${pct}% lit. ${pct > 60 ? 'Its glare washes out faint stars and nebulae.' : 'Its light is weak: a good night for faint objects.'}`,
      ),
    })
  } else {
    steps.push({
      target: { mode: 'sky', jd: t0, az: south, alt: 30, fov: 90 },
      title: s('Ay', 'The Moon'),
      text: s(
        `Ay bu saatte ufkun altında (%${pct} aydınlık). Ay ışığı olmayan geceler sönük yıldızlar ve Samanyolu için en iyisidir.`,
        `The Moon is below the horizon at this hour (${pct}% lit). Moonless nights are best for faint stars and the Milky Way.`,
      ),
    })
  }

  // Gezegenler
  const planets = Object.keys(PLANET_MAG)
    .map((id) => ({ id, ...altAz(planetDirection(id, t0, v), f) }))
    .filter((p) => p.alt > 8)
    .sort((a, b) => PLANET_MAG[a.id] - PLANET_MAG[b.id])
  if (planets.length) {
    const top = planets[0]
    const list = (lang2: 'tr' | 'en') => planets.map((p) => BODY_MAP[p.id].name[lang2]).join(', ')
    steps.push({
      target: { mode: 'sky', jd: t0, az: top.az, alt: top.alt, fov: 45 },
      title: s('Gezegenler', 'Planets'),
      text: s(
        `Bu gece görünen gezegenler: ${list('tr')}. En parlağı ${BODY_MAP[top.id].name.tr}, ${compass(top.az, 'tr')} yönünde ${Math.round(top.alt)}° yükseklikte. Gezegenler yıldızlar gibi kırpışmaz.`,
        `Planets up tonight: ${list('en')}. The brightest is ${BODY_MAP[top.id].name.en}, ${Math.round(top.alt)}° up in the ${compass(top.az, 'en')}. Planets don’t twinkle like stars.`,
      ),
    })
  } else {
    steps.push({
      target: { mode: 'sky', jd: t0, az: south, alt: 30, fov: 90 },
      title: s('Gezegenler', 'Planets'),
      text: s('Bu saatte parlak gezegenlerin hiçbiri ufkun üstünde değil.', 'None of the bright planets is above the horizon at this hour.'),
    })
  }

  // En yüksekteki parlak yıldız
  const star = BRIGHT_STARS.map((x) => ({ ...x, ...altAz(poleToScene(x.ra, x.dec, v), f) }))
    .filter((x) => x.alt > 15)
    .sort((a, b) => b.alt - a.alt)[0]
  if (star) {
    steps.push({
      target: { mode: 'sky', jd: t0, az: star.az, alt: star.alt, fov: 50 },
      title: star.name,
      text: s(
        `${compass(star.az, 'tr')} yönünde, ${Math.round(star.alt)}° yükseklikte. ${star.fact.tr}`,
        `${Math.round(star.alt)}° up in the ${compass(star.az, 'en')}. ${star.fact.en}`,
      ),
    })
  }

  // Derin uzay
  const dso = SHOWCASE.map((id) => MESSIER_MAP[id])
    .filter(Boolean)
    .map((o) => ({ o, ...altAz(poleToScene(o.ra, o.dec, v), f) }))
    .filter((x) => x.alt > 25)[0]
  if (dso) {
    const o = dso.o
    steps.push({
      target: { mode: 'sky', jd: t0, az: dso.az, alt: dso.alt, fov: 30, dso: o.id },
      title: s(o.name.tr || `Messier ${o.m}`, o.name.en || `Messier ${o.m}`),
      text: SHOWCASE_TEXT[o.id] ?? s(
        `Messier ${o.m}, bir ${KIND_NAME[o.kind].tr.toLocaleLowerCase('tr')}: ${compass(dso.az, 'tr')} yönünde ${Math.round(dso.alt)}° yükseklikte. Tur bitince üstüne tıklayarak ayrıntılarına bakabilirsin.`,
        `Messier ${o.m}, a ${KIND_NAME[o.kind].en.toLowerCase()}: ${Math.round(dso.alt)}° up in the ${compass(dso.az, 'en')}. Click it after the tour for details.`,
      ),
      seconds: 10,
    })
  }

  // Sıradaki gök olayı: 60 gün içinde güçlü bir meteor yağmuru ya da buradan görünen bir tutulma
  const shower = upcomingShowers(t0, lat, lon, 60).find((x) => x.rate >= 10)
  const eclipse = findEclipses(Math.floor(t0), 1, lat, lon).find((e) => e.local?.visible && e.greatest < t0 + 60)
  const date = (jd: number, l: 'tr' | 'en') => jdToDate(jd).toLocaleDateString(l === 'tr' ? 'tr-TR' : 'en-US', { day: 'numeric', month: 'long' })
  if (eclipse || shower) {
    const ev = eclipse && (!shower || eclipse.greatest < shower.peak)
    steps.push({
      target: { mode: 'sky', jd: t0, az: shower && !ev ? shower.bestAz : south, alt: shower && !ev ? Math.max(shower.bestAlt, 20) : 30, fov: 90 },
      title: s('Sıradaki gök olayı', 'Coming up next'),
      text: ev
        ? s(
            `${date(eclipse!.greatest, 'tr')}: buradan görünen bir ${eclipse!.body === 'sun' ? 'Güneş' : 'Ay'} tutulması. Ayrıntılar Gökyüzü panelinin Takvim sekmesinde.`,
            `${date(eclipse!.greatest, 'en')}: a ${eclipse!.body === 'sun' ? 'solar' : 'lunar'} eclipse visible from here. Details in the Calendar tab of the sky panel.`,
          )
        : s(
            `${date(shower!.peak, 'tr')}: ${shower!.shower.name.tr} meteor yağmurunun doruğu; karanlık bir yerden saatte ~${Math.round(shower!.rate)} meteor. Takvim sekmesinden canlandırabilirsin.`,
            `${date(shower!.peak, 'en')}: peak of the ${shower!.shower.name.en}; ~${Math.round(shower!.rate)} meteors an hour from a dark site. You can animate it from the Calendar tab.`,
          ),
    })
  } else {
    steps.push({
      target: { mode: 'sky', jd: t0, az: 0, alt: 85, fov: 110 },
      title: s('Samanyolu', 'The Milky Way'),
      text: s(
        'Şehir ışıklarından uzak, Aysız bir gecede başının üstünden geçen soluk ışık kuşağı Samanyolu’dur: galaksimizin diskini içeriden görüyoruz.',
        'On a moonless night far from city lights, the faint band of light overhead is the Milky Way: our galaxy’s disc seen from inside.',
      ),
    })
  }
  return steps
}
