import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { BODY_MAP } from '../data/bodies'
import { AU_LIGHT_S, PROXIMA_DIR, milestones, type Milestone } from '../lib/lightTrip'
import { heliocentric, toVisual } from '../lib/orbit'
import { clock, useStore } from '../store'

/** Yolculuğun durumu: React dışında, her karede güncellenir */
export const lightRun = {
  /** Işığın yola çıkışından bu yana geçen süre (sn) */
  t: 0,
  /** 'auto': her aşama ~5 sn sürer; sayı: gerçek zamanın katı */
  speed: 'auto' as 'auto' | number,
  paused: false,
  list: [] as Milestone[],
}

/** Otomatik hız: sıradaki kilometre taşına ~5 saniyede varılsın */
export function autoSpeed(t: number, list: Milestone[]) {
  const au = t / AU_LIGHT_S
  let prev = 0
  for (const m of list) {
    if (m.au > au) return Math.max(1, ((m.au - prev) * AU_LIGHT_S) / 5)
    prev = m.au
  }
  return 1
}

const origin = new THREE.Vector3()
const front = new THREE.Vector3()
const look = new THREE.Vector3()
const side = new THREE.Vector3()
/** Kamera bu sahne uzaklığından öteye gitmez (yıldız alanının içinde kalsın) */
const MAX_SCENE = 9000

/** Kamera ışık cephesinde, başlangıç noktasına geri bakar */
export function LightTripDriver() {
  const trip = useStore((s) => s.lightTrip)
  const { controls } = useThree() as unknown as { controls: { target: THREE.Vector3; update: () => void } | null }
  const list = useMemo(() => (trip ? milestones(trip, clock.jd) : []), [trip])
  useEffect(() => {
    if (!trip) return
    lightRun.t = 0
    lightRun.paused = false
    lightRun.list = list
    // Yolculuk boyunca gezegenler yerinde dursun
    const st = useStore.getState()
    if (!st.paused) st.togglePause()
  }, [trip, list])

  useFrame(({ camera }, dt) => {
    if (!trip) return
    if (!lightRun.paused) {
      const sp = lightRun.speed === 'auto' ? autoSpeed(lightRun.t, list) : lightRun.speed
      lightRun.t = Math.min(lightRun.t + Math.min(dt, 0.1) * sp, list[list.length - 1].au * AU_LIGHT_S)
    }
    const au = lightRun.t / AU_LIGHT_S
    if (trip === 'earth') toVisual(heliocentric(BODY_MAP.earth.elements!, clock.jd, origin), origin)
    else origin.set(0, 0, 0)
    // Görsel ölçekte uzaklık sıkıştırılır; başlangıçta Güneş'in ya da Dünya'nın içine girmesin
    const minD = trip === 'sun' ? 9 : 0.6
    const d = Math.min(MAX_SCENE, Math.max(minD, toVisual(front.copy(PROXIMA_DIR).multiplyScalar(au)).length()))
    // Biraz yukarıdan ve yandan: başlangıç noktası ekranda kalsın, çizgi gibi görünmesin
    side.set(0, 1, 0).multiplyScalar(d * 0.18)
    camera.position.copy(origin).addScaledVector(PROXIMA_DIR, d).add(side)
    look.copy(origin)
    camera.lookAt(look)
    if (controls) {
      controls.target.copy(look)
    }
  })
  return null
}
