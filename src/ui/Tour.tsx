import { useEffect, useMemo, useRef, useState } from 'react'
import { loadCatalog } from '../data/stars'
import { TOURS, TOUR_MAP, type TourTarget } from '../data/tours'
import { useT } from '../i18n'
import { clock, siteFrame, skyLook, useStore } from '../store'
import { altAz, observerAU, worldDirection } from '../lib/sky'
import { poleToScene } from '../lib/orbit'
import { Vector3 } from 'three'

const DEFAULT_SECONDS = 8

/** Adımın hedefine geç: görünümü değiştir ve seçimi yap; kamera uçuşunu ilgili görünüm üstlenir */
export function applyTarget(t: TourTarget) {
  const st = useStore.getState()
  if (t.mode === 'compare') {
    st.setCompare(t.a, t.b)
    if (!st.compareOpen) st.toggleCompare()
    return
  }
  if (st.compareOpen) st.toggleCompare()
  st.setMode(t.mode)
  const s = useStore.getState()
  switch (t.mode) {
    case 'solar':
      if (s.realScale) s.toggleScale()
      if (t.home) s.goHome()
      else if (t.body) {
        if (!s.showSpacecraft) s.toggleSpacecraft()
        s.select(t.body)
      }
      break
    case 'stars':
      if (t.home) return s.goHome()
      loadCatalog().then((cat) => {
        const now = useStore.getState()
        if (now.mode !== 'stars') return
        let i = -1
        if (t.sun) i = 0
        else if (t.hip) i = cat.stars.findIndex((x) => x.hip === t.hip)
        else if (t.host) i = cat.hosts.find((h) => h.name === t.host)?.star ?? -1
        if (i < 0) return
        now.selectStar(i)
        const k = t.planet ? cat.planets.findIndex((p) => p.name === t.planet) : -1
        now.selectPlanet(k >= 0 ? k : null)
      })
      break
    case 'galaxy':
      if (t.home) s.goHome()
      else if (t.object) s.selectGalaxy(t.object)
      break
    case 'cosmos':
      if (t.home) s.goHome()
      else if (t.object) s.selectCosmos(t.object)
      break
    case 'sky':
      // Tarihî adımlar: gözlem yeri kaydedilmeden değişir, dünya Dünya'ya döner
      if (t.place) useStore.setState({ observer: { place: 'tour', lat: t.place.lat, lon: t.place.lon }, tourPlace: t.place.name, skyWorld: 'earth' })
      else if (useStore.getState().skyWorld !== 'earth') useStore.setState({ skyWorld: 'earth' })
      useStore.setState({ skyGuest: t.guest ?? null, ...(t.comet !== undefined ? { skyComet: t.comet } : {}), starYears: 0 })
      if (t.jd != null) {
        clock.jd = t.jd
        s.setSpeed(0)
        if (s.paused) s.togglePause()
        if (s.reverse) s.toggleReverse()
      }
      skyLook.follow = t.follow ?? null
      if (t.body || t.ra != null) {
        // Yön adımın anında ve yerinde hesaplanır
        const f = siteFrame(clock.jd)
        const v = t.body ? (() => { const o = observerAU('earth', f, clock.jd); const d = new Vector3(); worldDirection(t.body!, clock.jd, o, d); return d })() : poleToScene(t.ra!, t.dec!)
        const p = altAz(v, f)
        skyLook.target = { az: p.az, alt: Math.max(p.alt, 5) }
      } else if (t.az != null && t.alt != null) skyLook.target = { az: t.az, alt: Math.max(t.alt, 5) }
      if (t.fov) skyLook.fov = t.fov
      s.selectSky(t.dso ?? null)
      break
  }
}

