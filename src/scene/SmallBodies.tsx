import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Line } from '@react-three/drei'
import { Html } from '../vendor/drei-html'
import * as THREE from 'three'
import type { Line2, LineGeometry } from 'three-stdlib'
import {
  GROUP_COLOR, LN_A0, LN_A1, SMALL_BODIES, loadAsteroids, smallBodyHelioAU, smallBodyPath,
  type AsteroidData, type SmallBody,
} from '../data/smallBodies'
import { toVisual } from '../lib/orbit'
import { view } from '../lib/scale'
import { clock, registry, useStore } from '../store'
import { craftRadius } from './Spacecraft'

/** Görsel ölçekte büyütülmüş Güneş'in içine düşen konumlar yüzeyin dışına itilir */
const SUN_CLEARANCE = 6 * 1.12

function helioToScene(au: THREE.Vector3, out: THREE.Vector3) {
  toVisual(au, out)
  const min = SUN_CLEARANCE * (1 - view.s)
  const r = out.length()
  if (r > 0 && r < min) out.multiplyScalar(min / r)
  return out
}

/** R3F 9 uniform nesnelerini kopyaladığından, paylaşılan nesneyi malzemeye doğrudan bağla */
const bindUniforms = (u: Record<string, THREE.IUniform>) => (m: THREE.ShaderMaterial | null) => {
  if (m) m.uniforms = u
}

// ---------------------------------------------------------------------------
// Toplu asteroitler: konumlar her karede ekran kartında Kepler denklemiyle çözülür
// ---------------------------------------------------------------------------

const asteroidVertex = /* glsl */ `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  uniform float uDays;
  uniform float uS;
  uniform float uPx;
  attribute float aLnA, aE, aI, aNode, aPeri, aM, aCls, aH;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float a = exp(mix(${LN_A0.toFixed(8)}, ${LN_A1.toFixed(8)}, aLnA));
    float e = aE;
    float n = 0.01720209895 / (a * sqrt(a));
    float M = mod(aM * 6.2831853 + n * uDays, 6.2831853);
    if (M > 3.14159265) M -= 6.2831853;
    float E = M + 0.85 * e * sign(M);
    for (int k = 0; k < 12; k++) E -= (E - e * sin(E) - M) / (1.0 - e * cos(E));
    float xp = a * (cos(E) - e);
    float yp = a * sqrt(1.0 - e * e) * sin(E);
    float I = aI * 3.14159265, O = aNode * 6.2831853, w = aPeri * 6.2831853;
    float cw = cos(w), sw = sin(w), cO = cos(O), sO = sin(O), cI = cos(I), sI = sin(I);
    float x = (cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp;
    float y = (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp;
    float z = sw * sI * xp + cw * sI * yp;
    vec3 p = vec3(x, z, -y);
    float r = length(p);
    p *= mix(40.0 * pow(r, 0.6), r * 100.0, uS) / r;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    #include <logdepthbuf_vertex>
    float H = aH * 25.5;
    gl_PointSize = clamp(2.4 - (H - 9.0) * 0.16, 1.0, 3.4) * uPx;
    // Sınıf renkleri: Dünya'ya yakın, ana kuşak, Truva, Kentaur, Neptün ötesi
    vColor = aCls < 0.5 ? vec3(1.0, 0.62, 0.42)
      : aCls < 1.5 ? vec3(0.86, 0.8, 0.7)
      : aCls < 2.5 ? vec3(0.72, 0.9, 0.62)
      : aCls < 3.5 ? vec3(0.95, 0.85, 0.5)
      : vec3(0.6, 0.78, 1.0);
    vAlpha = aCls > 3.5 ? 0.45 : aCls < 0.5 ? 0.6 : 0.22;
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
    gl_FragColor = vec4(vColor, vAlpha * (1.0 - d));
  }
`

function AsteroidField({ data }: { data: AsteroidData }) {
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(data.n * 3), 3))
    const u16 = (a: Uint16Array) => new THREE.BufferAttribute(a, 1, true)
    g.setAttribute('aLnA', u16(data.lnA))
    g.setAttribute('aE', u16(data.e))
    g.setAttribute('aI', u16(data.i))
    g.setAttribute('aNode', u16(data.node))
    g.setAttribute('aPeri', u16(data.peri))
    g.setAttribute('aM', u16(data.M))
    g.setAttribute('aCls', new THREE.BufferAttribute(data.cls, 1, false))
    g.setAttribute('aH', new THREE.BufferAttribute(data.H, 1, true))
    return g
  }, [data])
  const uniforms = useMemo(() => ({ uDays: { value: 0 }, uS: { value: 0 }, uPx: { value: 1 } }), [])

  useFrame(({ gl }) => {
    uniforms.uDays.value = clock.jd - data.refJD
    uniforms.uS.value = view.s
    uniforms.uPx.value = gl.getPixelRatio()
  })

  return (
    <points geometry={geometry} frustumCulled={false} renderOrder={1}>
      <shaderMaterial
        ref={bindUniforms(uniforms)}
        uniforms={uniforms}
        vertexShader={asteroidVertex}
        fragmentShader={pointFragment}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  )
}

