import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { BODY_MAP } from '../data/bodies'
import { isSatellite } from '../data/satellites'
import { isSmallBody } from '../data/smallBodies'
import { isSpacecraft } from '../data/spacecraft'
import { effectiveRadius, view } from '../lib/scale'
import { registry, useStore } from '../store'
import { craftRadius } from './Spacecraft'

export const HOME_POSITION = new THREE.Vector3(0, 170, 360)
/** Gerçek ölçekte genel bakış: tüm gezegen yörüngeleri (Neptün ≈ 3000 birim) görünür */
const HOME_REAL = new THREE.Vector3(0, 1500, 3200)
const ORIGIN = new THREE.Vector3()
const home = new THREE.Vector3()

/** Seçilen cisme uçuş uzaklığı; o anki ölçekteki yarıçapa göre */
/** Seçili cismin o anki ölçekteki yarıçapı; uzay araçları noktasal */
const selectionRadius = (id: string) => (isSpacecraft(id) || isSmallBody(id) || isSatellite(id) ? craftRadius() : effectiveRadius(BODY_MAP[id]))

function focusDistance(id: string) {
  if (isSpacecraft(id)) return craftRadius() * 30
  // Uydu ve Dünya'nın bir kısmı birlikte kadraja girsin
  if (isSatellite(id)) return craftRadius() * 9
  // Kuyruklu yıldızların kuyruğu da kadraja girsin
  if (isSmallBody(id)) return craftRadius() * 70
  const body = BODY_MAP[id]
  const r = effectiveRadius(body)
  const minVisual = body.kind === 'moon' ? 0.7 : body.kind === 'planet' ? 3 : 0
  return Math.max(r * (body.kind === 'star' ? 5.7 : body.kind === 'moon' ? 6 : 5.5), minVisual * (1 - view.s))
}

const target = new THREE.Vector3()
const desired = new THREE.Vector3()
const dir = new THREE.Vector3()

/**
 * Seçilen cisme yumuşak uçuş, ardından cismi takip.
 * Takip sırasında kullanıcı OrbitControls ile serbestçe döndürüp yakınlaşabilir.
 */