/** Araç çubuğundaki "Turlar" düğmesi ve açılan liste */
export function TourMenu() {
  const t = useT()
  const lang = useStore((s) => s.lang)
  const startTour = useStore((s) => s.startTour)
  const active = useStore((s) => s.tour != null)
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
      <button className={open || active ? 'on' : ''} onClick={() => setOpen((o) => !o)}>
        ▶ {t('tours')}
      </button>
      {open && (
        <div className="panel tour-list">
          {TOURS.map((tour) => (
            <button
              key={tour.id}
              onClick={() => {
                setOpen(false)
                startTour(tour.id)
              }}
            >
              <strong>{tour.name[lang]}</strong>
              <span>{tour.summary[lang]}</span>
              {!tour.build && (
                <small>
                  {tour.steps.length} {t('tourSteps')}
                </small>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** Tur sürerken ekranın altında açıklama kartı ve denetimler */
export function TourPlayer() {
  const t = useT()
  const lang = useStore((s) => s.lang)
  const id = useStore((s) => s.tour)
  const step = useStore((s) => s.tourStep)
  const paused = useStore((s) => s.tourPaused)
  const { setTourStep, stopTour, toggleTourPause } = useStore.getState()
  const [elapsed, setElapsed] = useState(0)
  const tour = id ? TOUR_MAP[id] : null
  // Dinamik turların adımları tur başlarken bir kez üretilir
  const steps = useMemo(() => (tour ? (tour.build ? tour.build() : tour.steps) : []), [tour])
  const current = steps[step]

  // Adım değişince hedefe geç ve sayacı sıfırla
  useEffect(() => {
    if (!current) return
    applyTarget(current.target)
    setElapsed(0)
  }, [current])

  // Sayaç: süre dolunca sonraki adıma geç (son adımda durur)
  useEffect(() => {
    if (!tour || paused) return
    const h = setInterval(() => setElapsed((e) => e + 0.1), 100)
    return () => clearInterval(h)
  }, [tour, paused, step])

  const duration = current?.seconds ?? DEFAULT_SECONDS
  useEffect(() => {
    if (!tour || elapsed < duration) return
    if (step < steps.length - 1) setTourStep(step + 1)
  }, [elapsed, duration, step, tour, steps, setTourStep])

  // Klavye: ← → adımlar, Esc turu bitirir
  useEffect(() => {
    if (!tour) return
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'INPUT') return
      if (e.key === 'ArrowRight') setTourStep(Math.min(step + 1, steps.length - 1))
      else if (e.key === 'ArrowLeft') setTourStep(Math.max(step - 1, 0))
      else if (e.key === 'Escape') stopTour()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [tour, step, steps, setTourStep, stopTour])

  if (!tour || !current) return null
  const last = step === steps.length - 1
  return (
    <div className="panel tour-player" role="region" aria-label={tour.name[lang]}>
      <div className="tour-head">
        <span className="tour-name">{tour.name[lang]}</span>
        <span className="tour-count">
          {step + 1} / {steps.length}
        </span>
        <button className="close" onClick={stopTour} aria-label={t('close')}>×</button>
      </div>
      <h3>{current.title[lang]}</h3>
      <p>{current.text[lang]}</p>
      <div className="tour-progress">
        {steps.map((_, k) => (
          <button
            key={k}
            className={k < step ? 'done' : k === step ? 'on' : ''}
            onClick={() => setTourStep(k)}
            aria-label={`${k + 1}`}
          >
            {k === step && <i style={{ width: `${Math.min(100, (elapsed / duration) * 100)}%` }} />}
          </button>
        ))}
      </div>
      <div className="tour-controls">
        <button onClick={() => setTourStep(Math.max(step - 1, 0))} disabled={step === 0} aria-label={t('tourPrev')}>‹</button>
        <button onClick={toggleTourPause} aria-label={paused ? t('play') : t('pause')}>{paused ? '▶' : '❚❚'}</button>
        {last ? (
          <button className="on" onClick={stopTour}>{t('tourEnd')}</button>
        ) : (
          <button onClick={() => setTourStep(step + 1)} aria-label={t('tourNext')}>›</button>
        )}
      </div>
    </div>
  )
}
