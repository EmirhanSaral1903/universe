import { useEffect, useMemo, useState } from 'react'
import { BODY_MAP } from '../data/bodies'
import { findEclipses, type Eclipse } from '../lib/eclipses'
import { bestViewing, planetEvents, upcomingShowers, type PlanetEvent, type ShowerEvent } from '../lib/events'
import { jdToDate } from '../lib/orbit'
import { compass } from '../lib/sky'
import { clock, skyLook, useStore } from '../store'
import { jdToMs, type Reminder } from '../lib/reminders'
import { skyLink } from '../lib/share'
import { RemindNote, RemindRow } from './Remind'
import { bestWindow, cometOutlook, cometShortName, famousPeak, loadComets, type Comet, type CometData } from '../lib/comets'

const YEARS = 10

function eclipseName(e: Eclipse, tr: boolean) {
  const sun = e.body === 'sun'
  const k = {
    total: tr ? 'Tam' : 'Total',
    annular: tr ? 'Halkalı' : 'Annular',
    hybrid: tr ? 'Karma' : 'Hybrid',
    partial: tr ? 'Parçalı' : 'Partial',
    penumbral: tr ? 'Yarı gölge' : 'Penumbral',
  }[e.kind]
  return `${k} ${sun ? (tr ? 'Güneş tutulması' : 'solar eclipse') : tr ? 'Ay tutulması' : 'lunar eclipse'}`
}

type Section = 'planets' | 'meteors' | 'eclipses' | 'comets'

/** Takvim sekmesi: gezegen olayları, meteor yağmurları ve tutulmalar */
export function SkyEvents() {
  const lang = useStore((s) => s.lang)
  const tr = lang === 'tr'
  const [section, setSection] = useState<Section>('planets')
  const names: Record<Section, string> = {
    planets: tr ? 'Gezegenler' : 'Planets',
    meteors: tr ? 'Meteorlar' : 'Meteors',
    eclipses: tr ? 'Tutulmalar' : 'Eclipses',
    comets: tr ? 'Kuyruklu' : 'Comets',
  }
  return (
    <>
      <div className="sky-tabs small" role="tablist">
        {(Object.keys(names) as Section[]).map((k) => (
          <button key={k} role="tab" aria-selected={section === k} className={section === k ? 'on' : ''} onClick={() => setSection(k)}>
            {names[k]}
          </button>
        ))}
      </div>
      {section === 'planets' && <PlanetEvents />}
      {section === 'meteors' && <Meteors />}
      {section === 'eclipses' && <Eclipses />}
      {section === 'comets' && <Comets />}
    </>
  )
}

const useFormat = () => {
  const lang = useStore((s) => s.lang)
  const loc = lang === 'tr' ? 'tr-TR' : 'en-US'
  return {
    lang,
    tr: lang === 'tr',
    date: (jd: number) => jdToDate(jd).toLocaleDateString(loc, { day: 'numeric', month: 'short', year: 'numeric' }),
    dayTime: (jd: number) =>
      jdToDate(jd).toLocaleString(loc, { day: 'numeric', month: 'short', weekday: 'short', hour: '2-digit', minute: '2-digit' }),
    time: (jd: number) => jdToDate(jd).toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' }),
    fmt: (n: number, d = 0) => n.toLocaleString(loc, { maximumFractionDigits: d, minimumFractionDigits: d }),
  }
}

/** Saati ayarla ve gerçek zamanda oynat */
function setTime(jd: number, speed = 0) {
  const st = useStore.getState()
  clock.jd = jd
  st.setSpeed(speed)
  if (st.paused) st.togglePause()
  if (st.reverse) st.toggleReverse()
}

