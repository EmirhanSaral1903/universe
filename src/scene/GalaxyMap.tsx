import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import {
  ARMS, BAR, GALAXY_MAP, GALAXY_OBJECTS, GC_POS, GLY, armBetaRange, armRadius, galactocentric,
  objectPosition, type GalaxyObject,
} from '../data/galaxy'
import { GAL } from '../lib/galactic'
import { BLUE, CORE, KPC, PINK, WARM, WHITE, buildModel, diskAxes, DETAIL, cloud, gauss, push, type Cloud } from './galaxyModels'
import { clock, skyLook, useStore } from '../store'
import { Html } from '../vendor/drei-html'
import { KIND_COLOR, MESSIER } from '../data/messier'
import { poleToScene } from '../lib/orbit'
import { altAz, horizonFrame } from '../lib/sky'

// ---------------------------------------------------------------------------------------------
// Parçacık shader'ı: dünya biriminde boyutlu, perspektifle küçülen yumuşak noktalar.
// Uzaktan bakınca binlerce nokta üst üste binerek galaksinin yaygın ışığını oluşturur.
// ---------------------------------------------------------------------------------------------
const vertex = /* glsl */ `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  attribute vec3 color;
  attribute float size;
  uniform float uProj;
  varying vec3 vColor;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float px = size * uProj / max(-mv.z, 1e-3);
    float k = 1.0;
    if (px < 1.5) { k = (px / 1.5) * (px / 1.5); px = 1.5; }
    // Kameranın hemen önündeki dev noktaları söndür (galaksinin içinden geçerken)
    k *= 1.0 - smoothstep(70.0, 140.0, px);
    vColor = color * k;
    // Tek tek yıldız parçacıkları yaklaşınca leke olmasın: ekranda en fazla birkaç piksel
    gl_PointSize = min(px, size < 5.0 ? 7.0 : 140.0);
    gl_Position = projectionMatrix * mv;
    #include <logdepthbuf_vertex>
  }
`
const fragment = /* glsl */ `
  #include <logdepthbuf_pars_fragment>
  varying vec3 vColor;
  uniform float uDust;
  void main() {
    #include <logdepthbuf_fragment>
    vec2 p = gl_PointCoord - 0.5;
    float a = exp(-dot(p, p) * 16.0);
    if (uDust > 0.5) gl_FragColor = vec4(0.0, 0.0, 0.0, a * vColor.r);
    else gl_FragColor = vec4(vColor * a, a);
  }
`

const tmp = new THREE.Vector3()

