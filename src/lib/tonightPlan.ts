import { Vector3 } from 'three'
import { BODY_MAP, type L } from '../data/bodies'
import { MESSIER_MAP } from '../data/messier'
import { findEclipses } from './eclipses'
import { upcomingShowers } from './events'
import { poleToScene } from './orbit'
import { altAz, horizonFrame, moonDirection, moonPhase, planetDirection } from './sky'
import { algolMinima } from './variables'

// "Bu gece" planı: uygulamanın hesaplarından tek bir gece listesi. Karanlık aralığı, Ay, gezegenlerin
// görünür saatleri, Algol, meteor yağmuru, tutulma ve öne çıkan Messier nesneleri. Uydu geçişleri
// ve kuyruklu yıldızlar veriye bağlı olduğu için arayüzde eklenir.

const s = (tr: string, en: string): L => ({ tr, en })
const STEP = 1 / 144 // 10 dakika

export interface Night {
  /** Güneş −12°'nin altına indiği an (şu an karanlıksa şimdi) ve yeniden çıktığı an */
  start: number
  end: number
  /** Gerçek karanlık (Güneş −18° altı) saat cinsinden */
  darkHours: number
  /** Kutup yazı ya da gecesi: karanlık yok */
  none: boolean
}

export type TonightKind = 'moon' | 'planet' | 'algol' | 'meteor' | 'eclipse' | 'dso' | 'pass' | 'comet'

export interface TonightItem {
  kind: TonightKind
  id: string
  /** Listede sıralama ve tıklayınca gidilecek an */
  jd: number
  /** Varsa bitiş (görünür aralık) */
  end?: number
  title: L
  detail: L
  az: number
  alt: number
  fov: number
  follow?: string
  /** Öne çıkar */
  big?: boolean
}

const v = new Vector3()
const sunV = new Vector3()

const sunAlt = (lat: number, lon: number, jd: number) => altAz(planetDirection('sun', jd, sunV), horizonFrame(lat, lon, jd)).alt

/** Şu andan başlayarak bu gecenin karanlık aralığı */
export function tonight(lat: number, lon: number, now: number): Night {
  let start = now
  if (sunAlt(lat, lon, now) >= -12) {
    start = NaN
    for (let t = now; t < now + 1.2; t += STEP) {
      if (sunAlt(lat, lon, t) < -12) {
        start = t
        break
      }
    }
  }
  if (isNaN(start)) return { start: now, end: now, darkHours: 0, none: true }
  let end = start + 1
  for (let t = start; t < start + 1; t += STEP) {
    if (sunAlt(lat, lon, t) >= -12) {
      end = t
      break
    }
  }
  let dark = 0
  for (let t = start; t < end; t += STEP) if (sunAlt(lat, lon, t) < -18) dark += STEP * 24
  return { start, end, darkHours: dark, none: false }
}

const PLANETS = ['mercury', 'venus', 'mars', 'jupiter', 'saturn']

/** Bir yönün gece boyunca ufkun üstünde kaldığı aralık ve en yüksek anı */
function track(get: (t: number, f: ReturnType<typeof horizonFrame>) => Vector3, night: Night, lat: number, lon: number, minAlt: number) {
  let from = NaN, to = NaN, best = { jd: night.start, alt: -90, az: 0 }
  for (let t = night.start; t <= night.end; t += STEP) {
    const f = horizonFrame(lat, lon, t)
    const p = altAz(get(t, f), f)
    if (p.alt > minAlt) {
      if (isNaN(from)) from = t
      to = t
    }
    if (p.alt > best.alt) best = { jd: t, alt: p.alt, az: p.az }
  }
  return { from, to, best }
}

const PLANET_NOTE: Record<string, L> = {
  mercury: s('Güneş’e yakın, alacakaranlıkta alçakta ara', 'close to the Sun, look low in twilight'),
  venus: s('gökteki en parlak nokta', 'the brightest point in the sky'),
  mars: s('turuncu-kırmızı, kırpışmaz', 'orange-red, steady light'),
  jupiter: s('dürbünle dört büyük uydusu görünür', 'binoculars show its four big moons'),
  saturn: s('küçük teleskopla halkaları görünür', 'a small telescope shows the rings'),
}

