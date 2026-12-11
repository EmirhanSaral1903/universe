import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { BODY_MAP } from '../data/bodies'
import { visualRadius } from '../lib/orbit'
import { registry, useStore } from '../store'

export const HOME_POSITION = new THREE.Vector3(0, 170, 360)
const ORIGIN = new THREE.Vector3()

const target = new THREE.Vector3()
const desired = new THREE.Vector3()
const dir = new THREE.Vector3()

/**
 * Seçilen cisme yumuşak uçuş, ardından cismi takip.
 * Takip sırasında kullanıcı OrbitControls ile serbestçe döndürüp yakınlaşabilir.
 */
export function CameraRig() {
  const controls = useThree((s) => s.controls) as unknown as OrbitControlsImpl | null
  const selected = useStore((s) => s.selected)
  const homeTick = useStore((s) => s.homeTick)
  const mode = useRef<'idle' | 'fly' | 'follow' | 'home'>('idle')
  const flyDist = useRef(10)
  const prev = useRef(new THREE.Vector3())
  const needInit = useRef(false)
  const flyDir = useRef(new THREE.Vector3(0, 0.4, 1).normalize())

  useEffect(() => {
    if (!selected) {
      if (mode.current !== 'home') mode.current = 'idle'
      return
    }
    const body = BODY_MAP[selected]
    needInit.current = true
    flyDist.current = body.kind === 'star' ? 34 : body.kind === 'moon' ? Math.max(visualRadius(body) * 6, 0.7) : Math.max(visualRadius(body) * 5.5, 3)
    mode.current = 'fly'
  }, [selected])

  useEffect(() => {
    if (homeTick > 0) mode.current = 'home'
  }, [homeTick])

  const offset = useRef(0)

  useFrame(({ camera, size }, dt) => {
    // Bilgi paneli açıkken görüntü merkezini sola kaydır (gezegen panelin arkasında kalmasın)
    const wantOffset = selected && size.width > 900 ? 190 : 0
    const prevOffset = offset.current
    offset.current += (wantOffset - offset.current) * Math.min(1, dt * 5)
    if (Math.abs(offset.current) < 0.5 && wantOffset === 0) {
      if (prevOffset !== 0) (camera as THREE.PerspectiveCamera).clearViewOffset()
      offset.current = 0
    } else {
      ;(camera as THREE.PerspectiveCamera).setViewOffset(size.width, size.height, offset.current, 0, size.width, size.height)
    }

    if (!controls) return
    const k = 1 - Math.pow(0.025, Math.min(dt, 0.1))

    if (mode.current === 'home') {
      controls.target.lerp(ORIGIN, k)
      camera.position.lerp(HOME_POSITION, k)
      if (camera.position.distanceTo(HOME_POSITION) < 0.5) mode.current = 'idle'
      return
    }

    const obj = selected ? registry.get(selected) : null
    if (!obj) return
    obj.getWorldPosition(target)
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
  })

  return null
}