/** Galaksi modelini üretir: disk, sarmal kollar, HII bölgeleri, toz şeritleri, çubuk ve şişkinlik */
function buildGalaxy() {
  const light = cloud()
  const dust = cloud()

  // İnce disk: üstel yoğunluk (ölçek uzunluğu ~2,6 kpc)
  for (let i = 0; i < 70000 * DETAIL; i++) {
    const R = Math.min(18, 1.5 - 2.6 * Math.log(1 - Math.random() * 0.995))
    const beta = Math.random() * 360
    galactocentric(R, beta, gauss() * 0.18, tmp)
    push(light, tmp, Math.random() < 0.6 ? WARM : WHITE, 0.32 + Math.random() * 0.3, 0.07)
  }
  // Diskin yaygın ışığı
  for (let i = 0; i < 9000 * DETAIL; i++) {
    const R = Math.min(17, 1 - 3.0 * Math.log(1 - Math.random() * 0.99))
    galactocentric(R, Math.random() * 360, gauss() * 0.25, tmp)
    push(light, tmp, WARM, 0.022, 1.3)
  }

  // Sarmal kollar
  for (const arm of ARMS) {
    const [b0, b1] = armBetaRange(arm)
    const n = Math.round(50000 * arm.weight * DETAIL)
    for (let i = 0; i < n; i++) {
      const t = Math.random()
      // Uçlarda incelen kol
      const edge = Math.min(t, 1 - t)
      if (Math.random() > Math.min(1, edge * 8)) continue
      const beta = b0 + (b1 - b0) * t
      const R = armRadius(arm, beta)
      const w = 0.18 + 0.025 * R
      const r = R + gauss() * w
      const bb = beta + (gauss() * w * 0.6) / R / THREE.MathUtils.DEG2RAD
      galactocentric(r, bb, gauss() * 0.07, tmp)
      push(light, tmp, Math.random() < 0.75 ? BLUE : WHITE, 0.28 + Math.random() * 0.35, 0.075)
      // Kolun yaygın mavi ışığı
      if (i % 7 === 0) {
        galactocentric(R + gauss() * w * 1.2, beta, gauss() * 0.1, tmp)
        push(light, tmp, BLUE, 0.06, 1.0)
      }
      // Toz şeridi: kolun iç kenarında
      if (i % 4 === 0) {
        galactocentric(R - w * 1.1 + gauss() * w * 0.35, beta, gauss() * 0.05, tmp)
        dust.pos.push(tmp.x, tmp.y, tmp.z)
        dust.col.push(0.12, 0, 0)
        dust.size.push(0.45 * KPC)
      }
    }
    // HII bölgeleri: pembe yıldız doğum bölgesi kümeleri
    const knots = Math.round(160 * arm.weight)
    for (let k = 0; k < knots; k++) {
      const t = 0.08 + Math.random() * 0.84
      const beta = b0 + (b1 - b0) * t
      const R = armRadius(arm, beta) + gauss() * 0.15
      const center = galactocentric(R, beta, gauss() * 0.04, new THREE.Vector3())
      const m = 3 + Math.floor(Math.random() * 6)
      for (let j = 0; j < m; j++) {
        tmp.set(gauss(), gauss() * 0.3, gauss()).multiplyScalar(0.06 * KPC).add(center)
        push(light, tmp, PINK, 0.9 + Math.random() * 0.8, 0.09)
      }
    }
  }

  // Çubuk ve kutu biçimli şişkinlik
  const a = THREE.MathUtils.degToRad(BAR.angle)
  const U = GAL.center.clone().negate()
  const W = GAL.y
  const N = GAL.north
  const axis = U.clone().multiplyScalar(Math.cos(a)).addScaledVector(W, Math.sin(a))
  const side = W.clone().multiplyScalar(Math.cos(a)).addScaledVector(U, -Math.sin(a))
  for (let i = 0; i < 26000 * DETAIL; i++) {
    const x = gauss() * BAR.halfLength * 0.42
    const y = gauss() * 0.55
    const z = gauss() * 0.32
    tmp.copy(GC_POS).addScaledVector(axis, x * KPC).addScaledVector(side, y * KPC).addScaledVector(N, z * KPC)
    push(light, tmp, CORE, 0.5 + Math.random() * 0.4, 0.07)
  }
  for (let i = 0; i < 18000 * DETAIL; i++) {
    tmp.set(gauss(), gauss(), gauss()).multiplyScalar(0.75 * KPC)
    tmp.addScaledVector(N, tmp.dot(N) * -0.35).add(GC_POS)
    push(light, tmp, CORE, 0.6 + Math.random() * 0.5, 0.07)
  }
  for (let i = 0; i < 2500 * DETAIL; i++) {
    const x = gauss() * BAR.halfLength * 0.4
    tmp.copy(GC_POS).addScaledVector(axis, x * KPC).addScaledVector(side, gauss() * 0.6 * KPC).addScaledVector(N, gauss() * 0.4 * KPC)
    push(light, tmp, CORE, 0.07, 1.4)
  }

  // Uzaktan (Yerel Grup ölçeğinde) bakınca diski dolduran geniş, sönük ışık
  for (let i = 0; i < 1500 * DETAIL; i++) {
    const R = Math.min(16, 0.5 - 3.0 * Math.log(1 - Math.random() * 0.99))
    galactocentric(R, Math.random() * 360, gauss() * 0.3, tmp)
    push(light, tmp, WARM, 0.02, 4)
  }

  // Uydu ve komşu galaksiler (Macellan Bulutları, Andromeda, Üçgen, cüceler)
  for (const o of GALAXY_OBJECTS) buildModel(o, light, dust)

  const geo = (c: Cloud) => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(c.pos, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(c.col, 3))
    g.setAttribute('size', new THREE.Float32BufferAttribute(c.size, 1))
    return g
  }
  return { light: geo(light), dust: geo(dust) }
}

