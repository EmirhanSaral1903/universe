import { useEffect, useState } from 'react'
import { Vector3 } from 'three'
import { BODY_MAP } from '../data/bodies'
import {
  GROUP_COLOR, SMALL_BODY_MAP, periodDays, semiMajor, smallBodyElements, smallBodyHelioAU,
} from '../data/smallBodies'
import { useT } from '../i18n'
import { AU_KM, heliocentric, jdToDate } from '../lib/orbit'
import { clock, useStore } from '../store'

const a = new Vector3()
const b = new Vector3()
const earth = new Vector3()

function live(id: string) {
  const jd = clock.jd
  const p = smallBodyHelioAU(id, jd, a)
  heliocentric(BODY_MAP.earth.elements!, jd, earth)
  const q = smallBodyHelioAU(id, jd + 1 / 24, b)
  return { jd, sun: p.length(), fromEarth: p.distanceTo(earth), speed: (q.distanceTo(p) * AU_KM) / 3600 }
}

export function SmallBodyPanel({ id }: { id: string }) {
  const t = useT()
  const lang = useStore((s) => s.lang)
  const select = useStore((s) => s.select)
  const body = SMALL_BODY_MAP[id]
  const el = smallBodyElements(id)
  const [now, setNow] = useState(() => live(id))

  useEffect(() => {
    const tick = () => setNow(live(id))
    tick()
    const h = setInterval(tick, 250)
    return () => clearInterval(h)
  }, [id])

  const loc = lang === 'tr' ? 'tr-TR' : 'en-US'
  const fmt = (n: number, d = 0) => n.toLocaleString(loc, { maximumFractionDigits: d })
  const au = (x: number) => (x >= 100 ? `${fmt(x)} AU` : x >= 10 ? `${fmt(x, 1)} AU` : `${fmt(x, 2)} AU`)
  const km = (x: number) => {
    const v = x * AU_KM
    return v >= 1e9 ? `${fmt(v / 1e9, 2)} ${lang === 'tr' ? 'milyar km' : 'billion km'}` : `${fmt(v / 1e6, 1)} ${t('millionKm')}`
  }
  const date = (jd: number) => jdToDate(jd).toLocaleDateString(loc, { day: 'numeric', month: 'long', year: 'numeric' })

  const P = periodDays(el)
  const rows: [string, string][] = [
    [t('sbSize'), body.size[lang]],
    [t('sbDiscovered'), body.discovered[lang]],
    [t('craftFromSun'), `${au(now.sun)} · ${km(now.sun)}`],
    [t('craftFromEarth'), km(now.fromEarth)],
    [t('craftSpeed'), `${fmt(now.speed, 1)} km/s`],
  ]
  if (P) {
    const yrs = P / 365.25
    rows.push([t('sbPeriod'), yrs >= 2 ? `${fmt(yrs, yrs >= 100 ? 0 : 1)} ${t('years')}` : `${fmt(P)} ${t('days')}`])
    const A = semiMajor(el)
    rows.push([`${t('sbPerihelion')} · ${t('sbAphelion')}`, `${au(el.q)} · ${au(A * (1 + el.e))}`])
    // JPL'in verdiği günberi tarihi; iki cisim modeliyle sonrakini tahmin etmek gezegen çekimi yüzünden
    // aylarca sapabilir (Halley: 2061 yerine 2062), bu yüzden yalnızca kesin tarih gösterilir
    rows.push([el.tp >= now.jd ? t('sbNextPeri') : t('sbLastPeri'), date(el.tp)])
  } else {
    rows.push([t('sbPerihelion'), au(el.q)])
    rows.push([t('sbPeriDate'), date(el.tp)])
  }
  rows.push([t('sbEcc'), `${fmt(el.e, 3)} · ${fmt(el.i, 1)}°${el.i > 90 ? ` (${t('retro')})` : ''}`])

  const color = GROUP_COLOR[body.group]
  return (
    <aside className="panel info" key={id}>
      <button className="close" onClick={() => select(null)} aria-label={t('close')}>×</button>
      <header>
        <div className="swatch" style={{ ['--c' as string]: color }} />
        <div>
          <h2>{body.name[lang]}</h2>
          <div className="type">{body.type[lang]}</div>
        </div>
      </header>
      <p className="desc">{body.description[lang]}</p>
      {!P && <p className="desc muted">{t('sbUnbound')}</p>}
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
          {body.facts[lang].map((f) => <li key={f}>{f}</li>)}
        </ul>
      </section>
      <p className="desc muted">{t('sbFieldNote')}</p>
    </aside>
  )
}