function PlanetEvents() {
  const { lang, tr, date, dayTime, fmt } = useFormat()
  const observer = useStore((s) => s.observer)
  const [from] = useState(() => Math.floor(clock.jd))
  const events = useMemo(() => planetEvents(from), [from])
  const name = (id: string) => BODY_MAP[id].name[lang]
  const title = (e: PlanetEvent) => {
    switch (e.kind) {
      case 'opposition': return tr ? `${name(e.a)} karşı konumda` : `${name(e.a)} at opposition`
      case 'elongE': return tr ? `${name(e.a)} akşam gökyüzünde en uzakta` : `${name(e.a)} at greatest evening elongation`
      case 'elongW': return tr ? `${name(e.a)} sabah gökyüzünde en uzakta` : `${name(e.a)} at greatest morning elongation`
      case 'conjunction': return tr ? `${name(e.a)} ile ${name(e.b!)} yakınlaşıyor` : `${name(e.a)} meets ${name(e.b!)}`
    }
  }
  const sub = (e: PlanetEvent, best: ReturnType<typeof bestViewing>) => {
    const v =
      e.kind === 'opposition'
        ? tr ? `Bütün gece görünür, en parlak hâlinde · Dünya’ya ${fmt(e.value)} milyon km` : `Up all night at its brightest · ${fmt(e.value)} million km from Earth`
        : e.kind === 'conjunction'
          ? tr ? `Aralarında ${fmt(e.value, 1)}° (dolunay ≈ 0,5°)` : `${fmt(e.value, 1)}° apart (full Moon ≈ 0.5°)`
          : tr ? `Güneş’ten ${fmt(e.value)}° uzakta` : `${fmt(e.value)}° from the Sun`
    const w = best.alt > 3 ? `${tr ? 'En iyi' : 'Best'}: ${dayTime(best.jd)} · ${fmt(best.alt)}° ${compass(best.az, lang)}` : tr ? 'Buradan alçakta, görmek zor' : 'Low from here, hard to see'
    return `${v} · ${w}`
  }
  return (
    <div className="sky-passes">
      {events.map((e) => {
        const best = bestViewing(e.a, e.jd, observer.lat, observer.lon)
        const reminder: Reminder | null =
          best.alt > 3
            ? {
                id: `planet:${e.kind}:${e.a}:${e.b ?? ''}:${Math.round(e.jd)}`,
                title: title(e),
                body: sub(e, best),
                at: jdToMs(best.jd),
                end: jdToMs(best.jd + 1 / 24),
                lead: 30,
                link: skyLink(best.jd, best.az, Math.max(best.alt, 8), e.kind === 'conjunction' ? 10 : 40),
              }
            : null
        return (
          <RemindRow key={e.kind + e.a + (e.b ?? '') + e.jd} reminder={reminder}>
          <button
            className={`sky-pass${best.alt > 3 ? '' : ' dim'}${e.kind === 'opposition' || e.kind === 'conjunction' ? ' big' : ''}`}
            onClick={() => {
              setTime(best.alt > 3 ? best.jd : e.jd)
              skyLook.follow = null
              skyLook.target = { az: best.az, alt: Math.max(best.alt, 8) }
              skyLook.fov = e.kind === 'conjunction' ? 10 : 40
            }}
          >
            <span className="when"><b>{date(e.jd)}</b></span>
            <span className="name">{title(e)}</span>
            <span className="path">{sub(e, best)}</span>
          </button>
          </RemindRow>
        )
      })}
      <RemindNote />
      <p className="sky-note">
        {tr ? 'Önümüzdeki bir yılın olayları; saatler bu cihazın saat dilimindedir.' : 'Events in the coming year; times in this device’s time zone.'}
      </p>
    </div>
  )
}

