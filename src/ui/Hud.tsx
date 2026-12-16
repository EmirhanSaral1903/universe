import { useEffect, useRef, useState } from 'react'
import { cameraSupported, startCamera, stopCamera } from '../lib/arCamera'
import { createPortal } from 'react-dom'
import { BODIES, BODY_MAP } from '../data/bodies'
import { FEATURED_SATS, isSatellite } from '../data/satellites'
import { GROUP_COLOR, SMALL_BODIES, type SmallBodyGroup } from '../data/smallBodies'
import { SPACECRAFT } from '../data/spacecraft'
import { TourMenu } from './Tour'
import { HohmannButton } from './Hohmann'
import { HelpButton } from './Welcome'
import { LightTripButton } from './LightTrip'
import { ScopeButton } from './Scope'
import { useT } from '../i18n'
import { dateToJD, jdToDate } from '../lib/orbit'
import { SPEEDS, clock, useStore } from '../store'
import { buildShareUrl, takeScreenshot } from '../lib/share'
import { deviceSky, deviceSkySupported, startDeviceSky, stopDeviceSky } from '../lib/deviceSky'

/** Gökyüzü görünümünde telefonun yön sensörüyle bakış (yalnızca sensörlü dokunmatik cihazlarda) */
function ARButton() {
  const t = useT()
  const skyAR = useStore((s) => s.skyAR)
  const setSkyAR = useStore((s) => s.setSkyAR)
  const [status, setStatus] = useState<'wait' | 'ok' | 'fail' | 'camFail' | null>(null)
  const skyCam = useStore((s) => s.skyCam)
  const setSkyCam = useStore((s) => s.setSkyCam)
  const [supported] = useState(deviceSkySupported)

  useEffect(() => {
    if (!skyAR) {
      stopDeviceSky()
      setStatus(null)
      return
    }
    // Sensör verisi gelene kadar "telefonu kaldır" yazısı; 3 sn içinde gelmezse hata
    setStatus('wait')
    const started = performance.now()
    const h = setInterval(() => {
      if (deviceSky.ok) {
        setStatus('ok')
        clearInterval(h)
      } else if (performance.now() - started > 3000) {
        setStatus('fail')
        clearInterval(h)
      }
    }, 200)
    return () => clearInterval(h)
  }, [skyAR])

  // Kamera durumu: kapandığında akış durdurulur
  useEffect(() => {
    if (!skyCam) stopCamera()
  }, [skyCam])
  useEffect(() => () => stopCamera(), [])

  useEffect(() => {
    if (status !== 'ok' && status !== 'fail' && status !== 'camFail') return
    const h = setTimeout(() => {
      setStatus(null)
      if (status === 'fail') setSkyAR(false)
    }, status === 'fail' ? 4000 : 2500)
    return () => clearTimeout(h)
  }, [status, setSkyAR])

  if (!supported) return null
  const toggle = async () => {
    if (skyAR) return setSkyAR(false)
    // Kamera izni de aynı dokunuşla istenir (tarayıcılar kullanıcı hareketi bekler)
    const [sensor, cam] = await Promise.all([startDeviceSky(), cameraSupported() ? startCamera() : Promise.resolve(false)])
    if (sensor) {
      setSkyAR(true)
      setSkyCam(cam)
    } else {
      stopCamera()
      setStatus('fail')
    }
  }
  const toggleCam = async () => {
    if (skyCam) return setSkyCam(false)
    if (await startCamera()) setSkyCam(true)
    else setStatus('camFail')
  }
  return (
    <>
      <button className={skyAR ? 'on' : ''} onClick={toggle} title={t('arHint')}>
        {t('arButton')}
      </button>
      {skyAR && cameraSupported() && (
        <button className={skyCam ? 'on' : ''} onClick={toggleCam} title={t('arCamHint')} aria-label={t('arCamHint')} aria-pressed={skyCam}>
          {t('arCam')}
        </button>
      )}
      {/* Araç çubuğu bulanıklık filtresi yüzünden kendi içinde konumlanır: durum yazısı dışarıya taşınır */}
      {status &&
        createPortal(
          <div className="panel ar-status" role="status">{t(status === 'wait' ? 'arWait' : status === 'ok' ? 'arOk' : status === 'camFail' ? 'arCamFail' : 'arFail')}</div>,
          document.querySelector('.app') ?? document.body,
        )}
    </>
  )
}

