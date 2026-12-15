import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useShallow } from 'zustand/react/shallow'
import { useTexture } from '@react-three/drei'
import { Html } from '../vendor/drei-html'
import * as THREE from 'three'
import { BODIES, BODY_MAP } from '../data/bodies'
import { KIND_COLOR, MESSIER, type Messier, type MessierKind } from '../data/messier'
import { starName, useCatalog, type Catalog } from '../data/stars'
import { altAz, bodyAxes, dirFromAltAz, horizonFrame, observerAU, planetDirection, ROTATION, worldDirection, worldFrame, worldSkyBodies, type SkyWorld } from '../lib/sky'
import { poleToScene } from '../lib/orbit'
import { dotTexture, TEXTURES } from '../lib/textures'
import { clock, skyLook, skySite, useStore } from '../store'
import { ConstellationLines, MilkyWay, useDrift } from './Starfield'
import type { Drift } from '../lib/properMotion'
import { FEATURED_MAP, loadSatellites, type SatCatalog } from '../data/satellites'
import { passTrack, satSkyState } from '../lib/passes'
import { lunarShade, solarObscuration } from '../lib/eclipses'
import { SHOWER_MAP } from '../data/meteors'
import { solarLongitude } from '../lib/events'
import { PASS_SATS } from '../ui/SkyPasses'
import { skyVertex } from './starShader'
import { deviceQuaternion, deviceSky } from '../lib/deviceSky'
import { arCamera } from '../lib/arCamera'
import { gameNow, pointsFor } from '../lib/skyGame'
import { topocentric, trackAt, type TrackPoint } from '../lib/neo'
import { VARIABLE_BY_HIP, varMag, type VarStar } from '../lib/variables'
import { EYEPIECE_MAP, INSTRUMENT_MAP, scopeView, type ScopeView } from '../lib/telescope'
import { bortleClass } from '../lib/bortle'
import { allComets, cometGeo, cometMag, cometShortName, loadComets, type Comet, type CometData } from '../lib/comets'

const tmp = new THREE.Vector3()
const arQ = new THREE.Quaternion()
const arFwd = new THREE.Vector3()
const arUp = new THREE.Vector3()
const arSmoothFwd = new THREE.Vector3()
const arSmoothUp = new THREE.Vector3()
let arStarted = false

/** Teleskop açıksa görünüm ayrıntıları */
function currentScope(): ScopeView | null {
  const st = useStore.getState()
  if (!st.scope) return null
  const inst = INSTRUMENT_MAP[st.scope.inst], ep = EYEPIECE_MAP[st.scope.ep]
  if (!inst || !ep) return null
  return scopeView(inst, ep, skyNow.world === 'earth' ? bortleClass(st.bortle).nelm : 7.6)
}

/** Teleskop görüş dairesinin çapı (ekranın kısa kenarına oranı) */
export const SCOPE_CIRCLE = 0.88

/** Yerel (Doğu, Yukarı, -Kuzey) vektörünü sahne yönüne çevirir */
function localToScene(v: THREE.Vector3, f: typeof skyNow.frame, out: THREE.Vector3) {
  const x = v.x, y = v.y, z = v.z
  return out.copy(f.east).multiplyScalar(x).addScaledVector(f.up, y).addScaledVector(f.north, -z)
}

// Gökyüzü görünümü: gözlemci sahnenin merkezinde, gök cisimleri gerçek yönlerinde.
// Uzaklıklar yalnızca çizim sırası içindir: yer (3000) < Güneş/Ay/gezegenler (~4000) < yıldızlar (5000) < gök kubbe (8000).

const GROUND_R = 3000
const BODY_R = 4200
const STAR_R = 5000
const DOME_R = 8000

/** Sahnedeki tüm bileşenlerin her karede paylaştığı gözlemci durumu */
export const skyNow = {
  frame: horizonFrame(41, 29, clock.jd),
  /** Gözlemcinin bulunduğu dünya */
  world: 'earth' as SkyWorld,
  /** Gözlemcinin Güneş merkezli konumu (AU) */
  obs: new THREE.Vector3(1, 0, 0),
  sun: new THREE.Vector3(1, 0, 0),
  /** Güneş'e uzaklık (AU): Güneş'in görünen boyu buna göre küçülür */
  sunAU: 1,
  /** Güneş yüksekliğinin sinüsü */
  sunSin: 0,
  /** Güneş tutulmasında gün ışığının kalan oranı (algıya göre sıkıştırılmış): 1 normal, 0 tam tutulma */
  light: 1,
}

/** Gözlemciden cisme yön (birim vektör); uzaklığı km olarak döndürür */
function skyDir(id: string, out: THREE.Vector3) {
  return worldDirection(id, clock.jd, skyNow.obs, out)
}

/** Gözlemci ve Güneş durumunu güncelle; diğer bileşenlerden önce çalışır */
function SkyClock() {
  const { world, lat, lon } = useStore(useShallow((s) => skySite(s)))
  useFrame(() => {
    skyNow.world = world
    worldFrame(world, lat, lon, clock.jd, skyNow.frame)
    observerAU(world, skyNow.frame, clock.jd, skyNow.obs)
    skyNow.sunAU = skyNow.obs.length()
    skyNow.sun.copy(skyNow.obs).negate().normalize()
    skyNow.sunSin = skyNow.sun.dot(skyNow.frame.up)
    if (world !== 'earth') {
      skyNow.light = 1
      return
    }
    // Tutulma yalnızca Güneş ufkun yakınında ya da üstündeyken ve Ay ona yakınken hesaplanır
    skyDir('moon', tmp)
    const near = skyNow.sunSin > -0.12 && tmp.dot(skyNow.sun) > Math.cos((1.5 * Math.PI) / 180)
    skyNow.light = near ? Math.pow(1 - solarObscuration(clock.jd, lat, lon), 0.35) : 1
  }, -1)
  return null
}

// ---------------------------------------------------------------------------
// Kamera: sürükleyerek bakış, tekerlekle yakınlaştırma
// ---------------------------------------------------------------------------

function SkyCamera() {
  const { camera, gl } = useThree()
  const cam = camera as THREE.PerspectiveCamera

  useEffect(() => {
    // Güney yarımkürede varsayılan bakış kuzeye (gök kutbunun çevresi orada)
    if (skyLook.lockedFromUrl) skyLook.lockedFromUrl = false
    else skyLook.az = useStore.getState().observer.lat < 0 ? 0 : 180
    const el = gl.domElement
    let drag: { x: number; y: number } | null = null
    // Dokunmatik ekranda iki parmakla yakınlaştırma
    const touches = new Map<number, { x: number; y: number }>()
    let pinch: { d: number; fov: number } | null = null
    const spread = () => {
      const [a, b] = [...touches.values()]
      return Math.hypot(a.x - b.x, a.y - b.y)
    }
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return
      if (e.pointerType === 'touch') {
        touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
        if (touches.size === 2) {
          pinch = { d: spread(), fov: skyLook.fov }
          drag = null
          return
        }
      }
      // AR modunda bakışı telefon yönetir: sürükleme yok, dokunuş yalnızca seçim için
      if (useStore.getState().skyAR && deviceSky.ok) return
      drag = { x: e.clientX, y: e.clientY }
      skyLook.target = null
      skyLook.follow = null
      el.setPointerCapture(e.pointerId)
    }
    const move = (e: PointerEvent) => {
      if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (pinch && touches.size === 2) {
        if (useStore.getState().scope) return
        skyLook.fov = Math.max(2, Math.min(110, (pinch.fov * pinch.d) / Math.max(spread(), 1)))
        return
      }
      if (!drag) return
      const degPerPx = skyLook.fov / el.clientHeight
      // Teleskopta görüntü ters ya da aynalı: sürükleme yönü görüntüyü izlesin
      const o = currentScope()?.orientation
      const sx = o === 'mirror' || o === 'inverted' ? -1 : 1
      const sy = o === 'inverted' ? -1 : 1
      // Yüksek büyütmede ufka göre azimut farkı genişler: yükseklikle düzelt
      const azScale = 1 / Math.max(0.2, Math.cos((skyLook.alt * Math.PI) / 180))
      skyLook.az = (skyLook.az - sx * (e.clientX - drag.x) * degPerPx * (o ? azScale : 1) + 360) % 360
      skyLook.alt = Math.max(-15, Math.min(89.5, skyLook.alt + sy * (e.clientY - drag.y) * degPerPx))
      drag = { x: e.clientX, y: e.clientY }
    }
    const up = (e: PointerEvent) => {
      touches.delete(e.pointerId)
      if (touches.size < 2) pinch = null
      drag = null
    }
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      // Teleskopta büyütmeyi göz merceği belirler
      if (useStore.getState().scope) return
      skyLook.fov = Math.max(2, Math.min(110, skyLook.fov * Math.exp(e.deltaY * 0.001)))
    }
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    el.addEventListener('wheel', wheel, { passive: false })
    return () => {
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
      el.removeEventListener('wheel', wheel)
      // Diğer görünümlere dönerken kamera eski hâline gelsin
      cam.up.set(0, 1, 0)
      cam.fov = 45
      cam.position.set(0, 3000, 6000)
      cam.updateProjectionMatrix()
    }
  }, [gl, cam])

  // "Genel bakış": varsayılan yöne ve görüş açısına dön
  const homeTick = useStore((s) => s.homeTick)
  const firstHome = useRef(homeTick)
  useEffect(() => {
    if (homeTick === firstHome.current) return
    skyLook.follow = null
    skyLook.target = { az: useStore.getState().observer.lat < 0 ? 0 : 180, alt: 25 }
    skyLook.fov = 70
  }, [homeTick])

  useFrame((_, dt) => {
    // İzlenen cisim: hedefi her karede cismin o anki yerine taşı
    if (skyLook.follow) {
      if (skyLook.follow === 'sun') tmp.copy(skyNow.sun)
      else skyDir('moon', tmp)
      const { alt, az } = altAz(tmp, skyNow.frame)
      skyLook.target = { az, alt }
    }
    // Listeden seçilen cisme yumuşak dönüş
    const t = skyLook.target
    if (t) {
      const k = 1 - Math.pow(0.02, Math.min(dt, 0.1))
      const dAz = ((t.az - skyLook.az + 540) % 360) - 180
      skyLook.az = (skyLook.az + dAz * k + 360) % 360
      skyLook.alt += (t.alt - skyLook.alt) * k
      if (!skyLook.follow && Math.abs(dAz) < 0.05 && Math.abs(t.alt - skyLook.alt) < 0.05) skyLook.target = null
    }
    const f = skyNow.frame
    cam.position.set(0, 0, 0)
    if (useStore.getState().skyAR && deviceSky.ok) {
      // Telefonun yönü: ileri ve yukarı vektörleri sahneye taşı, titremeyi yumuşat
      deviceQuaternion(arQ)
      localToScene(arFwd.set(0, 0, -1).applyQuaternion(arQ), f, arFwd)
      localToScene(arUp.set(0, 1, 0).applyQuaternion(arQ), f, arUp)
      const k = arStarted ? 1 - Math.pow(0.0005, Math.min(dt, 0.1)) : 1
      arSmoothFwd.lerp(arFwd, k).normalize()
      arSmoothUp.lerp(arUp, k).normalize()
      arStarted = true
      skyLook.target = null
      skyLook.follow = null
      const { alt, az } = altAz(arSmoothFwd, f)
      skyLook.alt = alt
      skyLook.az = az
      cam.up.copy(arSmoothUp)
      cam.lookAt(arSmoothFwd)
    } else {
      arStarted = false
      const sc = currentScope()
      // Newton ve mercekli teleskopta (zenit aynasız) görüntü 180° döner
      cam.up.copy(f.up)
      if (sc?.orientation === 'inverted') cam.up.negate()
      cam.lookAt(dirFromAltAz(skyLook.alt, skyLook.az, f, tmp))
    }
    const sc = currentScope()
    if (sc) {
      // Görüş dairesi ekranın kısa kenarının SCOPE_CIRCLE'ı kadar: dikey görüş açısı buna göre
      const h = gl.domElement.clientHeight, w = gl.domElement.clientWidth
      skyLook.fov = (sc.tfov * h) / (SCOPE_CIRCLE * Math.min(w, h))
    }
    if (cam.fov !== skyLook.fov) {
      cam.fov = skyLook.fov
      cam.updateProjectionMatrix()
    }
  }, 0.5)
  return null
}