function Meteors() {
  const { lang, tr, date, dayTime, fmt } = useFormat()
  const observer = useStore((s) => s.observer)
  const active = useStore((s) => s.skyMeteor)
  const setActive = useStore((s) => s.setSkyMeteor)
  const [from] = useState(() => Math.floor(clock.jd))
  const showers = useMemo(() => upcomingShowers(from, observer.lat, observer.lon), [from, observer.lat, observer.lon])
  const moonText = (x: ShowerEvent) =>
    x.moonIllum < 0.3 ? (tr ? 'Ay ışığı az' : 'little moonlight') : x.moonIllum < 0.7 ? (tr ? 'Ay ışığı orta' : 'some moonlight') : tr ? 'Ay ışığı güçlü' : 'bright moonlight'
  return (
    <div className="sky-passes">
      {showers.map((x) => {
        const on = active === x.shower.id
        const reminder: Reminder | null =
          x.bestAlt > 0
            ? {
                id: `meteor:${x.shower.id}:${Math.round(x.peak)}`,
                title: tr ? `${x.shower.name[lang]} meteor yağmuru` : `${x.shower.name[lang]} meteor shower`,
                body: tr
                  ? `Saatte ~${fmt(x.rate)} meteor · radyant ${fmt(x.bestAlt)}° ${compass(x.bestAz, lang)}`
                  : `~${fmt(x.rate)} meteors/hour · radiant ${fmt(x.bestAlt)}° ${compass(x.bestAz, lang)}`,
                at: jdToMs(x.best - 1 / 24),
                end: jdToMs(x.best + 1 / 24),
                lead: 30,
                link: skyLink(x.best, x.bestAz, Math.min(Math.max(x.bestAlt * 0.7, 20), 60), 100),
              }
            : null
        return (
          <RemindRow key={x.shower.id} reminder={reminder}>
          <button
            className={`sky-pass${on ? ' on' : ''}${x.rate >= 20 ? ' big' : ''}${x.bestAlt > 0 ? '' : ' dim'}`}
            onClick={() => {
              if (x.bestAlt > 0) setTime(x.best)
              else setTime(x.peak)
              setActive(x.shower.id)
              skyLook.follow = null
              skyLook.target = { az: x.bestAz, alt: Math.min(Math.max(x.bestAlt * 0.7, 20), 60) }
              skyLook.fov = 100
            }}
          >
            <span className="when"><b>{date(x.peak)}</b> {x.shower.name[lang]}</span>
            <span className="name">
              {tr ? `Saatte ~${fmt(x.rate)} meteor` : `~${fmt(x.rate)} meteors/hour`}
              <em> · ZHR {x.shower.zhr} · {moonText(x)}</em>
            </span>
            <span className="path">
              {x.bestAlt > 0
                ? `${tr ? 'En iyi' : 'Best'}: ${dayTime(x.best)} · ${tr ? 'radyant' : 'radiant'} ${fmt(x.bestAlt)}° ${compass(x.bestAz, lang)}`
                : tr ? 'Radyant buradan görünmüyor' : 'Radiant not visible from here'}
              {' · '}
              {x.shower.parent[lang]}
            </span>
          </button>
          </RemindRow>
        )
      })}
      <RemindNote />
      {active && (
        <button className="sky-pass clear" onClick={() => setActive(null)}>
          {tr ? 'Meteor canlandırmasını kapat' : 'Stop meteor animation'}
        </button>
      )}
      <p className="sky-note">
        {tr
          ? 'Tahmini sayı radyant yüksekliğine ve Ay ışığına göre düzeltilmiştir; şehir ışıkları sayıyı çok düşürür. Gökyüzündeki canlandırmada meteorlar gerçekte olduğundan sık gösterilir.'
          : 'Estimated rates account for radiant height and moonlight; city lights reduce them a lot. The sky animation shows meteors more often than in reality.'}
      </p>
    </div>
  )
}

