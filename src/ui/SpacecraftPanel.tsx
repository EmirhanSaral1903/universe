import { useEffect, useState } from 'react'
import { Vector3 } from 'three'
import { BODY_MAP, type Lang } from '../data/bodies'
import { SPACECRAFT_MAP, launchJD, spacecraftEnd, spacecraftHelioAU, type Milestone } from '../data/spacecraft'
import { useT } from '../i18n'
import { AU_KM, dateToJD, heliocentric, jdToDate } from '../lib/orbit'
import { clock, useStore } from '../store'

function useFmt(lang: Lang) {
  const loc = lang === 'tr' ? 'tr-TR' : 'en-US'
  return (n: number, digits = 0) => n.toLocaleString(loc, { maximumFractionDigits: digits, minimumFractionDigits: 0 })
}

const a = new Vector3()
const b = new Vector3()
const earth = new Vector3()

/** Simülasyon tarihindeki uzaklıklar ve hız */
function live(id: string) {
  const jd = clock.jd
  const p = spacecraftHelioAU(id, jd, a)
  if (!p) return null
  heliocentric(BODY_MAP.earth.elements!, jd, earth)
  const sun = p.length()
  const fromEarth = p.distanceTo(earth)
  // Güneş'e göre hız: bir günlük farktan
  const q = spacecraftHelioAU(id, jd + 1, b)
  const speed = q ? (q.distanceTo(p) * AU_KM) / 86400 : null
  return { sun, fromEarth, speed }
}

export function SpacecraftPanel({ id }: { id: string }) {
  const t = useT()
  const lang = useStore((s) => s.lang)
  const select = useStore((s) => s.select)
  const fmt = useFmt(lang)
  const c = SPACECRAFT_MAP[id]
  const [now, setNow] = useState(() => live(id))
  const [jd, setJd] = useState(clock.jd)

  useEffect(() => {
    const tick = () => {
      setNow(live(id))
      setJd(clock.jd)
    }
    tick()
    const h = setInterval(tick, 250)
    return () => clearInterval(h)
  }, [id])

  const loc = lang === 'tr' ? 'tr-TR' : 'en-US'
  const launch = new Date(c.launch + 'T12:00:00Z').toLocaleDateString(loc, { day: 'numeric', month: 'long', year: 'numeric' })
  const rows: [string, string][] = [
    [t('craftLaunch'), `${launch} · ${c.agency}`],
  ]
  const days = jd - launchJD(c)
  if (days > 0) {
    const yrs = days / 365.25
    rows.push([t('craftMissionTime'), yrs >= 1 ? `${fmt(yrs, 1)} ${t('years')}` : `${fmt(days)} ${t('days')}`])
  }
  if (now) {
    const au = (x: number) => (x >= 10 ? `${fmt(x, 1)} AU` : `${fmt(x, 3)} AU`)
    const km = (x: number) => {
      const v = x * AU_KM
      return v >= 1e9 ? `${fmt(v / 1e9, 2)} ${lang === 'tr' ? 'milyar km' : 'billion km'}` : `${fmt(v / 1e6, 1)} ${lang === 'tr' ? 'milyon km' : 'million km'}`
    }
    rows.push([t('craftFromSun'), `${au(now.sun)} · ${km(now.sun)}`])
    rows.push([t('craftFromEarth'), km(now.fromEarth)])
    const lightMin = (now.fromEarth * AU_KM) / 299_792.458 / 60
    rows.push([
      t('craftSignal'),
      lightMin >= 60
        ? `${fmt(lightMin / 60, 1)} ${t('hours')}`
        : lightMin >= 1
          ? `${fmt(lightMin, 1)} ${t('minutes')}`
          : `${fmt(lightMin * 60, 1)} ${lang === 'tr' ? 'sn' : 's'}`,
    ])
    if (now.speed != null) rows.push([t('craftSpeed'), `${fmt(now.speed, 1)} km/s`])
  }
  rows.push([t('craftStatus'), c.status[lang]])

  return (
    <aside className="panel info" key={id}>
      <button className="close" onClick={() => select(null)} aria-label={t('close')}>×</button>
      <header>
        <div className="swatch" style={{ ['--c' as string]: c.color }} />
        <div>
          <h2>{c.name[lang]}</h2>
          <div className="type">{c.type[lang]}</div>
        </div>
      </header>
      <p className="desc">{c.description[lang]}</p>
      {!now && jd < launchJD(c) && (
        <p className="desc muted">
          {t('craftNotLaunched')} ({jdToDate(launchJD(c)).getUTCFullYear()})
        </p>
      )}
      {!now && jd >= launchJD(c) && (
        <p className="desc muted">
          {lang === 'tr'
            ? `Yayımlanmış yörünge tahmini ${jdToDate(spacecraftEnd(id)?.jd ?? jd).toLocaleDateString(loc, { month: 'long', year: 'numeric' })} tarihinde bitiyor.`
            : `The published trajectory ends in ${jdToDate(spacecraftEnd(id)?.jd ?? jd).toLocaleDateString(loc, { month: 'long', year: 'numeric' })}.`}
        </p>
      )}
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
          {c.facts[lang].map((f) => <li key={f}>{f}</li>)}
        </ul>
      </section>
      {c.milestones && <Timeline items={c.milestones} launch={c.launch} jd={jd} />}
    </aside>
  )
}

const msJD = (d: string) => dateToJD(new Date((d.length === 4 ? d + '-07-01' : d.length === 7 ? d + '-15' : d) + 'T12:00:00Z'))

/** Görev çizelgesi: geçmiş olaylar soluk, simülasyon tarihi araya işaretlenir; tıklayınca saat o güne gider */
function Timeline({ items, launch, jd }: { items: Milestone[]; launch: string; jd: number }) {
  const lang = useStore((s) => s.lang)
  const tr = lang === 'tr'
  const loc = tr ? 'tr-TR' : 'en-US'
  const all: Milestone[] = [{ date: launch, text: { tr: 'Fırlatma', en: 'Launch' } }, ...items]
  const fmt = (d: string) =>
    d.length === 4
      ? d
      : new Date(d + (d.length === 7 ? '-15' : '') + 'T12:00:00Z').toLocaleDateString(loc, d.length === 7 ? { month: 'long', year: 'numeric' } : { day: 'numeric', month: 'short', year: 'numeric' })
  const go = (d: string) => {
    clock.jd = msJD(d)
    const st = useStore.getState()
    if (st.paused) st.togglePause()
  }
  let marked = false
  return (
    <section>
      <h3>{tr ? 'Görev çizelgesi' : 'Mission timeline'}</h3>
      <ol className="timeline">
        {all.map((m) => {
          const past = msJD(m.date) <= jd
          const mark = !past && !marked
          if (mark) marked = true
          return (
            <li key={m.date + m.text.en} className={(past ? 'past' : 'future') + (mark ? ' now' : '')}>
              <button onClick={() => go(m.date)} title={tr ? 'Saati bu güne götür' : 'Jump to this date'}>
                <time>{fmt(m.date)}</time>
                <span>{m.text[lang]}</span>
              </button>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
