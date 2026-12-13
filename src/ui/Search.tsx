import { useEffect, useMemo, useRef, useState } from 'react'
import { BODIES } from '../data/bodies'
import { COSMOS_OBJECTS } from '../data/cosmos'
import { SMALL_BODIES } from '../data/smallBodies'
import { FEATURED_SATS } from '../data/satellites'
import { KIND_NAME, MESSIER } from '../data/messier'
import { poleToScene } from '../lib/orbit'
import { altAz, horizonFrame } from '../lib/sky'
import { SPACECRAFT } from '../data/spacecraft'
import { GALAXY_OBJECTS } from '../data/galaxy'
import { genitive } from '../data/constellations'
import { LY_PER_PC, designations, shortDesignation, starName, useCatalog, type Catalog } from '../data/stars'
import { useT } from '../i18n'
import { planetKindName } from './Exoplanets'
import { clock, skyLook, useStore, type Mode } from '../store'

interface Hit {
  key: string
  label: string
  sub: string
  mode: Mode
  go: () => void
  score: number
}

/** Büyük/küçük harf ve aksan farklarını yok sayar (ı/i, ş/s, ö/o; Yunan harfleri olduğu gibi kalır) */
const norm = (s: string) =>
  s.toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’'()¹²³⁴⁵⁶⁷⁸⁹]/g, '').replace(/\s+/g, ' ').trim()

/** Sorgunun (normalleştirilmiş) metne uyum puanı: baştan eşleşme > kelime başı > içinde geçme; uymuyorsa -1 */
function matchNorm(q: string, t: string) {
  if (t === q) return 0
  // "kepler-16" için "Kepler-16 b", "Kepler-1651 b"den önce gelsin
  if (t.startsWith(q + ' ')) return 0.5
  if (t.startsWith(q)) return 1
  if (t.includes(' ' + q) || t.includes('-' + q)) return 2
  if (q.length >= 3 && t.includes(q)) return 3
  // Çok kelimeli sorguda her kelime bir kelimenin başıyla uyuşuyorsa: "proxima b" → "Proxima Centauri b"
  if (q.includes(' ')) {
    const words = t.split(/[\s-]+/)
    if (q.split(' ').every((w) => words.some((x) => x.startsWith(w)))) return 2.5
  }
  return -1
}

function bestMatch(q: string, texts: string[], normalized = false) {
  let best = -1
  for (const t of texts) {
    if (!t) continue
    const m = matchNorm(q, normalized ? t : norm(t))
    if (m >= 0 && (best < 0 || m < best)) best = m
  }
  return best
}

const GREEK_NAMES: Record<string, string> = {
  Alp: 'alpha', Bet: 'beta', Gam: 'gamma', Del: 'delta', Eps: 'epsilon', Zet: 'zeta', Eta: 'eta', The: 'theta',
  Iot: 'iota', Kap: 'kappa', Lam: 'lambda', Mu: 'mu', Nu: 'nu', Xi: 'xi', Omi: 'omicron', Pi: 'pi', Rho: 'rho',
  Sig: 'sigma', Tau: 'tau', Ups: 'upsilon', Phi: 'phi', Chi: 'chi', Psi: 'psi', Ome: 'omega',
}

/** Yıldız adlarının normalleştirilmiş hali; katalog başına bir kez hesaplanır */
const starIndexCache = new WeakMap<Catalog, string[][]>()
function starIndex(cat: Catalog) {
  let idx = starIndexCache.get(cat)
  if (!idx) {
    idx = cat.stars.map((s) => {
      const names = [s.proper, shortDesignation(s), ...designations(s), s.hostName ?? '']
      // "Alpha Centauri", "alf cen" gibi yazımlar da bulunsun
      const letter = s.bayer.split('-')[0]
      const greek = GREEK_NAMES[letter]
      if (greek && s.con) names.push(`${greek} ${genitive(s.con)}`, `${greek} ${s.con}`, `${letter} ${s.con}`)
      return names.filter(Boolean).map(norm)
    })
    starIndexCache.set(cat, idx)
  }
  return idx
}