const SHOWCASE = ['m42', 'm45', 'm31', 'm13', 'm44', 'm8', 'm22', 'm7', 'm11', 'm57', 'm27', 'm33', 'm81', 'm35', 'm6', 'm4', 'm92', 'm3', 'm5', 'm15', 'm2', 'm103']

export function tonightItems(lat: number, lon: number, now: number, nelm: number, fmtTime: (jd: number) => string): { night: Night; items: TonightItem[] } {
  const night = tonight(lat, lon, now)
  const items: TonightItem[] = []
  if (night.none) return { night, items }
  const mid = (night.start + night.end) / 2

  // Ay: evre, gece boyunca ufkun üstünde olduğu aralık
  const ph = moonPhase(mid)
  const pct = Math.round(ph.illum * 100)
  const m = track((t, f) => moonDirection(t, f, v), night, lat, lon, 0)
  const moonUp = !isNaN(m.from)
  const moonWhen = !moonUp
    ? s('bu gece ufkun altında', 'below the horizon tonight')
    : m.from <= night.start + STEP && m.to >= night.end - STEP
      ? s('bütün gece gökte', 'up all night')
      : m.from <= night.start + STEP
        ? s(`${fmtTime(m.to)}’de batıyor`, `sets at ${fmtTime(m.to)}`)
        : s(`${fmtTime(m.from)}’de doğuyor`, `rises at ${fmtTime(m.from)}`)
  const bright = pct > 60 && moonUp
  items.push({
    kind: 'moon',
    id: 'moon',
    jd: moonUp ? Math.max(m.best.jd, night.start) : night.start,
    title: s(`Ay · %${pct} aydınlık`, `Moon · ${pct}% lit`),
    detail: s(
      `${moonWhen.tr}. ${bright ? 'Işığı sönük cisimleri bastırır.' : 'Sönük cisimler için iyi gece.'}`,
      `${moonWhen.en}. ${bright ? 'Its glare hides faint objects.' : 'A good night for faint objects.'}`,
    ),
    az: m.best.az,
    alt: m.best.alt,
    fov: 20,
    follow: moonUp ? 'moon' : undefined,
  })

  // Gezegenler: gece görünür aralık ve en yüksek an
  for (const id of PLANETS) {
    const p = track((t) => planetDirection(id, t, v), night, lat, lon, 8)
    if (isNaN(p.from)) continue
    const all = p.from <= night.start + STEP && p.to >= night.end - STEP
    const range = all ? s('bütün gece', 'all night') : s(`${fmtTime(p.from)}–${fmtTime(p.to)}`, `${fmtTime(p.from)}–${fmtTime(p.to)}`)
    items.push({
      kind: 'planet',
      id,
      jd: p.best.jd,
      end: p.to,
      title: BODY_MAP[id].name,
      detail: s(
        `${range.tr} · en yüksek ${fmtTime(p.best.jd)}, ${Math.round(p.best.alt)}° · ${PLANET_NOTE[id].tr}`,
        `${range.en} · highest ${fmtTime(p.best.jd)}, ${Math.round(p.best.alt)}° · ${PLANET_NOTE[id].en}`,
      ),
      az: p.best.az,
      alt: p.best.alt,
      fov: 30,
      big: id === 'jupiter' || id === 'saturn' || id === 'venus',
    })
  }

  // Algol'ün kararması
  for (const a of algolMinima(night.start - 0.3, lat, lon, 1.5)) {
    if (a.jd < night.start - 0.1 || a.jd > night.end + 0.1 || a.alt < 15) continue
    items.push({
      kind: 'algol',
      id: 'algol',
      jd: a.jd,
      title: s('Algol kararıyor', 'Algol dims'),
      detail: s(
        `En sönük ${fmtTime(a.jd)} (2,1 → 3,4 kadir); birkaç saat içinde gözle fark edilir`,
        `Faintest at ${fmtTime(a.jd)} (mag 2.1 → 3.4); visible to the eye over a few hours`,
      ),
      az: a.az,
      alt: a.alt,
      fov: 40,
    })
  }

  // Meteor yağmuru: doruğa ±2 gün
  for (const x of upcomingShowers(now - 3, lat, lon, 6)) {
    if (Math.abs(x.peak - mid) > 2 || x.bestAlt <= 10) continue
    const best = x.best >= night.start && x.best <= night.end ? x.best : mid
    items.push({
      kind: 'meteor',
      id: x.shower.id,
      jd: best,
      title: s(`${x.shower.name.tr} meteor yağmuru`, `${x.shower.name.en} meteor shower`),
      detail: s(
        `${Math.abs(x.peak - mid) < 0.6 ? 'Doruk gecesi' : 'Doruğa yakın'} · saatte ~${Math.round(x.rate)} meteor · ${x.moonIllum > 0.6 ? 'Ay ışığı güçlü' : 'Ay ışığı az'}`,
        `${Math.abs(x.peak - mid) < 0.6 ? 'Peak night' : 'Near peak'} · ~${Math.round(x.rate)} meteors/hour · ${x.moonIllum > 0.6 ? 'bright moonlight' : 'little moonlight'}`,
      ),
      az: x.bestAz,
      alt: Math.min(Math.max(x.bestAlt * 0.7, 20), 60),
      fov: 100,
      big: x.rate >= 20,
    })
  }

  // Bu gece görünen tutulma
  for (const e of findEclipses(Math.floor(now) - 1, 0.02, lat, lon)) {
    const l = e.local
    if (!l?.visible || l.end < night.start - 0.5 || l.start > night.end + 0.5) continue
    const sun = e.body === 'sun'
    items.push({
      kind: 'eclipse',
      id: 'eclipse',
      jd: l.max,
      title: sun ? s('Güneş tutulması', 'Solar eclipse') : s('Ay tutulması', 'Lunar eclipse'),
      detail: s(`${fmtTime(l.start)}–${fmtTime(l.end)} · en büyük ${fmtTime(l.max)}`, `${fmtTime(l.start)}–${fmtTime(l.end)} · maximum ${fmtTime(l.max)}`),
      az: l.az,
      alt: Math.max(l.alt, 8),
      fov: sun ? 5 : 8,
      follow: e.body,
      big: true,
    })
  }

  // Öne çıkan derin gök nesneleri: gecenin bir anında 35°'den yüksek, ışık kirliliğine göre görülebilir
  const dso = SHOWCASE.map((id) => MESSIER_MAP[id])
    .filter((o) => o && (o.mag ?? 99) <= nelm + 2.5)
    .map((o) => {
      const dir = poleToScene(o.ra, o.dec)
      const t = track(() => dir, night, lat, lon, 35)
      return { o, t }
    })
    .filter((x) => !isNaN(x.t.from))
    .sort((a, b) => (a.o.mag ?? 99) - (b.o.mag ?? 99))
    .slice(0, 4)
  for (const { o, t } of dso) {
    const eye = (o.mag ?? 99) <= Math.min(5, nelm - 0.5)
    items.push({
      kind: 'dso',
      id: o.id,
      jd: t.best.jd,
      title: s(o.name.tr ? `M${o.m} · ${o.name.tr}` : `M${o.m}`, o.name.en ? `M${o.m} · ${o.name.en}` : `M${o.m}`),
      detail: s(
        `En yüksek ${fmtTime(t.best.jd)}, ${Math.round(t.best.alt)}° · ${eye ? 'çıplak gözle' : 'dürbünle'}`,
        `Highest ${fmtTime(t.best.jd)}, ${Math.round(t.best.alt)}° · ${eye ? 'naked eye' : 'binoculars'}`,
      ),
      az: t.best.az,
      alt: t.best.alt,
      fov: 12,
    })
  }

  return { night, items }
}
