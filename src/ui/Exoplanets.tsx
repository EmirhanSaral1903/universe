import { useEffect, useMemo, useRef } from 'react'
import type { Lang, L } from '../data/bodies'
import { bolometricLuminosity, type Catalog, type ExoHost, type Exoplanet, type Star } from '../data/stars'
import { useT } from '../i18n'
import { useStore } from '../store'

/* ---------- Sınıflandırma ---------- */

type Kind = 'terrestrial' | 'superEarth' | 'neptune' | 'giant'

const KIND: Record<Kind, { name: L; color: string; desc: L }> = {
  terrestrial: {
    name: { tr: 'Kayalık gezegen', en: 'Rocky planet' },
    color: '#c9a27e',
    desc: { tr: 'Dünya ya da Venüs büyüklüğünde, büyük olasılıkla kayalık bir gezegen.', en: 'An Earth- or Venus-sized planet, most likely rocky.' },
  },
  superEarth: {
    name: { tr: 'Süper Dünya', en: 'Super-Earth' },
    color: '#9cc9a4',
    desc: {
      tr: 'Dünya’dan büyük, Neptün’den küçük. Güneş Sistemi’nde benzeri yok; kayalık da olabilir, kalın bir gaz zarfı da taşıyabilir.',
      en: 'Larger than Earth, smaller than Neptune. There is nothing like it in the Solar System; it may be rocky or wrapped in a thick envelope of gas.',
    },
  },
  neptune: {
    name: { tr: 'Neptün benzeri', en: 'Neptune-like' },
    color: '#6fa8dc',
    desc: { tr: 'Neptün ya da Uranüs büyüklüğünde, hidrojen ve helyumca zengin bir buz devi.', en: 'A Neptune- or Uranus-sized ice giant rich in hydrogen and helium.' },
  },
  giant: {
    name: { tr: 'Gaz devi', en: 'Gas giant' },
    color: '#e3b778',
    desc: { tr: 'Jüpiter ya da Satürn gibi büyük bir gaz devi.', en: 'A large gas giant like Jupiter or Saturn.' },
  },
}

/** NASA'nın kullandığı kaba sınıflar: yarıçap varsa ondan, yoksa kütleden */
export function planetKind(p: Exoplanet): Kind {
  if (p.radius != null) return p.radius < 1.6 ? 'terrestrial' : p.radius < 3 ? 'superEarth' : p.radius < 7 ? 'neptune' : 'giant'
  if (p.mass != null) return p.mass < 2 ? 'terrestrial' : p.mass < 10 ? 'superEarth' : p.mass < 50 ? 'neptune' : 'giant'
  return 'giant'
}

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

/** Yaşanabilir bölge sınırları (Dünya'nın aldığı ışığa oranla): Kopparapu vd. 2013'e yakın, sade */
const HZ_IN = 1.1
const HZ_OUT = 0.36

function hostLuminosity(host: ExoHost, st: Star) {
  const L = bolometricLuminosity(st)
  if (L != null && L > 0) return L
  if (host.radius && host.teff) return host.radius ** 2 * (host.teff / 5772) ** 4
  return null
}

/** Eksik yörünge öğesini Kepler'in üçüncü yasasıyla tamamla */
function orbitOf(p: Exoplanet, mStar: number) {
  let a = p.a
  let P = p.period
  if (a == null && P != null) a = Math.cbrt(mStar * (P / 365.25) ** 2)
  if (P == null && a != null) P = Math.sqrt(a ** 3 / mStar) * 365.25
  if (a == null || P == null) return null
  return { a, P, e: Math.min(p.ecc ?? 0, 0.97) }
}

function insolation(p: Exoplanet, L: number | null, a: number | null) {
  if (p.insol != null) return p.insol
  if (L != null && a) return L / (a * a)
  return null
}

