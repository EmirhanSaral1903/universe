import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import {
  COSMOS_MAP, COSMOS_OBJECTS, OBSERVABLE_RADIUS, cosmosPosition, loadGalaxies, type CosmosObject, type GalaxyCatalog,
} from '../data/cosmos'
import { GAL } from '../lib/galactic'
import { useStore } from '../store'
import { DETAIL } from './galaxyModels'

// ---------------------------------------------------------------------------------------------
// Gerçek galaksiler (2MRS): parlaklık kameraya uzaklıktan hesaplanır, yakından bakınca gerçek boyutlarında
// ---------------------------------------------------------------------------------------------
const galaxyVertex = /* glsl */ `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  attribute float absK;
  attribute vec3 color;
  uniform float uProj;
  varying vec3 vColor;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float dist = max(-mv.z, 1e-3);
    // Kameradan görünen K kadiri (uzaklık milyon ışık yılı → parsek)
    float m = absK + 5.0 * log(dist * 306600.0) / log(10.0) - 5.0;
    float bright = pow(10.0, -0.4 * (m - 15.0));
    float px = clamp(1.6 + max(0.0, 13.0 - m) * 0.45, 1.6, 6.0);
    // Yakından: galaksinin gerçek boyutu (~parlaklığın karekökü ile ölçeklenen çap)
    float L = pow(10.0, -0.4 * (absK + 24.0));
    float world = 0.12 * sqrt(L) * uProj / dist;
    float k = clamp(0.16 + bright * 0.5, 0.0, 1.5);
    if (world > px) {
      k *= clamp(px / world, 0.25, 1.0) * 1.6;
      px = min(world, 60.0);
    }
    vColor = color * k;
    gl_PointSize = px;
    gl_Position = projectionMatrix * mv;
    #include <logdepthbuf_vertex>
  }
`
const softFragment = /* glsl */ `
  #include <logdepthbuf_pars_fragment>
  varying vec3 vColor;
  void main() {
    #include <logdepthbuf_fragment>
    vec2 p = gl_PointCoord - 0.5;
    float a = exp(-dot(p, p) * 14.0);
    gl_FragColor = vec4(vColor * a, a);
  }
`

/**
 * R3F 9, `uniforms` prop'undaki her uniform'u kopyalar; sayısal değerleri sonradan değiştirmek
 * malzemeye ulaşmaz. Bu ref, malzemenin kendi uniform nesnemizi kullanmasını sağlar.
 */
const bindUniforms = (u: Record<string, THREE.IUniform>) => (m: THREE.ShaderMaterial | null) => {
  if (m) m.uniforms = u
}

function useProjection() {
  const uniforms = useMemo(() => ({ uProj: { value: 600 } }), [])
  useFrame(({ camera, size }) => {
    const fov = (camera as THREE.PerspectiveCamera).fov * THREE.MathUtils.DEG2RAD
    uniforms.uProj.value = (size.height * Math.min(window.devicePixelRatio, 2)) / (2 * Math.tan(fov / 2))
  })
  return uniforms
}

function Galaxies({ cat }: { cat: GalaxyCatalog }) {
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const col = new Float32Array(cat.n * 3)
    for (let i = 0; i < cat.n; i++) {
      const t = cat.type[i]
      // Eliptik/mercek galaksiler sarımsı, sarmallar beyaz-mavi, düzensizler mavi
      const c = t <= 0 ? [1.0, 0.8, 0.58] : t >= 9 ? [0.6, 0.75, 1.0] : [0.78, 0.86, 1.0]
      col.set(c, i * 3)
    }
    g.setAttribute('position', new THREE.BufferAttribute(cat.pos, 3))
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.setAttribute('absK', new THREE.BufferAttribute(cat.absK, 1))
    return g
  }, [cat])
  const uniforms = useProjection()
  return (
    <points geometry={geometry} frustumCulled={false}>
      <shaderMaterial
        ref={bindUniforms(uniforms)}
        vertexShader={galaxyVertex}
        fragmentShader={softFragment}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  )
}