function Galaxy() {
  const { light, dust } = useMemo(buildGalaxy, [])
  const uniforms = useMemo(() => ({ uProj: { value: 600 }, uDust: { value: 0 } }), [])
  const dustUniforms = useMemo(() => ({ uProj: uniforms.uProj, uDust: { value: 1 } }), [uniforms])

  useFrame(({ camera, size }) => {
    const fov = (camera as THREE.PerspectiveCamera).fov * THREE.MathUtils.DEG2RAD
    uniforms.uProj.value = (size.height * Math.min(window.devicePixelRatio, 2)) / (2 * Math.tan(fov / 2))
  })

  return (
    <>
      <points geometry={light} frustumCulled={false}>
        <shaderMaterial
          vertexShader={vertex}
          fragmentShader={fragment}
          uniforms={uniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
      {/* Toz: arkadaki ışığı karartır (hedef × (1 − α)) */}
      <points geometry={dust} frustumCulled={false} renderOrder={2}>
        <shaderMaterial
          vertexShader={vertex}
          fragmentShader={fragment}
          uniforms={dustUniforms}
          transparent
          depthWrite={false}
          blending={THREE.CustomBlending}
          blendSrc={THREE.ZeroFactor}
          blendDst={THREE.OneMinusSrcAlphaFactor}
        />
      </points>
    </>
  )
}

/** Güneş'in çevresinde 1.000 ışık yılı yarıçaplı halka (Yıldızlar görünümünün kapsadığı bölge) */
function SunRing() {
  const q = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), GAL.north), [])
  const r = 1000 * GLY
  return (
    <mesh quaternion={q}>
      <ringGeometry args={[r * 0.96, r, 96]} />
      <meshBasicMaterial color="#ffd27a" transparent opacity={0.55} side={THREE.DoubleSide} depthWrite={false} />
    </mesh>
  )
}

/** Önemli noktalar: ekranda sabit boyutlu renkli işaretler */
function Markers() {
  const objs = GALAXY_OBJECTS.filter((o) => o.l != null)
  const texture = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const g = c.getContext('2d')!
    g.strokeStyle = '#fff'
    g.lineWidth = 6
    g.beginPath()
    g.arc(32, 32, 22, 0, Math.PI * 2)
    g.stroke()
    g.fillStyle = '#fff'
    g.beginPath()
    g.arc(32, 32, 7, 0, Math.PI * 2)
    g.fill()
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  return (
    <>
      {objs.map((o) => (
        <sprite key={o.id} position={objectPosition(o).toArray()} scale={o.id === 'sun' ? 0.03 : 0.022} renderOrder={5}>
          <spriteMaterial map={texture} color={o.color} sizeAttenuation={false} depthTest={false} depthWrite={false} transparent toneMapped={false} />
        </sprite>
      ))}
    </>
  )
}

interface LabelSpec {
  pos: THREE.Vector3
  text: () => string
  id?: string
  kind: 'object' | 'arm'
}

const placed = new Float32Array(64)
/** Etiket önceliği: seçili nesne, sonra Güneş; galaksinin dışına çıkınca Samanyolu Güneş'in önüne geçer */
function rank(s: LabelSpec, sel: string | null, far: boolean) {
  if (s.id && s.id === sel) return 0
  if (s.id === 'milkyway') return far ? 0.5 : 4
  if (s.id === 'sun') return 1
  return s.kind === 'arm' ? (far ? 5 : 3) : 2
}