// ---------------------------------------------------------------------------
// Gök kubbesi: gündüz mavisi, alacakaranlık, gece
// ---------------------------------------------------------------------------

const domeVertex = /* glsl */ `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    #include <logdepthbuf_vertex>
  }
`

const domeFragment = /* glsl */ `
  #include <logdepthbuf_pars_fragment>
  uniform vec3 uSun, uUp;
  uniform float uLight, uGlow, uLP;
  // Dünyaya göre hava: gündüz başucu/ufuk rengi, Güneş halesi, alacakaranlık (Güneş yönü/karşısı), gece rengi
  uniform vec3 uZen, uHor, uHalo, uTwi, uTwiAway, uNight;
  uniform float uAir;
  varying vec3 vDir;
  void main() {
    #include <logdepthbuf_fragment>
    vec3 d = normalize(vDir);
    float h = dot(d, uUp);
    float s = dot(uSun, uUp);
    float day = smoothstep(-0.1, 0.2, s) * uLight * uAir;
    float tw = smoothstep(-0.32, -0.04, s) * (1.0 - smoothstep(0.02, 0.3, s)) * uAir;
    // Tam tutulmada ufuk çepeçevre alacakaranlık rengini alır
    tw = max(tw, (1.0 - uLight) * smoothstep(-0.05, 0.1, s) * 0.8);
    vec3 col = mix(uZen, uHor, pow(1.0 - max(h, 0.0), 3.0)) * day;
    // Güneş çevresindeki parlaklık (havasız dünyada yok)
    float c = max(dot(d, uSun), 0.0);
    col += uHalo * (pow(c, 12.0) * 0.45 + pow(c, 200.0) * 0.6) * smoothstep(-0.05, 0.05, s) * uLight * uGlow * uAir;
    // Alacakaranlık: ufukta, Güneş'in olduğu yönde sıcak (Mars'ta mavi), karşısında soğuk bir kuşak
    vec3 dh = normalize(d - uUp * h + 1e-5);
    vec3 sh = normalize(uSun - uUp * s + 1e-5);
    float toward = max(dot(dh, sh), 0.0);
    float band = pow(1.0 - abs(h), 7.0);
    col += tw * band * (uTwi * (0.25 + 0.75 * toward * toward) + uTwiAway * (1.0 - toward) * 0.4);
    // Gece: çok koyu gök, ufukta hafif hava ışıması
    col += uNight + uNight * 2.0 * band * uAir;
    // Işık kirliliği: şehir ışıklarının bulutsuz gökte yarattığı turuncu-gri parlaklık, ufka doğru artar
    float hz = pow(1.0 - max(h, 0.0), 2.5);
    col += uLP * (1.0 - day) * (vec3(0.05, 0.045, 0.04) + vec3(0.11, 0.07, 0.035) * hz);
    gl_FragColor = vec4(col, 1.0);
  }
`

type Rgb = [number, number, number]
/** Her dünyanın gök renkleri */
const AIR: Record<SkyWorld, { zen: Rgb; hor: Rgb; halo: Rgb; twi: Rgb; away: Rgb; night: Rgb; air: number; ground: [string, string] }> = {
  earth: { zen: [0.08, 0.24, 0.62], hor: [0.52, 0.68, 0.9], halo: [1, 0.9, 0.75], twi: [1, 0.42, 0.12], away: [0.25, 0.15, 0.35], night: [0.004, 0.006, 0.016], air: 1, ground: ['#06080b', '#25301f'] },
  // Mars: toz yüzünden gündüz sarı-kahve, Güneş çevresi ve gün batımı mavimsi
  mars: { zen: [0.3, 0.2, 0.13], hor: [0.68, 0.5, 0.34], halo: [0.62, 0.74, 0.95], twi: [0.22, 0.4, 0.78], away: [0.22, 0.12, 0.08], night: [0.003, 0.003, 0.004], air: 1, ground: ['#080504', '#6b3a22'] },
  // Ay: hava yok, gök hep kara
  moon: { zen: [0, 0, 0], hor: [0, 0, 0], halo: [0, 0, 0], twi: [0, 0, 0], away: [0, 0, 0], night: [0, 0, 0], air: 0, ground: ['#0b0b0c', '#77736d'] },
  // Titan: kalın turuncu pus; öğlen bile loş
  titan: { zen: [0.1, 0.05, 0.012], hor: [0.2, 0.105, 0.03], halo: [0.35, 0.2, 0.06], twi: [0.12, 0.055, 0.015], away: [0.05, 0.025, 0.008], night: [0.012, 0.007, 0.003], air: 0.75, ground: ['#0a0703', '#3a2814'] },
}

/** Kamera görüntüsü arka plandaysa kubbe ve yer çizilmez: yıldızlar görüntünün üzerine biner */
const camBackdrop = () => !!arCamera.video && useStore.getState().skyCam

/**
 * "Göğe tut" modunda arka kameranın canlı görüntüsü sahnenin arka planı olur.
 * Görüntü ekranı kaplayacak biçimde kırpılır (CSS'teki object-fit: cover gibi);
 * görüş açısı tipik bir telefon kamerasınınkine ayarlanır ki yıldızlar gerçek yerlerine otursun.
 */
function CameraBackdrop() {
  const on = useStore((s) => s.skyCam)
  const { scene, size } = useThree()
  const tex = useRef<THREE.VideoTexture | null>(null)
  useEffect(() => {
    if (!on || !arCamera.video) return
    const t = new THREE.VideoTexture(arCamera.video)
    t.colorSpace = THREE.SRGBColorSpace
    tex.current = t
    const prev = scene.background
    scene.background = t
    const prevFov = skyLook.fov
    skyLook.fov = 62
    return () => {
      scene.background = prev
      t.dispose()
      tex.current = null
      skyLook.fov = prevFov
    }
  }, [on, scene])
  useFrame(() => {
    const t = tex.current
    const v = arCamera.video
    if (!t || !v || !v.videoWidth) return
    const va = v.videoWidth / v.videoHeight
    const sa = size.width / size.height
    if (sa < va) {
      t.repeat.set(sa / va, 1)
      t.offset.set((1 - sa / va) / 2, 0)
    } else {
      t.repeat.set(1, va / sa)
      t.offset.set(0, (1 - va / sa) / 2)
    }
  })
  return null
}

/** Zenit aynalı teleskopta görüntü sağ-sol aynalıdır: tuval ve etiketler katmanı CSS ile çevrilir */
function ScopeMirror() {
  const { gl } = useThree()
  const mirror = useStore((s) => (s.scope ? INSTRUMENT_MAP[s.scope.inst]?.orientation === 'mirror' : false))
  useEffect(() => {
    const host = gl.domElement.parentElement?.parentElement
    if (!host) return
    host.classList.toggle('scope-mirror', mirror)
    return () => host.classList.remove('scope-mirror')
  }, [gl, mirror])
  return null
}