const planetIndexCache = new WeakMap<Catalog, string[][]>()
function planetIndex(cat: Catalog) {
  let idx = planetIndexCache.get(cat)
  if (!idx) {
    idx = cat.planets.map((p) => {
      const host = cat.hosts[p.host]
      const names = [p.name]
      // Yıldızın bilinen adıyla da bulunsun: "Proxima Cen b" → "Proxima Centauri b"
      if (host.star >= 0 && p.name.startsWith(host.name + ' ')) {
        const letter = p.name.slice(host.name.length + 1)
        const st = cat.stars[host.star]
        for (const n of [st.proper, shortDesignation(st)]) if (n) names.push(`${n} ${letter}`)
      }
      return names.map(norm)
    })
    planetIndexCache.set(cat, idx)
  }
  return idx
}

function search(qRaw: string, lang: 'tr' | 'en', cat: Catalog | null, t: ReturnType<typeof useT>): Hit[] {
  const q = norm(qRaw)
  if (!q) return []
  const st = useStore.getState()
  const hits: Hit[] = []

  for (const b of BODIES) {
    const m = bestMatch(q, [b.name.tr, b.name.en, b.id])
    if (m < 0) continue
    hits.push({
      key: 'b:' + b.id, label: b.name[lang], sub: b.type[lang], mode: 'solar', score: m,
      go: () => { st.setMode('solar'); useStore.getState().select(b.id) },
    })
  }
  for (const o of GALAXY_OBJECTS) {
    // Messier numarası gibi parantez içi kısa adlar da aranabilir
    const m = bestMatch(q, [o.name.tr, o.name.en, o.id, ...(o.name.en.match(/\(([^)]+)\)/)?.slice(1) ?? [])])
    if (m < 0) continue
    hits.push({
      key: 'g:' + o.id, label: o.name[lang], sub: o.type[lang], mode: 'galaxy', score: m + 0.1,
      go: () => { st.setMode('galaxy'); useStore.getState().selectGalaxy(o.id) },
    })
  }
  for (const c of SPACECRAFT) {
    const m = bestMatch(q, [c.name.tr, c.name.en, c.id])
    if (m < 0) continue
    hits.push({
      key: 'sc:' + c.id, label: c.name[lang], sub: c.type[lang], mode: 'solar', score: m + 0.05,
      go: () => {
        st.setMode('solar')
        const s = useStore.getState()
        if (!s.showSpacecraft) s.toggleSpacecraft()
        s.select(c.id)
      },
    })
  }
  for (const o of MESSIER) {
    // "M42", "m 42", "NGC 1976" ya da adıyla
    const m = bestMatch(q, [`m${o.m}`, `m ${o.m}`, `messier ${o.m}`, o.ngc, o.name.tr, o.name.en].filter(Boolean))
    if (m < 0) continue
    hits.push({
      key: 'dso:' + o.id, label: o.name[lang] ? `M${o.m} · ${o.name[lang]}` : `M${o.m}`, sub: KIND_NAME[o.kind][lang], mode: 'sky', score: m + 0.12,
      go: () => {
        st.setMode('sky')
        const s = useStore.getState()
        if (!s.showDeepSky) s.toggleDeepSky()
        s.selectSky(o.id)
        const f = horizonFrame(s.observer.lat, s.observer.lon, clock.jd)
        const p = altAz(poleToScene(o.ra, o.dec), f)
        skyLook.follow = null, skyLook.target = { az: p.az, alt: Math.max(p.alt, 5) }
      },
    })
  }
  for (const f of FEATURED_SATS) {
    const m = bestMatch(q, [f.name.tr, f.name.en, f.id])
    if (m < 0) continue
    hits.push({
      key: 'sat:' + f.id, label: f.name[lang], sub: f.type[lang], mode: 'solar', score: m + 0.04,
      go: () => { st.setMode('solar'); useStore.getState().select(f.id) },
    })
  }
  for (const b of SMALL_BODIES) {
    const m = bestMatch(q, [b.name.tr, b.name.en, b.id])
    if (m < 0) continue
    hits.push({
      key: 'sb:' + b.id, label: b.name[lang], sub: b.type[lang], mode: 'solar', score: m + 0.04,
      go: () => { st.setMode('solar'); useStore.getState().select(b.id) },
    })
  }
  for (const o of COSMOS_OBJECTS) {
    // Galaksi görünümünde de olanlar (Yerel Grup) orada kalsın
    if (o.id === 'localgroup') continue
    const m = bestMatch(q, [o.name.tr, o.name.en, o.id, ...(o.name.en.match(/\(([^)]+)\)/)?.slice(1) ?? [])])
    if (m < 0) continue
    hits.push({
      key: 'c:' + o.id, label: o.name[lang], sub: o.type[lang], mode: 'cosmos', score: m + 0.15,
      go: () => { st.setMode('cosmos'); useStore.getState().selectCosmos(o.id) },
    })
  }
  if (cat) {
    const starHits: Hit[] = []
    const index = starIndex(cat)
    cat.stars.forEach((s, i) => {
      if (i === 0) return // Güneş, Güneş Sistemi sonuçlarında zaten var
      const m = bestMatch(q, index[i], true)
      if (m < 0) return
      const ly = s.distPc * LY_PER_PC
      starHits.push({
        key: 's:' + i,
        label: starName(s, lang),
        sub: `${t('starKind')}${s.distPc > 0 ? ` · ${ly.toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-US', { maximumFractionDigits: ly < 100 ? 1 : 0 })} ${t('ly')}` : ''}`,
        mode: 'stars',
        // Aynı uyumda parlak yıldızlar öne
        score: m + 0.2 + Math.min(0.5, (s.mag + 2) / 30),
        go: () => { st.setMode('stars'); useStore.getState().selectStar(i) },
      })
    })
    starHits.sort((a, b) => a.score - b.score)
    hits.push(...starHits.slice(0, 20))

    const planetHits: Hit[] = []
    const pIndex = planetIndex(cat)
    cat.planets.forEach((p, k) => {
      const hostStar = cat.hosts[p.host].star
      if (hostStar < 0) return // uzaklığı bilinmeyen sistemler haritada yok
      const m = bestMatch(q, pIndex[k], true)
      if (m < 0) return
      const d = cat.stars[hostStar].distPc * LY_PER_PC
      planetHits.push({
        key: 'p:' + k,
        label: p.name,
        sub: `${t('exoKind')} · ${planetKindName(p, lang)} · ${d.toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-US', { maximumFractionDigits: d < 100 ? 1 : 0 })} ${t('ly')}`,
        mode: 'stars',
        // Aynı uyumda yakın sistemler öne
        score: m + 0.3 + Math.min(0.4, d / 20000),
        go: () => {
          st.setMode('stars')
          const s = useStore.getState()
          s.selectStar(hostStar)
          s.selectPlanet(k)
        },
      })
    })
    planetHits.sort((a, b) => a.score - b.score)
    hits.push(...planetHits.slice(0, 10))
  }
  return hits.sort((a, b) => a.score - b.score).slice(0, 8)
}

