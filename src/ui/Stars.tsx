import { useMemo } from 'react'
import type { Lang, L } from '../data/bodies'
import {
  LY_PER_PC, bolometricLuminosity, colorFromTemperature, constellationOf, designations, shortDesignation, starName,
  starTemperature, useCatalog, type Star,
} from '../data/stars'
import { useT } from '../i18n'
import { ExoSystem, FAMOUS_HOSTS } from './Exoplanets'
import { LY_KM, TravelTimes } from './Travel'
import { useStore } from '../store'

function useFmt(lang: Lang) {
  const loc = lang === 'tr' ? 'tr-TR' : 'en-US'
  return (n: number, digits = 0) => n.toLocaleString(loc, { maximumFractionDigits: digits, minimumFractionDigits: 0 })
}

const LUM_CLASS: [RegExp, L][] = [
  [/^(0|Ia|Iab|Ib|I)$/, { tr: 'süperdev', en: 'supergiant' }],
  [/^II$/, { tr: 'parlak dev', en: 'bright giant' }],
  [/^III$/, { tr: 'dev', en: 'giant' }],
  [/^IV$/, { tr: 'altdev', en: 'subgiant' }],
  [/^V$/, { tr: 'anakol yıldızı', en: 'main-sequence star' }],
  [/^VI$/, { tr: 'altcüce', en: 'subdwarf' }],
]

const CLASS_DESC: Record<string, L> = {
  O: {
    tr: 'Çok sıcak, mavi ve son derece nadir bir yıldız sınıfı. Bu yıldızlar yakıtlarını yalnızca birkaç milyon yılda tüketir ve süpernova olarak patlar.',
    en: 'A very hot, blue and extremely rare class of star. They burn through their fuel in only a few million years and end as supernovae.',
  },
  B: {
    tr: 'Sıcak, mavi-beyaz bir yıldız. B yıldızları Güneş’ten yüzlerce hatta binlerce kat parlak olabilir; ömürleri birkaç yüz milyon yılı geçmez.',
    en: 'A hot, blue-white star. B stars can be hundreds or thousands of times brighter than the Sun and rarely live beyond a few hundred million years.',
  },
  A: {
    tr: 'Beyaz bir yıldız; tayfında güçlü hidrojen çizgileri görülür. Gökyüzünün en parlak yıldızlarından Sirius ve Vega bu sınıftandır.',
    en: 'A white star with strong hydrogen lines in its spectrum. Sirius and Vega, among the brightest stars in the sky, belong to this class.',
  },
  F: {
    tr: 'Sarımsı beyaz bir yıldız; yüzeyi Güneş’ten biraz daha sıcak.',
    en: 'A yellow-white star with a surface somewhat hotter than the Sun’s.',
  },
  G: {
    tr: 'Güneş gibi sarı bir yıldız. G tipi anakol yıldızları yaklaşık 10 milyar yıl boyunca kararlı biçimde parlar.',
    en: 'A yellow star like the Sun. G-type main-sequence stars shine steadily for about 10 billion years.',
  },
  K: {
    tr: 'Turuncu bir yıldız; Güneş’ten biraz daha soğuk ve sönük, ama çok daha uzun ömürlü.',
    en: 'An orange star, a little cooler and dimmer than the Sun but much longer-lived.',
  },
  M: {
    tr: 'Kırmızı, görece soğuk bir yıldız. Galaksideki yıldızların çoğu sönük M cüceleridir; Betelgeuse gibi M süperdevleri ise devasa boyutlara ulaşır.',
    en: 'A red, relatively cool star. Most stars in the Galaxy are faint M dwarfs, while M supergiants such as Betelgeuse grow to enormous sizes.',
  },
  D: {
    tr: 'Bir beyaz cüce: yakıtını tüketmiş bir yıldızın geride kalan sıcak, sıkışık çekirdeği. Dünya büyüklüğünde ama Güneş kütlesine yakın.',
    en: 'A white dwarf: the hot, compact core left behind by a star that has exhausted its fuel. Earth-sized, yet close to the Sun in mass.',
  },
}

const STAGE_DESC: Record<string, L> = {
  supergiant: {
    tr: 'Süperdevler evrendeki en büyük ve en parlak yıldızlardandır; ömürlerinin son evresindedirler.',
    en: 'Supergiants are among the largest and most luminous stars; they are in the final stages of their lives.',
  },
  giant: {
    tr: 'Dev yıldızlar çekirdeklerindeki hidrojeni tüketip şişerek büyümüş yaşlı yıldızlardır.',
    en: 'Giants are ageing stars that have used up the hydrogen in their cores and swollen in size.',
  },
}