/** Etiketler: tek DOM katmanı, her karede konumlanır */
function Labels() {
  const gl = useThree((s) => s.gl)
  const lang = useStore((s) => s.lang)
  const show = useStore((s) => s.showLabels)
  const els = useRef<HTMLDivElement[]>([])

  const specs = useMemo<LabelSpec[]>(() => {
    const out: LabelSpec[] = GALAXY_OBJECTS.filter((o) => o.l != null).map((o) => ({
      pos: objectPosition(o),
      text: () => o.name[useStore.getState().lang],
      id: o.id,
      kind: 'object' as const,
    }))
    // Samanyolu'nun kendisi: yalnızca uzaktan bakınca öne çıkar
    out.push({ pos: GC_POS.clone(), text: () => GALAXY_MAP.milkyway.name[useStore.getState().lang], id: 'milkyway', kind: 'object' })
    for (const arm of ARMS) {
      out.push({
        pos: galactocentric(armRadius(arm, arm.labelBeta), arm.labelBeta, 0),
        text: () => arm.name[useStore.getState().lang],
        kind: 'arm',
      })
    }
    out.push({
      pos: GC_POS.clone()
        .addScaledVector(GAL.center, -Math.cos(THREE.MathUtils.degToRad(BAR.angle)) * 3.2 * KPC)
        .addScaledVector(GAL.y, Math.sin(THREE.MathUtils.degToRad(BAR.angle)) * 3.2 * KPC),
      text: () => (useStore.getState().lang === 'tr' ? 'Galaktik çubuk' : 'Galactic bar'),
      kind: 'arm',
    })
    return out
  }, [])

  useEffect(() => {
    if (!show) return
    const layer = document.createElement('div')
    layer.className = 'star-labels'
    for (const s of specs) {
      const el = document.createElement('div')
      el.className = s.kind === 'arm' ? 'label arm' : 'label star galaxy'
      el.style.opacity = '0'
      if (s.id) {
        const o = GALAXY_MAP[s.id]
        el.style.setProperty('--c', o.color)
        el.addEventListener('click', () => useStore.getState().selectGalaxy(s.id!))
      }
      layer.appendChild(el)
    }
    gl.domElement.parentElement!.appendChild(layer)
    els.current = Array.from(layer.children) as HTMLDivElement[]
    return () => {
      layer.remove()
      els.current = []
    }
  }, [gl, show, specs])

  useEffect(() => {
    els.current.forEach((el, k) => (el.textContent = specs[k].text()))
  }, [lang, show, specs])

  const v = useMemo(() => new THREE.Vector3(), [])
  useFrame(({ camera, size }) => {
    if (!els.current.length) return
    const sel = useStore.getState().selectedGalaxy
    // Öncelik: seçili nesne, Güneş, ardından liste sırası; kol adları en son
    const far = camera.position.distanceTo(GC_POS) > 6000
    const order = specs.map((_, k) => k).sort((a, b) => rank(specs[a], sel, far) - rank(specs[b], sel, far) || a - b)
    let n = 0
    for (const k of order) {
      const s = specs[k]
      const el = els.current[k]
      v.copy(s.pos).project(camera)
      let on = v.z < 1 && v.z > -1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1 && !(far && s.kind === 'arm')
      const x = (v.x * 0.5 + 0.5) * size.width
      const y = (-v.y * 0.5 + 0.5) * size.height
      if (on) {
        for (let q = 0; q < n; q++) {
          if (Math.abs(placed[q * 2] - x) < 90 && Math.abs(placed[q * 2 + 1] - y) < 18) { on = false; break }
        }
      }
      el.style.opacity = on ? '1' : '0'
      el.style.pointerEvents = on && s.id ? 'auto' : 'none'
      if (!on) continue
      placed[n * 2] = x
      placed[n * 2 + 1] = y
      n++
      el.style.transform =
        s.kind === 'arm' ? `translate(-50%, -50%) translate(${x}px, ${y}px)` : `translate(-50%, -100%) translate(${x}px, ${y - 10}px)`
      el.classList.toggle('active', s.id === sel)
    }
  })
  return null
}