function SkyDome() {
  const uniforms = useMemo(
    () => ({
      uSun: { value: new THREE.Vector3() }, uUp: { value: new THREE.Vector3() }, uLight: { value: 1 }, uGlow: { value: 1 }, uLP: { value: 0 },
      uZen: { value: new THREE.Vector3() }, uHor: { value: new THREE.Vector3() }, uHalo: { value: new THREE.Vector3() },
      uTwi: { value: new THREE.Vector3() }, uTwiAway: { value: new THREE.Vector3() }, uNight: { value: new THREE.Vector3() }, uAir: { value: 1 },
    }),
    [],
  )
  const mat = useRef<THREE.ShaderMaterial>(null!)
  const mesh = useRef<THREE.Mesh>(null!)
  useFrame(() => {
    mesh.current.visible = !camBackdrop()
    const u = mat.current.uniforms
    u.uSun.value.copy(skyNow.sun)
    u.uUp.value.copy(skyNow.frame.up)
    u.uLight.value = skyNow.light
    // Bortle 1–3 karanlık; 9'da gece gökyüzü belirgin biçimde aydınlık (yalnızca Dünya'da)
    u.uLP.value = skyNow.world === 'earth' ? Math.pow(Math.max(0, useStore.getState().bortle - 2) / 7, 1.6) : 0
    // Dar görüş açısında (Güneş'e yakınlaşınca) Güneş çevresindeki hale ekranı kaplamasın
    u.uGlow.value = 0.1 + 0.9 * THREE.MathUtils.smoothstep(skyLook.fov, 4, 30)
    const a = AIR[skyNow.world]
    u.uZen.value.fromArray(a.zen)
    u.uHor.value.fromArray(a.hor)
    u.uHalo.value.fromArray(a.halo)
    u.uTwi.value.fromArray(a.twi)
    u.uTwiAway.value.fromArray(a.away)
    u.uNight.value.fromArray(a.night)
    u.uAir.value = a.air
  })
  return (
    <mesh ref={mesh} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[DOME_R, 48, 32]} />
      <shaderMaterial ref={mat} uniforms={uniforms} vertexShader={domeVertex} fragmentShader={domeFragment} side={THREE.BackSide} depthWrite={false} />
    </mesh>
  )
}

// ---------------------------------------------------------------------------
// Yer: ufkun altını kapatan yarım küre
// ---------------------------------------------------------------------------

const Y = new THREE.Vector3(0, 1, 0)

function Ground() {
  const mesh = useRef<THREE.Mesh>(null!)
  const mat = useRef<THREE.MeshBasicMaterial>(null!)
  const night = useMemo(() => new THREE.Color(), [])
  const day = useMemo(() => new THREE.Color(), [])
  useFrame(() => {
    mesh.current.visible = !camBackdrop()
    mesh.current.quaternion.setFromUnitVectors(Y, skyNow.frame.up)
    const [n, d] = AIR[skyNow.world].ground
    night.set(n)
    day.set(d)
    // Havasız Ay'da yer Güneş doğar doğmaz parlak; Titan'da loş
    const lit = skyNow.world === 'moon' ? THREE.MathUtils.smoothstep(skyNow.sunSin, -0.01, 0.15) : THREE.MathUtils.smoothstep(skyNow.sunSin, -0.1, 0.3)
    mat.current.color.copy(night).lerp(day, lit * skyNow.light)
  })
  return (
    <mesh ref={mesh} renderOrder={5} frustumCulled={false}>
      {/* Alt yarım küre; ufuk çizgisinin hemen altından başlar */}
      <sphereGeometry args={[GROUND_R, 64, 16, 0, Math.PI * 2, Math.PI / 2 + 0.002, Math.PI / 2]} />
      <meshBasicMaterial ref={mat} side={THREE.BackSide} />
    </mesh>
  )
}

function Cardinals() {
  const lang = useStore((s) => s.lang)
  const refs = useRef<(THREE.Group | null)[]>([])
  const names = lang === 'tr' ? ['K', 'D', 'G', 'B'] : ['N', 'E', 'S', 'W']
  useFrame(() => {
    refs.current.forEach((g, k) => g && dirFromAltAz(1.2, k * 90, skyNow.frame, g.position).multiplyScalar(GROUND_R * 0.95))
  })
  return (
    <>
      {names.map((n, k) => (
        <group key={n} ref={(g) => void (refs.current[k] = g)}>
          <Html center zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
            <div className="sky-cardinal">{n}</div>
          </Html>
        </group>
      ))}
    </>
  )
}

// ---------------------------------------------------------------------------
// Yıldızlar (gündüz soluklaşır)
// ---------------------------------------------------------------------------

const starFragmentDim = /* glsl */ `
  #include <logdepthbuf_pars_fragment>
  uniform float uDim;
  varying vec3 vColor;
  void main() {
    #include <logdepthbuf_fragment>
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    a = a * a;
    // Parlak yıldızlar alacakaranlıkta daha uzun süre görünür
    float b = max(max(vColor.r, vColor.g), vColor.b);
    float k = clamp(uDim * 1.4 - (1.0 - min(b, 1.0)) * 0.4, 0.0, 1.0);
    gl_FragColor = vec4(vColor * a * k, a * k);
  }
`

/** Güneş yüksekliğinden yıldızların görünürlüğü (0 gündüz, 1 karanlık gece) */
const starVisibility = () => {
  // Ay'da hava yok: yıldızlar gündüz de görünür. Titan'da pus hiçbirini geçirmez.
  if (skyNow.world === 'moon') return 1
  if (skyNow.world === 'titan') return 0
  // Kamera görüntüsü üzerinde yıldızlar gündüz de işaretlenir: "orada ne var" sorusunun yanıtı
  if (camBackdrop()) return 0.9
  return Math.max(1 - THREE.MathUtils.smoothstep(skyNow.sunSin, -0.25, -0.03), 1 - THREE.MathUtils.smoothstep(skyNow.light, 0.05, 0.3))
}

function Stars({ cat, drift }: { cat: Catalog; drift: Drift | null }) {
  const { geometry, uniforms } = useMemo(() => {
    const n = cat.stars.length - 1
    const pos = new Float32Array(n * 3)
    const col = new Float32Array(n * 3)
    const mag = new Float32Array(n)
    for (let i = 1; i <= n; i++) {
      const j = i - 1
      pos.set([cat.dir[i * 3] * STAR_R, cat.dir[i * 3 + 1] * STAR_R, cat.dir[i * 3 + 2] * STAR_R], j * 3)
      col.set([cat.color[i * 3], cat.color[i * 3 + 1], cat.color[i * 3 + 2]], j * 3)
      mag[j] = cat.stars[i].mag
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.setAttribute('mag', new THREE.BufferAttribute(mag, 1))
    const u = { uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) }, uScale: { value: 1 }, uDim: { value: 1 }, uLimit: { value: 6.6 }, uBoost: { value: 0 } }
    return { geometry: g, uniforms: u }
  }, [cat])
  // Öz hareket: konumlar ve parlaklıklar yeniden yazılır (katalog sırası: 1..n → 0..n−1)
  useEffect(() => {
    const pos = geometry.getAttribute('position') as THREE.BufferAttribute
    const mag = geometry.getAttribute('mag') as THREE.BufferAttribute
    const dir = drift?.dir ?? cat.dir
    for (let i = 1; i < cat.stars.length; i++) {
      pos.setXYZ(i - 1, dir[i * 3] * STAR_R, dir[i * 3 + 1] * STAR_R, dir[i * 3 + 2] * STAR_R)
      mag.setX(i - 1, drift ? drift.mag[i] : cat.stars[i].mag)
    }
    pos.needsUpdate = true
    mag.needsUpdate = true
  }, [geometry, cat, drift])
  const mat = useRef<THREE.ShaderMaterial>(null!)
  // Değişen yıldızlar: katalog indeksleri (HIP numarasından)
  const vars = useMemo(() => {
    const out: { i: number; v: VarStar }[] = []
    cat.stars.forEach((st, i) => {
      const v = i > 0 ? VARIABLE_BY_HIP.get(st.hip) : undefined
      if (v) out.push({ i, v })
    })
    return out
  }, [cat])
  useFrame(() => {
    // Parlaklık tarihten; öz hareketle binlerce yıl kaydırılmışsa katalog değeri kalır
    if (!drift) {
      const mag = geometry.getAttribute('mag') as THREE.BufferAttribute
      for (const { i, v } of vars) mag.setX(i - 1, varMag(v, clock.jd))
      mag.needsUpdate = true
    }
    mat.current.uniforms.uDim.value = starVisibility()
    // Dar görüş açısı dürbün gibi: sınır parlaklık birkaç kadir artar
    const nelm = skyNow.world === 'earth' ? bortleClass(useStore.getState().bortle).nelm : 7.6
    const sc = currentScope()
    mat.current.uniforms.uLimit.value = sc ? sc.limit : nelm + 2.5
    // Gerçek kazanç 5·log10(D/7 mm) kadir; görüntü taşmasın diye yarısı, en çok 3,5
    mat.current.uniforms.uBoost.value = sc ? Math.min(3.5, 2.5 * Math.log10(sc.aperture / 7)) : 0 * THREE.MathUtils.smoothstep(40 / skyLook.fov, 1, 8)
    // Dar görüş açısında (dürbün etkisi) yıldızlar biraz büyür
    mat.current.uniforms.uScale.value = currentScope() ? 2 : THREE.MathUtils.clamp(Math.sqrt(60 / skyLook.fov), 0.85, 1.6)
  })
  return (
    <points geometry={geometry} frustumCulled={false} renderOrder={-1}>
      <shaderMaterial
        ref={mat}
        vertexShader={skyVertex}
        fragmentShader={starFragmentDim}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  )
}