const SUN_DESC: L = {
  tr: 'Bizim yıldızımız. Bu haritada tüm uzaklıklar Güneş’ten ölçülür. Güneş Sistemi görünümüne dönerek gezegenleri inceleyebilirsiniz.',
  en: 'Our own star. All distances on this map are measured from the Sun. Switch back to the Solar System view to explore the planets.',
}

function classify(spect: string) {
  const s = spect.trim()
  if (/^D/.test(s)) return { letter: 'D', lum: null as L | null }
  const m = s.match(/^([OBAFGKM])[0-9.]*\s*(0|Iab|Ia|Ib|IV|VI|V|III|II|I)?/)
  if (!m) return null
  const lum = m[2] ? (LUM_CLASS.find(([re]) => re.test(m[2]))?.[1] ?? null) : null
  return { letter: m[1], lum }
}

function typeLabel(st: Star, lang: Lang) {
  if (st.sun) return lang === 'tr' ? 'G2 tipi anakol yıldızı' : 'G2 main-sequence star'
  const c = classify(st.spect)
  if (!c) return lang === 'tr' ? 'Yıldız' : 'Star'
  if (c.letter === 'D') return lang === 'tr' ? 'Beyaz cüce' : 'White dwarf'
  const lum = c.lum ? c.lum[lang] : lang === 'tr' ? 'yıldız' : 'star'
  return lang === 'tr' ? `${c.letter} tipi ${lum}` : `${c.letter}-type ${lum}`
}

function hms(raDeg: number) {
  const h = raDeg / 15
  const hh = Math.floor(h)
  const mm = Math.floor((h - hh) * 60)
  const ss = Math.round(((h - hh) * 60 - mm) * 60)
  return `${hh}h ${String(mm).padStart(2, '0')}m ${String(ss).padStart(2, '0')}s`
}

function dms(dec: number) {
  const s = dec < 0 ? '−' : '+'
  const a = Math.abs(dec)
  const d = Math.floor(a)
  const m = Math.round((a - d) * 60)
  return `${s}${d}° ${String(m).padStart(2, '0')}′`
}

const cssColor = (st: Star) => {
  const [r, g, b] = colorFromTemperature(starTemperature(st) ?? 5800)
  return `rgb(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)})`
}

/** Sol panel: Güneş, en yakın ve en parlak yıldızlar */
export function StarList() {
  const cat = useCatalog()
  const t = useT()
  const lang = useStore((s) => s.lang)
  const fmt = useFmt(lang)
  const selected = useStore((s) => s.selectedStar)
  const select = useStore((s) => s.selectStar)

  const groups = useMemo(() => {
    if (!cat) return null
    const idx = cat.stars.map((_, i) => i).filter((i) => i > 0)
    const nearest = idx.filter((i) => cat.stars[i].distPc > 0).sort((a, b) => cat.stars[a].distPc - cat.stars[b].distPc).slice(0, 9)
    const brightest = idx.slice().sort((a, b) => cat.stars[a].mag - cat.stars[b].mag).slice(0, 9)
    const hostsNear = cat.hostStars.slice().sort((a, b) => cat.stars[a].distPc - cat.stars[b].distPc).slice(0, 8)
    const famous = FAMOUS_HOSTS.map((n) => cat.hosts.find((h) => h.name === n)?.star ?? -1).filter((i) => i > 0)
    return { nearest, brightest, hostsNear, famous }
  }, [cat])

  if (!cat || !groups) return null
  const item = (i: number, extra: string) => {
    const st = cat.stars[i]
    return (
      <button key={i} className={selected === i ? 'on' : ''} onClick={() => select(i)}>
        <i style={{ background: cssColor(st) }} />
        {starName(st, lang)}
        <small className="d">{extra}</small>
      </button>
    )
  }
  const ly = (i: number) => `${fmt(cat.stars[i].distPc * LY_PER_PC, 1)} ${t('ly')}`
  return (
    <nav className="panel bodies" aria-label={t('modeStars')}>
      {item(0, '')}
      <h4>{t('nearest')}</h4>
      {groups.nearest.map((i) => item(i, ly(i)))}
      <h4>{t('brightest')}</h4>
      {groups.brightest.map((i) => item(i, fmt(cat.stars[i].mag, 2)))}
      <h4>{t('exoNearest')}</h4>
      {groups.hostsNear.map((i) => item(i, ly(i)))}
      <h4>{t('exoFamous')}</h4>
      {groups.famous.map((i) => item(i, `${cat.hosts[cat.stars[i].host!].planets.length} ${t('exoPlanetsN')}`))}
      <p className="exo-total">{fmt(cat.planets.length)} {t('exoTotal')}</p>
    </nav>
  )
}