// ---------------------------------------------------------------------------------------------
// Kataloğun ötesi: temsili kozmik ağ (düğümler ve onları bağlayan iplikler)
// ---------------------------------------------------------------------------------------------
const webVertex = /* glsl */ `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  attribute float size;
  attribute vec3 color;
  uniform float uProj;
  uniform float uFade;
  varying vec3 vColor;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float px = size * uProj / max(-mv.z, 1e-3);
    float k = uFade;
    if (px < 1.5) { k *= (px / 1.5) * (px / 1.5); px = 1.5; }
    vColor = color * k;
    gl_PointSize = min(px, 8.0);
    gl_Position = projectionMatrix * mv;
    #include <logdepthbuf_vertex>
  }
`

function buildWeb() {
  const R = OBSERVABLE_RADIUS * 0.985
  const INNER = 2300
  const nodes: THREE.Vector3[] = []
  const N = Math.round(2600 * DETAIL)
  while (nodes.length < N) {
    const v = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1)
    if (v.lengthSq() > 1) continue
    v.multiplyScalar(R)
    if (v.length() < INNER) continue
    nodes.push(v)
  }
  // Basit ızgara ile en yakın komşular
  const cell = 7000
  const grid = new Map<string, number[]>()
  const key = (x: number, y: number, z: number) => `${x},${y},${z}`
  nodes.forEach((p, i) => {
    const k = key(Math.floor(p.x / cell), Math.floor(p.y / cell), Math.floor(p.z / cell))
    if (!grid.has(k)) grid.set(k, [])
    grid.get(k)!.push(i)
  })
  const pos: number[] = []
  const col: number[] = []
  const size: number[] = []
  const tmp = new THREE.Vector3()
  const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random())
  const push = (p: THREE.Vector3, c: number[], s: number) => {
    pos.push(p.x, p.y, p.z)
    col.push(c[0], c[1], c[2])
    size.push(s)
  }
  const seen = new Set<string>()
  nodes.forEach((p, i) => {
    const cx = Math.floor(p.x / cell), cy = Math.floor(p.y / cell), cz = Math.floor(p.z / cell)
    const near: { j: number; d: number }[] = []
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
      for (const j of grid.get(key(cx + dx, cy + dy, cz + dz)) ?? []) if (j !== i) near.push({ j, d: p.distanceTo(nodes[j]) })
    }
    near.sort((a, b) => a.d - b.d)
    // Düğüm: küme benzeri parlak yoğunlaşma
    for (let k = 0; k < 10; k++) push(tmp.set(gauss(), gauss(), gauss()).multiplyScalar(160).add(p), [0.9, 0.75, 0.62], 180)
    for (const { j, d } of near.slice(0, 3)) {
      const id = i < j ? `${i}-${j}` : `${j}-${i}`
      if (seen.has(id) || d > cell * 1.4) continue
      seen.add(id)
      const steps = Math.round(d / 220)
      for (let k = 0; k < steps; k++) {
        tmp.lerpVectors(p, nodes[j], Math.random())
        tmp.x += gauss() * 120
        tmp.y += gauss() * 120
        tmp.z += gauss() * 120
        push(tmp, [0.42, 0.5, 0.85], 140)
      }
    }
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setAttribute('size', new THREE.Float32BufferAttribute(size, 1))
  return g
}

function CosmicWeb() {
  const geometry = useMemo(buildWeb, [])
  const proj = useProjection()
  const uniforms = useMemo(() => ({ ...proj, uFade: { value: 0 } }), [proj])
  // Gerçek galaksilerle karışmasın: temsili ağ yalnızca kataloğun dışına çıkınca belirir
  useFrame(({ camera }) => void (uniforms.uFade.value = THREE.MathUtils.smoothstep(camera.position.length(), 6000, 25000)))
  return (
    <points geometry={geometry} frustumCulled={false}>
      <shaderMaterial
        ref={bindUniforms(uniforms)}
        vertexShader={webVertex}
        fragmentShader={softFragment}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  )
}

