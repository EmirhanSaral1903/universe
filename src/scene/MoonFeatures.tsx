import { useEffect, useMemo, useRef, useState } from 'react'
import { loadRoverStatus, type RoverId } from '../lib/rovers'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Html } from '../vendor/drei-html'
import { MOON_FEATURES, type MoonFeature } from '../data/moonFeatures'
import { MARS_FEATURES } from '../data/marsFeatures'

export const SURFACE_FEATURES: Record<string, MoonFeature[]> = { moon: MOON_FEATURES, mars: MARS_FEATURES }
import { useStore } from '../store'

// Ay ya da Mars seçiliyken yüzeydeki iniş yerleri, denizler/bölgeler ve kraterler.
// Etiketler dönen Ay kürenin çocuğudur; dokunun 0° boylamı +X'te, doğu boylamı −Z yönündedir.

const center = new THREE.Vector3()
const world = new THREE.Vector3()
const toCam = new THREE.Vector3()

function localPos(f: MoonFeature, r: number) {
  const la = (f.lat * Math.PI) / 180, lo = (f.lon * Math.PI) / 180
  return new THREE.Vector3(Math.cos(la) * Math.cos(lo), Math.sin(la), -Math.cos(la) * Math.sin(lo)).multiplyScalar(r * 1.002)
}

export function SurfaceFeatures({ body, radius }: { body: string; radius: number }) {
  const on = useStore((s) => s.selected === body && s.showLabels)
  const live = useRoverPositions(on && body === 'mars')
  const list = useMemo(
    () => (SURFACE_FEATURES[body] ?? []).map((f) => (live[f.id] ? { ...f, ...live[f.id] } : f)),
    [body, live],
  )
  return on && SURFACE_FEATURES[body] ? <Features list={list} radius={radius} /> : null
}

/** Çalışan gezginlerin güncel konumu (iniş yeri yerine): JPL harita katmanından */
function useRoverPositions(on: boolean) {
  const [live, setLive] = useState<Record<string, { lat: number; lon: number }>>({})
  useEffect(() => {
    if (!on) return
    let alive = true
    for (const id of ['perseverance', 'curiosity'] as RoverId[]) {
      loadRoverStatus(id).then(
        (s) => alive && setLive((m) => ({ ...m, [id]: { lat: s.lat, lon: s.lon } })),
        () => {},
      )
    }
    return () => void (alive = false)
  }, [on])
  return live
}

function Features({ list, radius }: { list: MoonFeature[]; radius: number }) {
  const lang = useStore((s) => s.lang)
  const items = useMemo(() => list.map((f) => ({ f, p: localPos(f, radius) })), [list, radius])
  const root = useRef<THREE.Group>(null!)
  const els = useRef<(HTMLDivElement | null)[]>([])

  useFrame(({ camera }) => {
    const g = root.current
    if (!g) return
    g.getWorldPosition(center)
    const camDist = camera.position.distanceTo(center)
    items.forEach((it, k) => {
      const el = els.current[k]
      if (!el) return
      world.copy(it.p)
      g.localToWorld(world)
      const worldR = world.distanceTo(center)
      // Arka yüzdekiler gizli; kenara yaklaştıkça solar
      toCam.copy(camera.position).sub(world).normalize()
      const facing = world.sub(center).normalize().dot(toCam)
      // Uzaktan yalnızca iniş yerleri ve denizler, yaklaşınca kraterler de
      const near = camDist < worldR * 5
      const show = facing > 0.08 && (it.f.kind !== 'crater' || near)
      el.style.display = show ? '' : 'none'
      if (show) el.style.opacity = String(Math.min(1, (facing - 0.08) * 4))
    })
  })

  return (
    <group ref={root}>
      {items.map(({ f, p }, k) => (
        <group key={f.id} position={p}>
          <Html zIndexRange={[12, 0]} style={{ pointerEvents: 'none' }}>
            <div
              ref={(el) => void (els.current[k] = el)}
              className={`moon-feature ${f.kind}`}
            >
              {f.kind === 'landing' && <i />}
              <span>{f.name[lang]}</span>
              {f.kind === 'landing' && <small>{f.note[lang].slice(0, 4)}</small>}
            </div>
          </Html>
        </group>
      ))}
    </group>
  )
}
