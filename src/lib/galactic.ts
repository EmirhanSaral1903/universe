import { Vector3 } from 'three'
import { DEG, poleToScene } from './orbit'

/**
 * Galaktik koordinat sisteminin (IAU 1958, J2000'e göre) sahne eksenlerindeki birim vektörleri:
 * center → galaktik merkez yönü (l = 0, b = 0), y → l = 90° (Güneş'in galaksi içindeki hareket yönü),
 * north → kuzey galaktik kutup.
 */
export const GAL = (() => {
  const north = poleToScene(192.85948, 27.12825)
  const center = poleToScene(266.40499, -28.93617)
  const y = new Vector3().crossVectors(north, center)
  return { north, center, y }
})()

/** Galaktik enlem/boylamdan (derece) sahnedeki birim yön */
export function galToScene(lDeg: number, bDeg: number, out = new Vector3()) {
  const l = lDeg * DEG
  const b = bDeg * DEG
  return out
    .copy(GAL.center)
    .multiplyScalar(Math.cos(b) * Math.cos(l))
    .addScaledVector(GAL.y, Math.cos(b) * Math.sin(l))
    .addScaledVector(GAL.north, Math.sin(b))
}
