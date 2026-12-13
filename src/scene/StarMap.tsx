import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { Html } from '../vendor/drei-html'
import { starName, useCatalog, type Catalog, type Star } from '../data/stars'
import { GAL } from '../lib/galactic'
import { hashAngle, orbitInPlane, planetInPlane, sqrtScale, systemDays, systemModel } from '../lib/exoSystem'
import { useStore } from '../store'
import { mapVertex, starFragment } from './starShader'

const v = new THREE.Vector3()

/** Yıldızın kameradan görünen parlaklığı (kadir) */
function apparentMag(cat: Catalog, i: number, cam: THREE.Vector3) {
  const st = cat.stars[i]
  v.fromArray(cat.pos, i * 3)
  const dpc = Math.max(v.distanceTo(cam), 1e-5) / 3.26156
  return (st.absmag ?? 5) + 5 * Math.log10(dpc) - 5
}

/** Uzaklığı bilinen tüm yıldızlar, ışık yılı ölçeğinde gerçek 3B konumlarında */
function Points({ cat }: { cat: Catalog }) {
  const { geometry, uniforms } = useMemo(() => {
    const idx = cat.located
    const pos = new Float32Array(idx.length * 3)
    const col = new Float32Array(idx.length * 3)
    const abs = new Float32Array(idx.length)
    idx.forEach((i, j) => {
      pos.set(cat.pos.subarray(i * 3, i * 3 + 3), j * 3)
      col.set(cat.color.subarray(i * 3, i * 3 + 3), j * 3)
      abs[j] = cat.stars[i].absmag ?? 5
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.setAttribute('absmag', new THREE.BufferAttribute(abs, 1))
    return {
      geometry: g,
      uniforms: {
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
        uScale: { value: 1 },
        uCam: { value: new THREE.Vector3() },
      },
    }
  }, [cat])

  useFrame(({ camera }) => uniforms.uCam.value.copy(camera.position))

  return (
    <points geometry={geometry} frustumCulled={false}>
      <shaderMaterial
        vertexShader={mapVertex}
        fragmentShader={starFragment}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  )
}

const markerVertex = /* glsl */ `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  attribute float count;
  uniform float uPixelRatio;
  varying float vAlpha;
  varying float vHole;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float dist = -mv.z;
    // Yakındaki sistemler halka, uzaktakiler küçük nokta: binlerce Kepler/TESS sistemi görüntüyü boğmasın
    float near = clamp(80.0 / dist, 0.0, 1.0);
    float size = mix(2.5, 9.0 + 1.6 * min(count, 6.0), near);
    gl_PointSize = size * uPixelRatio;
    vHole = smoothstep(4.0, 8.0, size);
    // Kameraya çok yakın konak (ör. üzerine uçulan yıldız) yıldızın kendisini örtmesin
    vAlpha = smoothstep(0.05, 0.4, dist) * mix(0.55, 1.0, near);
    gl_Position = projectionMatrix * mv;
    #include <logdepthbuf_vertex>
  }
`
const markerFragment = /* glsl */ `
  #include <logdepthbuf_pars_fragment>
  varying float vAlpha;
  varying float vHole;
  void main() {
    #include <logdepthbuf_fragment>
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float ring = smoothstep(0.62 * vHole - 0.12, 0.74 * vHole, d) * (1.0 - smoothstep(0.86, 1.0, d));
    gl_FragColor = vec4(0.42, 0.95, 0.82, ring * 0.7 * vAlpha);
  }
`

/** Ötegezegen konağı yıldızların çevresinde ekran boyutu sabit turkuaz halkalar */
function HostMarkers({ cat }: { cat: Catalog }) {
  const geometry = useMemo(() => {
    const idx = cat.hostStars
    const pos = new Float32Array(idx.length * 3)
    const count = new Float32Array(idx.length)
    idx.forEach((i, j) => {
      pos.set(cat.pos.subarray(i * 3, i * 3 + 3), j * 3)
      count[j] = cat.hosts[cat.stars[i].host!].planets.length
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('count', new THREE.BufferAttribute(count, 1))
    return g
  }, [cat])
  const uniforms = useMemo(() => ({ uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) } }), [])
  return (
    <points geometry={geometry} frustumCulled={false} renderOrder={2}>
      <shaderMaterial vertexShader={markerVertex} fragmentShader={markerFragment} uniforms={uniforms} transparent depthWrite={false} />
    </points>
  )
}

/** Güneş'in çevresinde ışık yılı halkaları: uzaklık hissi için */
function DistanceRings() {
  const radii = [5, 10, 20, 50, 100]
  return (
    <group>
      {radii.map((r) => (
        <mesh key={r} rotation-x={-Math.PI / 2}>
          <ringGeometry args={[r * 0.998, r * 1.002, 160]} />
          <meshBasicMaterial color="#3d5a8a" transparent opacity={0.28} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      ))}
    </group>
  )
}

const MAX_LABELS = 36
const placed = new Float32Array(MAX_LABELS * 2)

/**
 * Yıldız adları: tek bir DOM katmanında, her karede kameradan en parlak görünen adlı yıldızlar seçilir.
 * Yüzlerce ayrı <Html> yerine sabit sayıda etiket yeniden kullanılır.
 */
function Labels({ cat }: { cat: Catalog }) {
  const gl = useThree((s) => s.gl)
  const lang = useStore((s) => s.lang)
  const show = useStore((s) => s.showLabels)
  const exo = useStore((s) => s.showExoplanets)
  const els = useRef<HTMLDivElement[]>([])
  const slots = useRef<number[]>([])
  // Ötegezegen katmanı açıkken konak yıldızların adları da (ör. TRAPPIST-1) aday olur
  const scratch = useMemo(() => {
    const ids = exo ? [...new Set([...cat.named, ...cat.hostStars])] : cat.named
    return ids.map((i) => ({ i, m: 0 }))
  }, [cat, exo])

  // R3F ağacı içinde react-dom portalı kullanılamadığı için etiket katmanı doğrudan DOM'da kurulur
  useEffect(() => {
    if (!show) return
    const layer = document.createElement('div')
    layer.className = 'star-labels'
    for (let k = 0; k < MAX_LABELS; k++) {
      const el = document.createElement('div')
      el.className = 'label star'
      el.style.opacity = '0'
      el.addEventListener('click', () => {
        const i = Number(el.dataset.i)
        if (!Number.isNaN(i)) useStore.getState().selectStar(i)
      })
      layer.appendChild(el)
    }
    gl.domElement.parentElement!.appendChild(layer)
    els.current = Array.from(layer.children) as HTMLDivElement[]
    slots.current = []
    return () => {
      layer.remove()
      els.current = []
    }
  }, [gl, show])

  // Dil değişince etiket metinleri yenilensin
  useEffect(() => void (slots.current = []), [lang])

  useFrame(({ camera, size }) => {
    if (!els.current.length) return
    const sel = useStore.getState().selectedStar
    for (const s of scratch) {
      // Öncelik: kameradan görünen parlaklık + yakınlık (yakın komşular uzak dev yıldızlardan önce)
      const d = v.fromArray(cat.pos, s.i * 3).distanceTo(camera.position)
      s.m = apparentMag(cat, s.i, camera.position) + 4 * Math.log10(1 + d / 8)
      if (s.i === sel) s.m -= 100
      else if (s.i === 0) s.m -= 20
      else if (exo && cat.stars[s.i].host != null) s.m -= 3
    }
    scratch.sort((a, b) => a.m - b.m)
    let k = 0
    for (const s of scratch) {
      if (k >= MAX_LABELS) break
      v.fromArray(cat.pos, s.i * 3).project(camera)
      if (v.z > 1 || v.z < -1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) continue
      const x = (v.x * 0.5 + 0.5) * size.width
      const y = (-v.y * 0.5 + 0.5) * size.height
      // Üst üste binen etiketleri atla (öncelikli olan kalır)
      let hit = false
      for (let q = 0; q < k; q++) {
        if (Math.abs(placed[q * 2] - x) < 64 && Math.abs(placed[q * 2 + 1] - y) < 16) { hit = true; break }
      }
      if (hit) continue
      placed[k * 2] = x
      placed[k * 2 + 1] = y
      const el = els.current[k]
      el.style.transform = `translate(-50%, -100%) translate(${x}px, ${y - 8}px)`
      el.style.opacity = '1'
      el.style.pointerEvents = 'auto'
      el.classList.toggle('active', s.i === sel)
      if (slots.current[k] !== s.i) {
        slots.current[k] = s.i
        el.textContent = starName(cat.stars[s.i], lang)
        el.dataset.i = String(s.i)
      }
      k++
    }
    for (; k < MAX_LABELS; k++) {
      els.current[k].style.opacity = '0'
      els.current[k].style.pointerEvents = 'none'
    }
  })

  return null
}

/** Tıklanan noktaya ekranda en yakın (ve parlak) yıldızı seçer */
function Picker({ cat }: { cat: Catalog }) {
  const { gl, camera, size } = useThree()
  useEffect(() => {
    const el = gl.domElement
    let down: { x: number; y: number } | null = null
    const onDown = (e: PointerEvent) => void (down = { x: e.clientX, y: e.clientY })
    const onUp = (e: PointerEvent) => {
      if (!down || e.button !== 0) return
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y)
      down = null
      if (moved > 5) return
      const rect = el.getBoundingClientRect()
      const px = e.clientX - rect.left
      const py = e.clientY - rect.top
      let best = -1
      let bestScore = Infinity
      for (const i of cat.located) {
        v.fromArray(cat.pos, i * 3).project(camera)
        if (v.z > 1 || v.z < -1) continue
        const dx = (v.x * 0.5 + 0.5) * rect.width - px
        const dy = (-v.y * 0.5 + 0.5) * rect.height - py
        const d = Math.hypot(dx, dy)
        if (d > 14) continue
        // Yakın ama sönük bir yıldız yerine biraz uzaktaki parlak yıldız tercih edilir
        let score = d + apparentMag(cat, i, camera.position) * 1.2
        // Halkalı (gezegenli) yıldızlar sönük olsa da tıklanabilsin
        if (cat.stars[i].host != null && useStore.getState().showExoplanets) score -= 12
        if (score < bestScore) {
          bestScore = score
          best = i
        }
      }
      if (best >= 0) useStore.getState().selectStar(best)
    }
    el.addEventListener('pointerdown', onDown)
    el.addEventListener('pointerup', onUp)
    return () => {
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('pointerup', onUp)
    }
  }, [gl, camera, size, cat])
  return null
}

/** Seçili yıldızın etrafında ekran boyutu sabit bir halka */
function SelectionRing({ cat }: { cat: Catalog }) {
  const ref = useRef<THREE.Sprite>(null!)
  const texture = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const g = c.getContext('2d')!
    g.strokeStyle = 'rgba(255, 200, 120, 0.9)'
    g.lineWidth = 5
    g.beginPath()
    g.arc(64, 64, 52, 0, Math.PI * 2)
    g.stroke()
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  useFrame(() => {
    const sel = useStore.getState().selectedStar
    ref.current.visible = sel != null
    if (sel != null) ref.current.position.fromArray(cat.pos, sel * 3)
  })
  return (
    <sprite ref={ref} scale={[0.045, 0.045, 1]} renderOrder={5}>
      <spriteMaterial map={texture} sizeAttenuation={false} transparent depthTest={false} depthWrite={false} toneMapped={false} />
    </sprite>
  )
}

/** Seçilen yıldıza uçuş uzaklığı (ışık yılı): uzak yıldızlarda biraz daha geniş bakış */
export const starFlyDist = (st: Star) => (st.sun ? 6 : Math.min(8, Math.max(1.5, st.distPc * 3.26156 * 0.04)))

/**
 * Seçili konak yıldızın gezegen sistemi, yıldızın çevresinde 3B. Gerçek ölçekte bir gezegen yörüngesi
 * bu haritada görünmeyecek kadar küçük olduğundan sistem büyütülür (uzaklıklar karekök ölçeğinde).
 * Geçiş yöntemiyle bulunan sistemlerin yörünge düzlemi Güneş'ten bakınca yandan görünür.
 */
/** Konak yıldızın gezegen sisteminin yörünge düzlemi (birim normal) */
function systemNormal(cat: Catalog, index: number) {
  const host = cat.hosts[cat.stars[index].host!]
  const sunDir = new THREE.Vector3().fromArray(cat.pos, index * 3).normalize()
  const ang = hashAngle(host.name, 3)
  if (host.planets.some((k) => cat.planets[k].method === 'Transit')) {
    // Kenardan görünüm: normal, Güneş doğrultusuna dik
    return new THREE.Vector3().crossVectors(sunDir, GAL.north).normalize().applyAxisAngle(sunDir, ang)
  }
  const t = hashAngle(host.name, 9) / 2
  return new THREE.Vector3(Math.sin(t) * Math.cos(ang), Math.cos(t), Math.sin(t) * Math.sin(ang)).normalize()
}

function ExoSystem3D({ cat, index }: { cat: Catalog; index: number }) {
  const st = cat.stars[index]
  const host = cat.hosts[st.host!]
  const sel = useStore((s) => s.selectedPlanet)
  const selectPlanet = useStore((s) => s.selectPlanet)
  const group = useRef<THREE.Group>(null!)
  const planets = useRef<(THREE.Mesh | null)[]>([])

  const sys = useMemo(() => {
    const m = systemModel(cat, host, st)
    if (!m) return null
    const R = starFlyDist(st) * 0.27
    const pos = new THREE.Vector3().fromArray(cat.pos, index * 3)
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), systemNormal(cat, index))
    const map = ([x, y]: [number, number]) => {
      const r = Math.hypot(x, y)
      const k = r > 0 ? (R * sqrtScale(r, m.extent)) / r : 0
      return new THREE.Vector3(x * k, y * k, 0)
    }
    const orbits = m.items.map((it) => orbitInPlane(it).map(map))
    const hz = m.hz && m.hz.inner < m.extent ? [R * sqrtScale(m.hz.inner, m.extent), R * sqrtScale(Math.min(m.hz.outer, m.extent * 1.2), m.extent)] : null
    const [cr, cg, cb] = cat.color.subarray(index * 3, index * 3 + 3)
    return { m, R, pos, q, map, orbits, hz, starColor: new THREE.Color(cr * 2.2, cg * 2.2, cb * 2.2) }
  }, [cat, host, st, index])

  const near = useRef(0)
  useFrame(({ camera }) => {
    if (!sys) return
    // Yalnızca yaklaşınca belirir
    const d = camera.position.distanceTo(sys.pos)
    near.current = 1 - THREE.MathUtils.smoothstep(d, sys.R * 6, sys.R * 14)
    group.current.visible = near.current > 0.01
    const days = systemDays(sys.m)
    sys.m.items.forEach((it, j) => {
      const mesh = planets.current[j]
      if (mesh) mesh.position.copy(sys.map(planetInPlane(it, days)))
    })
  })

  if (!sys) return null
  return (
    <group ref={group} position={sys.pos} quaternion={sys.q}>
      {/* Yıldız: sönük kırmızı cücelerde bile sistemin merkezi görünsün */}
      <mesh>
        <sphereGeometry args={[sys.R * 0.035, 24, 16]} />
        <meshBasicMaterial color={sys.starColor} toneMapped={false} />
      </mesh>
      {sys.hz && (
        <mesh>
          <ringGeometry args={[sys.hz[0], sys.hz[1], 96]} />
          <meshBasicMaterial color="#5ac882" transparent opacity={0.09} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      )}
      {sys.orbits.map((pts, j) => (
        <lineLoop key={j}>
          <bufferGeometry onUpdate={(g) => g.setFromPoints(pts)} />
          <lineBasicMaterial
            color={sys.m.items[j].k === sel ? '#ffb347' : '#c8d2eb'}
            transparent
            opacity={sys.m.items[j].k === sel ? 0.9 : 0.35}
            depthWrite={false}
          />
        </lineLoop>
      ))}
      {sys.m.items.map((it, j) => {
        const size = sys.R * 0.012 * (1 + Math.log2(1 + (it.p.radius ?? 3)) * 0.6)
        const short = it.p.name.startsWith(host.name + ' ') ? it.p.name.slice(host.name.length + 1) : it.p.name
        return (
          <mesh
            key={it.k}
            ref={(el) => void (planets.current[j] = el)}
            onClick={(e) => {
              e.stopPropagation()
              selectPlanet(sel === it.k ? null : it.k)
            }}
          >
            <sphereGeometry args={[size * (it.k === sel ? 1.35 : 1), 20, 14]} />
            <meshBasicMaterial color={it.color} toneMapped={false} />
            <Html center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }} position={[0, size * 2.2, 0]}>
              <div
                className={'label exo-planet' + (it.k === sel ? ' active' : '')}
                style={{ ['--c' as string]: it.color }}
                onClick={() => selectPlanet(sel === it.k ? null : it.k)}
                title={it.p.name}
              >
                {short}
              </div>
            </Html>
          </mesh>
        )
      })}
    </group>
  )
}