/** Parlak yıldızların adları */
function StarLabels({ cat, drift }: { cat: Catalog; drift: Drift | null }) {
  const lang = useStore((s) => s.lang)
  const show = useStore((s) => s.showLabels)
  const list = useMemo(
    () => cat.stars.map((st, i) => ({ st, i })).filter(({ st, i }) => i > 0 && st.proper && st.mag < 1.6),
    [cat],
  )
  const refs = useRef<(HTMLDivElement | null)[]>([])
  const dir = drift?.dir ?? cat.dir
  useFrame(() => {
    const vis = starVisibility()
    list.forEach(({ i }, k) => {
      const el = refs.current[k]
      if (!el) return
      tmp.set(dir[i * 3], dir[i * 3 + 1], dir[i * 3 + 2])
      el.style.opacity = tmp.dot(skyNow.frame.up) > 0.02 && vis > 0.3 ? '0.75' : '0'
    })
  })
  if (!show) return null
  return (
    <>
      {list.map(({ st, i }, k) => (
        <group key={i} position={[dir[i * 3] * STAR_R * 0.97, dir[i * 3 + 1] * STAR_R * 0.97, dir[i * 3 + 2] * STAR_R * 0.97]}>
          <Html zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
            <div ref={(el) => void (refs.current[k] = el)} className="sky-star-label">{starName(st, lang)}</div>
          </Html>
        </group>
      ))}
    </>
  )
}

// ---------------------------------------------------------------------------
// Güneş, Ay ve gezegenler
// ---------------------------------------------------------------------------

function glowTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  r.addColorStop(0, 'rgba(255,255,255,1)')
  r.addColorStop(0.08, 'rgba(255,250,235,1)')
  r.addColorStop(0.12, 'rgba(255,230,180,0.35)')
  r.addColorStop(0.4, 'rgba(255,200,140,0.08)')
  r.addColorStop(1, 'rgba(255,200,140,0)')
  g.fillStyle = r
  g.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(c)
}

/** Güneş diski: kenara doğru kararan (limb darkening) keskin bir daire */
function sunDiscTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 63)
  r.addColorStop(0, 'rgba(255,255,250,1)')
  r.addColorStop(0.7, 'rgba(255,244,220,1)')
  r.addColorStop(0.97, 'rgba(255,200,140,1)')
  r.addColorStop(1, 'rgba(255,200,140,0)')
  g.fillStyle = r
  g.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(c)
}

function Sun() {
  const sprite = useRef<THREE.Sprite>(null!)
  const disc = useRef<THREE.Sprite>(null!)
  const discTex = useMemo(sunDiscTexture, [])
  // Gerçek görünen çap 0,533°
  const discSize = 2 * BODY_R * 1.001 * Math.tan((0.533 * Math.PI) / 360)
  const light = useRef<THREE.DirectionalLight>(null!)
  const texture = useMemo(glowTexture, [])
  useFrame(() => {
    sprite.current.position.copy(skyNow.sun).multiplyScalar(BODY_R)
    disc.current.position.copy(skyNow.sun).multiplyScalar(BODY_R * 1.001)
    light.current.position.copy(skyNow.sun).multiplyScalar(100)
    // Güneş'ten uzaklaştıkça disk küçülür (Mars'ta 0,35°, Titan'da 0,06°)
    const k = 1 / skyNow.sunAU
    const titan = skyNow.world === 'titan'
    disc.current.scale.setScalar(discSize * k)
    // Titan'da disk pusun ardında kaybolur, geriye geniş, soluk bir aydınlık kalır
    disc.current.visible = !titan
    sprite.current.scale.setScalar(titan ? 1400 : 520 * Math.max(k, 0.35))
    // Tam tutulmada parıltı sönükleşir, geriye taç (korona) kalır
    sprite.current.material.opacity = (titan ? 0.06 : 1) * (0.35 + 0.65 * skyNow.light) * (0.25 + 0.75 * THREE.MathUtils.smoothstep(skyLook.fov, 4, 30))
    light.current.intensity = 4 * skyNow.light
  })
  // Görünen çap ~0,53°; parıltıyla birlikte daha büyük çizilir
  return (
    <>
      <sprite ref={sprite} scale={[520, 520, 1]} renderOrder={2}>
        <spriteMaterial map={texture} color={new THREE.Color(3, 2.8, 2.5)} toneMapped={false} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
      <sprite ref={disc} scale={[discSize, discSize, 1]} renderOrder={1}>
        <spriteMaterial map={discTex} color={new THREE.Color(2.2, 2.1, 1.9)} toneMapped={false} transparent depthWrite={false} />
      </sprite>
      <directionalLight ref={light} intensity={4} />
    </>
  )
}

function Moon() {
  const map = useTexture(TEXTURES.moon)
  map.colorSpace = THREE.SRGBColorSpace
  const mesh = useRef<THREE.Mesh>(null!)
  const mat = useRef<THREE.MeshStandardMaterial>(null!)
  const copper = useMemo(() => new THREE.Color(0.55, 0.16, 0.06), [])
  const lastShade = useRef({ jd: -1, umbral: 0, penumbral: 0 })
  useFrame(() => {
    skyDir('moon', tmp)
    mesh.current.position.copy(tmp).multiplyScalar(BODY_R * 0.95)
    // Dokunun 0° boylamı (yerel +X) Dünya'ya baksın
    mesh.current.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), tmp.clone().negate())
    // Güneş'e yaklaşınca (Güneş tutulması) gerçek boyutuna iner; yoksa okunabilirlik için 3 kat büyük
    const sep = Math.acos(THREE.MathUtils.clamp(tmp.dot(skyNow.sun), -1, 1)) * THREE.MathUtils.RAD2DEG
    mesh.current.scale.setScalar(1 + 2 * THREE.MathUtils.smoothstep(sep, 2, 8))
    // Ay tutulması: Dünya'nın gölgesine girdikçe kararır ve bakır rengine döner
    if (sep > 170) {
      if (Math.abs(clock.jd - lastShade.current.jd) > 1 / 1440) lastShade.current = { jd: clock.jd, ...lunarShade(clock.jd) }
      const { umbral, penumbral } = lastShade.current
      const total = umbral >= 1 ? 1 : 0
      mat.current.color.setRGB(1, 1, 1).multiplyScalar(1 - 0.35 * penumbral).lerp(copper, umbral * 0.85 + total * 0.1).multiplyScalar(1 - 0.75 * umbral)
    } else {
      // Güneş'in hemen yanında Ay'ın Dünya'ya bakan yüzü karanlıktır: tutulmada kara bir disk görünür
      const k = 0.02 + 0.98 * THREE.MathUtils.smoothstep(sep, 1.5, 6)
      mat.current.color.setRGB(k, k, k)
    }
  })
  // Gerçek görünen çap ~0,52°
  const r = BODY_R * 0.95 * Math.tan((0.52 * Math.PI) / 360)
  return (
    <mesh ref={mesh} renderOrder={3}>
      <sphereGeometry args={[r, 48, 32]} />
      <meshStandardMaterial ref={mat} map={map} roughness={1} metalness={0} />
    </mesh>
  )
}

/** Gezegenlerin yaklaşık görünür parlaklıkları (kadir); başka dünyalardan bakışta yalnızca nokta boyu için */
const PLANET_MAG: Record<string, number> = {
  mercury: -0.2, venus: -4.2, mars: 0.6, jupiter: -2.4, saturn: 0.7, uranus: 5.7, neptune: 7.8,
  earth: -2.5, moon: 0.9, deimos: -0.5, saturnFromTitan: -10,
}

/**
 * sizeAttenuation=false sprite'lar sabit açısal boyda çizilir; dar görüş açısında ekranı kaplamasınlar diye
 * boyut, görüş açısıyla küçültülür (70°'de 1).
 */
const dotZoom = () => Math.tan((skyLook.fov * Math.PI) / 360) / Math.tan((70 * Math.PI) / 360)

/** Disk olarak çizilen yakın cisimler: Ay'dan Dünya, Mars'tan Phobos, Titan'dan Satürn */
const BIG: Record<SkyWorld, string[]> = { earth: [], moon: ['earth'], mars: ['phobos'], titan: ['saturn'] }