/** Sağ panel: seçili yıldızın bilgileri */
export function StarPanel() {
  const cat = useCatalog()
  const t = useT()
  const lang = useStore((s) => s.lang)
  const fmt = useFmt(lang)
  const sel = useStore((s) => s.selectedStar)
  const select = useStore((s) => s.selectStar)
  const setMode = useStore((s) => s.setMode)

  if (!cat || sel == null) return null
  const st = cat.stars[sel]
  const name = starName(st, lang)
  const des = designations(st)
  const short = shortDesignation(st)
  const con = constellationOf(st)
  const T = starTemperature(st)
  const ly = st.distPc * LY_PER_PC
  const c = classify(st.spect)

  const rows: [string, string][] = []
  if (!st.sun) {
    rows.push([t('distance'), st.distPc > 0 ? `${fmt(ly, ly < 100 ? 2 : 0)} ${t('ly')} · ${fmt(st.distPc, 2)} pc` : t('unknown')])
    if (st.distPc > 0) {
      const year = new Date().getFullYear() - ly
      const y = year >= 0 ? String(Math.round(year)) : lang === 'tr' ? `MÖ ${fmt(Math.round(-year))}` : `${fmt(Math.round(-year))} BCE`
      rows.push([t('lightLeft'), y])
    }
  }
  rows.push([t('appMag'), fmt(st.mag, 2)])
  if (st.absmag != null && (st.distPc > 0 || st.sun)) rows.push([t('absMag'), fmt(st.absmag, 2)])
  if (st.spect) rows.push([t('spectral'), st.spect])
  if (T) rows.push([t('surfaceTemp'), `${fmt(Math.round(T / 10) * 10)} K`])
  const L = st.distPc > 0 || st.sun ? bolometricLuminosity(st) : null
  if (L != null) {
    const d = L < 0.001 ? 5 : L < 0.1 ? 4 : L < 10 ? 2 : 0
    rows.push([t('luminosity'), `${fmt(L, d)} × ${t('suns')}`])
    if (T && !st.sun) {
      // Stefan–Boltzmann: R/R☉ = √L · (T☉/T)²
      const R = Math.sqrt(L) * Math.pow(5772 / T, 2)
      rows.push([t('radiusEst'), `≈ ${fmt(R, R < 1 ? 3 : R < 10 ? 2 : 0)} R☉`])
    }
  }
  if (con) rows.push([t('constellation'), `${con.name[lang]} (${con.latin})`])
  if (!st.sun) {
    rows.push([t('coords'), `${hms(st.ra)} / ${dms(st.dec)}`])
    rows.push([t('nakedEye'), st.mag <= 6 ? t('visible') : t('notVisible')])
  }

  const stage = c?.lum?.en === 'supergiant' ? STAGE_DESC.supergiant : /giant/.test(c?.lum?.en ?? '') ? STAGE_DESC.giant : null
  const desc = st.sun ? SUN_DESC[lang] : c ? [CLASS_DESC[c.letter][lang], stage?.[lang]].filter(Boolean).join(' ') : null
  const nPl = st.host != null ? cat.hosts[st.host].planets.length : 0
  const subtitle = [
    typeLabel(st, lang),
    st.proper && short ? short : '',
    nPl ? `${nPl} ${nPl === 1 ? t('exoPlanet1') : t('exoPlanetsN')}` : '',
  ].filter(Boolean).join(' · ')

  return (
    <aside className="panel info" key={sel} style={{ ['--c' as string]: cssColor(st) }}>
      <button className="close" onClick={() => select(null)} aria-label={t('close')}>×</button>
      <header>
        <div className="swatch" style={{ ['--c' as string]: cssColor(st) }} />
        <div>
          <h2>{name}</h2>
          <div className="type">{subtitle}</div>
        </div>
      </header>
      {desc && <p className="desc">{desc}</p>}

      <dl className="stats">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {st.distPc > 0 && <TravelTimes km={ly * LY_KM} />}

      {st.host != null && <ExoSystem cat={cat} star={st} />}

      {des.length > 0 && (
        <section>
          <h3>{t('catalogs')}</h3>
          <div className="chips static">
            {des.map((d) => <span key={d}>{d}</span>)}
          </div>
        </section>
      )}

      {st.sun && (
        <button className="back" onClick={() => setMode('solar')}>
          {t('openSolar')} →
        </button>
      )}
    </aside>
  )
}