export const STAR_HOME = new THREE.Vector3(0, 16, 38)
const ORIGIN = new THREE.Vector3()
const target = new THREE.Vector3()
const desired = new THREE.Vector3()
const dirv = new THREE.Vector3()

/** Yıldız haritası kamerası: genel bakış ve seçilen yıldıza uçuş */
function StarRig({ cat }: { cat: Catalog }) {
  const controls = useThree((s) => s.controls) as unknown as OrbitControlsImpl | null
  const camera = useThree((s) => s.camera)
  const selected = useStore((s) => s.selectedStar)
  const homeTick = useStore((s) => s.homeTick)
  const mode = useRef<'idle' | 'fly' | 'home'>('home')
  const flyDist = useRef(3)
  /** Gezegenli yıldızlarda yörünge düzleminin normali: sistem ~30° yukarıdan görünsün */
  const approach = useRef<THREE.Vector3 | null>(null)
  const needDir = useRef(false)
  const flyDir = useRef(new THREE.Vector3())

  // Haritaya girişte kamera Güneş'in hemen yanından başlayıp dışarı doğru uzaklaşır
  useEffect(() => {
    camera.position.setLength(0.05)
    controls?.target.set(0, 0, 0)
    mode.current = 'home'
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (selected == null) return
    target.fromArray(cat.pos, selected * 3)
    flyDist.current = starFlyDist(cat.stars[selected])
    approach.current = cat.stars[selected].host != null ? systemNormal(cat, selected) : null
    needDir.current = true
    mode.current = 'fly'
  }, [selected, cat])

  useEffect(() => {
    if (homeTick > 0) mode.current = 'home'
  }, [homeTick])

  useFrame((_, dt) => {
    if (!controls) return
    controls.minDistance = 0.02
    controls.maxDistance = 12000
    const k = 1 - Math.pow(0.03, Math.min(dt, 0.1))
    if (mode.current === 'home') {
      controls.target.lerp(ORIGIN, k)
      camera.position.lerp(STAR_HOME, k)
      if (camera.position.distanceTo(STAR_HOME) < 0.05) mode.current = 'idle'
    } else if (mode.current === 'fly' && selected != null) {
      target.fromArray(cat.pos, selected * 3)
      if (needDir.current) {
        // Yaklaşma yönü uçuş başında bir kez: yıldızdan kameraya doğru (yıldızın ardında kalan bölge görünür)
        needDir.current = false
        dirv.subVectors(camera.position, target).normalize()
        const n = approach.current
        if (n) {
          const nn = n.clone()
          if (nn.dot(dirv) < 0) nn.negate()
          const side = dirv.clone().addScaledVector(nn, -dirv.dot(nn))
          if (side.lengthSq() < 1e-6) side.set(1, 0, 0)
          dirv.copy(side.normalize()).multiplyScalar(Math.cos(0.55)).addScaledVector(nn, Math.sin(0.55)).normalize()
        }
        flyDir.current.copy(dirv)
      }
      desired.copy(target).addScaledVector(flyDir.current, flyDist.current)
      controls.target.lerp(target, k)
      camera.position.lerp(desired, k)
      if (controls.target.distanceTo(target) < 0.01 && camera.position.distanceTo(desired) < 0.02 * flyDist.current) {
        controls.target.copy(target)
        mode.current = 'idle'
      }
    }
  }, 0.5)

  return null
}

export function StarMap() {
  const cat = useCatalog()
  const exo = useStore((s) => s.showExoplanets)
  const sel = useStore((s) => s.selectedStar)
  if (!cat) return null
  return (
    <>
      <Points cat={cat} />
      {exo && <HostMarkers cat={cat} />}
      {sel != null && cat.stars[sel].host != null && <ExoSystem3D key={sel} cat={cat} index={sel} />}
      <DistanceRings />
      <SelectionRing cat={cat} />
      <Labels cat={cat} />
      <Picker cat={cat} />
      <StarRig cat={cat} />
    </>
  )
}
