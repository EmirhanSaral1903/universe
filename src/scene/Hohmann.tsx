import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Line } from '@react-three/drei'
import * as THREE from 'three'
import type { Line2, LineGeometry } from 'three-stdlib'
import { Html } from '../vendor/drei-html'
import { BODY_MAP } from '../data/bodies'
import { transferPoint, type Transfer } from '../lib/hohmann'
import { heliocentric, toVisual } from '../lib/orbit'
import { dotTexture } from '../lib/textures'
import { view } from '../lib/scale'
import { clock, useStore } from '../store'

// Hohmann transferi: yarım elips, üzerinde ilerleyen araç ve buluşma noktası

const N = 128
/** Türkçe yönelme hâli */
const DATIVE: Record<string, string> = { venus: 'Venüs’e', mars: 'Mars’a', jupiter: 'Jüpiter’e', saturn: 'Satürn’e' }
const au = new THREE.Vector3()

function arcAU(tr: Transfer) {
  return Array.from({ length: N + 1 }, (_, k) => transferPoint(tr, k / N))
}

export function HohmannView() {
  const tr = useStore((s) => s.hohmann)
  return tr ? <Arc key={`${tr.target}:${tr.launch}`} tr={tr} /> : null
}

function Arc({ tr }: { tr: Transfer }) {
  const lang = useStore((s) => s.lang)
  const pathAU = useMemo(() => arcAU(tr), [tr])
  const points = useMemo(() => pathAU.map((p) => toVisual(p)), [pathAU])
  const line = useRef<Line2>(null)
  const ship = useRef<THREE.Sprite>(null!)
  const meet = useRef<THREE.Mesh>(null!)
  const label = useRef<HTMLDivElement>(null)
  const seen = useRef(view.version)
  const texture = dotTexture()
  const target = BODY_MAP[tr.target]

  useFrame(({ camera }) => {
    if (line.current && seen.current !== view.version) {
      seen.current = view.version
      const flat: number[] = []
      for (const p of pathAU) {
        const v = toVisual(p)
        flat.push(v.x, v.y, v.z)
      }
      ;(line.current.geometry as LineGeometry).setPositions(flat)
    }
    const jd = clock.jd
    const u = (jd - tr.launch) / tr.days
    // Fırlatmadan önce araç Dünya'da, varıştan sonra hedefte
    if (u < 0) heliocentric(BODY_MAP.earth.elements!, jd, au)
    else if (u > 1) heliocentric(target.elements!, jd, au)
    else transferPoint(tr, u, au)
    toVisual(au, ship.current.position)
    toVisual(pathAU[N], meet.current.position)
    // Buluşma halkası kameraya göre sabit boyutta görünsün
    meet.current.scale.setScalar(camera.position.distanceTo(meet.current.position) * 0.012)
    meet.current.lookAt(camera.position)
    if (label.current) {
      const tr_ = lang === 'tr'
      const day = Math.round(jd - tr.launch)
      label.current.textContent =
        u < 0
          ? tr_ ? `Fırlatmaya ${Math.ceil(-day)} gün` : `${Math.ceil(-day)} days to launch`
          : u > 1
            ? tr_ ? `${DATIVE[tr.target] ?? target.name.tr} varıldı` : `Arrived at ${target.name.en}`
            : tr_ ? `Gün ${day} / ${Math.round(tr.days)}` : `Day ${day} of ${Math.round(tr.days)}`
    }
  })

  return (
    <group>
      <Line ref={line} points={points} color="#8ff0ff" lineWidth={2.2} transparent opacity={0.9} depthWrite={false} />
      <mesh ref={meet}>
        <ringGeometry args={[0.8, 1, 40]} />
        <meshBasicMaterial color={target.color} transparent opacity={0.8} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} />
      </mesh>
      <sprite ref={ship} scale={0.022} renderOrder={8}>
        <spriteMaterial map={texture} color="#fff1d6" sizeAttenuation={false} transparent depthWrite={false} toneMapped={false} />
        <Html zIndexRange={[12, 0]} style={{ pointerEvents: 'none' }}>
          <div ref={label} className="hohmann-label" />
        </Html>
      </sprite>
    </group>
  )
}