function Eclipses() {
  const lang = useStore((s) => s.lang)
  const tr = lang === 'tr'
  const observer = useStore((s) => s.observer)
  const [onlyVisible, setOnlyVisible] = useState(true)
  // Liste, saatin gösterdiği günden başlar; gün değiştikçe yeniden hesaplanmaz (önbellek anahtarı başlangıç günü)
  const [from] = useState(() => Math.floor(clock.jd))
  const eclipses = useMemo(() => findEclipses(from, YEARS, observer.lat, observer.lon), [from, observer.lat, observer.lon])
  const list = onlyVisible ? eclipses.filter((e) => e.local?.visible) : eclipses
  const loc = tr ? 'tr-TR' : 'en-US'
  const date = (jd: number) => jdToDate(jd).toLocaleDateString(loc, { day: 'numeric', month: 'short', year: 'numeric' })
  const time = (jd: number) => jdToDate(jd).toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' })
  const pct = (x: number) => `%${Math.round(x * 100)}`

  const go = (e: Eclipse) => {
    const l = e.local
    const st = useStore.getState()
    if (l?.visible) {
      // En büyük andan biraz önce başla, dakikada bir saniye hızla oynat
      clock.jd = Math.max(l.start, l.max - 25 / 1440)
      st.setSpeed(1)
      if (st.paused) st.togglePause()
      if (st.reverse) st.toggleReverse()
      skyLook.target = { az: l.az, alt: Math.max(l.alt, 8) }
      skyLook.follow = e.body
      skyLook.fov = e.body === 'sun' ? 5 : 8
    } else {
      clock.jd = e.greatest
      if (!st.paused) st.togglePause()
    }
  }

  const detail = (e: Eclipse) => {
    const l = e.local
    if (!l || !l.visible) return tr ? 'Buradan görünmez' : 'Not visible from here'
    const parts: string[] = []
    if (e.body === 'sun') {
      if (l.central) parts.push(e.kind === 'total' ? (tr ? 'tam evre görülür' : 'totality visible') : tr ? 'halka görülür' : 'ring visible')
      else parts.push(`${pct(l.obscuration ?? 0)} ${tr ? 'örtülme' : 'covered'}`)
    } else if (e.kind !== 'penumbral') {
      parts.push(e.kind === 'total' ? (tr ? 'tam evre' : 'totality') : `${pct(Math.min(l.magnitude, 1))} ${tr ? 'gölgede' : 'in shadow'}`)
    } else parts.push(tr ? 'hafif kararma' : 'faint dimming')
    parts.push(`${time(l.start)}–${time(l.end)}`)
    if (l.alt > 0) parts.push(`${Math.round(l.alt)}° ${compass(l.az, lang)}`)
    else parts.push(tr ? 'en büyük anda ufkun altında' : 'below horizon at maximum')
    return parts.join(' · ')
  }

  const eclipseReminder = (e: Eclipse): Reminder | null => {
    const l = e.local
    if (!l?.visible) return null
    return {
      id: `eclipse:${e.body}:${Math.round(e.greatest * 100)}`,
      title: eclipseName(e, tr),
      body: detail(e),
      at: jdToMs(l.start),
      end: jdToMs(l.end),
      lead: 30,
      link: skyLink(Math.max(l.start, l.max - 25 / 1440), l.az, Math.max(l.alt, 8), e.body === 'sun' ? 5 : 8),
    }
  }

  return (
    <div className="sky-passes">
      <h4>{tr ? 'Tutulmalar' : 'Eclipses'}</h4>
      <label className="sky-check">
        <input type="checkbox" checked={onlyVisible} onChange={(e) => setOnlyVisible(e.target.checked)} />
        {tr ? 'Yalnızca buradan görünenler' : 'Only those visible from here'}
      </label>
      {list.length === 0 && (
        <p className="sky-note">{tr ? `Önümüzdeki ${YEARS} yılda buradan görünen tutulma yok.` : `No eclipses visible from here in the next ${YEARS} years.`}</p>
      )}
      {list.map((e) => (
        <RemindRow key={e.greatest} reminder={eclipseReminder(e)}>
        <button
          className={`sky-pass eclipse ${e.body}${e.local?.visible ? '' : ' dim'}${e.kind === 'total' || e.kind === 'annular' ? ' big' : ''}`}
          onClick={() => go(e)}
        >
          <span className="when">
            <b>{date(e.local?.visible ? e.local.max : e.greatest)}</b>
          </span>
          <span className="name">{eclipseName(e, tr)}</span>
          <span className="path">{detail(e)}</span>
        </button>
        </RemindRow>
      ))}
      <RemindNote />
      <p className="sky-note">
        {tr
          ? 'Tutulmalar uygulamanın kendi Güneş ve Ay konumlarından hesaplanır; saatler birkaç dakika kayabilir. Güneş’e asla korumasız gözle bakmayın.'
          : 'Eclipses are computed from the app’s own Sun and Moon positions; times may be off by a few minutes. Never look at the Sun without proper eye protection.'}
      </p>
    </div>
  )
}

