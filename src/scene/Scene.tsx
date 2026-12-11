import { Suspense } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { Bloom, EffectComposer, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { BODIES } from '../data/bodies'
import { clock, simDaysPerSecond, useStore } from '../store'
import { AsteroidBelt } from './AsteroidBelt'
import { CameraRig, HOME_POSITION } from './CameraRig'
import { Orbits } from './Orbits'
import { Planet } from './Planet'
import { Starfield } from './Starfield'
import { Sun } from './Sun'

function ClockDriver() {
  useFrame((_, dt) => {
    if (!useStore.getState().ready) useStore.getState().setReady()
    clock.jd += Math.min(dt, 0.1) * simDaysPerSecond()
  })
  return null
}

export function Scene() {
  const planets = BODIES.filter((b) => b.kind === 'planet')

  return (
    <Canvas
      camera={{ position: HOME_POSITION.toArray(), fov: 45, near: 0.05, far: 15000 }}
      dpr={[1, 2]}
      gl={{ antialias: true }}
    >
      <color attach="background" args={['#000004']} />
      <ambientLight intensity={0.05} />
      <Starfield />
      {/* Dokular yüklenene kadar askıda kalır; ClockDriver ilk karede yükleme ekranını kapatır */}
      <Suspense fallback={null}>
        <ClockDriver />
        <Sun />
        {planets.map((p) => <Planet key={p.id} body={p} />)}
      </Suspense>
      <Orbits />
      <AsteroidBelt />
      <OrbitControls makeDefault enableDamping dampingFactor={0.08} minDistance={0.15} maxDistance={2500} />
      <CameraRig />
      <EffectComposer multisampling={4}>
        <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.2} intensity={1.1} radius={0.75} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    </Canvas>
  )
}
