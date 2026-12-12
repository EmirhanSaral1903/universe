import { useEffect, useState } from 'react'
import { BODIES, BODY_MAP } from '../data/bodies'
import { PLACES, PLACE_MAP } from '../data/places'
import { useT } from '../i18n'
import { bodyAltAz, compass, horizonFrame, moonPhase } from '../lib/sky'
import { clock, skyLook, useStore } from '../store'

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
          {observer.place === 'here' && <option value="here">{t('skyHere')}</option>}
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

      <h4>{t('skyBodies')}</h4>
      {rows.map((r) => {
        const b = BODY_MAP[r.id]
        const up = r.alt > 0
        return (
          <button
            key={r.id}
            className={up ? '' : 'below'}
            onClick={() => (skyLook.target = { az: r.az, alt: Math.max(r.alt, 8) })}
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
    </nav>
  )
}
