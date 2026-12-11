import { useMemo } from 'react'
import * as THREE from 'three'

const vertex = /* glsl */ `
  varying vec3 vN;
  varying vec3 vW;
  void main() {
    vN = normalize(mat3(modelMatrix) * normal);
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`

const fragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uIntensity;
  varying vec3 vN;
  varying vec3 vW;
  void main() {
    vec3 N = normalize(vN);
    vec3 V = normalize(cameraPosition - vW);
    vec3 L = normalize(-vW); // Güneş orijinde
    float rim = pow(1.0 - max(dot(N, V), 0.0), 2.6);
    float lit = smoothstep(-0.25, 0.45, dot(N, L));
    float a = rim * lit * uIntensity;
    gl_FragColor = vec4(uColor * a, a);
  }
`

/** Gezegenin aydınlık kenarında parlayan atmosfer halesi */
export function Atmosphere({ radius, color, intensity }: { radius: number; color: string; intensity: number }) {
  const uniforms = useMemo(
    () => ({ uColor: { value: new THREE.Color(color) }, uIntensity: { value: intensity } }),
    [color, intensity],
  )
  return (
    <mesh raycast={() => null}>
      <sphereGeometry args={[radius * 1.045, 64, 48]} />
      <shaderMaterial
        vertexShader={vertex}
        fragmentShader={fragment}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  )
}
