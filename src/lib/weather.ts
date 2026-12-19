import type { L } from '../data/bodies'
import { dateToJD } from './orbit'

// Bulut tahmini: Open-Meteo saatlik tahmin (anahtar gerektirmez, tarayıcıdan erişilir).
// Konum iki ondalığa (~1 km) yuvarlanarak gönderilir. Tahmin yalnızca önümüzdeki ~15 gün için vardır.

export interface Forecast {
  /** Saat başları (JD) */
  jd: number[]
  /** Toplam, alçak, orta ve yüksek bulut (%) */
  cloud: number[]
  low: number[]
  mid: number[]
  high: number[]
  /** Yağış olasılığı (%) ve bağıl nem (%) */
  pop: number[]
  rh: number[]
}

const cache = new Map<string, { at: number; p: Promise<Forecast> }>()

export const FORECAST_DAYS = 15

export function loadForecast(lat: number, lon: number): Promise<Forecast> {
  const la = lat.toFixed(2), lo = lon.toFixed(2)
  const key = `${la},${lo}`
  const hit = cache.get(key)
  // Yarım saatte bir yenilenir
  if (hit && Date.now() - hit.at < 30 * 60_000) return hit.p
  const q = new URLSearchParams({
    latitude: la,
    longitude: lo,
    hourly: 'cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,precipitation_probability,relative_humidity_2m',
    timezone: 'GMT',
    timeformat: 'unixtime',
    past_days: '1',
    forecast_days: String(FORECAST_DAYS),
  })
  const p = fetch(`https://api.open-meteo.com/v1/forecast?${q}`)
    .then((r) => {
      if (!r.ok) throw new Error(String(r.status))
      return r.json()
    })
    .then((j: { hourly: Record<string, (number | null)[]> }) => {
      const h = j.hourly
      const num = (a: (number | null)[] | undefined) => (a ?? []).map((x) => (x == null ? NaN : x))
      return {
        jd: num(h.time).map((t) => t / 86400 + 2440587.5),
        cloud: num(h.cloud_cover),
        low: num(h.cloud_cover_low),
        mid: num(h.cloud_cover_mid),
        high: num(h.cloud_cover_high),
        pop: num(h.precipitation_probability),
        rh: num(h.relative_humidity_2m),
      }
    })
  cache.set(key, { at: Date.now(), p })
  p.catch(() => cache.delete(key))
  return p
}

/** Tahminin kapsadığı bir an mı (simülasyon saati çok ileri ya da geride değilse) */
export const forecastCovers = (jd: number) => {
  const now = dateToJD(new Date())
  return jd > now - 1 && jd < now + FORECAST_DAYS - 0.5
}

export interface Sky {
  cloud: number
  low: number
  mid: number
  high: number
  pop: number
  rh: number
  /** Gözlem için gökyüzü kalitesi 0 (kapalı) – 1 (açık) */
  clear: number
}

/** Verilen andaki tahmin (en yakın saat) */
export function skyAt(f: Forecast, jd: number): Sky | null {
  if (!f.jd.length || jd < f.jd[0] - 0.05 || jd > f.jd[f.jd.length - 1] + 0.05) return null
  const k = Math.max(0, Math.min(f.jd.length - 1, Math.round((jd - f.jd[0]) * 24)))
  const cloud = f.cloud[k]
  if (isNaN(cloud)) return null
  // İnce yüksek bulut (sirrus) yıldızları tamamen kapatmaz: alçak/orta bulut daha çok sayılır
  const eff = Math.max(nz(f.low[k]), nz(f.mid[k]) * 0.9, nz(f.high[k]) * 0.55, cloud * 0.7)
  const pop = nz(f.pop[k])
  const clear = Math.max(0, Math.min(1, 1 - eff / 100 - Math.max(0, pop - 30) / 140))
  return { cloud, low: nz(f.low[k]), mid: nz(f.mid[k]), high: nz(f.high[k]), pop, rh: nz(f.rh[k]), clear }
}

const nz = (x: number) => (isNaN(x) ? 0 : x)

export function skyIcon(s: Sky) {
  if (s.pop >= 50) return '🌧'
  if (s.clear > 0.8) return '✨'
  if (s.clear > 0.55) return '🌤'
  if (s.clear > 0.3) return '⛅'
  return '☁️'
}

