import { useMemo } from 'react'
import * as THREE from 'three'

// Normal ve bakış yönü görüş (view) uzayında hesaplanır: gerçek ölçekte gezegenler orijinden
// binlerce birim uzakta ve çok küçük olduğundan dünya koordinatlarıyla çıkarma işlemi hassasiyet kaybeder.
const vertex = /* glsl */ `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  varying vec3 vN;
  varying vec3 vView;
  varying vec3 vL;
  void main() {
    vN = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vView = mv.xyz;
    vec3 world = (modelMatrix * vec4(position, 1.0)).xyz;
    vL = normalize(mat3(viewMatrix) * normalize(-world)); // Güneş orijinde
    gl_Position = projectionMatrix * mv;
    #include <logdepthbuf_vertex>
  }
`

const fragment = /* glsl */ `
  #include <logdepthbuf_pars_fragment>
  uniform vec3 uColor;
  uniform float uIntensity;
  varying vec3 vN;
  varying vec3 vView;
  varying vec3 vL;
  void main() {
    #include <logdepthbuf_fragment>
    vec3 N = normalize(vN);
    vec3 V = normalize(-vView);
    float rim = pow(1.0 - max(dot(N, V), 0.0), 2.6);
    float lit = smoothstep(-0.25, 0.45, dot(N, normalize(vL)));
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
