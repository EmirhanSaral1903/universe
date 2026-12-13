import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Line } from '@react-three/drei'
import { Html } from '../vendor/drei-html'
import * as THREE from 'three'
import type { Line2, LineGeometry } from 'three-stdlib'
import { BODY_MAP } from '../data/bodies'
import {
  SPACECRAFT, loadSpacecraft, spacecraftGeoKm, spacecraftHelioAU, spacecraftPath, type Spacecraft,
} from '../data/spacecraft'
import { heliocentric, toVisual } from '../lib/orbit'
import { moonScaleFactor, view } from '../lib/scale'
import { clock, registry, useStore } from '../store'

/** Görsel ölçekte JWST'nin Dünya'ya uzaklığı (L2 ≈ 1,5 milyon km → ~9 birim; Ay'ın görsel yörüngesinin dışında) */
const GEO_VISUAL = 9 / 1.5e6
/** Görsel ölçekte büyütülmüş Güneş'in (yarıçap 6) içine düşen konumlar yüzeyin hemen dışına itilir */
const SUN_CLEARANCE = 6 * 1.12

/** Kameranın odaklanacağı "yarıçap": araçlar noktasal olduğu için sabit, ölçeğe göre küçülen bir değer */
export const craftRadius = () => 0.3 + (0.002 - 0.3) * view.s

const earthAU = new THREE.Vector3()
const earthVis = new THREE.Vector3()
const helio = new THREE.Vector3()
const geo = new THREE.Vector3()

/** Güneş merkezli AU konumunu sahneye çevirir; görsel ölçekte Güneş'in içinde kalmasın */
function helioToScene(au: THREE.Vector3, out: THREE.Vector3) {
  toVisual(au, out)
  const min = SUN_CLEARANCE * (1 - view.s)
  const r = out.length()
  if (r > 0 && r < min) out.multiplyScalar(min / r)
  return out
}

function markerTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  g.strokeStyle = '#fff'
  g.fillStyle = '#fff'
  g.lineWidth = 5
  // Elmas biçimli gövde ve iki "panel"
  g.beginPath()
  g.moveTo(32, 14)
  g.lineTo(46, 32)
  g.lineTo(32, 50)
  g.lineTo(18, 32)
  g.closePath()
  g.stroke()
  g.beginPath()
  g.arc(32, 32, 5, 0, Math.PI * 2)
  g.fill()
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

// İç Güneş Sistemi'nde dolanan araçların yolları birbirine karışır: yalnızca araç seçiliyken çizilir
const QUIET_PATHS = new Set(['parker', 'europaclipper', 'juno', 'juice', 'bepicolombo', 'psyche', 'lucy', 'hera', 'solarorbiter', 'osirisapex'])

function Trajectory({ c, active }: { c: Spacecraft; active: boolean }) {
  const path = useMemo(() => spacecraftPath(c.id)!, [c])
  const geoCenter = path.center === 'earth'
  const place = (v: THREE.Vector3) => (geoCenter ? v.clone().multiplyScalar(moonScaleFactor(GEO_VISUAL)) : helioToScene(v, new THREE.Vector3()))
  const points = useMemo(() => path.pts.map((p) => place(p.v)), [path]) // eslint-disable-line react-hooks/exhaustive-deps
  const full = useRef<Line2>(null)
  const past = useRef<Line2>(null)
  const group = useRef<THREE.Group>(null)
  const seen = useRef(view.version)

  useFrame(() => {
    // Ölçek değişince noktaları yeniden yerleştir
    if (seen.current !== view.version && full.current && past.current) {
      seen.current = view.version
      const flat: number[] = []
      for (const p of path.pts) {
        const v = place(p.v)
        flat.push(v.x, v.y, v.z)
      }
      ;(full.current.geometry as LineGeometry).setPositions(flat)
      ;(past.current.geometry as LineGeometry).setPositions(flat)
    }
    // Katedilen yol: fırlatmadan bugüne kadar olan parçalar
    if (past.current) {
      let lo = 0
      let hi = path.pts.length - 1
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1
        if (path.pts[mid].jd <= clock.jd) lo = mid
        else hi = mid - 1
      }
      const g = past.current.geometry as LineGeometry & { instanceCount: number }
      g.instanceCount = path.pts[0].jd > clock.jd ? 0 : lo
    }
    // JWST: yörünge Dünya'nın çevresinde çizilir
    if (geoCenter && group.current) {
      heliocentric(BODY_MAP.earth.elements!, clock.jd, earthAU)
      group.current.position.copy(toVisual(earthAU, earthVis))
    }
  })

  return (
    <group ref={group}>
      <Line ref={full} points={points} color={c.color} lineWidth={1} transparent opacity={active ? 0.35 : 0.12} depthWrite={false} />
      <Line ref={past} points={points} color={c.color} lineWidth={active ? 1.8 : 1.2} transparent opacity={active ? 0.95 : 0.5} depthWrite={false} />
    </group>
  )
}