function Planets() {
  const lang = useStore((s) => s.lang)
  const show = useStore((s) => s.showLabels)
  const world = useStore((s) => s.skyWorld)
  // Dünya'nın Ay'ı ve disk olarak çizilenler ayrı bileşenlerde
  const planets = useMemo(
    () => worldSkyBodies(world).filter((id) => id !== 'sun' && !(world === 'earth' && id === 'moon') && !BIG[world].includes(id)).map((id) => BODY_MAP[id]),
    [world],
  )
  const groups = useRef<(THREE.Group | null)[]>([])
  const labels = useRef<(HTMLDivElement | null)[]>([])
  const texture = dotTexture()
  useFrame(() => {
    const air = skyNow.world === 'moon' ? 0 : 1
    const vis = skyNow.world === 'titan' ? 0 : 1 - THREE.MathUtils.smoothstep(skyNow.sunSin, -0.05, 0.15) * 0.9 * skyNow.light * air
    const zoom = dotZoom()
    planets.forEach((p, k) => {
      const g = groups.current[k]
      if (!g) return
      const km = skyDir(p.id, tmp)
      g.position.copy(tmp).multiplyScalar(BODY_R)
      // Nokta ekranda sabit boyda kalır; teleskopla yakınlaşınca gerçek açısal çapı daha büyükse disk olur
      const m = PLANET_MAG[p.id] ?? 5
      const dot = THREE.MathUtils.clamp(0.006 + (2 - m) * 0.0016, 0.0035, 0.014) * zoom
      ;(g.children[0] as THREE.Sprite).scale.setScalar(Math.max(dot, (2.6 * p.radiusKm) / km))
      const up = tmp.dot(skyNow.frame.up) > 0
      const bright = skyNow.world === 'titan' ? 0 : (PLANET_MAG[p.id] ?? 5) < 1 ? 1 : vis
      ;(g.children[0] as THREE.Sprite).material.opacity = bright
      const el = labels.current[k]
      if (el) el.style.opacity = up && skyNow.world !== 'titan' ? String(Math.max(bright, 0.35)) : '0'
    })
  })
  return (
    <>
      {planets.map((p, k) => {
        return (
          <group key={p.id} ref={(g) => void (groups.current[k] = g)}>
            <sprite scale={0.01} renderOrder={4}>
              <spriteMaterial map={texture} color={p.color} sizeAttenuation={false} transparent depthWrite={false} toneMapped={false} />
            </sprite>
            {show && (
              <Html zIndexRange={[12, 0]} style={{ pointerEvents: 'none' }}>
                <div ref={(el) => void (labels.current[k] = el)} className="sky-planet-label" style={{ ['--c' as string]: p.color }}>
                  {p.name[lang]}
                </div>
              </Html>
            )}
          </group>
        )
      })}
    </>
  )
}

const bigPole = new THREE.Vector3()
const bigPrime = new THREE.Vector3()
const bigM = new THREE.Matrix4()

/**
 * Yakındaki büyük cisim gerçek görünen boyunda, kendi ekseni çevresinde dönen dokulu bir küre:
 * Güneş ışığı yandan vurduğu için evreleri kendiliğinden oluşur.
 */
function BigBody({ id }: { id: string }) {
  const lang = useStore((s) => s.lang)
  const show = useStore((s) => s.showLabels)
  const map = useTexture(id === 'earth' ? TEXTURES.earth : id === 'saturn' ? TEXTURES.saturn : TEXTURES.moon)
  map.colorSpace = THREE.SRGBColorSpace
  const g = useRef<THREE.Group>(null!)
  const mesh = useRef<THREE.Mesh>(null!)
  const mat = useRef<THREE.MeshStandardMaterial>(null!)
  const el = useRef<HTMLDivElement>(null)
  const body = BODY_MAP[id]
  const radiusKm = id === 'earth' ? 6371 : ROTATION[id].radiusKm
  useFrame(() => {
    const km = skyDir(id, tmp)
    const d = BODY_R * 0.9
    g.current.position.copy(tmp).multiplyScalar(d)
    // Gerçek açısal boyut; Mars'tan Phobos ~0,2°
    mesh.current.scale.setScalar(d * Math.tan(Math.asin(Math.min(radiusKm / km, 1))))
    // Doku: 0° boylam yerel +X, kuzey kutbu +Y, doğu boylamları −Z yönünde
    bodyAxes(id, clock.jd, bigPole, bigPrime)
    const z = bigPrime.clone().cross(bigPole)
    bigM.makeBasis(bigPrime, bigPole, z)
    mesh.current.quaternion.setFromRotationMatrix(bigM)
    if (id === 'phobos') mat.current.color.setRGB(0.75, 0.6, 0.5)
    // Titan'da pus Satürn'ü gizler: yalnızca soluk bir hayalet
    mat.current.opacity = skyNow.world === 'titan' ? 0.12 : 1
    if (el.current) el.current.style.opacity = tmp.dot(skyNow.frame.up) > 0 ? '1' : '0'
  })
  return (
    <group ref={g}>
      <mesh ref={mesh} renderOrder={3}>
        <sphereGeometry args={[1, 64, 32]} />
        <meshStandardMaterial ref={mat} map={map} roughness={1} metalness={0} transparent depthWrite={false} />
      </mesh>
      {show && (
        <Html zIndexRange={[12, 0]} style={{ pointerEvents: 'none' }}>
          <div ref={el} className="sky-planet-label moon" style={{ ['--c' as string]: body.color }}>{body.name[lang]}</div>
        </Html>
      )}
    </group>
  )
}

/** Dar görüş açısında (dürbün/teleskop) dev gezegenlerin büyük uyduları: Jüpiter'in Galileo uyduları, Satürn'ün Titan'ı */
const GIANT_MOONS = ['io', 'europa', 'ganymede', 'callisto', 'titan']

function GiantMoons() {
  const lang = useStore((s) => s.lang)
  const world = useStore((s) => s.skyWorld)
  const list = useMemo(() => GIANT_MOONS.filter((id) => id !== world && !(world === 'titan' && id === 'titan')), [world])
  const groups = useRef<(THREE.Group | null)[]>([])
  const labels = useRef<(HTMLDivElement | null)[]>([])
  const texture = dotTexture()
  useFrame(() => {
    // Yalnızca yakınlaşınca: geniş açıda gezegenin noktasıyla birleşirler
    const on = skyLook.fov < 8 && skyNow.world !== 'titan'
    list.forEach((id, k) => {
      const g = groups.current[k]
      const el = labels.current[k]
      if (el) el.style.display = on ? '' : 'none'
      if (!g) return
      g.visible = on
      if (!on) return
      skyDir(id, tmp)
      g.position.copy(tmp).multiplyScalar(BODY_R)
      ;(g.children[0] as THREE.Sprite).scale.setScalar(0.0035 * dotZoom())
    })
  })
  return (
    <>
      {list.map((id, k) => (
        <group key={id} ref={(g) => void (groups.current[k] = g)} visible={false}>
          <sprite scale={0.0035} renderOrder={4}>
            <spriteMaterial map={texture} color="#f4eee0" sizeAttenuation={false} transparent depthWrite={false} toneMapped={false} />
          </sprite>
          <Html zIndexRange={[12, 0]} style={{ pointerEvents: 'none' }}>
            <div ref={(el) => void (labels.current[k] = el)} className="sky-moonlet-label" style={{ display: 'none' }}>{BODY_MAP[id].name[lang]}</div>
          </Html>
        </group>
      ))}
    </>
  )
}

/** Tarihî bir "konuk yıldız": bugün orada olmayan, bir süreliğine parlayan yıldız (ör. 1054 süpernovası) */
function GuestStar() {
  const guest = useStore((s) => s.skyGuest)
  const lang = useStore((s) => s.lang)
  const texture = useMemo(glowTexture, [])
  const pos = useMemo(() => (guest ? poleToScene(guest.ra, guest.dec).multiplyScalar(BODY_R * 0.98) : null), [guest])
  if (!guest || !pos) return null
  // −6 kadir: Venüs'ten bile parlak, gündüz görülebilir
  const size = THREE.MathUtils.clamp(60 + (-guest.mag) * 18, 40, 200)
  return (
    <group position={pos}>
      <sprite scale={[size, size, 1]} renderOrder={4}>
        <spriteMaterial map={texture} color={new THREE.Color(2.6, 2.5, 2.2)} toneMapped={false} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
      <Html zIndexRange={[13, 0]} style={{ pointerEvents: 'none' }}>
        <div className="sky-radiant-label">✶ {guest.name[lang]}</div>
      </Html>
    </group>
  )
}

const gameDir = new THREE.Vector3()
const gameLook = new THREE.Vector3()
const gameProj = new THREE.Vector3()
const HOLD_SECONDS = 0.7

/** "Gökte bul": hedefin bakışa göre yerini hesaplar, halkada tutulunca puanı yazar */
function SkyGameTracker() {
  const { camera, size } = useThree()
  const hold = useRef(0)
  useFrame((_, dt) => {
    const st = useStore.getState()
    const g = st.skyGame
    if (!g || g.done) {
      hold.current = 0
      return
    }
    const t = g.targets[g.index]
    if (t.dir) gameDir.copy(t.dir)
    else skyDir(t.id, gameDir)
    camera.getWorldDirection(gameLook)
    gameNow.sep = Math.acos(THREE.MathUtils.clamp(gameDir.dot(gameLook), -1, 1)) * THREE.MathUtils.RAD2DEG
    const p = altAz(gameDir, skyNow.frame)
    gameNow.alt = p.alt
    gameNow.az = p.az
    gameProj.copy(gameDir).multiplyScalar(STAR_R).project(camera)
    const behind = gameProj.z > 1
    const x = (gameProj.x * 0.5 + 0.5) * size.width
    const y = (-gameProj.y * 0.5 + 0.5) * size.height
    const on = !behind && x > 24 && x < size.width - 24 && y > 24 && y < size.height - 24
    gameNow.screen = on ? { x, y } : null
    // Ekran dışındaysa ok merkezden hedefe (arkadaysa ters yöne düşen izdüşümü çevir)
    const sx = behind ? -gameProj.x : gameProj.x, sy = behind ? -gameProj.y : gameProj.y
    gameNow.arrow = Math.atan2(sy * size.height, sx * size.width)
    // Halka: görüş açısıyla ölçeklenir, ama en az 2,5°
    const ring = Math.max(2.5, skyLook.fov * 0.09)
    hold.current = gameNow.sep < ring ? hold.current + dt : Math.max(0, hold.current - dt * 2)
    gameNow.hold = Math.min(1, hold.current / HOLD_SECONDS)
    if (hold.current >= HOLD_SECONDS) {
      hold.current = 0
      st.advanceSkyGame(pointsFor((performance.now() - g.startedAt) / 1000, t.weight))
    }
  })
  return null
}