// ---------------------------------------------------------------------------------------------
// Kozmik mikrodalga arka plan kabuğu: Planck renk ölçeğinde temsili sıcaklık dalgalanmaları
// ---------------------------------------------------------------------------------------------
const cmbVertex = /* glsl */ `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    #include <logdepthbuf_vertex>
  }
`
const cmbFragment = /* glsl */ `
  #include <logdepthbuf_pars_fragment>
  varying vec3 vDir;
  uniform float uOpacity;
  float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float noise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y),
      f.z);
  }
  void main() {
    #include <logdepthbuf_fragment>
    vec3 p = vDir * 9.0;
    float n = 0.0, a = 0.5;
    for (int o = 0; o < 5; o++) { n += a * noise(p); p *= 2.07; a *= 0.5; }
    float t = clamp((n - 0.47) * 2.6 + 0.5, 0.0, 1.0);
    // Planck haritalarına benzer: soğuk mavi → beyaz → sıcak turuncu-kırmızı
    vec3 c = t < 0.5 ? mix(vec3(0.05, 0.2, 0.75), vec3(0.95, 0.9, 0.8), t * 2.0)
                     : mix(vec3(0.95, 0.9, 0.8), vec3(0.85, 0.25, 0.05), (t - 0.5) * 2.0);
    gl_FragColor = vec4(c * 0.55, uOpacity);
  }
`

function CMBShell() {
  const uniforms = useMemo(() => ({ uOpacity: { value: 0.9 } }), [])
  useFrame(({ camera }) => {
    // İçeriden bakarken gökyüzünü örtmesin, dışarıdan net görünsün
    const d = camera.position.length()
    uniforms.uOpacity.value = THREE.MathUtils.smoothstep(d, 3000, 30000) * 0.87 + 0.03
  })
  return (
    <mesh renderOrder={-1}>
      <sphereGeometry args={[OBSERVABLE_RADIUS, 96, 64]} />
      <shaderMaterial
        ref={bindUniforms(uniforms)}
        vertexShader={cmbVertex}
        fragmentShader={cmbFragment}
        uniforms={uniforms}
        side={THREE.BackSide}
        transparent
        depthWrite={false}
      />
    </mesh>
  )
}

// ---------------------------------------------------------------------------------------------
// Yapıların sınırları (üstküme, boşluk): kenarları parlayan saydam küreler
// ---------------------------------------------------------------------------------------------
const rimVertex = /* glsl */ `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
    #include <logdepthbuf_vertex>
  }
`
const rimFragment = /* glsl */ `
  #include <logdepthbuf_pars_fragment>
  varying vec3 vN;
  varying vec3 vV;
  uniform vec3 uColor;
  uniform float uOpacity;
  void main() {
    #include <logdepthbuf_fragment>
    float rim = pow(1.0 - abs(dot(vN, vV)), 3.0);
    gl_FragColor = vec4(uColor * rim * uOpacity, rim * uOpacity);
  }
`

function Bubble({ o, selected }: { o: CosmosObject; selected: boolean }) {
  const uniforms = useMemo(() => ({ uColor: { value: new THREE.Color(o.color) }, uOpacity: { value: 0.5 } }), [o])
  useEffect(() => void (uniforms.uOpacity.value = selected ? 0.9 : 0.35), [selected, uniforms])
  return (
    <mesh position={cosmosPosition(o).toArray()}>
      <sphereGeometry args={[o.radius!, 64, 48]} />
      <shaderMaterial
        ref={bindUniforms(uniforms)}
        vertexShader={rimVertex}
        fragmentShader={rimFragment}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        side={THREE.DoubleSide}
      />
    </mesh>
  )
}

/** Laniakea hep görünür; boşluklar ve diğer büyük yapılar seçilince belirir */
function Bubbles() {
  const sel = useStore((s) => s.selectedCosmos)
  return (
    <>
      {COSMOS_OBJECTS.filter((o) => o.radius && o.kind !== 'edge' && o.kind !== 'cluster').map((o) =>
        o.id === 'laniakea' || o.id === sel ? <Bubble key={o.id} o={o} selected={o.id === sel} /> : null,
      )}
    </>
  )
}

