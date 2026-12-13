import { Euler, Quaternion, Vector3 } from 'three'

// Telefonun yön sensöründen gökyüzü bakışı ("AR" modu).
// W3C DeviceOrientation açıları (alpha, beta, gamma) cihazın yerel Doğu-Kuzey-Yukarı çerçevesine göre dönüşünü verir.
// three.js'in eski DeviceOrientationControls dönüşümüyle kamera dönüşüne çevrilir: bu çerçevede
// x = Doğu, y = Yukarı, -z = Kuzey.

const DEG = Math.PI / 180

/** Sensörden okunan son durum; `ok` ilk mutlak (pusulalı) ölçüm gelince true olur */
export const deviceSky = {
  ok: false,
  alpha: 0,
  beta: 0,
  gamma: 0,
  /** iOS'ta alpha göreli gelir: pusula yönünden hesaplanan düzeltme */
  offset: 0,
}

const zee = new Vector3(0, 0, 1)
const euler = new Euler()
const q0 = new Quaternion()
const q1 = new Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5)) // X çevresinde -90°

/** Kameranın yerel (Doğu, Yukarı, -Kuzey) çerçevedeki dönüşü */
export function deviceQuaternion(out: Quaternion) {
  const angle = (screenAngle() ?? 0) * DEG
  euler.set(deviceSky.beta * DEG, (deviceSky.alpha + deviceSky.offset) * DEG, -deviceSky.gamma * DEG, 'YXZ')
  out.setFromEuler(euler)
  out.multiply(q1)
  out.multiply(q0.setFromAxisAngle(zee, -angle))
  return out
}

function screenAngle() {
  return typeof screen !== 'undefined' && screen.orientation ? screen.orientation.angle : (window.orientation as number | undefined)
}

type IOSOrientationEvent = DeviceOrientationEvent & { webkitCompassHeading?: number }

function onAbsolute(e: DeviceOrientationEvent) {
  if (e.alpha == null || e.beta == null || e.gamma == null) return
  deviceSky.alpha = e.alpha
  deviceSky.beta = e.beta
  deviceSky.gamma = e.gamma
  deviceSky.offset = 0
  deviceSky.ok = true
}

function onRelative(e: IOSOrientationEvent) {
  if (e.alpha == null || e.beta == null || e.gamma == null) return
  // Android'de mutlak olay varsa göreli olay yok sayılır
  if (absoluteSeen) return
  deviceSky.alpha = e.alpha
  deviceSky.beta = e.beta
  deviceSky.gamma = e.gamma
  if (typeof e.webkitCompassHeading === 'number') {
    // iOS: pusula yönü saat yönünde, alpha saat yönünün tersine; aradaki farkı yumuşakça izle
    const target = (360 - e.webkitCompassHeading - e.alpha + 720) % 360
    const d = ((target - deviceSky.offset + 540) % 360) - 180
    deviceSky.offset = deviceSky.ok ? (deviceSky.offset + d * 0.1 + 360) % 360 : target
    deviceSky.ok = true
  } else if (e.absolute) {
    deviceSky.offset = 0
    deviceSky.ok = true
  }
}

let absoluteSeen = false
const onAbsoluteFirst = (e: Event) => {
  absoluteSeen = true
  onAbsolute(e as DeviceOrientationEvent)
}

/** Yön sensörü bu cihazda var mı (dokunmatik, sensörlü cihazlar) */
export function deviceSkySupported() {
  return typeof window !== 'undefined' && 'DeviceOrientationEvent' in window && matchMedia('(pointer: coarse)').matches
}

/** Sensörü başlatır; iOS'ta kullanıcı dokunuşu içinde çağrılmalı (izin penceresi) */
export async function startDeviceSky(): Promise<boolean> {
  const DOE = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<'granted' | 'denied'> }
  if (typeof DOE.requestPermission === 'function') {
    try {
      if ((await DOE.requestPermission()) !== 'granted') return false
    } catch {
      return false
    }
  }
  deviceSky.ok = false
  absoluteSeen = false
  window.addEventListener('deviceorientationabsolute', onAbsoluteFirst)
  window.addEventListener('deviceorientation', onRelative as EventListener)
  return true
}

export function stopDeviceSky() {
  window.removeEventListener('deviceorientationabsolute', onAbsoluteFirst)
  window.removeEventListener('deviceorientation', onRelative as EventListener)
  deviceSky.ok = false
}