function BigBodies() {
  const world = useStore((s) => s.skyWorld)
  return <>{BIG[world].map((id) => <BigBody key={id} id={id} />)}</>
}

function MoonLabel() {
  const lang = useStore((s) => s.lang)
  const show = useStore((s) => s.showLabels)
  const g = useRef<THREE.Group>(null!)
  const el = useRef<HTMLDivElement>(null)
  useFrame(() => {
    skyDir('moon', tmp)
    g.current.position.copy(tmp).multiplyScalar(BODY_R * 0.95)
    if (el.current) el.current.style.opacity = tmp.dot(skyNow.frame.up) > 0 ? '1' : '0'
  })
  return (
    <group ref={g}>
      {show && (
        <Html zIndexRange={[12, 0]} style={{ pointerEvents: 'none' }}>
          <div ref={el} className="sky-planet-label moon">{BODY_MAP.moon.name[lang]}</div>
        </Html>
      )}
    </group>
  )
}

// ---------------------------------------------------------------------------
// Derin uzay nesneleri (Messier)
// ---------------------------------------------------------------------------

/** Türüne göre harita simgesi (gökyüzü atlaslarındaki geleneksel işaretler) */
function symbolTexture(kind: MessierKind) {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  g.strokeStyle = '#fff'
  g.lineWidth = 4
  g.beginPath()
  if (kind === 'gc') {
    g.arc(32, 32, 24, 0, Math.PI * 2)
    g.moveTo(8, 32); g.lineTo(56, 32); g.moveTo(32, 8); g.lineTo(32, 56)
  } else if (kind === 'oc') {
    g.setLineDash([7, 6])
    g.arc(32, 32, 24, 0, Math.PI * 2)
  } else if (kind === 'gal') {
    g.ellipse(32, 32, 27, 13, -0.5, 0, Math.PI * 2)
  } else if (kind === 'pn') {
    g.arc(32, 32, 13, 0, Math.PI * 2)
    g.moveTo(32, 4); g.lineTo(32, 19); g.moveTo(32, 45); g.lineTo(32, 60)
    g.moveTo(4, 32); g.lineTo(19, 32); g.moveTo(45, 32); g.lineTo(60, 32)
  } else {
    g.rect(10, 10, 44, 44)
  }
  g.stroke()
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function DeepSky() {
  const lang = useStore((s) => s.lang)
  const show = useStore((s) => s.showDeepSky)
  const showLabels = useStore((s) => s.showLabels)
  const selected = useStore((s) => s.skySelected)
  const selectSky = useStore((s) => s.selectSky)
  const textures = useMemo(
    () => Object.fromEntries((['gc', 'oc', 'gal', 'pn', 'neb', 'snr'] as MessierKind[]).map((k) => [k, symbolTexture(k)])),
    [],
  )
  const dirs = useMemo(() => MESSIER.map((o) => poleToScene(o.ra, o.dec)), [])
  const sprites = useRef<(THREE.Sprite | null)[]>([])
  const labels = useRef<(HTMLDivElement | null)[]>([])
  const size = useThree((s) => s.size)

  useFrame(() => {
    const vis = starVisibility()
    const tanHalf = Math.tan((skyLook.fov * Math.PI) / 360)
    const minScale = (16 / size.height) * 2 * tanHalf
    MESSIER.forEach((o: Messier, k) => {
      const sp = sprites.current[k]
      if (!sp) return
      const up = dirs[k].dot(skyNow.frame.up) > 0
      const active = selected === o.id
      // Gerçek görünen boyut simgeden büyükse (M31, Ülker) gerçek boyutla çizilir
      const s = Math.max(minScale, ((o.sizeArcmin / 60) * Math.PI) / 180) * (active ? 1.4 : 1)
      sp.scale.set(s, s, 1)
      ;(sp.material as THREE.SpriteMaterial).opacity = (active ? 1 : 0.75) * Math.max(vis, active ? 0.6 : 0)
      const el = labels.current[k]
      if (el) {
        const showIt = up && (active || (vis > 0.3 && ((o.mag ?? 99) <= Math.min(6, skyNow.world === 'earth' ? bortleClass(useStore.getState().bortle).nelm : 7.6) || skyLook.fov < 40)))
        el.style.opacity = showIt ? '1' : '0'
        el.style.pointerEvents = showIt ? 'auto' : 'none'
      }
    })
  })

  if (!show) return null
  return (
    <>
      {MESSIER.map((o, k) => (
        <group key={o.id} position={dirs[k].clone().multiplyScalar(STAR_R * 0.96)}>
          <sprite
            ref={(s) => void (sprites.current[k] = s)}
            renderOrder={3}
            onClick={(e) => (e.stopPropagation(), selectSky(o.id))}
          >
            <spriteMaterial map={textures[o.kind]} color={KIND_COLOR[o.kind]} sizeAttenuation={false} transparent depthWrite={false} toneMapped={false} />
          </sprite>
          {showLabels && (
            <Html zIndexRange={[11, 0]} style={{ pointerEvents: 'none' }}>
              <div
                ref={(el) => void (labels.current[k] = el)}
                className={'sky-dso-label' + (selected === o.id ? ' active' : '')}
                style={{ ['--c' as string]: KIND_COLOR[o.kind] }}
                onClick={() => selectSky(o.id)}
              >
                M{o.m}
                {o.name[lang] && (o.mag ?? 99) <= 5 ? ` · ${o.name[lang]}` : ''}
              </div>
            </Html>
          )}
        </group>
      ))}
    </>
  )
}

/** Samanyolu yalnızca karanlıkta görünür */
// ---------------------------------------------------------------------------
// Uydular: geçiş seçilince uydu kataloğu yüklenir; ISS, Tiangong ve Hubble ufkun üstündeyken
// gökte nokta olarak, seçili geçişin izi çizgi olarak gösterilir.
// ---------------------------------------------------------------------------

function SkySatellites() {
  const lang = useStore((s) => s.lang)
  const pass = useStore((s) => s.skyPass)
  const observer = useStore((s) => s.observer)
  const [cat, setCat] = useState<SatCatalog | null>(null)
  useEffect(() => {
    if (pass && !cat) loadSatellites().then(setCat, () => {})
  }, [pass, cat])
  const sats = useMemo(
    () => (cat ? PASS_SATS.map((p) => ({ id: p.id, el: cat.byNorad.get(FEATURED_MAP[p.id].norad) })).filter((x) => x.el) : []),
    [cat],
  )
  // Seçili geçişin izi (yükseklik/azimut); ufka göre sabit, her karede o anki ufuk çerçevesine yerleştirilir
  const track = useMemo(() => {
    if (!cat || !pass) return null
    const el = cat.byNorad.get(pass.norad)
    if (!el) return null
    return passTrack(el, observer.lat, observer.lon, pass.start, pass.end, 80)
  }, [cat, pass, observer.lat, observer.lon])
  const line = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(81 * 3), 3))
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(81 * 3), 3))
    const m = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false })
    const l = new THREE.Line(g, m)
    l.renderOrder = 5
    l.frustumCulled = false
    return l
  }, [])
  useEffect(() => {
    if (!track) return
    const col = line.geometry.getAttribute('color') as THREE.BufferAttribute
    track.forEach((p, k) => {
      // Güneş ışığındaki kısım parlak, gölgedeki kısım sönük
      const c = p.lit ? [1, 0.82, 0.45] : [0.35, 0.38, 0.5]
      col.setXYZ(k, c[0], c[1], c[2])
    })
    col.needsUpdate = true
    line.geometry.setDrawRange(0, track.length)
  }, [track, line])
  const groups = useRef<(THREE.Group | null)[]>([])
  const labels = useRef<(HTMLDivElement | null)[]>([])
  const texture = dotTexture()
  useFrame(() => {
    if (track) {
      const pos = line.geometry.getAttribute('position') as THREE.BufferAttribute
      track.forEach((p, k) => {
        dirFromAltAz(p.alt, p.az, skyNow.frame, tmp).multiplyScalar(BODY_R * 0.88)
        pos.setXYZ(k, tmp.x, tmp.y, tmp.z)
      })
      pos.needsUpdate = true
    }
    line.visible = !!track
    sats.forEach((x, k) => {
      const g = groups.current[k]
      if (!g) return
      const st = satSkyState(x.el!, observer.lat, observer.lon, clock.jd)
      g.visible = st.alt > 0
      const el = labels.current[k]
      if (el) el.style.display = g.visible ? '' : 'none'
      if (!g.visible) return
      dirFromAltAz(st.alt, st.az, skyNow.frame, g.position).multiplyScalar(BODY_R * 0.88)
      const sprite = g.children[0] as THREE.Sprite
      sprite.material.opacity = st.lit ? (st.dark ? 1 : 0.5) : 0.25
      if (el) el.className = `sky-sat-label${st.lit ? '' : ' shadow'}`
    })
  })
  return (
    <>
      <primitive object={line} />
      {sats.map((x, k) => (
        <group key={x.id} ref={(g) => void (groups.current[k] = g)}>
          <sprite scale={0.009} renderOrder={6}>
            <spriteMaterial map={texture} color="#ffffff" sizeAttenuation={false} transparent depthWrite={false} toneMapped={false} />
          </sprite>
          <Html zIndexRange={[13, 0]} style={{ pointerEvents: 'none' }}>
            <div ref={(el) => void (labels.current[k] = el)} className="sky-sat-label">
              {x.id === 'iss' ? 'ISS' : FEATURED_MAP[x.id].name[lang].split(' ')[0]}
            </div>
          </Html>
        </group>
      ))}
    </>
  )
}

