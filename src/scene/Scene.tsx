import { Suspense, lazy, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { Bloom, EffectComposer, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { BODIES } from '../data/bodies'
import { stepScale } from '../lib/scale'
import { clock, simDaysPerSecond, useStore } from '../store'
import { CameraRig, HOME_POSITION, ViewOffset } from './CameraRig'
import { Orbits } from './Orbits'
import { Planet } from './Planet'
import { DETAIL } from './galaxyModels'
import { Starfield } from './Starfield'
import { Satellites } from './Satellites'
import { SmallBodies } from './SmallBodies'
import { HohmannView } from './Hohmann'
import { LightTripDriver } from './LightTrip'
import { Spacecraft } from './Spacecraft'
import { Sun } from './Sun'
import { capture } from '../lib/share'

/** Ekran görüntüsü istenince son işlemden (EffectComposer, öncelik 1) hemen sonra tuvali okur */
function Capture() {
  useFrame(({ gl }) => {
    const req = capture.request
    if (!req) return
    capture.request = null
    req(gl.domElement)
  }, 2)
  return null
}

/**
 * Kare hızı ölçer: sayfa açıldıktan sonra kare hızı uzun süre 24'ün altında kalırsa düşük güç moduna geçer.
 * Kullanıcı modu daha önce kendisi kapattıysa dokunmaz.
 */
function FpsGuard() {
  const st = useRef({ t0: 0, frames: 0, slow: 0, since: performance.now() })
  useFrame(() => {
    const s = useStore.getState()
    if (s.lowPower || localStorage.getItem('lowPower') === '0' || document.hidden) {
      st.current.frames = 0
      st.current.t0 = 0
      return
    }
    const now = performance.now()
    if (now - st.current.since < 6000) return // dokular ve veri yüklenirken ölçme
    if (!st.current.t0) st.current.t0 = now
    st.current.frames++
    const span = now - st.current.t0
    if (span < 3000) return
    const fps = (st.current.frames * 1000) / span
    st.current.slow = fps < 24 ? st.current.slow + 1 : 0
    st.current.frames = 0
    st.current.t0 = now
    if (st.current.slow >= 2) s.setLowPower(true, true)
  })
  return null
}

// Güneş Sistemi dışındaki görünümler ayrı parçalarda: ilk açılışta indirilmez
const StarMap = lazy(() => import('./StarMap').then((m) => ({ default: m.StarMap })))
const GalaxyMap = lazy(() => import('./GalaxyMap').then((m) => ({ default: m.GalaxyMap })))
const SkyView = lazy(() => import('./SkyView').then((m) => ({ default: m.SkyView })))
const CosmosMap = lazy(() => import('./CosmosMap').then((m) => ({ default: m.CosmosMap })))

function ScaleDriver() {
  useFrame((_, dt) => {
    stepScale(useStore.getState().realScale ? 1 : 0, Math.min(dt, 0.1))
  })
  return null
}

function ClockDriver() {
  useFrame((_, dt) => {
    if (!useStore.getState().ready) useStore.getState().setReady()
    clock.jd += Math.min(dt, 0.1) * simDaysPerSecond()
  })
  return null
}

export function Scene() {
  const planets = BODIES.filter((b) => b.kind === 'planet')
  const mode = useStore((s) => s.mode)
  const lowPower = useStore((s) => s.lowPower)
  const lightTrip = useStore((s) => s.lightTrip)

  return (
    <Canvas
      camera={{ position: HOME_POSITION.toArray(), fov: 45, near: 0.000001, far: 1e7 }}
      dpr={lowPower ? 1 : [1, DETAIL < 1 ? 1.5 : 2]}
      gl={{ antialias: true, logarithmicDepthBuffer: true }}
      onCreated={(state) => {
        // Yalnızca geliştirme: tarayıcı konsolundan sahneyi incelemek için
        if (import.meta.env.DEV) (window as unknown as { __r3f: unknown }).__r3f = state
        // Bağlam kaybolur ve birkaç saniyede geri gelmezse siyah ekran yerine hata ekranı
        const el = state.gl.domElement
        let timer = 0
        el.addEventListener('webglcontextlost', () => {
          timer = window.setTimeout(() => window.dispatchEvent(new Event('evren:webgl-lost')), 3000)
        })
        el.addEventListener('webglcontextrestored', () => clearTimeout(timer))
      }}
    >
      <color attach="background" args={['#000004']} />
      <ambientLight intensity={0.05} />
      <ScaleDriver />
      <Starfield />
      {mode === 'solar' ? (
        <>
          {/* Dokular yüklenene kadar askıda kalır; ClockDriver ilk karede yükleme ekranını kapatır */}
          <Suspense fallback={null}>
            <ClockDriver />
            <Sun />
            {planets.map((p) => <Planet key={p.id} body={p} />)}
          </Suspense>
          <Orbits />
          <SmallBodies />
          <Satellites />
          <Spacecraft />
          <HohmannView />
          <LightTripDriver />
        </>
      ) : (
        <Suspense fallback={null}>
          {mode === 'stars' ? <StarMap /> : mode === 'galaxy' ? <GalaxyMap /> : mode === 'sky' ? <SkyView /> : <CosmosMap />}
        </Suspense>
      )}
      <OrbitControls makeDefault enabled={mode !== 'sky' && !lightTrip} enableDamping dampingFactor={0.08} minDistance={0.001} maxDistance={12000} />
      <CameraRig />
      <ViewOffset />
      <Capture />
      <FpsGuard />
      {/* Düşük güç modunda ışıma ve çoklu örnekleme kapalı; ton eşleme aynı kalır ki renkler değişmesin */}
      {lowPower ? (
        <EffectComposer key="low" multisampling={0}>
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
      ) : (
        <EffectComposer key="high" multisampling={4}>
          <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.2} intensity={1.1} radius={0.75} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
      )}
    </Canvas>
  )
}
