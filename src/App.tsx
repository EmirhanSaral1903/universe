import { useEffect } from 'react'
import { Scene } from './scene/Scene'
import { BodyList, Hint, TimeBar, TopBar } from './ui/Hud'
import { InfoPanel } from './ui/InfoPanel'
import { useStore } from './store'
import { useT } from './i18n'

function Loader() {
  const ready = useStore((s) => s.ready)
  const t = useT()
  return (
    <div className={'loader' + (ready ? ' done' : '')}>
      <div className="spinner" />
      <span>{t('loading')}</span>
    </div>
  )
}

export default function App() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') useStore.getState().select(null)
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
      <BodyList />
      <InfoPanel />
      <TimeBar />
      <Hint />
      <Loader />
    </div>
  )
}