export function TopBar() {
  const t = useT()
  const {
    lang, setLang, showOrbits, toggleOrbits, showLabels, toggleLabels, goHome, realScale, toggleScale,
    mode, setMode, showConstellations, toggleConstellations, showExoplanets, toggleExoplanets, showSpacecraft, toggleSpacecraft,
    showSmallBodies, toggleSmallBodies, showSatellites, toggleSatellites, showDeepSky, toggleDeepSky, toggleCompare,
  } = useStore()
  const solar = mode === 'solar'
  return (
    <>
      <div className="brand">
        <h1>{t('title')}</h1>
        <span>{solar ? t('subtitle') : mode === 'stars' ? t('subtitleStars') : mode === 'galaxy' ? t('subtitleGalaxy') : mode === 'sky' ? t('subtitleSky') : t('subtitleCosmos')}</span>
      </div>
      <div className="panel toolbar">
        <div className="modes">
          <button className={solar ? 'on' : ''} onClick={() => setMode('solar')}>{t('modeSolar')}</button>
          <button className={mode === 'stars' ? 'on' : ''} onClick={() => setMode('stars')}>{t('modeStars')}</button>
          <button className={mode === 'galaxy' ? 'on' : ''} onClick={() => setMode('galaxy')}>{t('modeGalaxy')}</button>
          <button className={mode === 'cosmos' ? 'on' : ''} onClick={() => setMode('cosmos')}>{t('modeCosmos')}</button>
          <button className={mode === 'sky' ? 'on' : ''} onClick={() => setMode('sky')}>{t('modeSky')}</button>
        </div>
        {solar && <button className={realScale ? 'on' : ''} onClick={toggleScale}>{t('realScale')}</button>}
        {solar && (
          <LayerMenu
            items={[
              [t('orbits'), showOrbits, toggleOrbits],
              [t('spacecraft'), showSpacecraft, toggleSpacecraft],
              [t('smallBodies'), showSmallBodies, toggleSmallBodies],
              [t('satellites'), showSatellites, toggleSatellites],
              [t('constellations'), showConstellations, toggleConstellations],
            ]}
          />
        )}
        {solar && <HohmannButton />}
        {solar && <LightTripButton />}
        {mode === 'stars' && (
          <button className={showExoplanets ? 'on' : ''} onClick={toggleExoplanets}>{t('exoplanets')}</button>
        )}
        {mode === 'sky' && <ARButton />}
        {mode === 'sky' && <ScopeButton />}
        {mode === 'sky' && (
          <button className={showConstellations ? 'on' : ''} onClick={toggleConstellations}>{t('constellations')}</button>
        )}
        {mode === 'sky' && (
          <button className={showDeepSky ? 'on' : ''} onClick={toggleDeepSky}>{t('deepSky')}</button>
        )}

        <button className={showLabels ? 'on' : ''} onClick={toggleLabels}>{t('labels')}</button>
        <button onClick={goHome}>{t('overview')}</button>
        <TourMenu />
        <button onClick={toggleCompare} title={t('compareHint')}>{t('compare')}</button>
        <ShareMenu />
        <LowPowerButton />
        <HelpButton />
        <div className="lang">
          <button className={lang === 'tr' ? 'on' : ''} onClick={() => setLang('tr')}>TR</button>
          <button className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')}>EN</button>
        </div>
      </div>
      {solar && realScale && <div className="panel note">{t('realNote')}</div>}
      {mode === 'stars' && <div className="panel note">{t('starsNote')}</div>}
      {mode === 'galaxy' && <div className="panel note">{t('galaxyNote')}</div>}
      {mode === 'cosmos' && <div className="panel note">{t('cosmosNote')}</div>}
      {mode === 'sky' && <div className="panel note">{t('skyNote')}</div>}
    </>
  )
}

