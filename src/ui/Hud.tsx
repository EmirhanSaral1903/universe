import { useEffect, useState } from 'react'
import { BODIES, BODY_MAP } from '../data/bodies'
import { SPACECRAFT } from '../data/spacecraft'
import { TourMenu } from './Tour'
import { useT } from '../i18n'
import { dateToJD, jdToDate } from '../lib/orbit'
import { SPEEDS, clock, useStore } from '../store'

export function TopBar() {
  const t = useT()
  const {
    lang, setLang, showOrbits, toggleOrbits, showLabels, toggleLabels, goHome, realScale, toggleScale,
    mode, setMode, showConstellations, toggleConstellations, showExoplanets, toggleExoplanets, showSpacecraft, toggleSpacecraft,
  } = useStore()
  const solar = mode === 'solar'
  return (
    <>
      <div className="brand">
        <h1>{t('title')}</h1>
        <span>{solar ? t('subtitle') : mode === 'stars' ? t('subtitleStars') : mode === 'galaxy' ? t('subtitleGalaxy') : t('subtitleCosmos')}</span>
      </div>
      <div className="panel toolbar">
        <div className="modes">
          <button className={solar ? 'on' : ''} onClick={() => setMode('solar')}>{t('modeSolar')}</button>
          <button className={mode === 'stars' ? 'on' : ''} onClick={() => setMode('stars')}>{t('modeStars')}</button>
          <button className={mode === 'galaxy' ? 'on' : ''} onClick={() => setMode('galaxy')}>{t('modeGalaxy')}</button>
          <button className={mode === 'cosmos' ? 'on' : ''} onClick={() => setMode('cosmos')}>{t('modeCosmos')}</button>
        </div>
        {solar && <button className={realScale ? 'on' : ''} onClick={toggleScale}>{t('realScale')}</button>}
        {solar && <button className={showOrbits ? 'on' : ''} onClick={toggleOrbits}>{t('orbits')}</button>}
        {solar && <button className={showSpacecraft ? 'on' : ''} onClick={toggleSpacecraft}>{t('spacecraft')}</button>}
        {solar && (
          <button className={showConstellations ? 'on' : ''} onClick={toggleConstellations}>{t('constellations')}</button>
        )}
        {mode === 'stars' && (
          <button className={showExoplanets ? 'on' : ''} onClick={toggleExoplanets}>{t('exoplanets')}</button>
        )}
        <button className={showLabels ? 'on' : ''} onClick={toggleLabels}>{t('labels')}</button>
        <button onClick={goHome}>{t('overview')}</button>
        <TourMenu />
        <div className="lang">
          <button className={lang === 'tr' ? 'on' : ''} onClick={() => setLang('tr')}>TR</button>
          <button className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')}>EN</button>
        </div>
      </div>
      {solar && realScale && <div className="panel note">{t('realNote')}</div>}
      {mode === 'stars' && <div className="panel note">{t('starsNote')}</div>}
      {mode === 'galaxy' && <div className="panel note">{t('galaxyNote')}</div>}
      {mode === 'cosmos' && <div className="panel note">{t('cosmosNote')}</div>}
    </>
  )
}

export function BodyList() {
  const t = useT()
  const lang = useStore((s) => s.lang)
  const selected = useStore((s) => s.selected)
  const select = useStore((s) => s.select)
  // Uydular yalnızca ait oldukları gezegen (ya da kendileri) seçiliyken listelenir
  const expanded = selected && BODY_MAP[selected] ? (BODY_MAP[selected].parent ?? selected) : null
  const showCraft = useStore((s) => s.showSpacecraft)
  const moonCount = (id: string) => BODIES.filter((b) => b.parent === id).length
  return (
    <nav className="panel bodies" aria-label={t('bodies')}>
      {BODIES.filter((b) => b.kind !== 'moon' || b.parent === expanded).map((b) => {
        const n = b.kind === 'planet' ? moonCount(b.id) : 0
        return (
          <button
            key={b.id}
            className={(selected === b.id ? 'on ' : '') + (b.kind === 'moon' ? 'moon' : '')}
            onClick={() => select(b.id)}
          >
            <i style={{ background: b.color }} />
            {b.name[lang]}
            {n > 0 && <small>{n}</small>}
          </button>
        )
      })}
      {showCraft && (
        <>
          <h4>{t('spacecraft')}</h4>
          {SPACECRAFT.map((c) => (
            <button key={c.id} className={selected === c.id ? 'on' : ''} onClick={() => select(c.id)}>
              <i className="craft-dot" style={{ background: c.color }} />
              {c.name[lang]}
            </button>
          ))}
        </>
      )}
    </nav>
  )
}