/** Tıklanan noktaya en yakın işareti seçer */
function Picker() {
  const { gl, camera } = useThree()
  useEffect(() => {
    const el = gl.domElement
    const v = new THREE.Vector3()
    let down: { x: number; y: number } | null = null
    const onDown = (e: PointerEvent) => void (down = { x: e.clientX, y: e.clientY })
    const onUp = (e: PointerEvent) => {
      if (!down || e.button !== 0) return
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y)
      down = null
      if (moved > 5) return
      const rect = el.getBoundingClientRect()
      let best: string | null = null
      let bestD = 16
      for (const o of GALAXY_OBJECTS) {
        if (o.l == null) continue
        objectPosition(o, v).project(camera)
        if (v.z > 1 || v.z < -1) continue
        const d = Math.hypot((v.x * 0.5 + 0.5) * rect.width - (e.clientX - rect.left), (-v.y * 0.5 + 0.5) * rect.height - (e.clientY - rect.top))
        if (d < bestD) {
          bestD = d
          best = o.id
        }
      }
      if (best) useStore.getState().selectGalaxy(best)
    }
    el.addEventListener('pointerdown', onDown)
    el.addEventListener('pointerup', onUp)
    return () => {
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('pointerup', onUp)
    }
  }, [gl, camera])
  return null
}

/** Genel bakış: galaksinin üstünden, Güneş tarafından eğik bakış */
export const GALAXY_HOME = GC_POS.clone()
  .addScaledVector(GAL.north, 980)
  .addScaledVector(GAL.center, -620)
const target = new THREE.Vector3()
const desired = new THREE.Vector3()
const dirv = new THREE.Vector3()

function GalaxyRig() {
  const controls = useThree((s) => s.controls) as unknown as OrbitControlsImpl | null
  const camera = useThree((s) => s.camera)
  const selected = useStore((s) => s.selectedGalaxy)
  const homeTick = useStore((s) => s.homeTick)
  const mode = useRef<'idle' | 'fly' | 'home'>('home')
  const obj = useRef<GalaxyObject | null>(null)
  const flyDir = useRef(new THREE.Vector3())
  const needInit = useRef(false)

  // Girişte kamera Güneş'in yanından başlar ve galaksinin dışına doğru geri çekilir
  useEffect(() => {
    camera.position.setLength(0.3)
    controls?.target.set(0, 0, 0)
    mode.current = 'home'
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!selected || selected === 'milkyway') {
      if (selected === 'milkyway') mode.current = 'home'
      return
    }
    obj.current = GALAXY_MAP[selected]
    needInit.current = true
    mode.current = 'fly'
  }, [selected])

  useEffect(() => {
    if (homeTick > 0) mode.current = 'home'
  }, [homeTick])

  useFrame((_, dt) => {
    if (!controls) return
    controls.minDistance = 0.3
    controls.maxDistance = 120000
    const k = 1 - Math.pow(0.035, Math.min(dt, 0.1))
    if (mode.current === 'home') {
      controls.target.lerp(GC_POS, k)
      camera.position.lerp(GALAXY_HOME, k)
      if (camera.position.distanceTo(GALAXY_HOME) < 0.5) mode.current = 'idle'
    } else if (mode.current === 'fly' && obj.current) {
      objectPosition(obj.current, target)
      if (needInit.current) {
        // Yaklaşma yönü uçuş başında bir kez belirlenir: bulunulan taraftan, diskin biraz üstünden
        needInit.current = false
        dirv.subVectors(camera.position, target).normalize()
        flyDir.current.copy(dirv).addScaledVector(GAL.north, 0.6 - dirv.dot(GAL.north) * 0.5).normalize()
        const m = obj.current.model
        if (m?.kind === 'spiral') {
          // Sarmal kollar görünsün: diskin üstünden ~35° eğik bakış (bulunduğumuz tarafta)
          const n = diskAxes(m.ra, m.dec, m.inc, m.pa).normal
          if (n.dot(dirv) < 0) n.negate()
          const side = dirv.clone().addScaledVector(n, -dirv.dot(n))
          if (side.lengthSq() < 1e-6) side.set(1, 0, 0)
          flyDir.current.copy(n).multiplyScalar(Math.cos(0.6)).addScaledVector(side.normalize(), Math.sin(0.6)).normalize()
        }
      }
      desired.copy(target).addScaledVector(flyDir.current, obj.current.view)
      controls.target.lerp(target, k)
      camera.position.lerp(desired, k)
      if (controls.target.distanceTo(target) < 0.01 * obj.current.view && camera.position.distanceTo(desired) < 0.02 * obj.current.view) {
        controls.target.copy(target)
        mode.current = 'idle'
      }
    }
  }, 0.5)
  return null
}

