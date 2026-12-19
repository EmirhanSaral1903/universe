import { useEffect, useMemo, useState } from 'react'
import { PLACE_MAP } from '../data/places'
import { FEATURED_MAP, loadSatellites, type SatCatalog } from '../data/satellites'
import { bortleClass } from '../lib/bortle'
import { allComets, cometGeo, cometMag, cometShortName, loadComets, type CometData } from '../lib/comets'
import { jdToDate } from '../lib/orbit'
import { findPasses } from '../lib/passes'
import { jdToMs, type Reminder } from '../lib/reminders'
import { skyLink } from '../lib/share'
import { altAz, compass, horizonFrame, moonDirection } from '../lib/sky'
import { Vector3 } from 'three'
import { forecastCovers, loadForecast, nightWeather, skyAt, skyDetail, skyIcon, skyWord, type Forecast } from '../lib/weather'
import { tonightItems, type TonightItem } from '../lib/tonightPlan'
import { clock, skyLook, useStore } from '../store'
import { RemindNote, RemindRow } from './Remind'
import { PASS_SATS } from './SkyPasses'

type Row = TonightItem & { norad?: number; passStart?: number; passEnd?: number; comet?: string }

const ICON: Record<TonightItem['kind'], string> = {
  moon: '☾', planet: '●', algol: '✧', meteor: '☄', eclipse: '◐', dso: '✺', pass: '🛰', comet: '☄',
}

