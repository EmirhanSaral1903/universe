import { useEffect, useMemo, useRef } from 'react'
import type { Lang, L } from '../data/bodies'
import type { Catalog, ExoHost, Exoplanet, Star } from '../data/stars'
import {
  HZ_IN, HZ_OUT, KIND, hostLuminosity, insolation, orbitInPlane, planetInPlane, planetKind, sqrtScale, systemDays,
  systemModel, type SystemModel,
} from '../lib/exoSystem'
import { useT } from '../i18n'
import { useStore } from '../store'


export { planetKind }

export function planetKindName(p: Exoplanet, lang: Lang) {
  return KIND[planetKind(p)].name[lang]
}

const METHOD: Record<string, L> = {
  Transit: { tr: 'Geçiş yöntemi', en: 'Transit' },
  'Radial Velocity': { tr: 'Dikine hız', en: 'Radial velocity' },
  Microlensing: { tr: 'Kütleçekimsel mikromercek', en: 'Gravitational microlensing' },
  Imaging: { tr: 'Doğrudan görüntüleme', en: 'Direct imaging' },
  'Transit Timing Variations': { tr: 'Geçiş zamanlaması', en: 'Transit timing variations' },
  'Eclipse Timing Variations': { tr: 'Örtülme zamanlaması', en: 'Eclipse timing variations' },
  'Orbital Brightness Modulation': { tr: 'Yörünge parlaklık değişimi', en: 'Orbital brightness modulation' },
  Astrometry: { tr: 'Astrometri', en: 'Astrometry' },
  'Pulsation Timing Variations': { tr: 'Titreşim zamanlaması', en: 'Pulsation timing variations' },
  'Pulsar Timing': { tr: 'Atarca zamanlaması', en: 'Pulsar timing' },
  'Disk Kinematics': { tr: 'Disk hareketleri', en: 'Disk kinematics' },
}


/* ---------- Yörünge şeması ---------- */

const SIZE = 300
const C = SIZE / 2
const RMAX = 136

