import { useRef } from 'react'
import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { Vector3 } from 'three'
import { BODY_MAP, type Body } from '../data/bodies'
import { moonVisualDistance } from '../lib/orbit'
import { registry, useStore } from '../store'

const tmp = new Vector3()

export function Label({ body, radius }: { body: Body; radius: number }) {
  const lang = useStore((s) => s.lang)
  const show = useStore((s) => s.showLabels)
  const active = useStore((s) => s.selected === body.id)
  const select = useStore((s) => s.select)
  const ref = useRef<HTMLDivElement>(null)
  const nearLimit = body.parent ? moonVisualDistance(body, BODY_MAP[body.parent]) * 6 + 6 : 0

  // Uydu etiketleri yalnızca yaklaşınca görünür
  useFrame(({ camera }) => {
    if (!ref.current || !body.parent) return
    const obj = registry.get(body.id)
    if (!obj) return
    obj.getWorldPosition(tmp)
    const near = active || camera.position.distanceTo(tmp) < nearLimit
    ref.current.style.opacity = near ? '1' : '0'
    ref.current.style.pointerEvents = near ? 'auto' : 'none'
  })

  if (!show) return null
  return (
    <Html position={[0, radius, 0]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
      <div
        ref={ref}
        className={'label' + (active ? ' active' : '')}
        style={{ ['--c' as string]: body.color }}
        onClick={() => select(body.id)}
      >
        {body.name[lang]}
      </div>
    </Html>
  )
}