/** Güneş Sistemi katmanları: açılır onay listesi (araç çubuğu tek satırda kalsın) */
function LayerMenu({ items }: { items: [string, boolean, () => void][] }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    window.addEventListener('pointerdown', close)
    return () => window.removeEventListener('pointerdown', close)
  }, [open])
  return (
    <div className="tour-menu" ref={ref}>
      <button className={open ? 'on' : ''} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        {t('layers')} ▾
      </button>
      {open && (
        <div className="panel layer-list" role="menu">
          {items.map(([label, on, toggle]) => (
            <button key={label} role="menuitemcheckbox" aria-checked={on} className={on ? 'on' : ''} onClick={toggle}>
              <span className="check">{on ? '✓' : ''}</span>
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** Düşük güç modu düğmesi; mod kendiliğinden açılınca kısa bir uyarı gösterir */
function LowPowerButton() {
  const t = useT()
  const lowPower = useStore((s) => s.lowPower)
  const auto = useStore((s) => s.lowPowerAuto)
  const setLowPower = useStore((s) => s.setLowPower)
  const [toast, setToast] = useState(false)
  useEffect(() => {
    if (!auto) return
    setToast(true)
    const h = setTimeout(() => setToast(false), 6000)
    return () => clearTimeout(h)
  }, [auto])
  return (
    <>
      <button className={lowPower ? 'on' : ''} onClick={() => setLowPower(!lowPower)} title={t('lowPowerHint')} aria-pressed={lowPower}>
        🔋
      </button>
      {toast &&
        createPortal(
          <div className="panel ar-status" role="status">
            {t('lowPowerAuto')}
          </div>,
          document.querySelector('.app') ?? document.body,
        )}
    </>
  )
}

/** Paylaş menüsü: görünümün tam bağlantısı ve ekran görüntüsü */
function ShareMenu() {
  const t = useT()
  const lang = useStore((s) => s.lang)
  const [open, setOpen] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    window.addEventListener('pointerdown', close)
    return () => window.removeEventListener('pointerdown', close)
  }, [open])
  useEffect(() => {
    if (!msg) return
    const h = setTimeout(() => setMsg(null), 2200)
    return () => clearTimeout(h)
  }, [msg])
  const mobile = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches

  const shareLink = async () => {
    setOpen(false)
    const url = buildShareUrl()
    try {
      if (mobile && navigator.share) return void (await navigator.share({ title: document.title, url }))
      await navigator.clipboard.writeText(url)
      setMsg(t('shareCopied'))
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setMsg(t('shareFailed'))
    }
  }
  const shot = async () => {
    setOpen(false)
    try {
      const d = jdToDate(clock.jd)
      const loc = lang === 'tr' ? 'tr-TR' : 'en-US'
      const when = d.toLocaleString(loc, { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })
      const blob = await takeScreenshot(`${document.title} · ${when}`)
      const name = `evren-${d.toISOString().slice(0, 16).replace(/[:T]/g, '-')}.png`
      const file = new File([blob], name, { type: 'image/png' })
      if (mobile && navigator.canShare?.({ files: [file] })) return void (await navigator.share({ files: [file], title: document.title }))
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = name
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 5000)
      setMsg(t('shareSaved'))
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setMsg(t('shareFailed'))
    }
  }
  return (
    <div className="tour-menu" ref={ref}>
      <button className={open ? 'on' : ''} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        {t('share')} ▾
      </button>
      {open && (
        <div className="panel layer-list share-list" role="menu">
          <button role="menuitem" onClick={shareLink}>
            🔗 {t('shareLink')}
            <small>{t('shareLinkHint')}</small>
          </button>
          <button role="menuitem" onClick={shot}>
            📷 {t('shareShot')}
            <small>{t('shareShotHint')}</small>
          </button>
        </div>
      )}
      {msg && createPortal(<div className="panel ar-status" role="status">{msg}</div>, document.querySelector('.app') ?? document.body)}
    </div>
  )
}

const SB_GROUPS: [SmallBodyGroup, 'sbDwarf' | 'sbAsteroid' | 'sbComet' | 'sbInterstellar'][] = [
  ['dwarf', 'sbDwarf'], ['asteroid', 'sbAsteroid'], ['comet', 'sbComet'], ['interstellar', 'sbInterstellar'],
]

export function BodyList() {
  const t = useT()
  const lang = useStore((s) => s.lang)
  const selected = useStore((s) => s.selected)
  const select = useStore((s) => s.select)
  // Uydular yalnızca ait oldukları gezegen (ya da kendileri) seçiliyken listelenir
  const expanded = selected && BODY_MAP[selected] ? (BODY_MAP[selected].parent ?? selected) : null
  const showCraft = useStore((s) => s.showSpacecraft)
  const showSmall = useStore((s) => s.showSmallBodies)
  const showSats = useStore((s) => s.showSatellites)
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
      {/* Dünya ya da bir uydu seçiliyken öne çıkan uydular */}
      {showSats && (expanded === 'earth' || isSatellite(selected)) && (
        <div className="group">
          <h4>{t('satellites')}</h4>
          {FEATURED_SATS.map((f) => (
            <button key={f.id} className={'moon' + (selected === f.id ? ' on' : '')} onClick={() => select(f.id)}>
              <i className="craft-dot sat" style={{ background: f.color }} />
              {f.name[lang]}
            </button>
          ))}
        </div>
      )}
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
      {showSmall &&
        SB_GROUPS.map(([g, key]) => (
          <div key={g} className="group">
            <h4>{t(key)}</h4>
            {SMALL_BODIES.filter((b) => b.group === g).map((b) => (
              <button key={b.id} className={selected === b.id ? 'on' : ''} onClick={() => select(b.id)}>
                <i className="craft-dot round" style={{ borderColor: GROUP_COLOR[b.group], color: GROUP_COLOR[b.group] }} />
                {b.name[lang]}
              </button>
            ))}
          </div>
        ))}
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
          {' · '}
          <a href="https://ssd.jpl.nasa.gov/tools/sbdb_query.html" target="_blank" rel="noreferrer">
            {t('sbCredits')}: JPL SBDB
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
