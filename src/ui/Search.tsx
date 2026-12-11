import { useEffect, useMemo, useRef, useState } from 'react'
import { BODIES } from '../data/bodies'
import { GALAXY_OBJECTS } from '../data/galaxy'
import { genitive } from '../data/constellations'
import { LY_PER_PC, designations, shortDesignation, starName, useCatalog, type Catalog } from '../data/stars'
import { useT } from '../i18n'
import { useStore, type Mode } from '../store'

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
  if (t.startsWith(q)) return 1
  if (t.includes(' ' + q) || t.includes('-' + q)) return 2
  if (q.length >= 3 && t.includes(q)) return 3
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
      const names = [s.proper, shortDesignation(s), ...designations(s)]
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

  const modeLabel = (m: Mode) => (m === 'solar' ? t('modeSolar') : m === 'stars' ? t('modeStars') : t('modeGalaxy'))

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
