import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Line, useCursor, useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { BODIES, BODY_MAP, type Body } from '../data/bodies'
import { DEG, eqToScene, gmst, heliocentric, moonVisualDistance, poleToScene, toVisual, visualRadius } from '../lib/orbit'
import { ephemerisSemiMajorKm, moonOrbitPathKm, moonPositionKm } from '../lib/moonPosition'
import { effectiveRadius, moonScaleFactor } from '../lib/scale'
import { requestMoonTexture } from '../lib/moonTextures'
import { SurfaceFeatures } from './MoonFeatures'
import { bodyAxes } from '../lib/sky'
import { TEXTURES, uranusRingTexture, type TextureKey } from '../lib/textures'
import { clock, registry, simDaysPerSecond, useStore } from '../store'
import { Atmosphere } from './Atmosphere'
import { Label } from './Label'
import { Ring } from './Ring'

const tmp = new THREE.Vector3()
const greenwich = new THREE.Vector3()
const qInv = new THREE.Quaternion()

/**
 * Dünya'nın dönüş açısı yıldız zamanından: dokunun 0° boylamı (+X) Greenwich yönüne bakar.
 * Böylece uydular ve gökyüzü görünümü kıtalarla doğru hizalanır.
 */
function earthSpin(jd: number, orientation: THREE.Quaternion) {
  const th = gmst(jd)
  eqToScene(Math.cos(th), Math.sin(th), 0, greenwich)
  greenwich.applyQuaternion(qInv.copy(orientation).invert())
  return Math.atan2(-greenwich.z, greenwich.x)
}

const iauPole = new THREE.Vector3()
const iauPrime = new THREE.Vector3()
/** IAU ana meridyeninden dönüş açısı: dokunun 0° boylamı (+X) gerçek yönüne gelir (Mars) */
function iauSpin(id: string, jd: number, orientation: THREE.Quaternion) {
  bodyAxes(id, jd, iauPole, iauPrime)
  iauPrime.applyQuaternion(qInv.copy(orientation).invert())
  return Math.atan2(-iauPrime.z, iauPrime.x)
}

/** Yüksek hızlarda dönüş titrek görünmesin diye açısal hız sınırlandırılır */
function spinStep(rotationHours: number, dt: number) {
  const w = ((simDaysPerSecond() * 24) / Math.abs(rotationHours)) * Math.PI * 2
  const capped = Math.max(-2.5, Math.min(2.5, w))
  return capped * dt * Math.sign(rotationHours)
}

