import { useEffect, useState } from 'react'
import { BODIES, BODY_MAP } from '../data/bodies'
import { PLACES, PLACE_MAP } from '../data/places'
import { useT } from '../i18n'
import { CONSTELLATIONS } from '../data/constellations'
import { KIND_ABOUT, KIND_COLOR, KIND_NAME, MESSIER_MAP } from '../data/messier'
import { poleToScene } from '../lib/orbit'
import { altAz, bodyAltAz, compass, horizonFrame, moonPhase } from '../lib/sky'
import { clock, skyLook, useStore } from '../store'
import { SkyPasses } from './SkyPasses'
import { SkyEvents } from './SkyEvents'
import { LY_KM, TravelTimes } from './Travel'
import { WikiPhoto } from './wiki'
import { BORTLE, bortleClass } from '../lib/bortle'
import { useCatalog } from '../data/stars'

const IDS = ['sun', 'moon', ...BODIES.filter((b) => b.kind === 'planet' && b.id !== 'earth').map((b) => b.id)]

/** Güneş yüksekliğinden günün evresi */
function dayPhase(alt: number): 'day' | 'civil' | 'nautical' | 'astro' | 'night' {
  if (alt > -0.83) return 'day'
  if (alt > -6) return 'civil'
  if (alt > -12) return 'nautical'
  if (alt > -18) return 'astro'
  return 'night'
}

function moonName(illum: number, waxing: boolean, lang: 'tr' | 'en') {
  const tr = lang === 'tr'
  if (illum < 0.03) return tr ? 'Yeni Ay' : 'New Moon'
  if (illum > 0.97) return tr ? 'Dolunay' : 'Full Moon'
  if (Math.abs(illum - 0.5) < 0.06) return waxing ? (tr ? 'İlk dördün' : 'First quarter') : tr ? 'Son dördün' : 'Last quarter'
  if (illum < 0.5) return waxing ? (tr ? 'Büyüyen hilal' : 'Waxing crescent') : tr ? 'Küçülen hilal' : 'Waning crescent'
  return waxing ? (tr ? 'Büyüyen şişkin Ay' : 'Waxing gibbous') : tr ? 'Küçülen şişkin Ay' : 'Waning gibbous'
}

