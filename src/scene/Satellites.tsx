import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Line } from '@react-three/drei'
import { Html } from '../vendor/drei-html'
import * as THREE from 'three'
import type { Line2, LineGeometry } from 'three-stdlib'
import { BODY_MAP } from '../data/bodies'
import {
  EARTH_RADIUS_KM, FEATURED_SATS, SAT_VALID_DAYS, loadSatellites, orbitClass, satVisualRadii, satellitePositionKm,
  type FeaturedSat, type SatCatalog, type SatElements,
} from '../data/satellites'
import { OBLIQUITY, heliocentric, toVisual } from '../lib/orbit'
import { effectiveRadius, view } from '../lib/scale'
import { clock, registry, useStore } from '../store'

const bindUniforms = (u: Record<string, THREE.IUniform>) => (m: THREE.ShaderMaterial | null) => {
  if (m) m.uniforms = u
}

const earthAU = new THREE.Vector3()
const earthPos = new THREE.Vector3()
const km = new THREE.Vector3()

/** Dünya'nın o anki sahne konumu ve yarıçapı */
function earthFrame() {
  heliocentric(BODY_MAP.earth.elements!, clock.jd, earthAU)
  toVisual(earthAU, earthPos)
  return effectiveRadius(BODY_MAP.earth)
}

/** Dünya merkezli km konumunu ölçeğe göre sahne konumuna çevirir */
function placeKm(v: THREE.Vector3, R: number, out: THREE.Vector3) {
  const r = v.length()
  return out.copy(v).multiplyScalar((R * satVisualRadii(r / EARTH_RADIUS_KM, view.s)) / r)
}

/** Kameranın Dünya'ya yakınlığına göre görünürlük (uzaktan bakınca uydular tek noktaya yığılmasın) */
function nearEarth(camera: THREE.Camera, R: number) {
  const d = camera.position.distanceTo(earthPos) / R
  return 1 - THREE.MathUtils.smoothstep(d, 25, 70)
}

// ---------------------------------------------------------------------------
// Tüm aktif uydular
// ---------------------------------------------------------------------------

const satVertex = /* glsl */ `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  uniform float uDays, uS, uR, uPx, uFade;
  uniform vec3 uEarth;
  attribute float aA, aE, aI, aNode, aPeri, aM, aNodeDot, aPeriDot, aMdot, aCls;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float M = mod(aM + aMdot * uDays, 6.2831853);
    float e = aE;
    float E = M + e * sin(M);
    for (int k = 0; k < 6; k++) E -= (E - e * sin(E) - M) / (1.0 - e * cos(E));
    float xp = aA * (cos(E) - e);
    float yp = aA * sqrt(1.0 - e * e) * sin(E);
    float O = aNode + aNodeDot * uDays, w = aPeri + aPeriDot * uDays;
    float cw = cos(w), sw = sin(w), cO = cos(O), sO = sin(O), cI = cos(aI), sI = sin(aI);
    // Ekvatoral (TEME) konum, Dünya yarıçapı cinsinden
    vec3 q = vec3(
      (cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp,
      (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp,
      sw * sI * xp + cw * sI * yp);
    // Ekvatoral → ekliptik → sahne
    float c = ${Math.cos(OBLIQUITY).toFixed(8)}, s = ${Math.sin(OBLIQUITY).toFixed(8)};
    vec3 ecl = vec3(q.x, c * q.y + s * q.z, -s * q.y + c * q.z);
    vec3 p = vec3(ecl.x, ecl.z, -ecl.y);
    float x = length(p);
    float g = mix(1.0 + 0.75 * log(max(x, 1.0)), x, uS);
    p = uEarth + p * (uR * g / x);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    #include <logdepthbuf_vertex>
    gl_PointSize = (aCls < 0.5 ? 1.6 : 2.2) * uPx;
    vColor = aCls < 0.5 ? vec3(0.75, 0.85, 1.0)
      : aCls < 1.5 ? vec3(0.6, 1.0, 0.7)
      : aCls < 2.5 ? vec3(1.0, 0.85, 0.45)
      : vec3(1.0, 0.6, 0.75);
    vAlpha = uFade * (aCls < 0.5 ? 0.55 : 0.85);
  }
`

