import { useEffect } from 'react'
import { Scene } from './scene/Scene'
import { BodyList, Hint, TimeBar, TopBar } from './ui/Hud'
import { InfoPanel } from './ui/InfoPanel'
import { StarList, StarPanel } from './ui/Stars'
import { GalaxyList, GalaxyPanel } from './ui/Galaxy'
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
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        useStore.getState().select(null)
        useStore.getState().selectStar(null)
        useStore.getState().selectGalaxy(null)
      }
      if (e.key === ' ' && (e.target as HTMLElement).tagName !== 'BUTTON') {
        e.preventDefault()
        useStore.getState().togglePause()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="app">
      <Scene />
      <TopBar />
      {solar ? <BodyList /> : mode === 'stars' ? <StarList /> : <GalaxyList />}
      {solar ? <InfoPanel /> : mode === 'stars' ? <StarPanel /> : <GalaxyPanel />}
      {solar && <TimeBar />}
      <Hint />
      <Loader />
    </div>
  )
}