export function Search() {
  const t = useT()
  const lang = useStore((s) => s.lang)
  const cat = useCatalog()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const input = useRef<HTMLInputElement>(null)

  const hits = useMemo(() => search(q, lang, cat, t), [q, lang, cat, t])

  // "/" ile arama kutusuna odaklan
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName
      if (e.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA') {
        e.preventDefault()
        input.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const choose = (h: Hit) => {
    h.go()
    setQ('')
    setOpen(false)
    input.current?.blur()
  }

  const modeLabel = (m: Mode) =>
    m === 'solar' ? t('modeSolar') : m === 'stars' ? t('modeStars') : m === 'galaxy' ? t('modeGalaxy') : m === 'sky' ? t('modeSky') : t('modeCosmos')

  return (
    <div className="panel search" role="search">
      <input
        ref={input}
        value={q}
        placeholder={t('searchPlaceholder')}
        aria-label={t('search')}
        onChange={(e) => {
          setQ(e.target.value)
          setActive(0)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, hits.length - 1)) }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)) }
          else if (e.key === 'Enter' && hits[active]) choose(hits[active])
          else if (e.key === 'Escape') { setQ(''); input.current?.blur() }
          e.stopPropagation()
        }}
      />
      {open && q && (
        <ul className="results">
          {hits.length === 0 && <li className="empty">{t('noResults')}</li>}
          {hits.map((h, k) => (
            <li
              key={h.key}
              className={k === active ? 'on' : ''}
              onMouseDown={(e) => { e.preventDefault(); choose(h) }}
              onMouseEnter={() => setActive(k)}
            >
              <strong>{h.label}</strong>
              <span>{h.sub}</span>
              <em>{modeLabel(h.mode)}</em>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