/** Samanyolu'nun düzleminde uzaklık halkaları */
const RING_RADII = [100, 1000, 10_000]
function DistanceRings() {
  const q = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), GAL.north), [])
  return (
    <group quaternion={q}>
      {RING_RADII.map((r) => (
        <mesh key={r}>
          <ringGeometry args={[r * 0.996, r, 192]} />
          <meshBasicMaterial color="#3d5a8a" transparent opacity={0.35} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      ))}
    </group>
  )
}

/** İşaretler: ekranda sabit boyutlu halkalar (kümeler, galaksiler) */
function Markers() {
  const texture = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const g = c.getContext('2d')!
    g.strokeStyle = '#fff'
    g.lineWidth = 5
    g.beginPath()
    g.arc(32, 32, 22, 0, Math.PI * 2)
    g.stroke()
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  return (
    <>
      {COSMOS_OBJECTS.filter((o) => o.kind !== 'edge' && o.kind !== 'void' && o.id !== 'laniakea').map((o) => (
        <sprite key={o.id} position={cosmosPosition(o).toArray()} scale={o.kind === 'here' ? 0.03 : 0.02} renderOrder={5}>
          <spriteMaterial map={texture} color={o.color} sizeAttenuation={false} depthTest={false} depthWrite={false} transparent toneMapped={false} />
        </sprite>
      ))}
    </>
  )
}

/** Etiketin çizildiği nokta: büyük yapılarda kürenin üst kenarı, evrenin sınırında kabuğun kendisi */
function labelPosition(o: CosmosObject) {
  if (o.kind === 'edge') return GAL.north.clone().multiplyScalar(o.radius!)
  if (o.kind === 'void' || o.id === 'laniakea') return cosmosPosition(o).addScaledVector(GAL.north, o.radius! * 0.75)
  return cosmosPosition(o)
}

interface LabelSpec {
  pos: THREE.Vector3
  text: () => string
  id?: string
  ring?: boolean
  /** Bu uzaklıktan (kameradan, milyon ışık yılı) daha yakındayken gösterilir */
  maxCam: number
  minCam: number
}

const placed = new Float32Array(128)

