import { Suspense, lazy } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { Bloom, EffectComposer, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { BODIES } from '../data/bodies'
import { stepScale } from '../lib/scale'
import { clock, simDaysPerSecond, useStore } from '../store'
import { CameraRig, HOME_POSITION, ViewOffset } from './CameraRig'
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
import { Orbits } from './Orbits'
import { Planet } from './Planet'
import { DETAIL } from './galaxyModels'
import { Starfield } from './Starfield'
import { Satellites } from './Satellites'
import { SmallBodies } from './SmallBodies'
import { Spacecraft } from './Spacecraft'
import { Sun } from './Sun'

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

  return (
    <Canvas
      camera={{ position: HOME_POSITION.toArray(), fov: 45, near: 0.000001, far: 1e7 }}
      dpr={[1, DETAIL < 1 ? 1.5 : 2]}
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
        </>
      ) : (
        <Suspense fallback={null}>
          {mode === 'stars' ? <StarMap /> : mode === 'galaxy' ? <GalaxyMap /> : mode === 'sky' ? <SkyView /> : <CosmosMap />}
        </Suspense>
      )}
      <OrbitControls makeDefault enabled={mode !== 'sky'} enableDamping dampingFactor={0.08} minDistance={0.001} maxDistance={12000} />
      <CameraRig />
      <ViewOffset />
      <Capture />
      <EffectComposer multisampling={4}>
        <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.2} intensity={1.1} radius={0.75} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    </Canvas>
  )
}
