import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { colorFromTemperature } from '../data/stars'
import { R_EARTH, R_SUN, SIZE_BODIES, SIZE_MAP, type SizeBody } from '../data/sizes'
import { useStore } from '../store'

const css = (c: [number, number, number], a = 1) =>
  `rgba(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)},${a})`

/** Ekranda yıldız renkleri soluk kalmasın diye doygunluğu biraz artır */
function vivid(T: number): [number, number, number] {
  const c = colorFromTemperature(T)
  const l = (c[0] + c[1] + c[2]) / 3
  return c.map((v) => Math.min(1, Math.max(0, l + (v - l) * 1.6))) as [number, number, number]
}

/** Tek bir cisim: dokulu gezegen ya da sıcaklığa göre renklenen yıldız diski */
function Disc({ body, d }: { body: SizeBody; d: number }) {
  const shown = Math.max(d, 3)
  const style: CSSProperties & Record<string, string | number> = { width: shown, height: shown, '--d': `${shown}px` }
  let cls = 'sc-disc'
  if (body.teff && !body.tex) {
    const c = vivid(body.teff)
    const hot = vivid(body.teff * 1.15)
    style.background = `radial-gradient(circle at 50% 50%, ${css(hot)} 0%, ${css(c)} 55%, ${css(c.map((v) => v * 0.7) as [number, number, number])} 100%)`
    style.boxShadow = `0 0 ${Math.max(6, shown * 0.12)}px ${css(c, 0.7)}`
    cls += ' star'
  } else if (body.tex) {
    style.backgroundImage = `url(${body.tex})`
    cls += body.teff ? ' star tex' : ' tex'
    if (body.teff) style.boxShadow = `0 0 ${Math.max(6, shown * 0.12)}px rgba(255,170,60,0.75)`
  } else {
    style.background = body.color
  }
  return (
    <div className="sc-body" style={{ width: shown }}>
      {body.rings && <div className="sc-ring back" style={{ width: shown * 2.3, height: shown * 0.42 }} />}
      <div className={cls} style={style} />
      {body.rings && <div className="sc-ring front" style={{ width: shown * 2.3, height: shown * 0.42 }} />}
    </div>
  )
}