export function TimeBar() {
  const t = useT()
  const { lang, paused, togglePause, reverse, toggleReverse, speedIndex, setSpeed } = useStore()
  const [date, setDate] = useState(() => jdToDate(clock.jd))

  useEffect(() => {
    const id = setInterval(() => setDate(jdToDate(clock.jd)), 100)
    return () => clearInterval(id)
  }, [])

  const loc = lang === 'tr' ? 'tr-TR' : 'en-US'
  const dateStr = isNaN(date.getTime())
    ? '—'
    : date.toLocaleDateString(loc, { day: '2-digit', month: 'long', year: 'numeric' })
  const timeStr = isNaN(date.getTime()) ? '' : date.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' })

  return (
    <div className="panel timebar">
      <div className="date">
        <strong>{dateStr}</strong>
        <span>{timeStr}</span>
      </div>
      <div className="controls">
        <button className={reverse ? 'on' : ''} onClick={toggleReverse} title={t('reverse')}>⟲</button>
        <button className="play" onClick={togglePause} title={paused ? t('play') : t('pause')}>
          {paused ? '▶' : '❚❚'}
        </button>
        <div className="speeds">
          {SPEEDS.map((s, i) => (
            <button key={i} className={i === speedIndex ? 'on' : ''} onClick={() => setSpeed(i)}>
              {s[lang]}
            </button>
          ))}
        </div>
        <button onClick={() => (clock.jd = dateToJD(new Date()))}>{t('today')}</button>
      </div>
    </div>
  )
}

export function Hint() {
  const t = useT()
  const mode = useStore((s) => s.mode)
  const solar = mode === 'solar'
  return (
    <>
      <div className="hint">{t('hint')}</div>
      {mode === 'cosmos' ? (
        <a className="credits" href="https://doi.org/10.1088/0067-0049/199/2/26" target="_blank" rel="noreferrer">
          {t('cosmosCredits')}: 2MASS Redshift Survey (Huchra et al. 2012)
        </a>
      ) : mode === 'galaxy' ? (
        <a className="credits" href="https://doi.org/10.3847/1538-4357/ab4a11" target="_blank" rel="noreferrer">
          {t('galaxyCredits')}: Reid et al. 2019 (ApJ 885, 131)
        </a>
      ) : solar ? (
        <div className="credits">
          <a href="https://www.solarsystemscope.com/textures/" target="_blank" rel="noreferrer">
            {t('credits')}: Solar System Scope · CC BY 4.0
          </a>
          {' · '}
          <a href="https://ssd.jpl.nasa.gov/horizons/" target="_blank" rel="noreferrer">
            {t('craftCredits')}: JPL Horizons
          </a>
        </div>
      ) : (
        <div className="credits">
          <a href="https://github.com/astronexus/HYG-Database" target="_blank" rel="noreferrer">
            {t('starCredits')}: HYG v4.1 · CC BY-SA 4.0
          </a>
          {' · '}
          <a href="https://exoplanetarchive.ipac.caltech.edu/" target="_blank" rel="noreferrer">
            {t('exoCredits')}: NASA Exoplanet Archive
          </a>
        </div>
      )}
    </>
  )
}
