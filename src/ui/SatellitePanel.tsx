import { useEffect, useState } from 'react'
import { Vector3 } from 'three'
import {
  EARTH_RADIUS_KM, FEATURED_MAP, SAT_VALID_DAYS, loadSatellites, orbitClass, satellitePositionKm,
  type SatCatalog,
} from '../data/satellites'
import { useT } from '../i18n'
import { jdToDate } from '../lib/orbit'
import { clock, useStore } from '../store'

const MU = 398600.4418
const p = new Vector3()

export function SatellitePanel({ id }: { id: string }) {
  const t = useT()
  const lang = useStore((s) => s.lang)
  const select = useStore((s) => s.select)
  const f = FEATURED_MAP[id]
  const [cat, setCat] = useState<SatCatalog | null>(null)
  const [jd, setJd] = useState(clock.jd)

  useEffect(() => {
    let alive = true
    loadSatellites().then((c) => alive && setCat(c))
    const h = setInterval(() => setJd(clock.jd), 250)
    return () => {
      alive = false
      clearInterval(h)
    }
  }, [])

  const loc = lang === 'tr' ? 'tr-TR' : 'en-US'
  const fmt = (n: number, d = 0) => n.toLocaleString(loc, { maximumFractionDigits: d })
  const el = cat?.byNorad.get(f.norad)
  const valid = el && Math.abs(jd - el.epoch) <= SAT_VALID_DAYS

  const rows: [string, string][] = [
    [t('satOperator'), f.operator],
    [t('craftLaunch'), f.launch],
  ]
  if (el) {
    const cls = orbitClass(el)
    rows.push([t('satOrbit'), t(cls === 'leo' ? 'satLeo' : cls === 'meo' ? 'satMeo' : cls === 'geo' ? 'satGeo' : 'satHeo')])
    if (valid) {
      const r = satellitePositionKm(el, jd, p).length()
      rows.push([t('satAltitude'), `${fmt(r - EARTH_RADIUS_KM)} km`])
      rows.push([t('satSpeed'), `${fmt(Math.sqrt(MU * (2 / r - 1 / el.a)), 2)} km/s`])
    }
    const perigee = el.a * (1 - el.e) - EARTH_RADIUS_KM
    const apogee = el.a * (1 + el.e) - EARTH_RADIUS_KM
    if (Math.abs(apogee - perigee) > 50) rows.push([t('satPerigeeApogee'), `${fmt(perigee)} · ${fmt(apogee)} km`])
    const minutes = (2 * Math.PI) / el.Mdot * 1440
    rows.push([t('satPeriod'), minutes > 180 ? `${fmt(minutes / 60, 1)} ${t('hours')}` : `${fmt(minutes)} ${t('minutes')}`])
    rows.push([t('sbEcc'), `${fmt(el.e, 4)} · ${fmt((el.i * 180) / Math.PI, 1)}°`])
    const date = jdToDate(el.epoch).toLocaleDateString(loc, { day: 'numeric', month: 'long', year: 'numeric' })
    rows.push([t('satData'), `${cat!.live ? t('satLive') : t('satSnapshot')} · ${date}`])
  }

  return (
    <aside className="panel info" key={id}>
      <button className="close" onClick={() => select(null)} aria-label={t('close')}>×</button>
      <header>
        <div className="swatch" style={{ ['--c' as string]: f.color }} />
        <div>
          <h2>{f.name[lang]}</h2>
          <div className="type">{f.type[lang]}</div>
        </div>
      </header>
      <p className="desc">{f.description[lang]}</p>
      {el && !valid && <p className="desc muted">{t('satOutOfRange')}</p>}
      <dl className="stats">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <section>
        <h3>{t('facts')}</h3>
        <ul className="facts">
          {f.facts[lang].map((x) => <li key={x}>{x}</li>)}
        </ul>
      </section>
      {cat && (
        <p className="desc muted">
          {t('satNote').replace('{n}', fmt(cat.sats.length))}
        </p>
      )}
    </aside>
  )
}