function useSize(ref: React.RefObject<HTMLElement | null>) {
  const [size, setSize] = useState({ w: 600, h: 320 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  return size
}

export function ScaleCompare() {
  const open = useStore((s) => s.compareOpen)
  const close = useStore((s) => s.toggleCompare)
  const lang = useStore((s) => s.lang)
  const touring = useStore((s) => s.tour != null)
  const tr = lang === 'tr'
  const [aId, bId] = useStore((s) => s.comparePair)
  const setCompare = useStore((s) => s.setCompare)
  const setA = (v: string) => setCompare(v, bId)
  const setB = (v: string) => setCompare(aId, v)
  const stage = useRef<HTMLDivElement>(null)
  const { w, h } = useSize(stage)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, close])

  if (!open) return null
  const a = SIZE_MAP[aId]
  const b = SIZE_MAP[bId]
  const big = a.radiusKm >= b.radiusKm ? a : b
  const small = big === a ? b : a
  const ratio = big.radiusKm / small.radiusKm
  // Büyük olan sahneye sığsın; Satürn halkaları için pay bırak
  const maxD = Math.min(h - 24, (w - 60) / (big.rings ? 2.6 : 1.6))
  const dBig = maxD
  const dSmall = maxD / ratio
  const loc = tr ? 'tr-TR' : 'en-US'
  const fmt = (n: number, d = 0) => n.toLocaleString(loc, { maximumFractionDigits: d })
  const nice = (n: number) => (n >= 100 ? fmt(n) : n >= 10 ? fmt(n, 1) : fmt(n, 2))
  const big1 = (n: number) => {
    if (n < 1e6) return fmt(n)
    const units: [number, string, string][] = [[1e15, 'katrilyon', 'quadrillion'], [1e12, 'trilyon', 'trillion'], [1e9, 'milyar', 'billion'], [1e6, 'milyon', 'million']]
    const [v, t, e] = units.find(([v]) => n >= v)!
    return `${fmt(n / v, 1)} ${tr ? t : e}`
  }
  const name = (x: SizeBody) => (tr ? x.tr : x.en)
  const sizeText = (x: SizeBody) => {
    const parts = [`${big1(x.radiusKm * 2)} km`]
    if (x.kind === 'star') parts.push(`${nice(x.radiusKm / R_SUN)} R☉`)
    else parts.push(`${nice(x.radiusKm / R_EARTH)} R⊕`)
    return parts.join(' · ')
  }
  const idx = (x: SizeBody) => SIZE_BODIES.indexOf(x)
  const step = (dir: 1 | -1) => {
    const lo = Math.min(idx(a), idx(b)), hi = Math.max(idx(a), idx(b))
    // Basamak basamak yolculuk: büyütürken büyük olan küçük tarafa geçer, yanına bir sonraki gelir
    const nl = dir > 0 ? hi : lo - 1
    const nh = dir > 0 ? hi + 1 : lo
    if (nl < 0 || nh >= SIZE_BODIES.length || nl === nh) return
    setCompare(SIZE_BODIES[nl].id, SIZE_BODIES[nh].id)
  }
  const tooSmall = dSmall < 1.5

  const select = (value: string, set: (v: string) => void) => (
    <select value={value} onChange={(e) => set(e.target.value)}>
      {SIZE_BODIES.map((x) => (
        <option key={x.id} value={x.id}>{name(x)}</option>
      ))}
    </select>
  )

  return (
    <div className={`sc-backdrop${touring ? ' touring' : ''}`} onPointerDown={(e) => e.target === e.currentTarget && close()}>
      <div className="panel sc">
        <div className="sc-head">
          <h2>{tr ? 'Boyut karşılaştırma' : 'Size comparison'}</h2>
          <button className="close" onClick={close} aria-label={tr ? 'Kapat' : 'Close'}>×</button>
        </div>
        <div className="sc-pick">
          {select(aId, setA)}
          <button onClick={() => setCompare(bId, aId)} title={tr ? 'Yer değiştir' : 'Swap'}>⇄</button>
          {select(bId, setB)}
          <span className="sc-steps">
            <button onClick={() => step(-1)}>‹ {tr ? 'Küçült' : 'Smaller'}</button>
            <button onClick={() => step(1)}>{tr ? 'Büyüt' : 'Bigger'} ›</button>
          </span>
        </div>
        <div className="sc-stage" ref={stage}>
          <div className="sc-row">
            {[a, b].map((x) => (
              <div className="sc-col" key={x.id + (x === a ? 'a' : 'b')}>
                <Disc body={x} d={x === big ? dBig : dSmall} />
                {x === small && dSmall < 8 && <div className="sc-pin">▼</div>}
              </div>
            ))}
          </div>
        </div>
        <div className="sc-cards">
          {[a, b].map((x, i) => (
            <div className="sc-card" key={i}>
              <strong>{name(x)}</strong>
              <span className="sc-size">{sizeText(x)}</span>
              <p>{tr ? x.noteTr : x.noteEn}</p>
            </div>
          ))}
        </div>
        <p className="sc-verdict">
          {a.id === b.id
            ? tr ? 'İki taraf aynı.' : 'Both sides are the same.'
            : tr
              ? <>
                  <b>{name(big)}</b> çapı, {name(small)} çapının <b>{nice(ratio)} katı</b>.
                  {' '}İçine yaklaşık <b>{big1(ratio ** 3)}</b> tane {name(small)} sığar.
                  {tooSmall && ' Bu ölçekte bir noktadan bile küçük.'}
                </>
              : <>
                  <b>{name(big)}</b> is <b>{nice(ratio)}×</b> wider than {name(small)}.
                  {' '}About <b>{big1(ratio ** 3)}</b> of {name(small)} would fit inside.
                  {tooSmall && ' At this scale it is smaller than a dot.'}
                </>}
        </p>
        <p className="sc-foot">
          {tr
            ? 'Dev yıldızların yarıçapları ölçüm yöntemine göre %10–30 değişebilir. Doku: Solar System Scope (CC BY 4.0).'
            : 'Radii of giant stars vary by 10–30% between methods. Textures: Solar System Scope (CC BY 4.0).'}
        </p>
      </div>
    </div>
  )
}