export function skyWord(s: Sky): L {
  if (s.pop >= 50) return { tr: 'yağış olası', en: 'rain likely' }
  if (s.clear > 0.8) return { tr: 'açık', en: 'clear' }
  if (s.clear > 0.55) return { tr: 'az bulutlu', en: 'mostly clear' }
  if (s.low < 30 && s.mid < 40 && s.high >= 60) return { tr: 'ince bulut', en: 'thin cloud' }
  if (s.clear > 0.3) return { tr: 'parçalı bulutlu', en: 'partly cloudy' }
  return { tr: 'kapalı', en: 'cloudy' }
}

export interface NightWeather {
  /** Gece boyunca ortalama açıklık */
  meanClear: number
  /** En iyi gözlem aralığı: gök açık ve (varsa) Ay ufkun altında */
  best: { from: number; to: number; moonless: boolean } | null
  summary: L
}

/** Katmanlara göre ayrıntı (ipucu metni) */
export function skyDetail(s: Sky, lang: 'tr' | 'en') {
  const r = Math.round
  return lang === 'tr'
    ? `Bulut: toplam %${r(s.cloud)} · alçak %${r(s.low)} · orta %${r(s.mid)} · yüksek (ince) %${r(s.high)}${s.pop ? ` · yağış olasılığı %${r(s.pop)}` : ''}`
    : `Cloud: total ${r(s.cloud)}% · low ${r(s.low)}% · mid ${r(s.mid)}% · high (thin) ${r(s.high)}%${s.pop ? ` · rain chance ${r(s.pop)}%` : ''}`
}

/** Gecenin bulut özeti ve en iyi gözlem aralığı. `moonUp`: o anda Ay ufkun üstünde mi */
export function nightWeather(f: Forecast, start: number, end: number, moonUp: (jd: number) => boolean, fmt: (jd: number) => string): NightWeather | null {
  const hours: { jd: number; s: Sky; moon: boolean }[] = []
  for (let t = Math.ceil(start * 24) / 24; t <= end; t += 1 / 24) {
    const s = skyAt(f, t)
    if (s) hours.push({ jd: t, s, moon: moonUp(t) })
  }
  if (hours.length < 2) return null
  const meanClear = hours.reduce((a, h) => a + h.s.clear, 0) / hours.length
  // En uzun açık aralık; eşit uzunlukta olanlardan Aysız olanı yeğle
  let best: NightWeather['best'] = null
  let bestScore = 0
  for (let i = 0; i < hours.length; i++) {
    if (hours[i].s.clear < 0.6) continue
    let j = i
    while (j + 1 < hours.length && hours[j + 1].s.clear >= 0.6) j++
    // Aralık içinde Aysız saatler daha değerli
    let score = 0
    for (let k = i; k <= j; k++) score += hours[k].moon ? 0.6 : 1
    if (score > bestScore) {
      bestScore = score
      const moonless = hours.slice(i, j + 1).every((h) => !h.moon)
      best = { from: hours[i].jd, to: Math.min(end, hours[j].jd + 1 / 24), moonless }
    }
    i = j
  }
  const first = hours[0].s.clear, last = hours[hours.length - 1].s.clear
  let summary: L
  if (meanClear > 0.8) summary = { tr: 'Gök bütün gece açık görünüyor', en: 'Clear skies expected all night' }
  else if (meanClear < 0.25) summary = { tr: 'Gece boyunca kapalı: bu gece bulutlar engel olacak', en: 'Overcast all night: clouds will get in the way' }
  else if (first < 0.45 && last > 0.6 && best) summary = { tr: `Başta bulutlu, ${fmt(best.from)} civarında açılıyor`, en: `Cloudy at first, clearing around ${fmt(best.from)}` }
  else if (first > 0.6 && last < 0.45 && best) summary = { tr: `Başta açık, ${fmt(best.to)} civarında bulutlanıyor`, en: `Clear at first, clouding over around ${fmt(best.to)}` }
  else summary = { tr: 'Parçalı bulutlu: açıklıkları kollamak gerek', en: 'Partly cloudy: watch for clear spells' }
  return { meanClear, best, summary }
}