// ---------------------------------------------------------------------------
// Kuyruklu yıldızlar: baş ve Güneş'in tersine uzanan iyon ve toz kuyrukları
// ---------------------------------------------------------------------------

const COMET_SLOTS = 6
const TAIL_SEG = 14
const cTan = new THREE.Vector3()
const cSide = new THREE.Vector3()
const cMove = new THREE.Vector3()
const cDir2 = new THREE.Vector3()
const cP = new THREE.Vector3()
const cHead = new THREE.Vector3()

/** Kuyruk şeridi: baştan uca TAIL_SEG sıra, her sırada sol–orta–sağ üç köşe (kenarlar karanlık: yumuşak kenar) */
function tailMesh(color: string) {
  const g = new THREE.BufferGeometry()
  const n = (TAIL_SEG + 1) * 3
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
  const idx: number[] = []
  for (let k = 0; k < TAIL_SEG; k++) {
    const a = 3 * k, b = 3 * (k + 1)
    idx.push(a, a + 1, b, a + 1, b + 1, b, a + 1, a + 2, b + 1, a + 2, b + 2, b + 1)
  }
  g.setIndex(idx)
  const m = new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
  })
  const mesh = new THREE.Mesh(g, m)
  mesh.frustumCulled = false
  mesh.renderOrder = 4
  mesh.userData.base = new THREE.Color(color)
  return mesh
}

/** Kuyruğu yerleştir: baş yönü `dir`, kuyruk yönü `tan` (birim, dir'e dik), açısal uzunluk ve genişlik radyan */
function layTail(mesh: THREE.Mesh, dir: THREE.Vector3, tan: THREE.Vector3, len: number, w0: number, w1: number, bright: number, bend: THREE.Vector3 | null) {
  const pos = mesh.geometry.getAttribute('position') as THREE.BufferAttribute
  const col = mesh.geometry.getAttribute('color') as THREE.BufferAttribute
  const base = mesh.userData.base as THREE.Color
  cSide.crossVectors(dir, tan).normalize()
  for (let k = 0; k <= TAIL_SEG; k++) {
    const t = k / TAIL_SEG
    const a = t * len
    // Büyük daire boyunca: dir·cos a + tan·sin a (toz kuyruğu uca doğru hafifçe bükülür)
    cP.copy(dir).multiplyScalar(Math.cos(a)).addScaledVector(tan, Math.sin(a))
    if (bend) cP.addScaledVector(bend, t * t * len * 0.2)
    cP.normalize()
    const w = w0 + (w1 - w0) * Math.sqrt(t)
    const fade = bright * Math.pow(1 - t, 1.8) * Math.min(1, t * TAIL_SEG * 0.7 + 0.3)
    for (let s = -1; s <= 1; s++) {
      const i = 3 * k + s + 1
      cDir2.copy(cP).addScaledVector(cSide, s * w).normalize().multiplyScalar(BODY_R * 0.9)
      pos.setXYZ(i, cDir2.x, cDir2.y, cDir2.z)
      const c = s === 0 ? fade : 0
      col.setXYZ(i, base.r * c, base.g * c, base.b * c)
    }
  }
  pos.needsUpdate = true
  col.needsUpdate = true
}

function SkyComets() {
  const lang = useStore((s) => s.lang)
  const selected = useStore((s) => s.skyComet)
  const [data, setData] = useState<CometData | null>(null)
  useEffect(() => {
    loadComets().then(setData, () => {})
  }, [])
  const list = useMemo(() => (data ? allComets(data) : []), [data])
  const slots = useMemo(
    () => Array.from({ length: COMET_SLOTS }, () => ({ ion: tailMesh('#8fc4ff'), dust: tailMesh('#ffe9c2') })),
    [],
  )
  const heads = useRef<(THREE.Sprite | null)[]>([])
  const labels = useRef<(HTMLDivElement | null)[]>([])
  const groups = useRef<(THREE.Group | null)[]>([])
  const texture = dotTexture()

  useFrame(() => {
    const f = skyNow.frame
    // Görünecek kuyruklu yıldızları seç: seçili olan her zaman, diğerleri 8. kadirden parlaksa
    const cand: { c: Comet; mag: number }[] = []
    for (const c of list) {
      const g = cometGeo(c, clock.jd, tmp)
      const mag = cometMag(c, g.r, g.delta)
      if (c.id === selected || mag < 8) cand.push({ c, mag: c.id === selected ? mag - 100 : mag })
    }
    cand.sort((a, b) => a.mag - b.mag)
    // Gökyüzünün parlaklığı: gündüz yalnızca çok parlak olanlar görünür
    const dark = THREE.MathUtils.smoothstep(-skyNow.sunSin, -0.02, 0.2) * 0.9 + 0.1 * (1 - skyNow.light)
    for (let k = 0; k < COMET_SLOTS; k++) {
      const slot = slots[k]
      const grp = groups.current[k]
      const head = heads.current[k]
      const label = labels.current[k]
      const x = cand[k]
      const on = !!x && !!grp && !!head
      if (grp) grp.visible = on
      if (label) label.style.display = 'none'
      if (!on) continue
      const c = x.c
      const isSel = c.id === selected
      const g = cometGeo(c, clock.jd, tmp)
      const mag = cometMag(c, g.r, g.delta)
      const dir = cHead.copy(g.dir)
      const up = dir.dot(f.up) > -0.02
      // Kuyruk Güneş'in tersine: Güneş yönünün baş yönüne dik bileşeninin tersi
      planetDirection('sun', clock.jd, cMove)
      cTan.copy(dir).multiplyScalar(dir.dot(cMove)).sub(cMove)
      if (cTan.lengthSq() < 1e-10) cTan.set(0, 1, 0)
      cTan.normalize()
      // Toz kuyruğu kuyruklu yıldızın gökteki hareketinin tersine bükülür
      const next = cometGeo(c, clock.jd + 0.5, cP).dir
      cMove.copy(next).sub(dir)
      cMove.addScaledVector(dir, -cMove.dot(dir)).addScaledVector(cTan, -cMove.dot(cTan))
      const bend = cMove.lengthSq() > 1e-12 ? cMove.normalize().negate() : null
      // Parlaklıktan görünürlük ve kuyruk uzunluğu (yaklaşık: parlak ve Güneş'e yakın olanların kuyruğu uzun)
      const vis = THREE.MathUtils.clamp((8.5 - mag) / 7, 0.06, 1) * (mag < 0 ? 1.4 : 1) * dark
      const dayOK = mag < -3 ? 0.35 : 0
      const bright = Math.max(vis, dayOK) * (up ? 1 : 0)
      const lenDeg = THREE.MathUtils.clamp((7 - mag) * 2, 0.4, 30) * THREE.MathUtils.clamp(1.2 / Math.sqrt(g.r), 0.4, 1.6)
      const len = (lenDeg * Math.PI) / 180
      layTail(slot.ion, dir, cTan, len * 1.1, 0.0012, len * 0.04, bright * 0.6, null)
      layTail(slot.dust, dir, cTan, len * 0.8, 0.002, len * 0.16, bright * 0.7, bend)
      head.position.copy(dir).multiplyScalar(BODY_R * 0.9)
      head.scale.setScalar(0.004 + THREE.MathUtils.clamp((8 - mag) * 0.0012, 0, 0.012))
      head.material.opacity = Math.min(1, bright * 1.3 + (isSel && up ? 0.35 : 0))
      head.visible = up
      if (label && up && (isSel || mag < 5) && skyNow.sunSin < 0.05) {
        label.style.display = ''
        label.textContent = cometShortName(c) + (isSel ? ` · ${mag.toFixed(1).replace('.', lang === 'tr' ? ',' : '.')} ${lang === 'tr' ? 'kadir' : 'mag'}` : '')
      }
    }
  })

  return (
    <>
      {slots.map((s, k) => (
        <group key={k} ref={(g) => void (groups.current[k] = g)}>
          <primitive object={s.dust} />
          <primitive object={s.ion} />
          <sprite ref={(sp) => void (heads.current[k] = sp)} scale={0.006} renderOrder={6}>
            <spriteMaterial map={texture} color="#e8f6ff" sizeAttenuation={false} transparent depthWrite={false} toneMapped={false} />
            <Html zIndexRange={[13, 0]} style={{ pointerEvents: 'none' }}>
              <div ref={(el) => void (labels.current[k] = el)} className="sky-sat-label comet" style={{ display: 'none' }} />
            </Html>
          </sprite>
        </group>
      ))}
    </>
  )
}

// ---------------------------------------------------------------------------
// Yakın geçiş asteroidi: ±2 günlük iz, saat işaretleri ve şimdiki konum
// ---------------------------------------------------------------------------

const NEO_R = BODY_R * 0.95