function Labels() {
  const gl = useThree((s) => s.gl)
  const lang = useStore((s) => s.lang)
  const show = useStore((s) => s.showLabels)
  const els = useRef<HTMLDivElement[]>([])

  const specs = useMemo<LabelSpec[]>(() => {
    const out: LabelSpec[] = COSMOS_OBJECTS.map((o) => ({
      pos: labelPosition(o),
      text: () => o.name[useStore.getState().lang],
      id: o.id,
      // Küçük nesnelerin adları yalnızca yakından; büyük yapılar uzaktan da
      maxCam: o.kind === 'edge' ? Infinity : o.kind === 'galaxy' ? o.dist * 4 + 60 : o.kind === 'here' ? Infinity : (o.radius ?? 10) * 40 + o.dist * 6,
      minCam: o.kind === 'edge' ? 20000 : 0,
    }))
    for (const r of RING_RADII) {
      const ly = r >= 1000 ? r / 1000 : r
      out.push({
        pos: GAL.center.clone().multiplyScalar(r),
        text: () => {
          const tr = useStore.getState().lang === 'tr'
          return r >= 1000 ? (tr ? `${ly} milyar ışık yılı` : `${ly} billion light-years`) : tr ? `${ly} milyon ışık yılı` : `${ly} million light-years`
        },
        ring: true,
        maxCam: r * 30,
        minCam: r * 0.3,
      })
    }
    return out
  }, [])

  useEffect(() => {
    if (!show) return
    const layer = document.createElement('div')
    layer.className = 'star-labels'
    for (const s of specs) {
      const el = document.createElement('div')
      el.className = s.ring ? 'label arm' : 'label star galaxy'
      el.style.opacity = '0'
      if (s.id) {
        el.style.setProperty('--c', COSMOS_MAP[s.id].color)
        el.addEventListener('click', () => useStore.getState().selectCosmos(s.id!))
      }
      layer.appendChild(el)
    }
    gl.domElement.parentElement!.appendChild(layer)
    els.current = Array.from(layer.children) as HTMLDivElement[]
    return () => {
      layer.remove()
      els.current = []
    }
  }, [gl, show, specs])

  useEffect(() => {
    els.current.forEach((el, k) => (el.textContent = specs[k].text()))
  }, [lang, show, specs])

  const v = useMemo(() => new THREE.Vector3(), [])
  useFrame(({ camera, size }) => {
    if (!els.current.length) return
    const sel = useStore.getState().selectedCosmos
    const camDist = camera.position.length()
    // Öncelik: seçili, "buradasınız", sonra liste sırası; uzaklık halkaları en son
    const order = specs.map((_, k) => k).sort((a, b) => {
      const r = (s: LabelSpec) => (s.id === sel ? 0 : s.id === 'here' ? 1 : s.ring ? 3 : 2)
      return r(specs[a]) - r(specs[b]) || a - b
    })
    let n = 0
    for (const k of order) {
      const s = specs[k]
      const el = els.current[k]
      const d = camera.position.distanceTo(s.pos)
      v.copy(s.pos).project(camera)
      let on =
        v.z < 1 && v.z > -1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1 &&
        (s.id === sel || (d < s.maxCam && camDist >= s.minCam))
      const x = (v.x * 0.5 + 0.5) * size.width
      const y = (-v.y * 0.5 + 0.5) * size.height
      if (on) {
        for (let q = 0; q < n; q++) {
          if (Math.abs(placed[q * 2] - x) < 100 && Math.abs(placed[q * 2 + 1] - y) < 18) { on = false; break }
        }
      }
      el.style.opacity = on ? '1' : '0'
      el.style.pointerEvents = on && s.id ? 'auto' : 'none'
      if (!on) continue
      placed[n * 2] = x
      placed[n * 2 + 1] = y
      n++
      el.style.transform = s.ring
        ? `translate(-50%, -50%) translate(${x}px, ${y}px)`
        : `translate(-50%, -100%) translate(${x}px, ${y - 10}px)`
      el.classList.toggle('active', s.id === sel)
    }
  })
  return null
}

function Picker() {
  const { gl, camera } = useThree()
  useEffect(() => {
    const el = gl.domElement
    const v = new THREE.Vector3()
    let down: { x: number; y: number } | null = null
    const onDown = (e: PointerEvent) => void (down = { x: e.clientX, y: e.clientY })
    const onUp = (e: PointerEvent) => {
      if (!down || e.button !== 0) return
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y)
      down = null
      if (moved > 5) return
      const rect = el.getBoundingClientRect()
      let best: string | null = null
      let bestD = 16
      for (const o of COSMOS_OBJECTS) {
        if (o.kind === 'edge') continue
        v.copy(labelPosition(o)).project(camera)
        if (v.z > 1 || v.z < -1) continue
        const d = Math.hypot((v.x * 0.5 + 0.5) * rect.width - (e.clientX - rect.left), (-v.y * 0.5 + 0.5) * rect.height - (e.clientY - rect.top))
        if (d < bestD) {
          bestD = d
          best = o.id
        }
      }
      if (best) useStore.getState().selectCosmos(best)
    }
    el.addEventListener('pointerdown', onDown)
    el.addEventListener('pointerup', onUp)
    return () => {
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('pointerup', onUp)
    }
  }, [gl, camera])
  return null
}

/** Genel bakış: haritalanmış yerel evrenin tamamı, Samanyolu düzleminin biraz üstünden */
export const COSMOS_HOME = new THREE.Vector3()
  .addScaledVector(GAL.north, 1000)
  .addScaledVector(GAL.center, -1700)
  .addScaledVector(GAL.y, 600)
const ORIGIN = new THREE.Vector3()
const target = new THREE.Vector3()
const desired = new THREE.Vector3()

