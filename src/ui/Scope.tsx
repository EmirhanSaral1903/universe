import { EYEPIECES, EYEPIECE_MAP, INSTRUMENTS, INSTRUMENT_MAP, scopeView } from '../lib/telescope'
import { bortleClass } from '../lib/bortle'
import { useStore } from '../store'

const DEFAULT = { inst: 'dob200', ep: 'ep25' }

function saved() {
  try {
    const s = JSON.parse(localStorage.getItem('scope') ?? '')
    if (INSTRUMENT_MAP[s.inst] && EYEPIECE_MAP[s.ep]) return s as typeof DEFAULT
  } catch {
    /* yok */
  }
  return DEFAULT
}

/** Araç çubuğundaki 🔭 düğmesi */
export function ScopeButton() {
  const lang = useStore((s) => s.lang)
  const on = useStore((s) => s.scope != null)
  const set = useStore((s) => s.setScope)
  return (
    <button className={on ? 'on' : ''} onClick={() => set(on ? null : saved())} title={lang === 'tr' ? 'Teleskop ya da dürbünle bak' : 'Look through a telescope or binoculars'}>
      🔭 {lang === 'tr' ? 'Teleskop' : 'Telescope'}
    </button>
  )
}

/** Göz merceğinin dışını karartan maske ve alet/göz merceği seçimi */
export function ScopeOverlay() {
  const lang = useStore((s) => s.lang)
  const tr = lang === 'tr'
  const scope = useStore((s) => s.scope)
  const set = useStore((s) => s.setScope)
  const bortle = useStore((s) => s.bortle)
  const world = useStore((s) => s.skyWorld)
  if (!scope) return null
  const inst = INSTRUMENT_MAP[scope.inst]
  const ep = EYEPIECE_MAP[scope.ep]
  const v = scopeView(inst, ep, world === 'earth' ? bortleClass(bortle).nelm : 7.6)
  const fmt = (n: number, d = 0) => n.toLocaleString(tr ? 'tr-TR' : 'en-US', { maximumFractionDigits: d, minimumFractionDigits: d })
  const tfov = v.tfov >= 1 ? `${fmt(v.tfov, 1)}°` : `${fmt(v.tfov * 60)}′`
  const orient =
    v.orientation === 'upright'
      ? tr ? 'düz (gözle görüldüğü gibi)' : 'upright (as seen by eye)'
      : v.orientation === 'mirror'
        ? tr ? 'sağ-sol aynalı' : 'mirror-reversed'
        : tr ? '180° ters' : 'rotated 180°'
  return (
    <>
      <div className="scope-mask" aria-hidden />
      <div className="panel scope-bar">
        <select value={scope.inst} onChange={(e) => set({ ...scope, inst: e.target.value })} aria-label={tr ? 'Alet' : 'Instrument'}>
          {INSTRUMENTS.map((x) => <option key={x.id} value={x.id}>{x.name[lang]}</option>)}
        </select>
        {!inst.fixed && (
          <select value={scope.ep} onChange={(e) => set({ ...scope, ep: e.target.value })} aria-label={tr ? 'Göz merceği' : 'Eyepiece'}>
            {EYEPIECES.map((x) => (
              <option key={x.id} value={x.id}>
                {x.focal} mm · {x.afov}° ({fmt(inst.focal! / x.focal)}×)
              </option>
            ))}
          </select>
        )}
        <div className="scope-stats">
          <span><b>{fmt(v.mag)}×</b> {tr ? 'büyütme' : 'magnification'}</span>
          <span><b>{tfov}</b> {tr ? 'görüş alanı' : 'field'}</span>
          <span><b>{fmt(v.limit, 1)}</b> {tr ? 'kadire kadar' : 'limiting mag'}</span>
          <span>{tr ? 'Görüntü' : 'Image'}: {orient}</span>
        </div>
        {v.tooMuch && <small className="err">{tr ? 'Bu büyütme aletin sınırını aşıyor: görüntü bulanık olur.' : 'This magnification exceeds the instrument’s useful limit: the image will be blurry.'}</small>}
        <small>{tr ? 'Yıldız kataloğu ~7 kadirde biter; daha sönük yıldızlar çizilmez.' : 'The star catalogue ends near mag 7; fainter stars are not drawn.'}</small>
        <button className="close" onClick={() => set(null)} aria-label={tr ? 'Kapat' : 'Close'}>×</button>
      </div>
    </>
  )
}