/**
 * Samanyolu içindeki Messier nesneleri (küme ve bulutsular) gerçek 3B konumlarında.
 * Küresel kümeler galaktik merkezin çevresinde küresel bir hale oluşturur: Harlow Shapley 1918'de
 * Güneş'in galaksinin merkezinde olmadığını bu dağılımdan çıkardı.
 */
const MW_MESSIER = MESSIER.filter((o) => o.kind !== 'gal')
const mwPos = MW_MESSIER.map((o) => poleToScene(o.ra, o.dec).multiplyScalar(o.distLy * GLY))

function MessierLayer() {
  const lang = useStore((s) => s.lang)
  const show = useStore((s) => s.showLabels)
  const labels = useRef<(HTMLDivElement | null)[]>([])
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setFromPoints(mwPos)
    g.setAttribute(
      'color',
      new THREE.Float32BufferAttribute(MW_MESSIER.flatMap((o) => new THREE.Color(KIND_COLOR[o.kind]).toArray()), 3),
    )
    return g
  }, [])
  useFrame(({ camera }) => {
    // Etiketler yalnızca yaklaşınca: uzaktan galaksi genelinde yazı kalabalığı olmasın
    mwPos.forEach((p, k) => {
      const el = labels.current[k]
      if (!el) return
      const near = camera.position.distanceTo(p) < 90
      el.style.opacity = near ? '1' : '0'
      el.style.pointerEvents = near ? 'auto' : 'none'
    })
  })
  // Etiket: gökyüzü görünümünde bu nesneye dön
  const openInSky = (id: string, ra: number, dec: number) => {
    const s = useStore.getState()
    s.setMode('sky')
    useStore.getState().selectSky(id)
    const f = horizonFrame(s.observer.lat, s.observer.lon, clock.jd)
    const p = altAz(poleToScene(ra, dec), f)
    skyLook.follow = null, skyLook.target = { az: p.az, alt: Math.max(p.alt, 5) }
  }
  return (
    <>
      <points geometry={geometry} renderOrder={4}>
        <pointsMaterial size={5} sizeAttenuation={false} vertexColors transparent opacity={0.9} depthWrite={false} toneMapped={false} />
      </points>
      {show &&
        MW_MESSIER.map((o, k) => (
          <group key={o.id} position={mwPos[k]}>
            <Html zIndexRange={[8, 0]} style={{ pointerEvents: 'none' }}>
              <div
                ref={(el) => void (labels.current[k] = el)}
                className="sky-dso-label"
                style={{ ['--c' as string]: KIND_COLOR[o.kind] }}
                onClick={() => openInSky(o.id, o.ra, o.dec)}
                title={lang === 'tr' ? 'Gökyüzünde göster' : 'Show in the sky'}
              >
                M{o.m}
                {o.name[lang] ? ` · ${o.name[lang]}` : ''}
              </div>
            </Html>
          </group>
        ))}
    </>
  )
}

export function GalaxyMap() {
  return (
    <>
      <Galaxy />
      <SunRing />
      <Markers />
      <MessierLayer />
      <Labels />
      <Picker />
      <GalaxyRig />
    </>
  )
}