const pointFragment = /* glsl */ `
  #include <common>
  #include <logdepthbuf_pars_fragment>
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    #include <logdepthbuf_fragment>
    vec2 c = gl_PointCoord - 0.5;
    float d = dot(c, c) * 4.0;
    if (d > 1.0) discard;
    gl_FragColor = vec4(vColor, vAlpha * (1.0 - d * d));
  }
`

const CLASS_INDEX = { leo: 0, meo: 1, geo: 2, heo: 3 }

function SatelliteCloud({ cat }: { cat: SatCatalog }) {
  // Açılar ortak bir referans tarihine taşınır; GPU'da yalnızca o tarihten geçen süre kullanılır
  const refJD = cat.epoch
  const geometry = useMemo(() => {
    const n = cat.sats.length
    const attr = (f: (s: SatElements) => number) => {
      const a = new Float32Array(n)
      cat.sats.forEach((s, k) => (a[k] = f(s)))
      return new THREE.BufferAttribute(a, 1)
    }
    const TWO_PI = Math.PI * 2
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
    g.setAttribute('aA', attr((s) => s.a / EARTH_RADIUS_KM))
    g.setAttribute('aE', attr((s) => s.e))
    g.setAttribute('aI', attr((s) => s.i))
    g.setAttribute('aNode', attr((s) => (s.node + s.nodeDot * (refJD - s.epoch)) % TWO_PI))
    g.setAttribute('aPeri', attr((s) => (s.peri + s.periDot * (refJD - s.epoch)) % TWO_PI))
    g.setAttribute('aM', attr((s) => {
      const dt = refJD - s.epoch
      return (s.M + s.Mdot * dt + s.Mddot * dt * dt) % TWO_PI
    }))
    g.setAttribute('aNodeDot', attr((s) => s.nodeDot))
    g.setAttribute('aPeriDot', attr((s) => s.periDot))
    g.setAttribute('aMdot', attr((s) => s.Mdot))
    g.setAttribute('aCls', attr((s) => CLASS_INDEX[orbitClass(s)]))
    return g
  }, [cat, refJD])
  const uniforms = useMemo(() => ({
    uDays: { value: 0 }, uS: { value: 0 }, uR: { value: 1 }, uPx: { value: 1 }, uFade: { value: 0 },
    uEarth: { value: new THREE.Vector3() },
  }), [])
  const points = useRef<THREE.Points>(null!)

  useFrame(({ gl, camera }) => {
    const R = earthFrame()
    const days = clock.jd - refJD
    const fade = Math.abs(days) > SAT_VALID_DAYS ? 0 : nearEarth(camera, R)
    points.current.visible = fade > 0.01
    uniforms.uDays.value = days
    uniforms.uS.value = view.s
    uniforms.uR.value = R
    uniforms.uPx.value = gl.getPixelRatio()
    uniforms.uFade.value = fade
    uniforms.uEarth.value.copy(earthPos)
  })

  return (
    <points ref={points} geometry={geometry} frustumCulled={false} renderOrder={1}>
      <shaderMaterial
        ref={bindUniforms(uniforms)}
        uniforms={uniforms}
        vertexShader={satVertex}
        fragmentShader={pointFragment}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  )
}

// ---------------------------------------------------------------------------
// Öne çıkan uydular
// ---------------------------------------------------------------------------

function markerTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  g.fillStyle = '#fff'
  // Gövde ve iki güneş paneli
  g.fillRect(26, 26, 12, 12)
  g.fillRect(6, 29, 16, 6)
  g.fillRect(42, 29, 16, 6)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** Seçili uydunun bir turluk yörüngesi; Dünya merkezli grupta çizilir */