/** Gökyüzü görünümünün sol paneli: konum seçimi ve gökteki cisimler */
export function SkyPanel() {
  const t = useT()
  const lang = useStore((s) => s.lang)
  const observer = useStore((s) => s.observer)
  const setObserver = useStore((s) => s.setObserver)
  const [, setTick] = useState(0)
  const [geoError, setGeoError] = useState(false)
  const [tab, setTab] = useState<'now' | 'sats' | 'events'>('now')

  useEffect(() => {
    const h = setInterval(() => setTick((x) => x + 1), 1000)
    return () => clearInterval(h)
  }, [])

  const f = horizonFrame(observer.lat, observer.lon, clock.jd)
  const rows = IDS.map((id) => ({ id, ...bodyAltAz(id, clock.jd, f) }))
  const sunAlt = rows[0].alt
  const phase = dayPhase(sunAlt)
  const moon = moonPhase(clock.jd)
  const fmt = (n: number) => n.toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-US', { maximumFractionDigits: 0 })
  const latLon = `${Math.abs(observer.lat).toFixed(2)}° ${observer.lat >= 0 ? (lang === 'tr' ? 'K' : 'N') : lang === 'tr' ? 'G' : 'S'}, ${Math.abs(observer.lon).toFixed(2)}° ${observer.lon >= 0 ? (lang === 'tr' ? 'D' : 'E') : lang === 'tr' ? 'B' : 'W'}`

  const locate = () => {
    setGeoError(false)
    navigator.geolocation?.getCurrentPosition(
      (p) => setObserver({ place: 'here', lat: +p.coords.latitude.toFixed(2), lon: +p.coords.longitude.toFixed(2) }),
      () => setGeoError(true),
      { timeout: 10000 },
    )
  }

  return (
    <nav className="panel bodies sky-panel" aria-label={t('modeSky')}>
      <h4>{t('skyPlace')}</h4>
      <div className="sky-place">
        <select
          value={observer.place in PLACE_MAP ? observer.place : 'here'}
          onChange={(e) => {
            const p = PLACE_MAP[e.target.value]
            if (p) setObserver({ place: p.id, lat: p.lat, lon: p.lon })
          }}
          aria-label={t('skyPlace')}
        >
          {!(observer.place in PLACE_MAP) && <option value="here">{t(observer.place === 'shared' ? 'skyShared' : 'skyHere')}</option>}
          {PLACES.map((p) => (
            <option key={p.id} value={p.id}>{p.name[lang]}</option>
          ))}
        </select>
        {'geolocation' in navigator && (
          <button onClick={locate} title={t('skyLocate')}>⌖</button>
        )}
      </div>
      <small className="sky-coords">{latLon}</small>
      {geoError && <small className="sky-coords err">{t('skyGeoError')}</small>}

      <div className="sky-tabs" role="tablist">
        {(['now', 'sats', 'events'] as const).map((k) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
            {t(k === 'now' ? 'skyTabNow' : k === 'sats' ? 'skyTabSats' : 'skyTabEvents')}
          </button>
        ))}
      </div>
      {tab === 'sats' && <SkyPasses />}
      {tab === 'events' && <SkyEvents />}
      {tab === 'now' && <>
      <h4>{t('skyNow')}</h4>
      <div className="sky-status">
        <strong>{t(`sky_${phase}` as const)}</strong>
        <span>
          {t('sun')} {sunAlt >= 0 ? '↑' : '↓'} {fmt(Math.abs(sunAlt))}°
        </span>
        <span>
          {moonName(moon.illum, moon.waxing, lang)} · %{fmt(moon.illum * 100)}
        </span>
      </div>

      <LightPollution />

      <h4>{t('skyBodies')}</h4>
      {rows.map((r) => {
        const b = BODY_MAP[r.id]
        const up = r.alt > 0
        return (
          <button
            key={r.id}
            className={up ? '' : 'below'}
            onClick={() => (skyLook.follow = null, skyLook.target = { az: r.az, alt: Math.max(r.alt, 8) })}
            title={up ? '' : t('skyBelow')}
          >
            <i style={{ background: b.color }} />
            {b.name[lang]}
            <small className="d">
              {up ? `${fmt(r.alt)}° · ${compass(r.az, lang)}` : t('skyBelowShort')}
            </small>
          </button>
        )
      })}
      </>}
    </nav>
  )
}

/** Gökyüzünde seçili Messier nesnesinin bilgi paneli */
export function SkyInfo() {
  const t = useT()
  const lang = useStore((s) => s.lang)
  const id = useStore((s) => s.skySelected)
  const select = useStore((s) => s.selectSky)
  const observer = useStore((s) => s.observer)
  const [, setTick] = useState(0)
  useEffect(() => {
    const h = setInterval(() => setTick((x) => x + 1), 1000)
    return () => clearInterval(h)
  }, [])
  const o = id ? MESSIER_MAP[id] : null
  if (!o) return null

  const loc = lang === 'tr' ? 'tr-TR' : 'en-US'
  const fmt = (n: number, d = 0) => n.toLocaleString(loc, { maximumFractionDigits: d })
  const f = horizonFrame(observer.lat, observer.lon, clock.jd)
  const pos = altAz(poleToScene(o.ra, o.dec), f)
  const dist =
    o.distLy >= 1e6
      ? `${fmt(o.distLy / 1e6, 1)} ${lang === 'tr' ? 'milyon ışık yılı' : 'million light-years'}`
      : `${fmt(o.distLy)} ${lang === 'tr' ? 'ışık yılı' : 'light-years'}`
  const size = o.sizeArcmin >= 60 ? `${fmt(o.sizeArcmin / 60, 1)}°` : `${fmt(o.sizeArcmin, 1)}′`
  const mag = o.mag ?? 99
  const how = mag <= 5 ? t('dsoNaked') : mag <= 8.5 ? t('dsoBinoculars') : t('dsoTelescope')
  const con = CONSTELLATIONS[o.con]
  const rows: [string, string][] = [
    [t('dsoType'), KIND_NAME[o.kind][lang]],
    [t('dsoDistance'), dist],
    [t('dsoMag'), o.mag != null ? fmt(o.mag, 1) : '—'],
    [t('dsoSize'), lang === 'tr' ? `${size} (dolunay ≈ 31′)` : `${size} (full Moon ≈ 31′)`],
    [t('dsoConstellation'), con ? con.name[lang] : o.con],
    [t('dsoCatalog'), o.ngc ? `M${o.m} · ${o.ngc}` : `M${o.m}`],
    [t('dsoPosition'), pos.alt > 0 ? `${fmt(pos.alt)}° · ${compass(pos.az, lang)}` : t('skyBelow')],
    [t('dsoHowToSee'), how],
  ]
  return (
    <aside className="panel info" key={o.id}>
      <button className="close" onClick={() => select(null)} aria-label={t('close')}>×</button>
      <header>
        <div className="swatch" style={{ ['--c' as string]: KIND_COLOR[o.kind] }} />
        <div>
          <h2>{o.name[lang] || `Messier ${o.m}`}</h2>
          <div className="type">{o.name[lang] ? `Messier ${o.m} · ` : ''}{KIND_NAME[o.kind][lang]}</div>
        </div>
      </header>
      <WikiPhoto title={`Messier_${o.m}`} alt={o.name[lang] || `Messier ${o.m}`} />
      <p className="desc">{KIND_ABOUT[o.kind][lang]}</p>
      <dl className="stats">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <TravelTimes km={o.distLy * LY_KM} />
      <button
        className="back"
        onClick={() => (skyLook.follow = null, skyLook.target = { az: pos.az, alt: Math.max(pos.alt, 5) })}
      >
        {t('dsoLookAt')}
      </button>
    </aside>
  )
}