function OrbitDiagram({ cat, host, star }: { cat: Catalog; host: ExoHost; star: Star }) {
  const t = useT()
  const sel = useStore((s) => s.selectedPlanet)
  const selectPlanet = useStore((s) => s.selectPlanet)
  const dots = useRef<(SVGCircleElement | null)[]>([])

  const view = useMemo(() => {
    const m: SystemModel | null = systemModel(cat, host, star)
    if (!m) return null
    const scale = (r: number) => RMAX * sqrtScale(r, m.extent)
    const toSvg = ([x, y]: [number, number]): [number, number] => {
      const r = Math.hypot(x, y)
      const s = r > 0 ? scale(r) / r : 0
      return [C + x * s, C - y * s]
    }
    const items = m.items.map((it) => {
      // Kepler yörüngesini noktalarla çiz (karekök ölçeği elipsi büker, bu yüzden SVG elipsi kullanılamaz)
      const path = 'M' + orbitInPlane(it).map((q) => toSvg(q).map((v) => v.toFixed(1)).join(',')).join('L') + 'Z'
      const r = it.p.radius ?? 3
      return { ...it, path, size: Math.min(7, Math.max(2.2, 1.6 + Math.log2(1 + r) * 1.4)) }
    })
    return { m, items, scale, toSvg, hz: m.hz, extent: m.extent }
  }, [cat, host, star])
  const model = view

  // Gezegenleri dolandır: en içteki gezegen yaklaşık 6 saniyede bir tur atar, diğerleri gerçek oranlarla.
  // Saat 3B görünümle ortak: iki görünümde gezegenler aynı konumdadır.
  useEffect(() => {
    if (!view) return
    let raf = 0
    const tick = (now: number) => {
      const days = systemDays(view.m, now)
      view.items.forEach((it, j) => {
        const el = dots.current[j]
        if (!el) return
        const [x, y] = view.toSvg(planetInPlane(it, days))
        el.setAttribute('cx', x.toFixed(2))
        el.setAttribute('cy', y.toFixed(2))
      })
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [view])

  if (!model) return null
  const { hz, scale, extent } = model
  const starColor = 'var(--c)'
  return (
    <figure className="orbit-diagram">
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={t('exoSystem')}>
        {hz && hz.inner < extent && (
          <path
            className="hz"
            fillRule="evenodd"
            d={ring(scale(Math.min(hz.outer, extent * 1.2)), scale(hz.inner))}
          >
            <title>{t('exoHZ')}</title>
          </path>
        )}
        {extent >= 1 && extent < 60 && (
          <circle className="earth-orbit" cx={C} cy={C} r={scale(1)}>
            <title>{t('exoEarthOrbit')}</title>
          </circle>
        )}
        <circle cx={C} cy={C} r={5} fill={starColor} className="star" />
        {model.items.map((it) => (
          <path key={it.k} d={it.path} className={'orbit' + (sel === it.k ? ' on' : '')} />
        ))}
        {model.items.map((it, j) => (
          <circle
            key={it.k}
            ref={(el) => void (dots.current[j] = el)}
            r={it.size + (sel === it.k ? 1.5 : 0)}
            fill={it.color}
            className={'planet' + (sel === it.k ? ' on' : '')}
            onClick={() => selectPlanet(sel === it.k ? null : it.k)}
          >
            <title>{it.p.name}</title>
          </circle>
        ))}
      </svg>
      <figcaption>
        {hz && hz.inner < extent && <span className="key hz">{t('exoHZ')}</span>}
        {extent >= 1 && extent < 60 && <span className="key earth">{t('exoEarthOrbit')}</span>}
        <small>{t('exoDiagramNote')}</small>
      </figcaption>
    </figure>
  )
}

function ring(outer: number, inner: number) {
  const circle = (r: number) => `M${C - r},${C}a${r},${r} 0 1,0 ${2 * r},0a${r},${r} 0 1,0 ${-2 * r},0Z`
  return circle(outer) + circle(inner)
}

/* ---------- Panel bölümü ---------- */

function useFmt(lang: Lang) {
  const loc = lang === 'tr' ? 'tr-TR' : 'en-US'
  return (n: number, digits = 0) => n.toLocaleString(loc, { maximumFractionDigits: digits, minimumFractionDigits: 0 })
}

/** Değerin büyüklüğüne göre okunaklı basamak sayısı */
const dig = (x: number) => (x < 0.1 ? 3 : x < 10 ? 2 : x < 100 ? 1 : 0)

function PlanetDetail({ p, L }: { p: Exoplanet; L: number | null }) {
  const t = useT()
  const lang = useStore((s) => s.lang)
  const fmt = useFmt(lang)
  const kind = planetKind(p)
  const S = insolation(p, L, p.a)
  const inHZ = S != null && S <= HZ_IN && S >= HZ_OUT
  const rows: [string, string][] = []
  if (p.radius != null) {
    rows.push([t('exoRadius'), `${fmt(p.radius, dig(p.radius))} R⊕${p.radius > 6 ? ` · ${fmt(p.radius / 11.209, 2)} R♃` : ''}`])
  }
  if (p.mass != null) rows.push([t('mass'), `${fmt(p.mass, dig(p.mass))} M⊕${p.mass > 50 ? ` · ${fmt(p.mass / 317.83, 2)} M♃` : ''}`])
  if (p.period != null) {
    rows.push([
      t('orbitalPeriod'),
      p.period < 2 * 365.25 ? `${fmt(p.period, dig(p.period))} ${t('days')}` : `${fmt(p.period / 365.25, dig(p.period / 365.25))} ${t('years')}`,
    ])
  }
  if (p.a != null) rows.push([t('exoA'), `${fmt(p.a, dig(p.a))} AU`])
  if (p.ecc != null && p.ecc > 0) rows.push([t('exoEcc'), fmt(p.ecc, 3)])
  if (S != null) rows.push([t('exoInsol'), `${fmt(S, dig(S))} ${t('exoInsolUnit')}`])
  if (p.teq != null) rows.push([t('exoTeq'), `${fmt(p.teq)} K · ${fmt(p.teq - 273)} °C`])
  if (p.year) {
    const how = METHOD[p.method]?.[lang] ?? p.method
    rows.push([t('exoDiscovered'), `${p.year} · ${how}`])
  }
  return (
    <div className="planet-detail">
      <div className="type">
        <i style={{ background: KIND[kind].color }} />
        {KIND[kind].name[lang]}
        {inHZ && <span className="badge">{t('exoInHZ')}</span>}
      </div>
      <p className="desc">{KIND[kind].desc[lang]}</p>
      <dl className="stats">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {p.facility && <p className="facility">{p.facility}</p>}
    </div>
  )
}

/** Yıldız panelindeki "Gezegen sistemi" bölümü */
export function ExoSystem({ cat, star }: { cat: Catalog; star: Star }) {
  const t = useT()
  const lang = useStore((s) => s.lang)
  const fmt = useFmt(lang)
  const sel = useStore((s) => s.selectedPlanet)
  const selectPlanet = useStore((s) => s.selectPlanet)
  const host = cat.hosts[star.host!]
  const L = hostLuminosity(host, star)
  const shortName = (p: Exoplanet) => (p.name.startsWith(host.name + ' ') ? p.name.slice(host.name.length + 1) : p.name)
  const selected = sel != null && cat.planets[sel]?.host === star.host ? cat.planets[sel] : null

  return (
    <section className="exo">
      <h3>
        {t('exoSystem')} · {host.planets.length} {host.planets.length === 1 ? t('exoPlanet1') : t('exoPlanetsN')}
      </h3>
      <OrbitDiagram cat={cat} host={host} star={star} />
      <div className="planet-list">
        {host.planets.map((k) => {
          const p = cat.planets[k]
          const S = insolation(p, L, p.a)
          const hz = S != null && S <= HZ_IN && S >= HZ_OUT
          return (
            <button key={k} className={sel === k ? 'on' : ''} onClick={() => selectPlanet(sel === k ? null : k)}>
              <i style={{ background: KIND[planetKind(p)].color }} />
              <b>{shortName(p)}</b>
              <span>{planetKindName(p, lang)}</span>
              {hz && <span className="badge" title={t('exoInHZ')}>HZ</span>}
              <small>{p.radius != null ? `${fmt(p.radius, p.radius < 10 ? 1 : 0)} R⊕` : ''}</small>
            </button>
          )
        })}
      </div>
      {selected && (
        <>
          <h3 className="planet-name">{selected.name}</h3>
          <PlanetDetail p={selected} L={L} />
        </>
      )}
    </section>
  )
}

/** Sol listede gösterilen tanınmış sistemler (arşivdeki konak adlarıyla) */
export const FAMOUS_HOSTS = [
  'TRAPPIST-1', 'Proxima Cen', '51 Peg', 'HD 209458', 'Kepler-452', 'Kepler-186', 'Kepler-16', 'Kepler-90',
  'HR 8799', 'bet Pic', 'PSR B1257+12', 'HD 80606', '55 Cnc', 'TOI-700',
]
