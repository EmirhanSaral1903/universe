import { Suspense, lazy, useEffect, useState } from 'react'
import { Scene } from './scene/Scene'
import { BodyList, Hint, TimeBar, TopBar } from './ui/Hud'
import { InfoPanel } from './ui/InfoPanel'
import { Search } from './ui/Search'
import { TourPlayer } from './ui/Tour'
import { ReminderToast } from './ui/Remind'
import { Welcome } from './ui/Welcome'
import { SceneBoundary, WebGLError, hasWebGL } from './ui/WebGLError'
import { useStore } from './store'
import { useT } from './i18n'

// Görünüme özgü paneller ve ara sıra açılan araçlar ayrı parçalarda: ilk yükleme küçük kalsın
const pick = <M, K extends keyof M>(load: () => Promise<M>, key: K) =>
  lazy(() => load().then((m) => ({ default: m[key] as unknown as React.ComponentType })))
const StarList = pick(() => import('./ui/Stars'), 'StarList')
const StarPanel = pick(() => import('./ui/Stars'), 'StarPanel')
const CosmosList = pick(() => import('./ui/Cosmos'), 'CosmosList')
const CosmosPanel = pick(() => import('./ui/Cosmos'), 'CosmosPanel')
const GalaxyList = pick(() => import('./ui/Galaxy'), 'GalaxyList')
const GalaxyPanel = pick(() => import('./ui/Galaxy'), 'GalaxyPanel')
const SkyPanel = pick(() => import('./ui/Sky'), 'SkyPanel')
const SkyInfo = pick(() => import('./ui/Sky'), 'SkyInfo')
const ScaleCompare = pick(() => import('./ui/ScaleCompare'), 'ScaleCompare')
const SkyGameOverlay = pick(() => import('./ui/SkyGame'), 'SkyGameOverlay')
const HohmannPanel = pick(() => import('./ui/Hohmann'), 'HohmannPanel')
const LightTripPanel = pick(() => import('./ui/LightTrip'), 'LightTripPanel')
const ScopeOverlay = pick(() => import('./ui/Scope'), 'ScopeOverlay')

function Loader() {
  // Yükleme ekranı yalnızca dokuları bekleyen Güneş Sistemi görünümü içindir
  const ready = useStore((s) => s.ready || s.mode !== 'solar')
  const t = useT()
  return (
    <div className={'loader' + (ready ? ' done' : '')}>
      <div className="spinner" />
      <span>{t('loading')}</span>
    </div>
  )
}

export default function App() {
  const mode = useStore((s) => s.mode)
  const solar = mode === 'solar'
  const touring = useStore((s) => s.tour != null)
  const hohmannOpen = useStore((s) => s.hohmannOpen)
  const lightTrip = useStore((s) => s.lightTrip != null)
  const compareOpen = useStore((s) => s.compareOpen)
  const skyGame = useStore((s) => s.skyGame != null)
  const scope = useStore((s) => s.scope != null)
  const [webgl] = useState(hasWebGL)
  // Dar ekranlarda liste/panel alttan açılan bir sayfa olarak gösterilir; bir seçim yapılınca kapanır
  const [listOpen, setListOpen] = useState(false)
  useEffect(
    () =>
      useStore.subscribe((s, p) => {
        if (
          s.mode !== p.mode || s.selected !== p.selected || s.selectedStar !== p.selectedStar || s.selectedGalaxy !== p.selectedGalaxy ||
          s.selectedCosmos !== p.selectedCosmos || s.skySelected !== p.skySelected || s.skyPass !== p.skyPass || s.skyMeteor !== p.skyMeteor
        )
          setListOpen(false)
      }),
    [],
  )
  const t = useT()
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !useStore.getState().tour) {
        useStore.getState().select(null)
        useStore.getState().selectStar(null)
        useStore.getState().selectGalaxy(null)
      }
      const tag = (e.target as HTMLElement).tagName
      if (tag === 'INPUT') return
      if (e.key === ' ' && tag !== 'BUTTON') {
        e.preventDefault()
        useStore.getState().togglePause()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className={'app' + (listOpen ? ' list-open' : '')}>
      {webgl ? (
        <SceneBoundary>
          <Scene />
        </SceneBoundary>
      ) : (
        <WebGLError />
      )}
      <TopBar />
      <Search />
      {/* Tur sırasında yan paneller kapanır; açıklamayı tur kartı verir */}
      <Suspense fallback={null}>
      {!touring && (solar ? <BodyList /> : mode === 'stars' ? <StarList /> : mode === 'galaxy' ? <GalaxyList /> : mode === 'sky' ? <SkyPanel /> : <CosmosList />)}
      {!touring && (solar ? (hohmannOpen ? <HohmannPanel /> : <InfoPanel />) : mode === 'stars' ? <StarPanel /> : mode === 'galaxy' ? <GalaxyPanel /> : mode === 'sky' ? <SkyInfo /> : <CosmosPanel />)}
      </Suspense>
      {(solar || mode === 'sky') && !touring && <TimeBar />}
      <ReminderToast />
      <Suspense fallback={null}>
        {solar && lightTrip && <LightTripPanel />}
        {mode === 'sky' && !touring && scope && <ScopeOverlay />}
        {mode === 'sky' && skyGame && <SkyGameOverlay />}
        {compareOpen && <ScaleCompare />}
      </Suspense>
      {!touring && (
        <button className="panel list-toggle" onClick={() => setListOpen((o) => !o)} aria-expanded={listOpen}>
          {listOpen ? '✕' : '☰'} {t(mode === 'sky' ? 'skyPanelButton' : 'listButton')}
        </button>
      )}
      <TourPlayer />
      <Hint />
      {!touring && <Welcome />}
      {webgl && <Loader />}
    </div>
  )
}