/** Kuyruklu yıldızlar: önümüzdeki iki yılda parlaklaşacaklar ve geçmişin ünlüleri */
function Comets() {
  const { lang, tr, date, dayTime, fmt } = useFormat()
  const observer = useStore((s) => s.observer)
  const active = useStore((s) => s.skyComet)
  const setActive = useStore((s) => s.setSkyComet)
  const [data, setData] = useState<CometData | null>(null)
  const [failed, setFailed] = useState(false)
  const [from] = useState(() => Math.floor(clock.jd))
  useEffect(() => {
    loadComets().then(setData, () => setFailed(true))
  }, [])
  const upcoming = useMemo(() => (data ? cometOutlook(data, from, observer.lat, observer.lon) : []), [data, from, observer.lat, observer.lon])
  const famous = useMemo(
    () => (data ? data.famous.map((c) => ({ c, ...famousPeak(c, observer.lat, observer.lon) })).sort((a, b) => b.peakJd - a.peakJd) : []),
    [data, observer.lat, observer.lon],
  )
  const magText = (m: number) => `${fmt(m, 1)} ${tr ? 'kadir' : 'mag'}`
  const eye = (m: number) =>
    m < 1 ? (tr ? 'çok parlak' : 'very bright') : m < 5 ? (tr ? 'çıplak gözle' : 'naked eye') : m < 8 ? (tr ? 'dürbünle' : 'binoculars') : tr ? 'teleskopla' : 'telescope'

  const go = (c: Comet, best: { jd: number; alt: number; az: number }, peakJd: number) => {
    setTime(best.alt > 5 ? best.jd : peakJd)
    // Saat hızla akmasın: kuyruklu yıldız gökte yavaş ilerler, gerçek zaman yeterli
    setActive(c.id)
    skyLook.follow = null
    skyLook.target = { az: best.az, alt: Math.max(best.alt, 10) }
    skyLook.fov = 45
  }

  const row = (c: Comet, w: ReturnType<typeof bestWindow>, past: boolean) => {
    const seen = w.best.alt > 5
    const reminder: Reminder | null =
      !past && seen
        ? {
            id: `comet:${c.id}:${Math.round(w.best.jd)}`,
            title: c.name,
            body: `${magText(w.bestMag)} · ${fmt(w.best.alt)}° ${compass(w.best.az, lang)}`,
            at: jdToMs(w.best.jd - 1 / 24),
            end: jdToMs(w.best.jd + 1 / 24),
            lead: 30,
            link: skyLink(w.best.jd, w.best.az, Math.max(w.best.alt, 10), 45),
          }
        : null
    return (
      <RemindRow key={c.id} reminder={reminder}>
        <button className={`sky-pass${active === c.id ? ' on' : ''}${seen ? '' : ' dim'}${w.peakMag < 5 ? ' big' : ''}`} onClick={() => go(c, w.best, w.peakJd)}>
          <span className="when">
            <b>{date(w.peakJd)}</b> {cometShortName(c)}
          </span>
          <span className="name">
            {past ? (tr ? 'En parlak: ' : 'Peak: ') : tr ? 'Beklenen en parlak: ' : 'Expected peak: '}
            {magText(c.peakObs ?? w.peakMag)} <em>· {eye(c.peakObs ?? w.peakMag)}</em>
          </span>
          <span className="path">
            {seen
              ? `${tr ? 'Buradan en iyi' : 'Best from here'}: ${dayTime(w.best.jd)} · ${fmt(w.best.alt)}° ${compass(w.best.az, lang)} · ${magText(w.bestMag)}`
              : tr ? 'Buradan karanlıkta ufkun altında' : 'Below the horizon here after dark'}
            {' · '}
            {c.designation}
          </span>
        </button>
      </RemindRow>
    )
  }

  return (
    <div className="sky-passes">
      {!data && !failed && <p className="sky-note">{tr ? 'Yörüngeler yükleniyor…' : 'Loading orbits…'}</p>}
      {failed && <p className="sky-note err">{tr ? 'Kuyruklu yıldız verisi yüklenemedi.' : 'Could not load comet data.'}</p>}
      {data && (
        <>
          <h4>{tr ? 'Önümüzdeki iki yıl' : 'Next two years'}</h4>
          {upcoming.length === 0 && (
            <p className="sky-note">{tr ? '12. kadirden parlaklaşması beklenen kuyruklu yıldız yok.' : 'No comets expected brighter than magnitude 12.'}</p>
          )}
          {upcoming.map((x) => row(x.comet, x, false))}
          <RemindNote />
          <h4>{tr ? 'Geçmişin büyük kuyruklu yıldızları' : 'Great comets of the past'}</h4>
          {famous.map((x) => row(x.c, x, true))}
          {active && (
            <button className="sky-pass clear" onClick={() => setActive(null)}>
              {tr ? 'Kuyruklu yıldız işaretini kaldır' : 'Clear comet marker'}
            </button>
          )}
          <p className="sky-note">
            {tr
              ? `Yörüngeler JPL’den (${data.generated}). Kuyruklu yıldızların parlaklığı önceden kestirilemez: beklenenden çok parlak ya da sönük olabilirler. Geçmiştekiler gözlenen en yüksek parlaklığa göre ayarlandı; kuyruk uzunlukları yaklaşıktır.`
              : `Orbits from JPL (${data.generated}). Comet brightness is notoriously hard to predict: they can end up much brighter or fainter. Past comets are scaled to their observed peak; tail lengths are approximate.`}
          </p>
        </>
      )}
    </div>
  )
}