/** Ada göre sabit, rastgele görünen açı: yörüngeler hep aynı yönden başlamasın */
function hashAngle(s: string, salt = 0) {
  let h = 2166136261 ^ salt
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  // Son karıştırma: yalnızca son harfi farklı adlar ("b", "c"…) da birbirinden uzak açılar alsın
  h ^= h >>> 16
  h = Math.imul(h, 0x85ebca6b)
  h ^= h >>> 13
  h = Math.imul(h, 0xc2b2ae35)
  h ^= h >>> 16
  return ((h >>> 0) / 4294967296) * Math.PI * 2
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

  const model = useMemo(() => {
    const L = hostLuminosity(host, star)
    const mStar = host.mass ?? 1
    const orbits = host.planets.map((k) => ({ k, p: cat.planets[k], o: orbitOf(cat.planets[k], mStar) }))
    const apo = Math.max(...orbits.map((x) => (x.o ? x.o.a * (1 + x.o.e) : 0)))
    if (!(apo > 0)) return null
    const hz = L != null ? { inner: Math.sqrt(L / HZ_IN), outer: Math.sqrt(L / HZ_OUT) } : null
    // Ölçek: en dış gezegen; yaşanabilir bölge çok uzakta değilse o da sığsın
    let extent = apo
    if (hz && hz.inner < apo * 3) extent = Math.max(extent, Math.min(hz.outer, apo * 3))
    extent *= 1.06
    const scale = (r: number) => RMAX * Math.sqrt(r / extent)
    const pminDays = Math.min(...orbits.map((x) => x.o?.P ?? Infinity))
    const items = orbits
      .filter((x) => x.o)
      .map(({ k, p, o }) => {
        const { a, e } = o!
        const w = hashAngle(p.name, 7)
        const b = a * Math.sqrt(1 - e * e)
        // Kepler yörüngesini noktalarla çiz (karekök ölçeği elipsi büker, bu yüzden SVG elipsi kullanılamaz)
        const pts: string[] = []
        for (let j = 0; j <= 96; j++) {
          const E = (j / 96) * Math.PI * 2
          const [x, y] = place(a * (Math.cos(E) - e), b * Math.sin(E), w, scale)
          pts.push(`${x.toFixed(1)},${y.toFixed(1)}`)
        }
        const r = p.radius ?? 3
        return {
          k, p, o: o!, w, b, path: 'M' + pts.join('L') + 'Z',
          size: Math.min(7, Math.max(2.2, 1.6 + Math.log2(1 + r) * 1.4)),
          color: KIND[planetKind(p)].color,
          phase: hashAngle(p.name),
        }
      })
    return { items, hz, scale, extent, pminDays }
  }, [cat, host, star])

  // Gezegenleri dolandır: en içteki gezegen yaklaşık 6 saniyede bir tur atar, diğerleri gerçek oranlarla
  useEffect(() => {
    if (!model) return
    let raf = 0
    const t0 = performance.now()
    const daysPerSec = model.pminDays / 6
    const tick = (now: number) => {
      const days = ((now - t0) / 1000) * daysPerSec
      model.items.forEach((it, j) => {
        const el = dots.current[j]
        if (!el) return
        const { a, P, e } = it.o
        const M = it.phase + (2 * Math.PI * days) / P
        let E = M
        for (let n = 0; n < 6; n++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E))
        const [x, y] = place(a * (Math.cos(E) - e), it.b * Math.sin(E), it.w, model.scale)
        el.setAttribute('cx', x.toFixed(2))
        el.setAttribute('cy', y.toFixed(2))
      })
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [model])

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

/** Yörünge düzlemindeki (x, y) AB konumunu döndürüp karekök ölçeğiyle şema koordinatına çevirir */
function place(x: number, y: number, w: number, scale: (r: number) => number): [number, number] {
  const r = Math.hypot(x, y)
  const th = Math.atan2(y, x) + w
  const s = r > 0 ? scale(r) : 0
  return [C + s * Math.cos(th), C - s * Math.sin(th)]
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
