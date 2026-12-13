import { Vector3 } from 'three'
import type { Lang } from '../data/bodies'
import { GALAXY_MAP, GC_POS, GLY, objectPosition } from '../data/galaxy'
import { useT } from '../i18n'
import { useStore } from '../store'
import { LY_KM, TravelTimes } from './Travel'

function useFmt(lang: Lang) {
  const loc = lang === 'tr' ? 'tr-TR' : 'en-US'
  return (n: number, digits = 0) => n.toLocaleString(loc, { maximumFractionDigits: digits, minimumFractionDigits: 0 })
}

const GROUPS: { key: 'groupGalaxy' | 'groupNebulae' | 'groupSatellites' | 'groupLocal'; ids: string[] }[] = [
  { key: 'groupGalaxy', ids: ['milkyway', 'sun', 'sgra'] },
  { key: 'groupNebulae', ids: ['orion', 'pleiades', 'lagoon', 'eagle', 'crab', 'cygx1', 'carina', 'omegacen', 'm13'] },
  { key: 'groupSatellites', ids: ['sgrdsph', 'lmc', 'smc', 'sculptor', 'fornax', 'leo1'] },
  { key: 'groupLocal', ids: ['localgroup', 'andromeda', 'm32', 'm110', 'm33', 'ngc6822', 'ic1613', 'wlm'] },
]

export function GalaxyList() {
  const t = useT()
  const lang = useStore((s) => s.lang)
  const selected = useStore((s) => s.selectedGalaxy)
  const select = useStore((s) => s.selectGalaxy)
  const fmt = useFmt(lang)
  return (
    <nav className="panel bodies" aria-label={t('modeGalaxy')}>
      {GROUPS.map((g) => (
        <div key={g.key} className="group">
          <h4>{t(g.key)}</h4>
          {g.ids.map((id) => {
            const o = GALAXY_MAP[id]
            const d = !o.distLy
              ? ''
              : o.distLy >= 1e6
                ? `${fmt(o.distLy / 1e6, 2)} ${lang === 'tr' ? 'mn' : 'M'} ${t('ly')}`
                : o.distLy >= 1e4
                  ? `${fmt(o.distLy / 1000)}${lang === 'tr' ? ' bin' : 'k'} ${t('ly')}`
                  : `${fmt(o.distLy)} ${t('ly')}`
            return (
              <button key={id} className={selected === id ? 'on' : ''} onClick={() => select(id)}>
                <i style={{ background: o.color }} />
                {o.name[lang]}
                <small className="d">{d}</small>
              </button>
            )
          })}
        </div>
      ))}
    </nav>
  )
}

const pos = new Vector3()

export function GalaxyPanel() {
  const t = useT()
  const lang = useStore((s) => s.lang)
  const id = useStore((s) => s.selectedGalaxy)
  const select = useStore((s) => s.selectGalaxy)
  const setMode = useStore((s) => s.setMode)
  const fmt = useFmt(lang)
  if (!id) return null
  const o = GALAXY_MAP[id]

  const rows: [string, string][] = []
  if (o.distLy) rows.push([t('distance'), `${fmt(o.distLy)} ${t('lyLong')}`])
  if (o.l != null && o.id !== 'sun' && o.id !== 'sgra') {
    const fromCenter = objectPosition(o, pos).distanceTo(GC_POS) / GLY
    rows.push([t('fromCenter'), `${fmt(Math.round(fromCenter / 100) * 100)} ${t('lyLong')}`])
  }
  if (o.l != null && o.id !== 'sun') rows.push([t('galCoords'), `l ${fmt(o.l, 2)}° · b ${fmt(o.b!, 2)}°`])
  for (const [k, v] of o.stats) rows.push([k[lang], v[lang]])

  return (
    <aside className="panel info" key={id}>
      <button className="close" onClick={() => select(null)} aria-label={t('close')}>×</button>
      <header>
        <div className="swatch" style={{ ['--c' as string]: o.color }} />
        <div>
          <h2>{o.name[lang]}</h2>
          <div className="type">{o.type[lang]}</div>
        </div>
      </header>
      <p className="desc">{o.description[lang]}</p>
      <dl className="stats">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {o.distLy ? <TravelTimes km={o.distLy * LY_KM} /> : null}
      {(o.id === 'localgroup' || o.id === 'milkyway') && (
        <div className="jump">
          <button className="back" onClick={() => setMode('cosmos')}>{t('openCosmos')} →</button>
        </div>
      )}
      {o.id === 'sun' && (
        <div className="jump">
          <button className="back" onClick={() => setMode('stars')}>{t('openStars')} →</button>
          <button className="back" onClick={() => setMode('solar')}>{t('openSolar')} →</button>
        </div>
      )}
      <section>
        <h3>{t('facts')}</h3>
        <ul className="facts">
          {o.facts[lang].map((f) => <li key={f}>{f}</li>)}
        </ul>
      </section>
    </aside>
  )
}