// ---------------------------------------------------------------------------
// Kuyruklu yıldız kuyrukları: düz mavi iyon kuyruğu ve kıvrık, sarımsı toz kuyruğu
// ---------------------------------------------------------------------------

const tailVertex = /* glsl */ `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  uniform vec3 uAnti, uBack, uP1, uP2, uColor;
  uniform float uLen, uCurve, uWidth, uOpacity, uProj;
  attribute float aT;
  attribute vec2 aJ;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float t = aT;
    vec3 p = uAnti * uLen * t + uBack * uLen * uCurve * t * t
      + (uP1 * aJ.x + uP2 * aJ.y) * uLen * uWidth * (0.04 + t);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    #include <logdepthbuf_vertex>
    float size = uLen * uWidth * (0.12 + 0.9 * t);
    gl_PointSize = clamp(size * uProj / -mv.z, 1.0, 40.0);
    vColor = uColor;
    vAlpha = uOpacity * pow(1.0 - t, 1.3) * 0.09;
  }
`

const TAIL_N = 900

function tailGeometry() {
  const t = new Float32Array(TAIL_N)
  const j = new Float32Array(TAIL_N * 2)
  for (let i = 0; i < TAIL_N; i++) {
    t[i] = Math.pow(Math.random(), 1.25)
    // Gauss benzeri yayılma
    const r = Math.sqrt(-2 * Math.log(1 - Math.random() * 0.999)) * 0.5
    const a = Math.random() * Math.PI * 2
    j.set([Math.cos(a) * r, Math.sin(a) * r], i * 2)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TAIL_N * 3), 3))
  g.setAttribute('aT', new THREE.BufferAttribute(t, 1))
  g.setAttribute('aJ', new THREE.BufferAttribute(j, 2))
  return g
}

const sunDir = new THREE.Vector3()
const vel = new THREE.Vector3()
const helioA = new THREE.Vector3()
const helioB = new THREE.Vector3()
const tmp = new THREE.Vector3()

function CometTail({ id, groupRef }: { id: string; groupRef: React.RefObject<THREE.Group> }) {
  const geometry = useMemo(tailGeometry, [])
  const mk = (color: string, curve: number, width: number) => ({
    uAnti: { value: new THREE.Vector3() }, uBack: { value: new THREE.Vector3() },
    uP1: { value: new THREE.Vector3() }, uP2: { value: new THREE.Vector3() },
    uColor: { value: new THREE.Color(color) },
    uLen: { value: 0 }, uCurve: { value: curve }, uWidth: { value: width }, uOpacity: { value: 0 }, uProj: { value: 600 },
  })
  const ion = useMemo(() => mk('#7fb8ff', 0, 0.018), [])
  const dust = useMemo(() => mk('#fff1d6', 0.25, 0.045), [])
  const visible = useRef<THREE.Group>(null!)

  useFrame(({ camera, size }) => {
    const g = groupRef.current
    if (!g) return
    const au = smallBodyHelioAU(id, clock.jd, helioA)
    const r = au.length()
    // Etkinlik: ~5 AU içinde buzlar süblimleşmeye başlar
    const act = Math.pow(Math.max(0, Math.min(1, (5 - r) / 4.2)), 2)
    visible.current.visible = act > 0.01
    if (act <= 0.01) return
    sunDir.copy(g.position).normalize() // Güneş'ten dışarı doğru
    smallBodyHelioAU(id, clock.jd + 1, helioB)
    vel.copy(helioB).sub(au)
    // Toz kuyruğu yörüngede geride kalır: hızın tersine, kuyruğa dik bileşen
    const back = tmp.copy(vel).multiplyScalar(-1)
    back.addScaledVector(sunDir, -back.dot(sunDir)).normalize()
    const p1 = new THREE.Vector3().crossVectors(sunDir, back).normalize()
    const len = THREE.MathUtils.lerp(3 + 16 * act, 100 * (0.05 + 0.5 * act), view.s)
    const proj = size.height / (2 * Math.tan(((camera as THREE.PerspectiveCamera).fov * Math.PI) / 360))
    for (const u of [ion, dust]) {
      u.uAnti.value.copy(sunDir)
      u.uBack.value.copy(back)
      u.uP1.value.copy(p1)
      u.uP2.value.copy(back)
      u.uLen.value = len
      u.uOpacity.value = act
      u.uProj.value = proj
    }
  })

  return (
    <group ref={visible}>
      {[dust, ion].map((u, k) => (
        <points key={k} geometry={geometry} frustumCulled={false} renderOrder={2}>
          <shaderMaterial
            ref={bindUniforms(u)}
            uniforms={u}
            vertexShader={tailVertex}
            fragmentShader={pointFragment}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </points>
      ))}
    </group>
  )
}

