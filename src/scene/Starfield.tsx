import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useCatalog, type Catalog } from '../data/stars'
import { GAL } from '../lib/galactic'
import { poleToScene } from '../lib/orbit'
import { driftCatalog, lineStarIndex, type Drift } from '../lib/properMotion'
import { useStore } from '../store'
import { skyVertex, starFragment } from './starShader'

const R = 5000

/** Öz hareketle kaydırılmış katalog (zaman kayması yoksa null) */
export function useDrift(cat: Catalog | null) {
  const years = useStore((s) => s.starYears)
  return useMemo(() => (cat && years ? driftCatalog(cat, years) : null), [cat, years])
}
const uniforms = () => ({
  uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
  uScale: { value: 1 },
  uLimit: { value: 99 },
})

const material = (u: ReturnType<typeof uniforms>) => (
  <shaderMaterial
    vertexShader={skyVertex}
    fragmentShader={starFragment}
    uniforms={u}
    transparent
    depthWrite={false}
    blending={THREE.AdditiveBlending}
  />
)

/** Samanyolu: galaktik düzlem boyunca yoğunlaşan, merkeze (Yay) doğru parlayan sönük yıldız tozu */
/** `limit`: görülebilen en sönük yıldız (kadir); Samanyolu parçacıkları çözülmemiş ışığı temsil ettiğinden sınır 2,2 kadir geniş tutulur */
export function MilkyWay({ outside, limit }: { outside: boolean; limit?: number }) {
  const { geometry, u, band } = useMemo(() => {
    const { north, center, y } = GAL
    const band = 45000
    const fill = 7000
    const n = band + fill
    const pos = new Float32Array(n * 3)
    const col = new Float32Array(n * 3)
    const mag = new Float32Array(n)
    const v = new THREE.Vector3()
    const gauss = () => {
      let a = 0, b = 0
      while (a === 0) a = Math.random()
      while (b === 0) b = Math.random()
      return Math.sqrt(-2 * Math.log(a)) * Math.cos(2 * Math.PI * b)
    }
    for (let i = 0; i < n; i++) {
      let lat: number, lon: number, warmP: number, m: number, glow = 1
      if (i < band) {
        lon = Math.random() * Math.PI * 2
        const dl = Math.atan2(Math.sin(lon), Math.cos(lon))
        const core = Math.exp(-(dl * dl) / 0.9)
        lat = gauss() * (0.06 + 0.11 * core)
        warmP = 0.3 + 0.45 * core
        m = 8.5 - core * 1.2 - Math.random() * 1.3
        glow = (0.9 + core * 1.6) * (0.5 + Math.random() * 0.9)
      } else {
        // Göğe dağılmış, çıplak göz sınırının hemen altındaki yıldızlar
        lon = Math.random() * Math.PI * 2
        lat = Math.asin(Math.random() * 2 - 1)
        warmP = 0.4
        m = 7 + Math.random() * 1.6
      }
      v.copy(center).multiplyScalar(Math.cos(lat) * Math.cos(lon))
        .addScaledVector(y, Math.cos(lat) * Math.sin(lon))
        .addScaledVector(north, Math.sin(lat))
      pos.set([v.x * R, v.y * R, v.z * R], i * 3)
      const c = Math.random() < warmP ? [1.0, 0.86, 0.72] : [0.8, 0.86, 1.0]
      col.set([c[0] * glow, c[1] * glow, c[2] * glow], i * 3)
      mag[i] = m
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.setAttribute('mag', new THREE.BufferAttribute(mag, 1))
    return { geometry: g, u: uniforms(), band }
  }, [])
  u.uScale.value = 1
  // R3F uniform nesnesini kopyalayabildiği için değer, malzemenin kendi uniform'una her karede yazılır
  const pts = useRef<THREE.Points>(null!)
  const lim = limit == null ? 99 : limit + 2.2
  useFrame(() => {
    const m = pts.current?.material as THREE.ShaderMaterial | undefined
    if (m?.uniforms?.uLimit) m.uniforms.uLimit.value = lim
  })
  // Galaksinin dışından bakarken Samanyolu şeridi anlamını yitirir: yalnızca dağınık arka plan yıldızları kalır
  geometry.setDrawRange(outside ? band : 0, Infinity)
  return (
    <points ref={pts} geometry={geometry} frustumCulled={false} renderOrder={-2}>
      {material(u)}
    </points>
  )
}

/** Çıplak gözle görülen gerçek yıldızlar (HYG), gerçek gökyüzü konumlarında */
function SkyStars({ cat }: { cat: Catalog }) {
  const { geometry, u } = useMemo(() => {
    const n = cat.stars.length - 1 // Güneş hariç
    const pos = new Float32Array(n * 3)
    const col = new Float32Array(n * 3)
    const mag = new Float32Array(n)
    for (let i = 1; i <= n; i++) {
      const j = i - 1
      pos.set([cat.dir[i * 3] * R, cat.dir[i * 3 + 1] * R, cat.dir[i * 3 + 2] * R], j * 3)
      col.set([cat.color[i * 3], cat.color[i * 3 + 1], cat.color[i * 3 + 2]], j * 3)
      mag[j] = cat.stars[i].mag
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.setAttribute('mag', new THREE.BufferAttribute(mag, 1))
    return { geometry: g, u: uniforms() }
  }, [cat])
  return (
    <points geometry={geometry} frustumCulled={false} renderOrder={-1}>
      {material(u)}
    </points>
  )
}

/** Takımyıldız çizgileri (gök küresi üzerinde) */
let lineIndex: { cat: Catalog; idx: Int32Array[][] } | null = null

/** Takımyıldız çizgileri; `drift` verilirse köşeler yıldızlarla birlikte kayar (öz hareket) */
export function ConstellationLines({ cat, drift }: { cat: Catalog; drift?: Drift | null }) {
  const geometry = useMemo(() => {
    const pts: number[] = []
    const a = new THREE.Vector3()
    const b = new THREE.Vector3()
    const r = R * 0.98
    if (drift && lineIndex?.cat !== cat) lineIndex = { cat, idx: lineStarIndex(cat) }
    const vertex = (c: number, p: number, k: number, out: THREE.Vector3) => {
      const i = drift ? lineIndex!.idx[c][p][k] : -1
      if (i >= 0) return out.set(drift!.dir[i * 3], drift!.dir[i * 3 + 1], drift!.dir[i * 3 + 2]).multiplyScalar(r)
      const [ra, dec] = cat.lines[c][1][p][k]
      return poleToScene(ra, dec, out).multiplyScalar(r)
    }
    cat.lines.forEach(([, polys], c) => {
      polys.forEach((poly, p) => {
        for (let k = 1; k < poly.length; k++) {
          vertex(c, p, k - 1, a)
          vertex(c, p, k, b)
          pts.push(a.x, a.y, a.z, b.x, b.y, b.z)
        }
      })
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
    return g
  }, [cat, drift])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <lineSegments geometry={geometry} frustumCulled={false} renderOrder={-1}>
      <lineBasicMaterial color="#5f86c9" transparent opacity={0.24} depthWrite={false} />
    </lineSegments>
  )
}

/**
 * Arka plan gökyüzü. Kamerayla birlikte hareket eder (sonsuz uzaklık).
 * Güneş Sistemi görünümünde gerçek yıldızlar da çizilir; yıldız haritasında yıldızlar 3B olduğu için
 * yalnızca Samanyolu kalır.
 */
export function Starfield() {
  const group = useRef<THREE.Group>(null!)
  const cat = useCatalog()
  const mode = useStore((s) => s.mode)
  const showLines = useStore((s) => s.showConstellations)

  useFrame(({ camera }) => group.current.position.copy(camera.position))

  return (
    <group ref={group}>
      {mode !== 'cosmos' && mode !== 'sky' && <MilkyWay outside={mode === 'galaxy'} />}
      {cat && mode === 'solar' && <SkyStars cat={cat} />}
      {cat && mode === 'solar' && showLines && <ConstellationLines cat={cat} />}
    </group>
  )
}
