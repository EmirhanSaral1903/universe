import { useEffect, useState } from 'react'
import { Scene } from './scene/Scene'
import { BodyList, Hint, TimeBar, TopBar } from './ui/Hud'
import { InfoPanel } from './ui/InfoPanel'
import { StarList, StarPanel } from './ui/Stars'
import { CosmosList, CosmosPanel } from './ui/Cosmos'
import { GalaxyList, GalaxyPanel } from './ui/Galaxy'
import { Search } from './ui/Search'
import { SkyInfo, SkyPanel } from './ui/Sky'
import { TourPlayer } from './ui/Tour'
import { ScaleCompare } from './ui/ScaleCompare'
import { ReminderToast } from './ui/Remind'
import { SkyGameOverlay } from './ui/SkyGame'
import { HohmannPanel } from './ui/Hohmann'
import { LightTripPanel } from './ui/LightTrip'
import { ScopeOverlay } from './ui/Scope'
import { SceneBoundary, WebGLError, hasWebGL } from './ui/WebGLError'
import { useStore } from './store'
import { useT } from './i18n'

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
      {!touring && (solar ? <BodyList /> : mode === 'stars' ? <StarList /> : mode === 'galaxy' ? <GalaxyList /> : mode === 'sky' ? <SkyPanel /> : <CosmosList />)}
      {!touring && (solar ? (hohmannOpen ? <HohmannPanel /> : <InfoPanel />) : mode === 'stars' ? <StarPanel /> : mode === 'galaxy' ? <GalaxyPanel /> : mode === 'sky' ? <SkyInfo /> : <CosmosPanel />)}
      {(solar || mode === 'sky') && !touring && <TimeBar />}
      <ReminderToast />
      {solar && <LightTripPanel />}
      {mode === 'sky' && !touring && <ScopeOverlay />}
      {mode === 'sky' && <SkyGameOverlay />}
      {!touring && (
        <button className="panel list-toggle" onClick={() => setListOpen((o) => !o)} aria-expanded={listOpen}>
          {listOpen ? '✕' : '☰'} {t(mode === 'sky' ? 'skyPanelButton' : 'listButton')}
        </button>
      )}
      <TourPlayer />
      <ScaleCompare />
      <Hint />
      {webgl && <Loader />}
    </div>
  )
}