function Craft({ c, texture }: { c: Spacecraft; texture: THREE.Texture }) {
  const lang = useStore((s) => s.lang)
  const showLabels = useStore((s) => s.showLabels)
  const showOrbits = useStore((s) => s.showOrbits)
  const active = useStore((s) => s.selected === c.id)
  const select = useStore((s) => s.select)
  const group = useRef<THREE.Group>(null!)
  const label = useRef<HTMLDivElement>(null)

  useEffect(() => {
    registry.set(c.id, group.current)
    return () => void registry.delete(c.id)
  }, [c])

  useFrame(({ camera }) => {
    const g = group.current
    // İç Güneş Sistemi'ndeki araçların etiketleri gezegen adlarıyla çakışmasın: yalnızca yaklaşınca
    if (label.current) {
      const r = g.position.length()
      const near = active || r > 250 || camera.position.distanceTo(g.position) < Math.max(25, r * 0.6)
      label.current.style.opacity = near ? '1' : '0'
      label.current.style.pointerEvents = near ? 'auto' : 'none'
    }
    const geoKm = spacecraftGeoKm(c.id, clock.jd, geo)
    if (geoKm) {
      heliocentric(BODY_MAP.earth.elements!, clock.jd, earthAU)
      g.position.copy(toVisual(earthAU, earthVis)).addScaledVector(geoKm, moonScaleFactor(GEO_VISUAL))
      g.visible = true
      return
    }
    const au = spacecraftHelioAU(c.id, clock.jd, helio)
    g.visible = au != null
    if (au) helioToScene(au, g.position)
  }, -0.5)

  return (
    <>
      {/* JWST'nin Dünya merkezli yolu her yıl Dünya'nın çevresinde bir tur attığından çizgi yerine yalnızca konumu gösterilir */}
      {showOrbits && c.id !== 'jwst' && (active || !QUIET_PATHS.has(c.id)) && <Trajectory c={c} active={active} />}
      <group ref={group}>
        <sprite scale={active ? 0.026 : 0.02} renderOrder={6}>
          <spriteMaterial map={texture} color={c.color} sizeAttenuation={false} depthTest={false} depthWrite={false} transparent toneMapped={false} />
        </sprite>
        {showLabels && (
          <Html center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }} position={[0, 0, 0]}>
            <div
              ref={label}
              className={'label craft' + (active ? ' active' : '')}
              style={{ ['--c' as string]: c.color }}
              onClick={() => select(c.id)}
            >
              {c.name[lang]}
            </div>
          </Html>
        )}
      </group>
    </>
  )
}

export function Spacecraft() {
  const show = useStore((s) => s.showSpacecraft)
  const [ready, setReady] = useState(false)
  const texture = useMemo(markerTexture, [])
  useEffect(() => {
    let alive = true
    loadSpacecraft().then(() => alive && setReady(true))
    return () => void (alive = false)
  }, [])
  if (!ready || !show) return null
  return <>{SPACECRAFT.map((c) => <Craft key={c.id} c={c} texture={texture} />)}</>
}