export function CameraRig() {
  const controls = useThree((s) => s.controls) as unknown as OrbitControlsImpl | null
  const camera = useThree((s) => s.camera)
  const selected = useStore((s) => s.selected)
  const homeTick = useStore((s) => s.homeTick)
  const mode = useRef<'idle' | 'fly' | 'follow' | 'home'>('idle')
  const flyDist = useRef(10)
  const prev = useRef(new THREE.Vector3())
  const needInit = useRef(false)
  const flyDir = useRef(new THREE.Vector3(0, 0.4, 1).normalize())
  const lastRadius = useRef(1)

  useEffect(() => {
    if (!selected) {
      if (mode.current !== 'home') mode.current = 'idle'
      return
    }
    needInit.current = true
    flyDist.current = focusDistance(selected)
    lastRadius.current = selectionRadius(selected)
    mode.current = 'fly'
  }, [selected])

  useEffect(() => {
    if (homeTick > 0) mode.current = 'home'
  }, [homeTick])

  // Ölçek değişince hiçbir şey seçili değilse o ölçeğin genel görünümüne git
  const realScale = useStore((s) => s.realScale)
  const firstScale = useRef(true)
  useEffect(() => {
    if (firstScale.current) return void (firstScale.current = false)
    if (!useStore.getState().selected) mode.current = 'home'
  }, [realScale])

  // Yıldız haritasından dönüşte kamera uzaktan Güneş Sistemi'ne yaklaşır
  const appMode = useStore((s) => s.mode)
  const prevMode = useRef(appMode)
  useEffect(() => {
    const was = prevMode.current
    prevMode.current = appMode
    if (was === appMode || appMode !== 'solar') return
    camera.position.setLength(6000)
    controls?.target.set(0, 0, 0)
    mode.current = 'home'
  }, [appMode, camera, controls])

  // Öncelik 0.5: tüm cisimlerin konumları (öncelik 0) güncellendikten sonra,
  // EffectComposer'ın çizimi (öncelik 1) öncesinde çalışır.
  useFrame(({ camera }, dt) => {
    if (useStore.getState().mode !== 'solar') return
    if (!controls) return
    // Işık hızı yolculuğunda kamerayı LightTripDriver sürer
    if (useStore.getState().lightTrip) return
    controls.maxDistance = 12000
    const k = 1 - Math.pow(0.025, Math.min(dt, 0.1))

    // Yakınlaşma sınırı: cismin yüzeyine girilmesin
    controls.minDistance = selected ? selectionRadius(selected) * 1.25 : 0.001

    if (mode.current === 'home') {
      home.lerpVectors(HOME_POSITION, HOME_REAL, view.s)
      controls.target.lerp(ORIGIN, k)
      camera.position.lerp(home, k)
      if (camera.position.distanceTo(home) < 0.002 * home.length()) mode.current = 'idle'
      return
    }

    const obj = selected ? registry.get(selected) : null
    if (!obj) return
    // Bu karede güncellenmiş konumu kullan (gerçek ölçekte gezegen bir karede kendi yarıçapının
    // onlarca katı yol alır; bir karelik gecikme bile cismi ekran merkezinden kaydırır)
    obj.updateWorldMatrix(true, false)
    obj.getWorldPosition(target)

    // Ölçek değişirken cisim ekranda aynı büyüklükte kalsın: kamera uzaklığı yarıçapla orantılı
    const rNow = selectionRadius(selected!)
    if (rNow !== lastRadius.current) {
      const ratio = rNow / lastRadius.current
      lastRadius.current = rNow
      flyDist.current *= ratio
      dir.subVectors(camera.position, controls.target).multiplyScalar(ratio)
      camera.position.copy(controls.target).add(dir)
    }
    if (needInit.current) {
      prev.current.copy(target)
      needInit.current = false
      // Yaklaşma yönü: ağırlıklı olarak Güneş'in aydınlattığı taraftan, biraz yukarıdan
      const toCam = dir.subVectors(camera.position, target).normalize()
      if (target.lengthSq() > 1e-6) {
        desired.copy(target).negate().normalize()
        flyDir.current.copy(desired).multiplyScalar(0.7).addScaledVector(toCam, 0.3)
        flyDir.current.y += 0.25
        flyDir.current.normalize()
      } else {
        flyDir.current.copy(toCam)
      }
    }

    // Kamerayı ve odak noktasını hedefin hareketiyle birlikte taşı.
    // Böylece hızlı dolanan uydular (ör. Io) uçuş sırasında da yakalanabilir.
    dir.subVectors(target, prev.current)
    camera.position.add(dir)
    controls.target.add(dir)
    prev.current.copy(target)

    if (mode.current === 'fly') {
      controls.target.lerp(target, k)
      desired.copy(target).addScaledVector(flyDir.current, flyDist.current)
      camera.position.lerp(desired, k)
      if (controls.target.distanceTo(target) < 0.01 * flyDist.current && camera.position.distanceTo(desired) < 0.03 * flyDist.current) {
        mode.current = 'follow'
        controls.target.copy(target)
      }
    } else if (mode.current === 'follow') {
      controls.target.copy(target)
    }
  }, 0.5)

  return null
}

/** Bilgi paneli açıkken görüntü merkezini sola kaydırır (seçilen cisim panelin arkasında kalmasın) */
export function ViewOffset() {
  const offset = useRef(0)
  useFrame(({ camera, size }, dt) => {
    const st = useStore.getState()
    const open =
      !st.tour &&
      st.mode !== 'sky' &&
      (st.mode === 'solar'
        ? st.selected != null
        : st.mode === 'stars'
          ? st.selectedStar != null
          : st.mode === 'galaxy'
            ? st.selectedGalaxy != null
            : st.selectedCosmos != null)
    const wantOffset = open && size.width > 900 ? 190 : 0
    const prevOffset = offset.current
    offset.current += (wantOffset - offset.current) * Math.min(1, dt * 5)
    const cam = camera as THREE.PerspectiveCamera
    if (Math.abs(offset.current) < 0.5 && wantOffset === 0) {
      if (prevOffset !== 0) cam.clearViewOffset()
      offset.current = 0
    } else {
      cam.setViewOffset(size.width, size.height, offset.current, 0, size.width, size.height)
    }
  }, 0.4)
  return null
}