function SatOrbit({ el, color }: { el: SatElements; color: string }) {
  const line = useRef<Line2>(null)
  const group = useRef<THREE.Group>(null!)
  const N = 180
  const initial = useMemo(() => Array.from({ length: N + 1 }, () => new THREE.Vector3()), [])
  const last = useRef(-1)

  useFrame(() => {
    const R = earthFrame()
    group.current.position.copy(earthPos)
    // Yörünge yavaş değişir; yarım saniyede bir yeniden hesapla
    const now = performance.now()
    if (!line.current || now - last.current < 500) return
    last.current = now
    const period = (Math.PI * 2) / el.Mdot
    const flat: number[] = []
    for (let k = 0; k <= N; k++) {
      satellitePositionKm(el, clock.jd + (k / N) * period, km)
      placeKm(km, R, km)
      flat.push(km.x, km.y, km.z)
    }
    ;(line.current.geometry as LineGeometry).setPositions(flat)
  })

  return (
    <group ref={group}>
      <Line ref={line} points={initial} color={color} lineWidth={1.4} transparent opacity={0.7} depthWrite={false} />
    </group>
  )
}

function FeaturedMarker({ f, el, texture }: { f: FeaturedSat; el: SatElements; texture: THREE.Texture }) {
  const lang = useStore((s) => s.lang)
  const showLabels = useStore((s) => s.showLabels)
  const showOrbits = useStore((s) => s.showOrbits)
  const active = useStore((s) => s.selected === f.id)
  const select = useStore((s) => s.select)
  const group = useRef<THREE.Group>(null!)
  const label = useRef<HTMLDivElement>(null)

  useEffect(() => {
    registry.set(f.id, group.current)
    return () => void registry.delete(f.id)
  }, [f])

  useFrame(({ camera }) => {
    const R = earthFrame()
    satellitePositionKm(el, clock.jd, km)
    group.current.position.copy(earthPos).add(placeKm(km, R, km))
    const valid = Math.abs(clock.jd - el.epoch) <= SAT_VALID_DAYS
    const fade = valid ? (active ? 1 : nearEarth(camera, R)) : 0
    group.current.visible = fade > 0.05
    if (label.current) {
      label.current.style.opacity = String(fade)
      label.current.style.pointerEvents = fade > 0.5 ? 'auto' : 'none'
    }
  }, -0.5)

  return (
    <>
      {active && showOrbits && <SatOrbit el={el} color={f.color} />}
      <group ref={group}>
        <sprite scale={active ? 0.024 : 0.018} renderOrder={6}>
          <spriteMaterial map={texture} color={f.color} sizeAttenuation={false} depthTest={false} depthWrite={false} transparent toneMapped={false} />
        </sprite>
        {showLabels && (
          <Html center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
            <div
              ref={label}
              className={'label craft satellite' + (active ? ' active' : '')}
              style={{ ['--c' as string]: f.color }}
              onClick={() => select(f.id)}
            >
              {f.name[lang]}
            </div>
          </Html>
        )}
      </group>
    </>
  )
}

/** Uydular yalnızca kamera Dünya'ya yaklaşınca (ya da bir uydu seçilince) yüklenir */
export function Satellites() {
  const show = useStore((s) => s.showSatellites)
  const selected = useStore((s) => s.selected)
  const [cat, setCat] = useState<SatCatalog | null>(null)
  const [wanted, setWanted] = useState(false)
  const texture = useMemo(markerTexture, [])

  useFrame(({ camera }) => {
    if (wanted || !show) return
    const R = earthFrame()
    if (camera.position.distanceTo(earthPos) < R * 90) setWanted(true)
  })
  const featuredSelected = FEATURED_SATS.some((f) => f.id === selected)
  useEffect(() => {
    if (!(wanted || featuredSelected)) return
    let alive = true
    loadSatellites().then((c) => alive && setCat(c))
    return () => void (alive = false)
  }, [wanted, featuredSelected])

  if (!cat) return null
  return (
    <>
      {show && <SatelliteCloud cat={cat} />}
      {FEATURED_SATS.filter((f) => show || f.id === selected).map((f) => {
        const el = cat.byNorad.get(f.norad)
        return el ? <FeaturedMarker key={f.id} f={f} el={el} texture={texture} /> : null
      })}
    </>
  )
}