function NeoTrackView() {
  const track = useStore((s) => s.skyNeo)
  const lang = useStore((s) => s.lang)
  const n = track?.points.length ?? 0
  const line = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(Math.max(n, 2) * 3), 3))
    return g
  }, [n])
  // Her 6 saatte bir işaret (iz 20 dakikalık adımlarla: 18 adımda bir)
  const ticks = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(Math.max(Math.ceil(n / 18), 1) * 3), 3))
    return g
  }, [n])
  const head = useRef<THREE.Sprite>(null!)
  const label = useRef<HTMLDivElement>(null)
  const texture = dotTexture()
  const cur = useMemo<TrackPoint>(() => ({ jd: 0, dir: new THREE.Vector3(), km: 0, mag: null }), [])
  const v = useMemo(() => new THREE.Vector3(), [])
  const lastUp = useMemo(() => new THREE.Vector3(), [])

  useFrame(() => {
    if (!track || !head.current) return
    const up = skyNow.frame.up
    // İz gözlem yerine bağlı (paralaks): başucu değiştiğinde yeniden çiz
    if (lastUp.distanceToSquared(up) > 1e-8) {
      lastUp.copy(up)
      const pos = line.getAttribute('position') as THREE.BufferAttribute
      const tp = ticks.getAttribute('position') as THREE.BufferAttribute
      track.points.forEach((p, k) => {
        topocentric(p, up, v).multiplyScalar(NEO_R)
        pos.setXYZ(k, v.x, v.y, v.z)
        if (k % 18 === 0) tp.setXYZ(k / 18, v.x, v.y, v.z)
      })
      pos.needsUpdate = true
      tp.needsUpdate = true
      line.computeBoundingSphere()
    }
    const p = trackAt(track, clock.jd, cur)
    head.current.visible = !!p
    if (label.current) label.current.style.display = p ? '' : 'none'
    if (!p) return
    topocentric(p, up, v)
    head.current.position.copy(v).multiplyScalar(NEO_R)
    if (label.current) {
      const ld = p.km / 384400
      const tr = lang === 'tr'
      const num = (x: number, d: number) => x.toLocaleString(tr ? 'tr-TR' : 'en-US', { maximumFractionDigits: d, minimumFractionDigits: d })
      label.current.textContent = `${track.name} · ${num(ld, ld < 10 ? 2 : 1)} ${tr ? 'Ay uzaklığı' : 'LD'}${p.mag != null ? ` · ${num(p.mag, 1)} ${tr ? 'kadir' : 'mag'}` : ''}`
    }
  })

  if (!track) return null
  return (
    <group>
      <line>
        <primitive object={line} attach="geometry" />
        <lineBasicMaterial color="#ff9f6b" transparent opacity={0.55} depthWrite={false} toneMapped={false} />
      </line>
      <points geometry={ticks}>
        <pointsMaterial color="#ffd2b8" size={5} sizeAttenuation={false} transparent opacity={0.9} depthWrite={false} toneMapped={false} />
      </points>
      <sprite ref={head} scale={0.009} renderOrder={6}>
        <spriteMaterial map={texture} color="#ffb48a" sizeAttenuation={false} transparent depthWrite={false} toneMapped={false} />
        <Html zIndexRange={[13, 0]} style={{ pointerEvents: 'none' }}>
          <div ref={label} className="sky-sat-label neo" />
        </Html>
      </sprite>
    </group>
  )
}

// ---------------------------------------------------------------------------
// Meteor yağmuru: radyant işareti ve radyanttan dağılan kayan yıldızlar
// ---------------------------------------------------------------------------

const MAX_METEORS = 16
const SEG = 8

function MeteorShowerView() {
  const id = useStore((s) => s.skyMeteor)
  const lang = useStore((s) => s.lang)
  const shower = id ? SHOWER_MAP[id] : null
  const radiant = useMemo(() => (shower ? poleToScene(shower.ra, shower.dec) : null), [shower])
  const marker = useRef<THREE.Group>(null!)
  const label = useRef<HTMLDivElement>(null)
  // Her meteor: başlangıç yönü, ilerleme yönü, yaşı ve süresi
  const meteors = useMemo(
    () => Array.from({ length: MAX_METEORS }, () => ({ start: new THREE.Vector3(), axis: new THREE.Vector3(), age: 1, life: 1, len: 0.1, bright: 1 })),
    [],
  )
  const line = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_METEORS * SEG * 2 * 3), 3))
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(MAX_METEORS * SEG * 2 * 3), 3))
    const m = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
    const l = new THREE.LineSegments(g, m)
    l.frustumCulled = false
    l.renderOrder = 7
    return l
  }, [])
  const activity = useRef({ jd: -1, value: 0 })
  const q = useMemo(() => new THREE.Quaternion(), [])
  const p = useMemo(() => new THREE.Vector3(), [])

  useFrame((_, dt) => {
    line.visible = !!shower
    if (!shower || !radiant) return
    marker.current.position.copy(radiant).multiplyScalar(BODY_R * 0.9)
    const radUp = radiant.dot(skyNow.frame.up)
    if (label.current) label.current.style.opacity = radUp > 0 ? '1' : '0'
    // Etkinlik: dorukta 1, etkinlik sınırlarına doğru azalır (Güneş boylamına göre)
    if (Math.abs(clock.jd - activity.current.jd) > 0.05) {
      const lam = solarLongitude(clock.jd)
      const d = (x: number) => ((x - lam + 540) % 360) - 180
      const toPeak = d(shower.peak)
      const inside = d(shower.from) <= 0 && d(shower.to) >= 0
      const width = toPeak > 0 ? -d(shower.from) + toPeak : d(shower.to) - toPeak
      activity.current = { jd: clock.jd, value: inside ? Math.exp(-3 * Math.abs(toPeak) / Math.max(width, 1)) : 0 }
    }
    const dark = 1 - THREE.MathUtils.smoothstep(skyNow.sunSin, -0.2, -0.05)
    // Görsel sıklık: dorukta, radyant yüksekteyken saniyede ~1,5 meteor (gerçeğinden sık)
    const rate = 1.5 * activity.current.value * Math.max(0, radUp) * dark * Math.min(1, shower.zhr / 50 + 0.3)
    const pos = line.geometry.getAttribute('position') as THREE.BufferAttribute
    const col = line.geometry.getAttribute('color') as THREE.BufferAttribute
    const step = Math.min(dt, 0.1)
    meteors.forEach((m, k) => {
      m.age += step / m.life
      if (m.age >= 1 && Math.random() < rate * step / MAX_METEORS * 1.2) {
        // Radyanttan 10–70° uzakta, rastgele yönde başlayan bir iz
        const tilt = (10 + Math.random() * 60) * THREE.MathUtils.DEG2RAD
        m.axis.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).cross(radiant).normalize()
        q.setFromAxisAngle(m.axis, tilt)
        m.start.copy(radiant).applyQuaternion(q)
        m.age = 0
        m.life = 0.35 + Math.random() * 0.6 * (40 / shower.speed)
        m.len = (4 + Math.random() * 12) * THREE.MathUtils.DEG2RAD
        m.bright = 0.4 + Math.random() * 1.6
      }
      for (let j = 0; j < SEG; j++) {
        const i = (k * SEG + j) * 2
        if (m.age >= 1) {
          pos.setXYZ(i, 0, 0, 0)
          pos.setXYZ(i + 1, 0, 0, 0)
          continue
        }
        // Baş, ömür boyunca iz boyunca ilerler; kuyruk arkasından sönerek gelir
        const head = m.len * Math.min(1, m.age * 1.3)
        const tail = Math.max(0, head - m.len * 0.6)
        const fade = 1 - THREE.MathUtils.smoothstep(m.age, 0.6, 1)
        for (let e = 0; e < 2; e++) {
          const f = (j + e) / SEG
          const ang = tail + (head - tail) * f
          q.setFromAxisAngle(m.axis, ang)
          p.copy(m.start).applyQuaternion(q)
          const above = p.dot(skyNow.frame.up) > 0.01
          p.multiplyScalar(BODY_R * 0.86)
          pos.setXYZ(i + e, p.x, p.y, p.z)
          const b = above ? f * f * fade * m.bright : 0
          col.setXYZ(i + e, b, b * 0.97, b * 0.9)
        }
      }
    })
    pos.needsUpdate = true
    col.needsUpdate = true
  })

  if (!shower) return null
  return (
    <>
      <primitive object={line} />
      <group ref={marker}>
        <Html zIndexRange={[13, 0]} style={{ pointerEvents: 'none' }}>
          <div ref={label} className="sky-radiant-label">✶ {shower.name[lang]}</div>
        </Html>
      </group>
    </>
  )
}

function NightOnly({ children }: { children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null!)
  useFrame(() => void (g.current.visible = starVisibility() > 0.5))
  return <group ref={g}>{children}</group>
}

export function SkyView() {
  const cat = useCatalog()
  const showLines = useStore((s) => s.showConstellations)
  const bortle = useStore((s) => s.bortle)
  const earth = useStore((s) => s.skyWorld) === 'earth'
  const drift = useDrift(cat)
  return (
    <>
      <SkyClock />
      <SkyCamera />
      <CameraBackdrop />
      <ScopeMirror />
      <SkyDome />
      <NightOnly>
        <MilkyWay outside={false} limit={earth ? bortleClass(bortle).nelm : 7.6} />
      </NightOnly>
      {cat && <Stars cat={cat} drift={drift} />}
      {cat && showLines && (
        <NightOnly>
          <ConstellationLines cat={cat} drift={drift} />
        </NightOnly>
      )}
      {cat && <StarLabels cat={cat} drift={drift} />}
      <Sun />
      {earth && <Moon />}
      {earth && <MoonLabel />}
      <BigBodies />
      <Planets />
      <GiantMoons />
      <GuestStar />
      <SkyGameTracker />
      <DeepSky />
      {earth && <SkySatellites />}
      {earth && <SkyComets />}
      {earth && <MeteorShowerView />}
      {earth && <NeoTrackView />}
      <Ground />
      <Cardinals />
    </>
  )
}

