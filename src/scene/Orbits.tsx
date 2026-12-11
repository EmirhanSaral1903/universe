import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Line } from '@react-three/drei'
import type { Line2, LineGeometry } from 'three-stdlib'
import { BODIES, type Body } from '../data/bodies'
import { orbitPathAU, toVisual } from '../lib/orbit'
import { view } from '../lib/scale'
import { clock, useStore } from '../store'

function PlanetOrbit({ body }: { body: Body }) {
  const active = useStore((s) => s.selected === body.id)
  const ref = useRef<Line2>(null)
  // Yörünge elemanları yüzyıllar içinde çok az değişir; yol AU cinsinden bir kez hesaplanır.
  const pathAU = useMemo(() => orbitPathAU(body.elements!, clock.jd), [body])
  const points = useMemo(() => pathAU.map((p) => toVisual(p)), [pathAU])
  // Ölçek değiştikçe (görsel ↔ gerçek) noktaları yeniden yerleştir
  const seen = useRef(view.version)
  useFrame(() => {
    if (!ref.current || seen.current === view.version) return
    seen.current = view.version
    const flat: number[] = []
    for (const p of pathAU) {
      const v = toVisual(p)
      flat.push(v.x, v.y, v.z)
    }
    ;(ref.current.geometry as LineGeometry).setPositions(flat)
  })
  return (
    <Line
      ref={ref}
      points={points}
      color={body.color}
      lineWidth={active ? 1.6 : 1}
      transparent
      opacity={active ? 0.85 : 0.28}
      depthWrite={false}
    />
  )
}

/** Gezegen yörüngeleri. Uydu yörüngeleri, ebeveyn gezegenin çerçevesinde Planet içinde çizilir. */
export function Orbits() {
  const show = useStore((s) => s.showOrbits)
  if (!show) return null
  return <>{BODIES.filter((b) => b.elements).map((b) => <PlanetOrbit key={b.id} body={b} />)}</>
}
