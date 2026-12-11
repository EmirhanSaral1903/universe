import { useMemo } from 'react'
import * as THREE from 'three'

/** Gezegen halkası. UV'ler yarıçapa göre yeniden eşlenir: u = iç kenar → dış kenar. */
export function Ring({ inner, outer, texture }: { inner: number; outer: number; texture: THREE.Texture }) {
  const geometry = useMemo(() => {
    const g = new THREE.RingGeometry(inner, outer, 256, 1)
    const pos = g.attributes.position
    const uv = g.attributes.uv
    for (let i = 0; i < pos.count; i++) {
      const rr = Math.hypot(pos.getX(i), pos.getY(i))
      uv.setXY(i, (rr - inner) / (outer - inner), 0.5)
    }
    return g
  }, [inner, outer])

  return (
    <mesh geometry={geometry} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
      <meshBasicMaterial map={texture} color="#c9c2b4" transparent side={THREE.DoubleSide} depthWrite={false} />
    </mesh>
  )
}