function CosmosRig() {
  const controls = useThree((s) => s.controls) as unknown as OrbitControlsImpl | null
  const camera = useThree((s) => s.camera)
  const selected = useStore((s) => s.selectedCosmos)
  const homeTick = useStore((s) => s.homeTick)
  const mode = useRef<'idle' | 'fly' | 'home'>('home')
  const obj = useRef<CosmosObject | null>(null)
  const flyDir = useRef(new THREE.Vector3())

  // Girişte kamera Samanyolu'nun yanından başlayıp dışarı doğru çekilir
  useEffect(() => {
    camera.position.set(0, 0.05, 0.2)
    controls?.target.set(0, 0, 0)
    mode.current = 'home'
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!selected) return
    obj.current = COSMOS_MAP[selected]
    // Yaklaşma yönü uçuşun başında bir kez: bulunulan taraftan, Samanyolu düzleminin biraz üstünden
    const t = labelPosition(obj.current).clone()
    if (obj.current.kind === 'edge' || obj.current.kind === 'here') t.set(0, 0, 0)
    flyDir.current.subVectors(camera.position, t).normalize().addScaledVector(GAL.north, 0.35).normalize()
    if (!Number.isFinite(flyDir.current.x)) flyDir.current.copy(GAL.north)
    mode.current = 'fly'
  }, [selected, camera])

  useEffect(() => {
    if (homeTick > 0) mode.current = 'home'
  }, [homeTick])

  useFrame((_, dt) => {
    if (!controls) return
    controls.minDistance = 0.05
    controls.maxDistance = 200_000
    const k = 1 - Math.pow(0.04, Math.min(dt, 0.1))
    if (mode.current === 'home') {
      controls.target.lerp(ORIGIN, k)
      // Çok büyük ölçek farkında doğrusal yaklaşma yavaş kalır: uzaklığı logaritmik ilerlet
      logLerp(camera.position, COSMOS_HOME, k)
      if (camera.position.distanceTo(COSMOS_HOME) < 5) mode.current = 'idle'
    } else if (mode.current === 'fly' && obj.current) {
      const o = obj.current
      if (o.kind === 'edge' || o.kind === 'here') target.set(0, 0, 0)
      else cosmosPosition(o, target)
      desired.copy(target).addScaledVector(flyDir.current, o.view)
      controls.target.lerp(target, k)
      logLerp(camera.position, desired, k, target)
      if (controls.target.distanceTo(target) < 0.01 * o.view && camera.position.distanceTo(desired) < 0.02 * o.view) {
        controls.target.copy(target)
        mode.current = 'idle'
      }
    }
  }, 0.5)
  return null
}

const rel = new THREE.Vector3()
const relGoal = new THREE.Vector3()
/** Konumu hedefe yaklaştırır; merkez etrafındaki uzaklık logaritmik ölçekte değişir (0,2 → 150.000 arası uçuş) */
function logLerp(p: THREE.Vector3, goal: THREE.Vector3, k: number, center = ORIGIN) {
  rel.subVectors(p, center)
  relGoal.subVectors(goal, center)
  const r0 = Math.max(rel.length(), 1e-4)
  const r1 = Math.max(relGoal.length(), 1e-4)
  const r = Math.exp(Math.log(r0) + (Math.log(r1) - Math.log(r0)) * k)
  rel.normalize().lerp(relGoal.normalize(), k).normalize().multiplyScalar(r)
  p.copy(center).add(rel)
}

export function CosmosMap() {
  const [cat, setCat] = useState<GalaxyCatalog | null>(null)
  useEffect(() => {
    let alive = true
    loadGalaxies().then((c) => alive && setCat(c))
    return () => void (alive = false)
  }, [])
  return (
    <>
      {cat && <Galaxies cat={cat} />}
      <CosmicWeb />
      <CMBShell />
      <Bubbles />
      <DistanceRings />
      <Markers />
      <Labels />
      <Picker />
      <CosmosRig />
    </>
  )
}