// ---------------------------------------------------------------------------
// Adı geçen cisimler: işaret, etiket, yörünge
// ---------------------------------------------------------------------------

function ringTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  g.strokeStyle = '#fff'
  g.fillStyle = '#fff'
  g.lineWidth = 5
  g.beginPath()
  g.arc(32, 32, 15, 0, Math.PI * 2)
  g.stroke()
  g.beginPath()
  g.arc(32, 32, 6, 0, Math.PI * 2)
  g.fill()
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function OrbitLine({ b, active }: { b: SmallBody; active: boolean }) {
  const path = useMemo(() => smallBodyPath(b.id), [b])
  const points = useMemo(() => path.map((p) => helioToScene(p, new THREE.Vector3())), [path])
  const line = useRef<Line2>(null)
  const seen = useRef(view.version)
  useFrame(() => {
    if (seen.current === view.version || !line.current) return
    seen.current = view.version
    const flat: number[] = []
    for (const p of path) {
      const v = helioToScene(p, tmp)
      flat.push(v.x, v.y, v.z)
    }
    ;(line.current.geometry as LineGeometry).setPositions(flat)
  })
  const color = GROUP_COLOR[b.group]
  return (
    <Line
      ref={line}
      points={points}
      color={color}
      lineWidth={active ? 1.5 : 1}
      transparent
      opacity={active ? 0.75 : 0.16}
      depthWrite={false}
    />
  )
}

const helio = new THREE.Vector3()

function Body({ b, texture }: { b: SmallBody; texture: THREE.Texture }) {
  const lang = useStore((s) => s.lang)
  const showLabels = useStore((s) => s.showLabels)
  const showOrbits = useStore((s) => s.showOrbits)
  const active = useStore((s) => s.selected === b.id)
  const select = useStore((s) => s.select)
  const group = useRef<THREE.Group>(null!)
  const label = useRef<HTMLDivElement>(null)
  const color = GROUP_COLOR[b.group]

  useEffect(() => {
    registry.set(b.id, group.current)
    return () => void registry.delete(b.id)
  }, [b])

  useFrame(({ camera }) => {
    const g = group.current
    helioToScene(smallBodyHelioAU(b.id, clock.jd, helio), g.position)
    if (label.current) {
      const r = g.position.length()
      const near = active || r > 250 || camera.position.distanceTo(g.position) < Math.max(25, r * 0.5)
      label.current.style.opacity = near ? '1' : '0'
      label.current.style.pointerEvents = near ? 'auto' : 'none'
    }
  }, -0.5)

  // Cüce gezegenlerin yörüngeleri her zaman soluk; diğerleri yalnızca seçiliyken
  const orbit = showOrbits && (active || b.group === 'dwarf')

  return (
    <>
      {orbit && <OrbitLine b={b} active={active} />}
      <group ref={group}>
        <sprite scale={active ? 0.022 : 0.016} renderOrder={6} onClick={(e) => (e.stopPropagation(), select(b.id))}>
          <spriteMaterial map={texture} color={color} sizeAttenuation={false} depthTest={false} depthWrite={false} transparent toneMapped={false} />
        </sprite>
        {showLabels && (
          <Html center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
            <div
              ref={label}
              className={'label craft small-body' + (active ? ' active' : '')}
              style={{ ['--c' as string]: color }}
              onClick={() => select(b.id)}
            >
              {b.name[lang]}
            </div>
          </Html>
        )}
        {b.tail && <CometTail id={b.id} groupRef={group} />}
      </group>
    </>
  )
}

/** Kamera odaklanma yarıçapı: uzay araçları gibi noktasal */
export const smallBodyRadius = craftRadius

export function SmallBodies() {
  const show = useStore((s) => s.showSmallBodies)
  const selected = useStore((s) => s.selected)
  const [data, setData] = useState<AsteroidData | null>(null)
  const texture = useMemo(ringTexture, [])
  useEffect(() => {
    if (!show) return
    let alive = true
    loadAsteroids().then((d) => alive && setData(d))
    return () => void (alive = false)
  }, [show])
  // Katman kapalıyken bile seçili cisim gösterilsin (aramadan seçilebilir)
  const list = show ? SMALL_BODIES : SMALL_BODIES.filter((b) => b.id === selected)
  return (
    <>
      {show && data && <AsteroidField data={data} />}
      {list.map((b) => <Body key={b.id} b={b} texture={texture} />)}
    </>
  )
}
