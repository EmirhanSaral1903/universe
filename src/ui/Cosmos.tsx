import type { Lang } from '../data/bodies'
import { COSMOS_GROUPS, COSMOS_MAP } from '../data/cosmos'
import { useT } from '../i18n'
import { useStore } from '../store'

function useFmt(lang: Lang) {
  const loc = lang === 'tr' ? 'tr-TR' : 'en-US'
  return (n: number, digits = 0) => n.toLocaleString(loc, { maximumFractionDigits: digits, minimumFractionDigits: 0 })
}

/** Milyon ışık yılı → okunaklı metin */
export function formatMly(mly: number, lang: Lang) {
  const fmt = fmtNum(lang)
  if (mly >= 1000) return lang === 'tr' ? `${fmt(mly / 1000, 1)} milyar ış. yılı` : `${fmt(mly / 1000, 1)} billion ly`
  return lang === 'tr' ? `${fmt(mly, mly < 10 ? 1 : 0)} milyon ış. yılı` : `${fmt(mly, mly < 10 ? 1 : 0)} million ly`
}
const fmtNum = (lang: Lang) => (n: number, d = 0) =>
  n.toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-US', { maximumFractionDigits: d, minimumFractionDigits: 0 })

export function CosmosList() {
  const t = useT()
  const lang = useStore((s) => s.lang)
  const selected = useStore((s) => s.selectedCosmos)
  const select = useStore((s) => s.selectCosmos)
  return (
    <nav className="panel bodies" aria-label={t('modeCosmos')}>
      {COSMOS_GROUPS.map((g) => (
        <div key={g.key} className="group">
          <h4>{t(g.key)}</h4>
          {g.ids.map((id) => {
            const o = COSMOS_MAP[id]
            const d = o.kind === 'edge' ? formatMly(o.radius!, lang) : o.dist ? formatMly(o.dist, lang) : ''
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

export function CosmosPanel() {
  const t = useT()
  const lang = useStore((s) => s.lang)
  const id = useStore((s) => s.selectedCosmos)
  const select = useStore((s) => s.selectCosmos)
  const setMode = useStore((s) => s.setMode)
  const selectGalaxy = useStore((s) => s.selectGalaxy)
  const fmt = useFmt(lang)
  if (!id) return null
  const o = COSMOS_MAP[id]

  const rows: [string, string][] = []
  if (o.dist > 0) {
    rows.push([t('distance'), formatMly(o.dist, lang)])
    // Bu ölçekte ışığın yolculuk süresi uzaklığa yakındır (genişlemenin etkisi ~1 milyar yılın altında küçük)
    const yrs = o.dist
    rows.push([
      t('lightAge'),
      lang === 'tr' ? `~${fmt(yrs, yrs < 10 ? 1 : 0)} milyon yıl önce` : `~${fmt(yrs, yrs < 10 ? 1 : 0)} million years ago`,
    ])
  }
  for (const [k, v] of o.stats) rows.push([k[lang], v[lang]])

  const toGalaxy = id === 'here' || id === 'localgroup'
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
      {toGalaxy && (
        <div className="jump">
          <button
            className="back"
            onClick={() => {
              setMode('galaxy')
              if (id === 'localgroup') useStore.getState().selectGalaxy('localgroup')
              else selectGalaxy(null)
            }}
          >
            {t('openGalaxy')} →
          </button>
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
