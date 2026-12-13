import { useRef } from 'react'
import { Html } from '../vendor/drei-html'
import { useFrame } from '@react-three/fiber'
import { Vector3, type Group } from 'three'
import type { Body } from '../data/bodies'
import { effectiveRadius, view } from '../lib/scale'
import { registry, useStore } from '../store'

const tmp = new Vector3()

export function Label({ body, radius }: { body: Body; radius: number }) {
  const lang = useStore((s) => s.lang)
  const show = useStore((s) => s.showLabels)
  const active = useStore((s) => s.selected === body.id)
  const select = useStore((s) => s.select)
  const ref = useRef<HTMLDivElement>(null)
  const anchor = useRef<Group>(null)

  // Uydu etiketleri yalnızca yaklaşınca görünür
  useFrame(({ camera }) => {
    // Etiket, cismin o anki ölçekteki yarıçapının hemen üstünde durur
    anchor.current?.position.set(0, effectiveRadius(body), 0)
    if (!ref.current || !body.parent) return
    const obj = registry.get(body.id)
    if (!obj) return
    obj.getWorldPosition(tmp)
    // Uydu sistemine yaklaşınca görünür; eşik, uydunun gezegene o anki (ölçekli) uzaklığına göre
    const nearLimit = obj.position.length() * 6 + 6 * (1 - view.s)
    const near = active || camera.position.distanceTo(tmp) < nearLimit
    ref.current.style.opacity = near ? '1' : '0'
    ref.current.style.pointerEvents = near ? 'auto' : 'none'
  })

  if (!show) return null
  return (
    <group ref={anchor} position={[0, radius, 0]}>
    <Html center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
      <div
        ref={ref}
        className={'label' + (active ? ' active' : '')}
        style={{ ['--c' as string]: body.color }}
        onClick={() => select(body.id)}
      >
        {body.name[lang]}
      </div>
    </Html>
    </group>
  )
}
