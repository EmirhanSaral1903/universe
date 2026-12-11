import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

const vertex = /* glsl */ `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  attribute float size;
  attribute vec3 color;
  varying vec3 vColor;
  uniform float uPixelRatio;
  void main() {
    vColor = color;
    gl_PointSize = size * uPixelRatio;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    #include <logdepthbuf_vertex>
  }
`
const fragment = /* glsl */ `
  #include <logdepthbuf_pars_fragment>
  varying vec3 vColor;
  void main() {
    #include <logdepthbuf_fragment>
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    a = a * a;
    gl_FragColor = vec4(vColor * a, a);
  }
`

// Yıldız renkleri (sıcak mavi → soğuk kırmızı) ve görülme olasılıkları
const PALETTE: [number, [number, number, number]][] = [
  [0.08, [0.62, 0.74, 1.0]],
  [0.2, [0.82, 0.88, 1.0]],
  [0.3, [1.0, 1.0, 1.0]],
  [0.22, [1.0, 0.94, 0.8]],
  [0.12, [1.0, 0.82, 0.6]],
  [0.08, [1.0, 0.68, 0.5]],
]

function pickColor(r: number) {
  let acc = 0
  for (const [p, c] of PALETTE) {
    acc += p
    if (r < acc) return c
  }
  return PALETTE[2][1]
}

/** Arka plan yıldızları + Samanyolu bandı. Kamerayla birlikte hareket eder (sonsuz uzaklık hissi). */
export function Starfield() {
  const group = useRef<THREE.Group>(null!)
  const { geometry, uniforms } = useMemo(() => {
    const R = 5000
    const bright = 9000
    const band = 45000
    const n = bright + band
    const pos = new Float32Array(n * 3)
    const col = new Float32Array(n * 3)
    const size = new Float32Array(n)
    // Galaktik düzlem ekliptiğe ~60° eğik
    const tilt = new THREE.Matrix4().makeRotationX(60 * (Math.PI / 180)).multiply(new THREE.Matrix4().makeRotationZ(0.4))
    const v = new THREE.Vector3()
    const gauss = () => {
      let u = 0, w = 0
      while (u === 0) u = Math.random()
      while (w === 0) w = Math.random()
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * w)
    }
    for (let i = 0; i < n; i++) {
      if (i < bright) {
        // Tüm göğe dağılmış, parlaklığı değişen yıldızlar
        const u = Math.random() * 2 - 1
        const th = Math.random() * Math.PI * 2
        const s = Math.sqrt(1 - u * u)
        v.set(s * Math.cos(th), u, s * Math.sin(th))
        const c = pickColor(Math.random())
        const b = 0.35 + Math.pow(Math.random(), 3) * 1.4
        col.set([c[0] * b, c[1] * b, c[2] * b], i * 3)
        size[i] = 1.4 + Math.pow(Math.random(), 10) * 6
      } else {
        // Samanyolu: düzlem etrafında yoğunlaşan sönük yıldız tozu
        const th = Math.random() * Math.PI * 2
        const core = Math.exp(-Math.pow(Math.atan2(Math.sin(th - 1.2), Math.cos(th - 1.2)), 2) / 1.2)
        const lat = gauss() * (0.07 + 0.1 * core)
        v.set(Math.cos(lat) * Math.cos(th), Math.sin(lat), Math.cos(lat) * Math.sin(th)).applyMatrix4(tilt)
        const warm = Math.random() < 0.3 + 0.4 * core
        const b = (0.1 + Math.random() * 0.22) * (0.6 + core * 0.8)
        const c = warm ? [1.0, 0.86, 0.7] : [0.8, 0.86, 1.0]
        col.set([c[0] * b, c[1] * b, c[2] * b], i * 3)
        size[i] = 1.0 + Math.random() * 1.6
      }
      pos.set([v.x * R, v.y * R, v.z * R], i * 3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.setAttribute('size', new THREE.BufferAttribute(size, 1))
    return { geometry: g, uniforms: { uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) } } }
  }, [])

  useFrame(({ camera }) => group.current.position.copy(camera.position))

  return (
    <group ref={group}>
      <points geometry={geometry} frustumCulled={false} renderOrder={-1}>
        <shaderMaterial
          vertexShader={vertex}
          fragmentShader={fragment}
          uniforms={uniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  )
}
