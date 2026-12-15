import { useEffect, useState } from 'react'
import { Vector3 } from 'three'
import { BODIES, BODY_MAP, type Body, type Lang } from '../data/bodies'
import { useT } from '../i18n'
import { AU_KM, heliocentric } from '../lib/orbit'
import { moonPositionKm } from '../lib/moonPosition'
import { clock, useStore } from '../store'
import { isSpacecraft } from '../data/spacecraft'
import { SpacecraftPanel } from './SpacecraftPanel'
import { isSmallBody } from '../data/smallBodies'
import { SmallBodyPanel } from './SmallBodyPanel'
import { isSatellite } from '../data/satellites'
import { SatellitePanel } from './SatellitePanel'
import { TravelTimes } from './Travel'
import { SURFACE_FEATURES } from '../scene/MoonFeatures'
import { RoverSection } from './Rovers'

const SUP: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' }

function useFmt(lang: Lang) {
  const loc = lang === 'tr' ? 'tr-TR' : 'en-US'
  return (n: number, digits = 0) => n.toLocaleString(loc, { maximumFractionDigits: digits, minimumFractionDigits: 0 })
}

function sci(n: number, fmt: (n: number, d?: number) => string) {
  const e = Math.floor(Math.log10(n))
  const m = n / Math.pow(10, e)
  return `${fmt(m, 2)} × 10${String(e).split('').map((c) => SUP[c]).join('')}`
}

const earthPos = new Vector3()
const bodyPos = new Vector3()
const moonPos = new Vector3()

/** Simülasyon tarihindeki anlık uzaklıklar (km) */
function liveDistances(body: Body) {
  const earth = BODY_MAP.earth.elements!
  heliocentric(earth, clock.jd, earthPos)
  if (body.id === 'sun') return { sun: null, earth: earthPos.length() * AU_KM, planet: null }
  // Uydular için ebeveyn gezegenin konumu kullanılır (uydu–gezegen mesafesi bu ölçekte ihmal edilebilir)
  const host = body.parent ? BODY_MAP[body.parent] : body
  if (!host.elements) return null
  heliocentric(host.elements, clock.jd, bodyPos)
  return {
    sun: bodyPos.length() * AU_KM,
    earth: host.id === 'earth' ? null : bodyPos.distanceTo(earthPos) * AU_KM,
    planet: body.parent ? moonPositionKm(body.id, clock.jd, moonPos).length() : null,
  }
}

export function InfoPanel() {
  const selected = useStore((s) => s.selected)
  if (isSmallBody(selected)) return <SmallBodyPanel id={selected} />
  if (isSatellite(selected)) return <SatellitePanel id={selected} />
  return isSpacecraft(selected) ? <SpacecraftPanel id={selected} /> : <BodyPanel />
}

