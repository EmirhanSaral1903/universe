import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { useCursor, useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { BODY_MAP } from '../data/bodies'
import { visualRadius } from '../lib/orbit'
import { effectiveRadius } from '../lib/scale'
import { TEXTURES } from '../lib/textures'
import { registry, useStore } from '../store'
import { Label } from './Label'

const vertex = /* glsl */ `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  varying vec3 vPos;
  varying vec2 vUv;
  varying vec3 vNormalV;
  varying vec3 vViewPos;
  void main() {
    vPos = position;
    vUv = uv;
    vNormalV = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vViewPos = mv.xyz;
    gl_Position = projectionMatrix * mv;
    #include <logdepthbuf_vertex>
  }
`

const fragment = /* glsl */ `
  #include <logdepthbuf_pars_fragment>
  uniform float uTime;
  uniform sampler2D uMap;
  varying vec2 vUv;
  varying vec3 vPos;
  varying vec3 vNormalV;
  varying vec3 vViewPos;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x),
                   mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
                   mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) {
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 6; i++) { s += a * noise(p); p *= 2.07; a *= 0.5; }
    return s;
  }

  void main() {
    #include <logdepthbuf_fragment>
    vec3 p = normalize(vPos);
    float t = uTime * 0.04;
    float warp = fbm(p * 3.0 + vec3(t));
    float n = fbm(p * 6.0 + warp * 1.8 - vec3(0.0, t * 1.5, 0.0));
    float gran = fbm(p * 28.0 + vec3(t * 4.0));
    float v = n * 0.75 + gran * 0.35;

    vec3 deep = vec3(1.0, 0.32, 0.04);
    vec3 mid  = vec3(1.0, 0.62, 0.16);
    vec3 hot  = vec3(1.0, 0.92, 0.62);
    vec3 col = mix(deep, mid, smoothstep(0.35, 0.6, v));
    col = mix(col, hot, smoothstep(0.6, 0.85, v));

    // Gerçek Güneş dokusu (hafif dalgalanmayla), prosedürel granülasyonla harmanlanır
    vec3 tex = texture2D(uMap, vUv + (warp - 0.5) * 0.006).rgb;
    col = mix(col, tex * (0.75 + 0.6 * v) * vec3(1.15, 1.0, 0.85), 0.6);

    // kenar kararması (limb darkening)
    float mu = clamp(dot(normalize(vNormalV), normalize(-vViewPos)), 0.0, 1.0);
    col *= 0.45 + 0.55 * pow(mu, 0.45);
    col += vec3(1.0, 0.5, 0.15) * pow(1.0 - mu, 3.0) * 0.6;

    gl_FragColor = vec4(col * 2.4, 1.0);
  }
`

function glowTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
  g.addColorStop(0, 'rgba(255,220,150,1)')
  g.addColorStop(0.18, 'rgba(255,180,90,0.55)')
  g.addColorStop(0.4, 'rgba(255,120,40,0.14)')
  g.addColorStop(1, 'rgba(255,90,20,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 256)
  return new THREE.CanvasTexture(c)
}

export function Sun() {
  const body = BODY_MAP.sun
  const r = visualRadius(body)
  const group = useRef<THREE.Group>(null!)
  const mat = useRef<THREE.ShaderMaterial>(null!)
  const select = useStore((s) => s.select)
  const [hover, setHover] = useState(false)
  useCursor(hover)

  const map = useTexture(TEXTURES.sun)
  map.colorSpace = THREE.SRGBColorSpace
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uMap: { value: map } }), [map])
  const glow = useMemo(glowTexture, [])

  useEffect(() => {
    registry.set('sun', group.current)
    return () => void registry.delete('sun')
  }, [])

  const inner = useRef<THREE.Group>(null!)
  useFrame((_, dt) => {
    mat.current.uniforms.uTime.value += dt
    inner.current.scale.setScalar(effectiveRadius(body) / r)
  })

  return (
    <group ref={group}>
      <group ref={inner}>
      <mesh
        onClick={(e) => { e.stopPropagation(); select('sun') }}
        onPointerOver={(e) => { e.stopPropagation(); setHover(true) }}
        onPointerOut={() => setHover(false)}
      >
        <sphereGeometry args={[r, 96, 64]} />
        <shaderMaterial ref={mat} vertexShader={vertex} fragmentShader={fragment} uniforms={uniforms} />
      </mesh>
      <sprite scale={[r * 7, r * 7, 1]}>
        <spriteMaterial map={glow} blending={THREE.AdditiveBlending} depthWrite={false} transparent opacity={0.9} />
      </sprite>
      </group>
      <pointLight intensity={2.6} decay={0} distance={0} color="#fff4e0" />
      <Label body={body} radius={r} />
    </group>
  )
}