/** Işık kirliliği kaydırıcısı ve bu koşulda ufkun üstünde görülebilen yıldız sayısı */
function LightPollution() {
  const lang = useStore((s) => s.lang)
  const tr = lang === 'tr'
  const bortle = useStore((s) => s.bortle)
  const setBortle = useStore((s) => s.setBortle)
  const observer = useStore((s) => s.observer)
  const cat = useCatalog()
  const b = bortleClass(bortle)
  // Ufkun üstündeki yıldızlar: saat ilerledikçe yarım dakikada bir yeniden sayılır
  const [, setTick] = useState(0)
  useEffect(() => {
    const h = setInterval(() => setTick((x) => x + 1), 30000)
    return () => clearInterval(h)
  }, [])
  let count = 0
  if (cat) {
    const up = horizonFrame(observer.lat, observer.lon, clock.jd).up
    for (let i = 1; i < cat.stars.length; i++) {
      if (cat.stars[i].mag > b.nelm) continue
      if (cat.dir[i * 3] * up.x + cat.dir[i * 3 + 1] * up.y + cat.dir[i * 3 + 2] * up.z > 0.035) count++
    }
  }
  // Katalog 6,5 kadirde bitiyor: daha karanlık gökte yıldız sayısı her kadirde ~2,8 kat artar (yaklaşık)
  if (b.nelm > 6.5) count = Math.round((count * Math.pow(10, 0.45 * (b.nelm - 6.5))) / 100) * 100
  const fmt = (n: number, d = 0) => n.toLocaleString(tr ? 'tr-TR' : 'en-US', { maximumFractionDigits: d, minimumFractionDigits: d })
  return (
    <div className="sky-lp">
      <h4>{tr ? 'Işık kirliliği' : 'Light pollution'}</h4>
      <input
        type="range"
        min={1}
        max={9}
        step={1}
        value={bortle}
        onChange={(e) => setBortle(Number(e.target.value))}
        aria-label={tr ? 'Bortle sınıfı' : 'Bortle class'}
        list="bortle-ticks"
      />
      <datalist id="bortle-ticks">
        {BORTLE.map((x) => <option key={x.n} value={x.n} />)}
      </datalist>
      <div className="sky-lp-ends">
        <span>{tr ? 'Karanlık' : 'Dark'}</span>
        <span>{tr ? 'Şehir' : 'City'}</span>
      </div>
      <p>
        <strong>Bortle {b.n} · {b.name[lang]}</strong>
        <br />
        {b.note[lang]}
        <br />
        <em>
          {tr ? `En sönük: ~${fmt(b.nelm, 1)} kadir` : `Faintest: ~${fmt(b.nelm, 1)} mag`}
          {cat && (tr ? ` · şu an ufkun üstünde ~${fmt(count)} yıldız` : ` · ~${fmt(count)} stars above the horizon now`)}
        </em>
      </p>
    </div>
  )
}