function BodyPanel() {
  const selected = useStore((s) => s.selected)
  const lang = useStore((s) => s.lang)
  const select = useStore((s) => s.select)
  const t = useT()
  const fmt = useFmt(lang)
  const [live, setLive] = useState<ReturnType<typeof liveDistances>>(null)

  const body = selected ? (BODY_MAP[selected] ?? null) : null

  useEffect(() => {
    if (!body) return
    const tick = () => setLive(liveDistances(body))
    tick()
    const id = setInterval(tick, 200)
    return () => clearInterval(id)
  }, [body])

  if (!body) return null
  const s = body.stats
  const moons = BODIES.filter((b) => b.parent === body.id)

  const period = (d: number) =>
    d > 730 ? `${fmt(d)} ${t('days')} (${fmt(d / 365.25, 2)} ${t('years')})` : `${fmt(d, 1)} ${t('days')}`
  const rotation = (h: number) => {
    const a = Math.abs(h)
    const txt = a > 72 ? `${fmt(a / 24, 1)} ${t('days')}` : `${fmt(a, 1)} ${t('hours')}`
    return h < 0 ? `${txt} (${t('retro')})` : txt
  }

  const rows: [string, string][] = [
    [t('diameter'), `${fmt(body.radiusKm * 2)} km`],
    [t('mass'), `${sci(s.massKg, fmt)} kg`],
    [t('gravity'), `${fmt(s.gravity, 1)} m/s²`],
  ]
  if (body.kind === 'planet') rows.push([t('distanceSun'), `${fmt(s.distanceKm / 1e6, 1)} ${t('millionKm')}`])
  if (body.kind === 'moon') rows.push([t('distancePlanet'), `${fmt(s.distanceKm)} km`])
  if (s.orbitalPeriodDays) {
    const retro = body.moonOrbit?.retrograde ? ` (${t('retro')})` : ''
    rows.push([t('orbitalPeriod'), period(s.orbitalPeriodDays) + retro])
  }
  rows.push([t('rotation'), rotation(body.rotationHours)])
  rows.push([body.kind === 'star' ? t('surfaceTemp') : t('temp'), `${fmt(s.meanTempC)} °C`])
  if (s.moons !== undefined) rows.push([t('moons'), fmt(s.moons)])
  rows.push([t('tilt'), `${fmt(body.tiltDeg, 2)}°`])

  const lightMinutes = live?.earth ? live.earth / 299792.458 / 60 : null

  return (
    <aside className="panel info" key={body.id}>
      <button className="close" onClick={() => select(null)} aria-label={t('close')}>×</button>
      <header>
        <div className="swatch" style={{ ['--c' as string]: body.color }} />
        <div>
          <h2>{body.name[lang]}</h2>
          <div className="type">{body.type[lang]}</div>
        </div>
      </header>
      <p className="desc">{body.description[lang]}</p>

      <dl className="stats">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>

      {live && (
        <section className="live">
          <h3>{t('now')}</h3>
          <dl className="stats">
            {live.planet != null && (
              <div>
                <dt>{t('nowPlanet')}</dt>
                <dd>{fmt(live.planet)} km</dd>
              </div>
            )}
            {live.sun != null && (
              <div>
                <dt>{t('nowSun')}</dt>
                <dd>{fmt(live.sun / 1e6, 1)} {t('millionKm')} · {fmt(live.sun / AU_KM, 3)} AU</dd>
              </div>
            )}
            {live.earth != null && (
              <div>
                <dt>{t('nowEarth')}</dt>
                <dd>{fmt(live.earth / 1e6, 1)} {t('millionKm')} · {fmt(live.earth / AU_KM, 3)} AU</dd>
              </div>
            )}
            {lightMinutes != null && (
              <div>
                <dt>{t('lightTime')}</dt>
                <dd>{fmt(lightMinutes, 1)} {t('minutes')}</dd>
              </div>
            )}
          </dl>
        </section>
      )}
      {live?.earth != null && <TravelTimes km={live.earth} />}

      {moons.length > 0 && (
        <section>
          <h3>{t('majorMoons')}</h3>
          <div className="chips">
            {moons.map((m) => (
              <button key={m.id} onClick={() => select(m.id)} style={{ ['--c' as string]: m.color }}>
                <i />{m.name[lang]}
              </button>
            ))}
          </div>
        </section>
      )}

      {body.parent && (
        <button className="back" onClick={() => select(body.parent!)}>
          ← {BODY_MAP[body.parent].name[lang]}
        </button>
      )}

      <section>
        <h3>{t('facts')}</h3>
        <ul className="facts">
          {body.facts[lang].map((f) => <li key={f}>{f}</li>)}
        </ul>
      </section>
      {SURFACE_FEATURES[body.id] && (
        <section>
          <h3>{lang === 'tr' ? 'Yüzeye inenler' : 'Landings'}</h3>
          <ul className="facts landings">
            {SURFACE_FEATURES[body.id].filter((f) => f.kind === 'landing').map((f) => (
              <li key={f.id}>
                <b>{f.name[lang]}</b> — {f.note[lang]}
              </li>
            ))}
          </ul>
          <p className="moon-hint">
            {lang === 'tr'
              ? `Etiketler yüzeyde gerçek koordinatlarında; ${body.id === 'moon' ? 'Ay’ı' : 'Mars’ı'} döndürüp yaklaşınca kraterler de görünür.`
              : `Labels sit at their real coordinates; rotate and zoom in on ${body.id === 'moon' ? 'the Moon' : 'Mars'} to see craters too.`}
          </p>
        </section>
      )}
      {body.id === 'mars' && <RoverSection />}
    </aside>
  )
}
