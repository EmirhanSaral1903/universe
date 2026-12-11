import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { sceneDistance, view } from '../lib/scale'
import { dotTexture } from '../lib/textures'
import { clock } from '../store'

/** Mars ile Jüpiter arasındaki ana asteroit kuşağı (2.1–3.3 AU) */
export function AsteroidBelt() {
  const ref = useRef<THREE.Points>(null!)
  const { geometry, au, theta, height } = useMemo(() => {
    const n = 6000
    const pos = new Float32Array(n * 3)
    const col = new Float32Array(n * 3)
    const au_ = new Float32Array(n)
    const theta = new Float32Array(n)
    const height = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      // Kirkwood boşluklarını kabaca taklit eden dağılım
      let au = 2.1 + Math.random() * 1.2
      if (Math.abs(au - 2.5) < 0.03 || Math.abs(au - 2.82) < 0.03) au += 0.06
      const r = sceneDistance(au)
      const th = Math.random() * Math.PI * 2
      const hgt = Math.random() - 0.5
      pos.set([Math.cos(th) * r, hgt * r * 0.06, Math.sin(th) * r], i * 3)
      au_[i] = au
      theta[i] = th
      height[i] = hgt
      const b = 0.18 + Math.random() * 0.3
      col.set([b * 1.0, b * 0.9, b * 0.8], i * 3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    return { geometry: g, au: au_, theta, height }
  }, [])
  const seen = useRef(view.version)

  // ~2.7 AU'daki ortalama yörünge süresi ≈ 1620 gün
  useFrame(() => {
    // Ölçek değişince (görsel ↔ gerçek) noktaları yeniden yerleştir
    if (seen.current !== view.version) {
      seen.current = view.version
      const pos = geometry.attributes.position as THREE.BufferAttribute
      for (let i = 0; i < au.length; i++) {
        const r = sceneDistance(au[i])
        pos.setXYZ(i, Math.cos(theta[i]) * r, height[i] * r * 0.06, Math.sin(theta[i]) * r)
      }
      pos.needsUpdate = true
      geometry.computeBoundingSphere()
    }
    ref.current.rotation.y = ((clock.jd - 2451545) / 1620) * Math.PI * 2
  })

  return (
    <points ref={ref} geometry={geometry}>
      <pointsMaterial
        size={0.28}
        map={dotTexture()}
        vertexColors
        transparent
        depthWrite={false}
        sizeAttenuation
      />
    </points>
  )
}
