import { useMemo } from 'react'
import { Line } from '@react-three/drei'
import { BODIES, type Body } from '../data/bodies'
import { orbitPathAU, toVisual } from '../lib/orbit'
import { clock, useStore } from '../store'

function PlanetOrbit({ body }: { body: Body }) {
  const active = useStore((s) => s.selected === body.id)
  // Yörünge elemanları yüzyıllar içinde çok az değişir; yol bir kez hesaplanır.
  const points = useMemo(() => orbitPathAU(body.elements!, clock.jd).map((p) => toVisual(p)), [body])
  return (
    <Line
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
