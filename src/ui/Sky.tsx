import { useEffect, useState } from 'react'
import { BODY_MAP } from '../data/bodies'
import { PLACES, PLACE_MAP } from '../data/places'
import { useT } from '../i18n'
import { CONSTELLATIONS } from '../data/constellations'
import { KIND_ABOUT, KIND_COLOR, KIND_NAME, MESSIER_MAP } from '../data/messier'
import { poleToScene } from '../lib/orbit'
import { altAz, compass, moonPhase, observerAU, SOLAR_DAY_H, worldDirection, worldFrame, worldSkyBodies } from '../lib/sky'
import { WORLD_MAP, WORLDS } from '../data/worlds'
import { Vector3 } from 'three'
import { clock, siteFrame, skyLook, skySite, useStore } from '../store'
import { useShallow } from 'zustand/react/shallow'
import { SkyTonight } from './SkyTonight'
import { SkyPasses } from './SkyPasses'
import { SkyEvents } from './SkyEvents'
import { SkyGamePanel } from './SkyGame'
import { SeenButton, SkyLogPanel } from './SkyLog'
import { LY_KM, TravelTimes } from './Travel'
import { WikiPhoto } from './wiki'
import { BORTLE, bortleClass } from '../lib/bortle'
import { useCatalog } from '../data/stars'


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
  const [tabSel, setTab] = useState<'tonight' | 'now' | 'sats' | 'events' | 'game' | 'log'>('tonight')
  const site = useStore(useShallow((s) => skySite(s)))
  const setSkyWorld = useStore((s) => s.setSkyWorld)
  const worldPlace = useStore((s) => s.worldPlace)
  const onEarth = site.world === 'earth'
  const tourPlace = useStore((s) => s.tourPlace)
  // Başka dünyada uydu geçişleri ve takvim (Dünya'dan görülen olaylar) yok
  const tab = onEarth || tabSel === 'game' || tabSel === 'log' || tabSel === 'now' ? tabSel : 'now'

  useEffect(() => {
    const h = setInterval(() => setTick((x) => x + 1), 1000)
    return () => clearInterval(h)
  }, [])

  const f = worldFrame(site.world, site.lat, site.lon, clock.jd)
  const obs = observerAU(site.world, f, clock.jd)
  const v = new Vector3()
  const rows = worldSkyBodies(site.world).map((id) => {
    worldDirection(id, clock.jd, obs, v)
    return { id, ...altAz(v, f) }
  })
  const sunAlt = rows[0].alt
  // Havasız Ay'da alacakaranlık yok: Güneş batınca hemen gece
  const phase = site.world === 'moon' ? (sunAlt > -0.27 ? 'day' : 'night') : dayPhase(sunAlt)
  const moon = moonPhase(clock.jd)
  const fmt = (n: number) => n.toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-US', { maximumFractionDigits: 0 })
  const lon = ((site.lon + 540) % 360) - 180
  const latLon = `${Math.abs(site.lat).toFixed(2)}° ${site.lat >= 0 ? (lang === 'tr' ? 'K' : 'N') : lang === 'tr' ? 'G' : 'S'}, ${Math.abs(lon).toFixed(2)}° ${lon >= 0 ? (lang === 'tr' ? 'D' : 'E') : lang === 'tr' ? 'B' : 'W'}`
  const world = WORLD_MAP[site.world]
  const dayH = SOLAR_DAY_H[site.world]
  const dayLen = dayH < 48
    ? `${Math.floor(dayH)} ${lang === 'tr' ? 'sa' : 'h'} ${Math.round((dayH % 1) * 60)} ${lang === 'tr' ? 'dk' : 'min'}`
    : `${fmt(dayH / 24)} ${lang === 'tr' ? 'Dünya günü' : 'Earth days'}`
  // Ay'dan Dünya'nın evresi, Ay'ın Dünya'dan evresinin tersidir
  const earthLit = 1 - moon.illum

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
      <div className="sky-worlds" role="radiogroup" aria-label={lang === 'tr' ? 'Dünya' : 'World'}>
        {WORLDS.map((w) => (
          <button key={w.id} role="radio" aria-checked={site.world === w.id} className={site.world === w.id ? 'on' : ''} onClick={() => setSkyWorld(w.id)}>
            <span aria-hidden>{w.icon}</span> {w.name[lang]}
          </button>
        ))}
      </div>
      <h4>{t('skyPlace')}</h4>
      {!onEarth && (
        <div className="sky-place">
          <select
            value={world.places.some((p) => p.id === worldPlace[site.world]) ? worldPlace[site.world] : world.places[0].id}
            onChange={(e) => setSkyWorld(site.world, e.target.value)}
            aria-label={t('skyPlace')}
          >
            {world.places.map((p) => <option key={p.id} value={p.id}>{p.name[lang]}</option>)}
          </select>
        </div>
      )}
      {onEarth && <div className="sky-place">
        <select
          value={observer.place in PLACE_MAP ? observer.place : 'here'}
          onChange={(e) => {
            const p = PLACE_MAP[e.target.value]
            if (p) setObserver({ place: p.id, lat: p.lat, lon: p.lon })
          }}
          aria-label={t('skyPlace')}
        >
          {!(observer.place in PLACE_MAP) && <option value="here">{observer.place === 'tour' && tourPlace ? tourPlace[lang] : t(observer.place === 'shared' ? 'skyShared' : 'skyHere')}</option>}
          {PLACES.map((p) => (
            <option key={p.id} value={p.id}>{p.name[lang]}</option>
          ))}
        </select>
        {'geolocation' in navigator && (
          <button onClick={locate} title={t('skyLocate')}>⌖</button>
        )}
      </div>}
      <small className="sky-coords">{latLon}</small>
      {geoError && <small className="sky-coords err">{t('skyGeoError')}</small>}

      {!onEarth && <p className="sky-world-note">{world.note[lang]}</p>}
      <div className="sky-tabs" role="tablist">
        {(onEarth ? (['tonight', 'now', 'sats', 'events', 'game', 'log'] as const) : (['now', 'game', 'log'] as const)).map((k) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
            {k === 'tonight' ? (lang === 'tr' ? 'Bu gece' : 'Tonight') : k === 'game' ? (lang === 'tr' ? 'Bul' : 'Find') : k === 'log' ? (lang === 'tr' ? 'Günlük' : 'Log') : t(k === 'now' ? 'skyTabNow' : k === 'sats' ? 'skyTabSats' : 'skyTabEvents')}
          </button>
        ))}
      </div>
      {tab === 'tonight' && <SkyTonight />}
      {tab === 'sats' && <SkyPasses />}
      {tab === 'events' && <SkyEvents />}
      {tab === 'game' && <SkyGamePanel />}
      {tab === 'log' && <SkyLogPanel />}
      {tab === 'now' && <>
      <h4>{t('skyNow')}</h4>
      <div className="sky-status">
        <strong>{t(`sky_${phase}` as const)}</strong>
        <span>
          {t('sun')} {sunAlt >= 0 ? '↑' : '↓'} {fmt(Math.abs(sunAlt))}°
        </span>
        {site.world === 'earth' && (
          <span>
            {moonName(moon.illum, moon.waxing, lang)} · %{fmt(moon.illum * 100)}
          </span>
        )}
        {site.world === 'moon' && (
          <span>
            {lang === 'tr' ? 'Dünya' : 'Earth'} · %{fmt(earthLit * 100)} {lang === 'tr' ? 'aydınlık' : 'lit'}
          </span>
        )}
        {!onEarth && (
          <span>
            {lang === 'tr' ? 'Bir gün' : 'One day'}: {dayLen}
          </span>
        )}
      </div>

      {onEarth && <LightPollution />}
      <StarDrift />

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
  const f = siteFrame(clock.jd)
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
      <SeenButton obsKey={'dso:' + o.id} name={o.name[lang] ? { tr: `M${o.m} · ${o.name.tr}`, en: `M${o.m} · ${o.name.en}` } : { tr: `M${o.m}`, en: `M${o.m}` }} />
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
    const up = siteFrame(clock.jd).up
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

/** Yıldızların öz hareketi: göğü yüz binlerce yıl ileri ya da geri sarar; takımyıldızların biçimi değişir */
function StarDrift() {
  const lang = useStore((s) => s.lang)
  const tr = lang === 'tr'
  const years = useStore((s) => s.starYears)
  const setYears = useStore((s) => s.setStarYears)
  const lines = useStore((s) => s.showConstellations)
  const toggleLines = useStore((s) => s.toggleConstellations)
  const year = new Date().getUTCFullYear() + years
  // 4 basamaklı yıllar gruplanmaz (2026, 2.026 değil)
  const fmt = (n: number) => Math.abs(n).toLocaleString(tr ? 'tr-TR' : 'en-US', { useGrouping: Math.abs(n) >= 10000 })
  const label = year >= 0 ? (tr ? `${fmt(year)} yılı` : `Year ${fmt(year)}`) : tr ? `MÖ ${fmt(year - 1)}` : `${fmt(year - 1)} BC`
  // Büyük Kepçe (Büyük Ayı) en tanınır örnek: Dubhe ve Alkaid ters yönlerde kayar
  const lookAtDipper = () => {
    const p = altAz(poleToScene(185, 56), siteFrame(clock.jd))
    skyLook.follow = null
    skyLook.target = { az: p.az, alt: Math.max(p.alt, 10) }
    skyLook.fov = 60
    if (!lines) toggleLines()
  }
  return (
    <div className="sky-lp sky-drift">
      <h4>{tr ? 'Yıldızların öz hareketi' : 'Proper motion of stars'}</h4>
      <input
        type="range"
        min={-100000}
        max={100000}
        step={1000}
        value={years}
        onChange={(e) => setYears(Number(e.target.value))}
        aria-label={tr ? 'Yıl kayması' : 'Year offset'}
        aria-valuetext={label}
      />
      <div className="sky-lp-ends">
        <span>−100 000</span>
        <button onClick={() => setYears(0)} disabled={!years}>{tr ? 'Bugün' : 'Today'}</button>
        <span>+100 000</span>
      </div>
      <p>
        <strong>{label}</strong>
        {years !== 0 && <> · {years > 0 ? '+' : '−'}{fmt(years)} {tr ? 'yıl' : 'yr'}</>}
        <br />
        {tr
          ? 'Yıldızlar uzayda farklı hızlarla ilerler; binlerce yılda takımyıldızların biçimi bozulur. Yakın yıldızlar parlaklaşıp sönükleşir. (Yalnızca yıldızlar kayar; gezegenler ve saat değişmez, Yer ekseninin salınımı hesaba katılmaz.)'
          : 'Stars move through space at different speeds; over millennia the constellations lose their shapes and nearby stars brighten or fade. (Only stars move; planets and the clock stay, and the wobble of Earth’s axis is ignored.)'}
      </p>
      <button className="sky-drift-look" onClick={lookAtDipper}>
        {tr ? '✦ Büyük Kepçe’ye bak' : '✦ Look at the Big Dipper'}
      </button>
    </div>
  )
}