function useColorTexture(key: TextureKey) {
  const tex = useTexture(TEXTURES[key])
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

// ---- Yüzey malzemeleri: gerçek doku varsa onu, yoksa prosedürel dokuyu kullanır ----
function TexturedSurface({ id }: { id: TextureKey }) {
  const map = useColorTexture(id)
  return <meshStandardMaterial map={map} roughness={id === 'earth' ? 0.75 : 0.95} metalness={0} />
}

function ProceduralSurface({ id }: { id: string }) {
  const [map, setMap] = useState<THREE.Texture | null>(null)
  useEffect(() => {
    let alive = true
    requestMoonTexture(id, (t) => alive && setMap(t))
    return () => void (alive = false)
  }, [id])
  // Doku hazır olana kadar uydunun kendi rengiyle çizilir
  return (
    <meshStandardMaterial
      key={map ? 'tex' : 'flat'}
      map={map}
      color={map ? '#ffffff' : BODY_MAP[id].color}
      roughness={0.95}
      metalness={0}
    />
  )
}

function Surface({ id }: { id: string }) {
  return id in TEXTURES ? <TexturedSurface id={id as TextureKey} /> : <ProceduralSurface id={id} />
}

// ---- Dünya'nın gece yüzündeki şehir ışıkları ----
const nightVertex = /* glsl */ `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vW;
  void main() {
    vUv = uv;
    vN = normalize(mat3(modelMatrix) * normal);
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
    #include <logdepthbuf_vertex>
  }
`
const nightFragment = /* glsl */ `
  #include <logdepthbuf_pars_fragment>
  uniform sampler2D uMap;
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vW;
  void main() {
    #include <logdepthbuf_fragment>
    float d = dot(normalize(vN), normalize(-vW)); // Güneş orijinde
    float night = smoothstep(0.12, -0.18, d);
    vec3 c = texture2D(uMap, vUv).rgb;
    gl_FragColor = vec4(c * vec3(1.0, 0.85, 0.6) * night * 2.2, 1.0);
  }
`

function NightLights({ radius }: { radius: number }) {
  const map = useColorTexture('earthNight')
  return (
    <mesh raycast={() => null}>
      <sphereGeometry args={[radius * 1.001, 96, 64]} />
      <shaderMaterial
        vertexShader={nightVertex}
        fragmentShader={nightFragment}
        uniforms={{ uMap: { value: map } }}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  )
}

function Clouds({ radius, meshRef }: { radius: number; meshRef: React.RefObject<THREE.Mesh | null> }) {
  const alpha = useTexture(TEXTURES.earthClouds)
  return (
    <mesh ref={meshRef} raycast={() => null}>
      <sphereGeometry args={[radius * 1.01, 96, 64]} />
      <meshStandardMaterial color="#ffffff" alphaMap={alpha} transparent depthWrite={false} roughness={1} />
    </mesh>
  )
}

function SaturnRing({ radius }: { radius: number }) {
  const tex = useColorTexture('saturnRing')
  return <Ring inner={radius * 1.2} outer={radius * 2.32} texture={tex} />
}

// ---- Uydu yörünge çizgisi (uyduyla aynı çerçevede çizilir) ----
function MoonOrbitLine({ moon }: { moon: Body }) {
  const show = useStore((s) => s.showOrbits)
  const active = useStore((s) => s.selected === moon.id || s.selected === moon.parent)
  const group = useRef<THREE.Group>(null)
  // Yörünge şekli yıllar içinde yavaş değişir; çizgi km cinsinden bir kez hesaplanır, ölçek grupla verilir.
  const points = useMemo(() => moonOrbitPathKm(moon.id, clock.jd), [moon])
  const vf = useMemo(() => moonVisualFactor(moon), [moon])
  useFrame(() => group.current?.scale.setScalar(moonScaleFactor(vf)))
  if (!show) return null
  return (
    <group ref={group} scale={moonScaleFactor(vf)}>
      <Line points={points} color={moon.color} lineWidth={1} transparent opacity={active ? 0.45 : 0.18} depthWrite={false} />
    </group>
  )
}

/** Görsel ölçekte uydu uzaklığını (km) sahne birimine çeviren katsayı; dış merkezlilik korunur. */
function moonVisualFactor(moon: Body) {
  return moonVisualDistance(moon, BODY_MAP[moon.parent!]) / ephemerisSemiMajorKm(moon.id)
}

function MoonSlot({ moon }: { moon: Body }) {
  return (
    <>
      <MoonOrbitLine moon={moon} />
      <Planet body={moon} />
    </>
  )
}

export function Planet({ body }: { body: Body }) {
  const r = visualRadius(body)
  const group = useRef<THREE.Group>(null!)
  const spin = useRef<THREE.Mesh>(null!)
  const clouds = useRef<THREE.Mesh>(null)
  const select = useStore((s) => s.select)
  const [hover, setHover] = useState(false)
  useCursor(hover)

  const moons = useMemo(() => BODIES.filter((b) => b.parent === body.id), [body.id])
  const vf = useMemo(() => (body.parent ? moonVisualFactor(body) : 0), [body])
  const tilt = useRef<THREE.Group>(null!)
  const cloudDrift = useRef(0)
  // Dönme ekseni: IAU kutup yönü (gezegenler) ya da basit eğiklik (uydular)
  const orientation = useMemo(() => {
    const q = new THREE.Quaternion()
    if (body.pole) q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), poleToScene(body.pole[0], body.pole[1]))
    else q.setFromEuler(new THREE.Euler(0, 0, body.tiltDeg * DEG))
    return q
  }, [body])

  useEffect(() => {
    registry.set(body.id, group.current)
    return () => void registry.delete(body.id)
  }, [body.id])

  useFrame((_, dt) => {
    const g = group.current
    if (body.elements) {
      heliocentric(body.elements, clock.jd, tmp)
      toVisual(tmp, g.position)
    } else if (body.moonOrbit) {
      moonPositionKm(body.id, clock.jd, g.position).multiplyScalar(moonScaleFactor(vf))
      // Kütleçekimsel kilit: dokunun 0° boylamı (+X) gezegene bakar
      if (body.tidallyLocked) spin.current.rotation.y = Math.atan2(-g.position.z, g.position.x) + Math.PI
    }
    // Gerçek/görsel ölçek: geometri görsel yarıçapla kurulur, grup ölçeğiyle küçültülür
    tilt.current.scale.setScalar(effectiveRadius(body) / r)
    if (body.id === 'earth') {
      spin.current.rotation.y = earthSpin(clock.jd, orientation)
      // Bulutlar Dünya ile birlikte döner, üstüne yavaş bir kayma eklenir
      cloudDrift.current += dt * 0.004
      if (clouds.current) clouds.current.rotation.y = spin.current.rotation.y + cloudDrift.current
    } else if (body.id === 'mars' && simDaysPerSecond() < 0.05) {
      // Mars gerçek yönünde: yüzeydeki gezginler o an Güneş'e bakan yüzde mi, görülebilir
      spin.current.rotation.y = iauSpin('mars', clock.jd, orientation)
    } else {
      if (!body.tidallyLocked) spin.current.rotation.y += spinStep(body.rotationHours, dt)
      if (clouds.current) clouds.current.rotation.y += spinStep(body.rotationHours, dt) * 1.15 + dt * 0.004
    }
  })

  return (
    <group ref={group}>
      <group ref={tilt} quaternion={orientation}>
        <mesh
          ref={spin}
          scale={body.shape ?? 1}
          onClick={(e) => { e.stopPropagation(); select(body.id) }}
          onPointerOver={(e) => { e.stopPropagation(); setHover(true) }}
          onPointerOut={() => setHover(false)}
        >
          <sphereGeometry args={[r, body.kind === 'moon' ? 64 : 96, body.kind === 'moon' ? 48 : 64]} />
          <Surface id={body.id} />
          {body.id === 'earth' && <NightLights radius={r} />}
          {(body.id === 'moon' || body.id === 'mars') && <SurfaceFeatures body={body.id} radius={r} />}
        </mesh>
        {body.clouds && <Clouds radius={r} meshRef={clouds} />}
        {body.atmosphere && (
          <Atmosphere radius={r} color={body.atmosphere.color} intensity={body.atmosphere.intensity} />
        )}
        {body.ring === 'saturn' && <SaturnRing radius={r} />}
        {body.ring === 'uranus' && <Ring inner={r * 1.6} outer={r * 2.05} texture={uranusRingTexture()} />}
      </group>
      {/* Uydu konumları ekliptik çerçevede hesaplanır; gezegen ekseninden bağımsızdır */}
      {moons.map((m) => <MoonSlot key={m.id} moon={m} />)}
      <Label body={body} radius={r} />
    </group>
  )
}