/** "Bu gece" sekmesi: gecenin karanlık saatleri ve görülebilecekler, saat sırasıyla */
export function SkyTonight() {
  const lang = useStore((s) => s.lang)
  const tr = lang === 'tr'
  const observer = useStore((s) => s.observer)
  const bortle = useStore((s) => s.bortle)
  const setSkyPass = useStore((s) => s.setSkyPass)
  const setSkyComet = useStore((s) => s.setSkyComet)
  const [cat, setCat] = useState<SatCatalog | null>(null)
  const [comets, setComets] = useState<CometData | null>(null)
  const [copied, setCopied] = useState(false)
  // Hesap başlangıcı: saatin gösterdiği an (10 dakikaya yuvarlanır, saat bir saatten fazla kayınca yenilenir)
  const [from, setFrom] = useState(() => Math.ceil(clock.jd * 144) / 144)
  useEffect(() => {
    const h = setInterval(() => {
      const f = Math.ceil(clock.jd * 144) / 144
      setFrom((old) => (Math.abs(f - old) >= 1 / 24 ? f : old))
    }, 3000)
    return () => clearInterval(h)
  }, [])
  // Bulut tahmini: yalnızca önümüzdeki ~15 gün için
  const [forecast, setForecast] = useState<Forecast | null>(null)
  const [wxFailed, setWxFailed] = useState(false)
  const covered = forecastCovers(from)
  useEffect(() => {
    setForecast(null)
    setWxFailed(false)
    if (!covered) return
    let alive = true
    loadForecast(observer.lat, observer.lon).then((f) => alive && setForecast(f), () => alive && setWxFailed(true))
    return () => void (alive = false)
  }, [observer.lat, observer.lon, covered])
  useEffect(() => {
    loadSatellites().then(setCat, () => {})
    loadComets().then(setComets, () => {})
  }, [])

  const loc = tr ? 'tr-TR' : 'en-US'
  const time = (jd: number) => jdToDate(jd).toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' })
  const b = bortleClass(bortle)
  const { night, items } = useMemo(
    () => tonightItems(observer.lat, observer.lon, from, b.nelm, time),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [observer.lat, observer.lon, from, b.nelm, lang],
  )

  // Uydu geçişleri (görünür olanlar) ve parlak kuyruklu yıldızlar: veri yüklenince eklenir
  const extra = useMemo(() => {
    const out: Row[] = []
    if (night.none) return out
    if (cat) {
      for (const s of PASS_SATS) {
        const feat = FEATURED_MAP[s.id]
        const sat = cat.byNorad.get(feat.norad)
        if (!sat) continue
        for (const p of findPasses(sat, observer.lat, observer.lon, night.start - 1 / 12, (night.end - night.start) + 1 / 6, s.mag)) {
          if (!p.visStart || (p.mag ?? 9) > 3) continue
          out.push({
            kind: 'pass',
            id: `${s.id}:${p.start.jd}`,
            jd: p.visStart.jd,
            end: p.visEnd?.jd,
            title: feat.name,
            detail: {
              tr: `${compass(p.visStart.az, 'tr')} → ${compass((p.visEnd ?? p.end).az, 'tr')} · en yüksek ${Math.round(p.max.alt)}°${p.mag != null ? ` · ${p.mag.toFixed(1).replace('.', ',')} kadir` : ''}`,
              en: `${compass(p.visStart.az, 'en')} → ${compass((p.visEnd ?? p.end).az, 'en')} · max ${Math.round(p.max.alt)}°${p.mag != null ? ` · mag ${p.mag.toFixed(1)}` : ''}`,
            },
            az: p.max.az,
            alt: Math.min(Math.max(p.max.alt * 0.6, 15), 55),
            fov: 90,
            big: (p.mag ?? 9) < 0,
            norad: feat.norad,
            passStart: p.start.jd,
            passEnd: p.end.jd,
          })
        }
      }
    }
    if (comets) {
      const mid = (night.start + night.end) / 2
      for (const c of allComets(comets)) {
        const g = cometGeo(c, mid)
        const mag = cometMag(c, g.r, g.delta)
        if (mag > 7) continue
        // Gece boyunca en yüksek an
        let best = { jd: mid, alt: -90, az: 0 }
        for (let t = night.start; t <= night.end; t += 1 / 48) {
          const f = horizonFrame(observer.lat, observer.lon, t)
          const p = altAz(cometGeo(c, t).dir, f)
          if (p.alt > best.alt) best = { jd: t, alt: p.alt, az: p.az }
        }
        if (best.alt < 10) continue
        out.push({
          kind: 'comet',
          id: c.id,
          jd: best.jd,
          title: { tr: `Kuyruklu yıldız ${cometShortName(c)}`, en: `Comet ${cometShortName(c)}` },
          detail: {
            tr: `~${mag.toFixed(1).replace('.', ',')} kadir · en yüksek ${time(best.jd)}, ${Math.round(best.alt)}° · ${mag < 5 ? 'çıplak gözle' : 'dürbünle'}`,
            en: `~mag ${mag.toFixed(1)} · highest ${time(best.jd)}, ${Math.round(best.alt)}° · ${mag < 5 ? 'naked eye' : 'binoculars'}`,
          },
          az: best.az,
          alt: best.alt,
          fov: 40,
          big: mag < 4,
          comet: c.id,
        })
      }
    }
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cat, comets, night, observer.lat, observer.lon, lang])

  const wx = useMemo(() => {
    if (!forecast || night.none) return null
    const mv = new Vector3()
    const moonUp = (t: number) => {
      const f = horizonFrame(observer.lat, observer.lon, t)
      return altAz(moonDirection(t, f, mv), f).alt > 0
    }
    return nightWeather(forecast, night.start, night.end, moonUp, time)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [forecast, night, observer.lat, observer.lon, lang])
  const rowSky = (jd: number) => (forecast ? skyAt(forecast, jd) : null)

  const list: Row[] = [...items, ...extra].sort((a, b) => a.jd - b.jd)
  const place = PLACE_MAP[observer.place]?.name[lang] ?? (tr ? 'bulunduğun yer' : 'your location')

  const go = (x: Row) => {
    const st = useStore.getState()
    if (x.kind === 'pass' && x.norad) {
      // Geçiş canlandırması: gerçek zamanda, görünür olmadan biraz önce
      clock.jd = x.jd - 45 / 86400
      st.setSpeed(0)
      if (st.paused) st.togglePause()
      setSkyPass({ norad: x.norad, label: x.title[lang], start: x.passStart!, end: x.passEnd! })
    } else {
      clock.jd = x.jd
      if (!st.paused) st.togglePause()
      if (x.kind === 'comet' && x.comet) setSkyComet(x.comet)
      if (x.kind === 'meteor') st.setSkyMeteor(x.id)
    }
    skyLook.follow = (x.follow ?? null) as typeof skyLook.follow
    skyLook.target = { az: x.az, alt: Math.max(x.alt, 8) }
    skyLook.fov = x.fov
  }

  const reminder = (x: TonightItem): Reminder | null =>
    x.kind === 'pass' || x.kind === 'algol' || x.kind === 'meteor' || x.kind === 'eclipse'
      ? {
          id: `tonight:${x.kind}:${x.id}:${Math.round(x.jd * 100)}`,
          title: x.title[lang],
          body: x.detail[lang],
          at: jdToMs(x.kind === 'pass' ? x.jd - 1 / 1440 : x.jd - 1 / 24),
          end: jdToMs(x.end ?? x.jd + 1 / 24),
          lead: x.kind === 'pass' ? 10 : 30,
          link: skyLink(x.jd, x.az, Math.max(x.alt, 8), x.fov),
        }
      : null

  const share = async () => {
    const text = [
      `${tr ? 'Bu gece' : 'Tonight'} · ${place} (${time(night.start)}–${time(night.end)})`,
      ...list.map((x) => `${time(x.jd)} ${x.title[lang]} — ${x.detail[lang]}`),
    ].join('\n')
    try {
      if (navigator.share) await navigator.share({ title: tr ? 'Bu gece gökyüzü' : 'Tonight’s sky', text })
      else {
        await navigator.clipboard.writeText(text)
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      }
    } catch {
      // Paylaşım iptal edildi
    }
  }

  if (night.none) {
    return <p className="sky-note">{tr ? 'Bu tarihte burada gökyüzü kararmıyor (kutup yazı).' : 'The sky does not get dark here on this date (polar summer).'}</p>
  }
  const dateText = jdToDate(night.start).toLocaleDateString(loc, { weekday: 'long', day: 'numeric', month: 'long' })
  const darkH = Math.round(night.darkHours * 10) / 10
  return (
    <div className="sky-passes tonight">
      <div className="tonight-head">
        <b>{tr ? `Bu gece · ${place}` : `Tonight · ${place}`}</b>
        <span>
          {dateText} · {tr ? 'karanlık' : 'dark'} {time(night.start)}–{time(night.end)}
          {darkH > 0 ? ` · ${tr ? 'tam karanlık' : 'full dark'} ${darkH.toLocaleString(loc)} ${tr ? 'sa' : 'h'}` : ''}
          {' · '}Bortle {b.n}
        </span>
        {wx && (
          <button
            className={`tonight-wx${wx.meanClear > 0.6 ? ' good' : wx.meanClear < 0.3 ? ' bad' : ''}`}
            onClick={() => {
              if (!wx.best) return
              clock.jd = wx.best.from
              const st = useStore.getState()
              if (!st.paused) st.togglePause()
            }}
            disabled={!wx.best}
          >
            <b>{wx.meanClear > 0.8 ? '✨' : wx.meanClear > 0.5 ? '🌤' : wx.meanClear > 0.25 ? '⛅' : '☁️'} {wx.summary[lang]}</b>
            {wx.best && (
              <span>
                {tr ? 'En iyi gözlem' : 'Best viewing'}: {time(wx.best.from)}–{time(wx.best.to)}
                {wx.best.moonless ? (tr ? ' · Ay yok' : ' · no Moon') : ''}
              </span>
            )}
          </button>
        )}
        {covered && !forecast && !wxFailed && <span>{tr ? 'Bulut tahmini yükleniyor…' : 'Loading cloud forecast…'}</span>}
        {wxFailed && <span>{tr ? 'Bulut tahmini alınamadı.' : 'Could not load the cloud forecast.'}</span>}
      </div>
      {list.map((x) => (
        <RemindRow key={x.kind + x.id + x.jd} reminder={reminder(x)}>
          <button className={`sky-pass tonight-row k-${x.kind}${x.big ? ' big' : ''}`} onClick={() => go(x)}>
            <span className="when">
              <b>{time(x.jd)}</b> <i aria-hidden>{ICON[x.kind]}</i> {x.title[lang]}
              {(() => {
                const sk = rowSky(x.jd)
                return sk ? <em className={`wx${sk.clear < 0.3 ? ' bad' : sk.clear > 0.8 ? ' good' : ''}`} title={skyDetail(sk, lang)}>{skyIcon(sk)} {skyWord(sk)[lang]}</em> : null
              })()}
            </span>
            <span className="path">{x.detail[lang]}</span>
          </button>
        </RemindRow>
      ))}
      {!cat && <p className="sky-note">{tr ? 'Uydu geçişleri yükleniyor…' : 'Loading satellite passes…'}</p>}
      <RemindNote />
      <button className="sky-pass clear" onClick={share}>
        {copied ? (tr ? 'Kopyalandı' : 'Copied') : tr ? 'Bu gecenin listesini paylaş' : 'Share tonight’s list'}
      </button>
      <p className="sky-note">
        {tr
          ? `Saatler bu cihazın saat diliminde. Bir satıra dokununca gökyüzü o ana ve o yöne gider; 🔕 ile hatırlatıcı kurabilirsin. ${covered ? 'Bulut tahmini Open-Meteo’dan (konum ~1 km’ye yuvarlanarak gönderilir); satırdaki simgenin üstüne gelince katmanlara göre bulut oranı görünür.' : 'Bulut tahmini yalnızca önümüzdeki 15 gün için var.'}`
          : `Times are in this device’s time zone. Tap a row to jump the sky to that moment and direction; set a reminder with 🔕. ${covered ? 'Cloud forecast from Open-Meteo (location rounded to ~1 km); hover the icon on a row for cloud cover by layer.' : 'Cloud forecasts only cover the next 15 days.'}`}
      </p>
    </div>
  )
}
