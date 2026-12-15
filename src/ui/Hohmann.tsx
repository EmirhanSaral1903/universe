import { useEffect, useMemo, useState } from 'react'
import { BODY_MAP } from '../data/bodies'
import { TARGETS, nextTransfer, synodicDays, type Transfer } from '../lib/hohmann'
import { jdToDate } from '../lib/orbit'
import { clock, useStore } from '../store'

const LIST = Object.keys(TARGETS)

/** Araç çubuğunda: Hohmann transferi panelini açar */
export function HohmannButton() {
  const open = useStore((s) => s.hohmannOpen)
  const setOpen = useStore((s) => s.setHohmannOpen)
  const tr = useStore((s) => s.lang) === 'tr'
  return (
    <button className={open ? 'on' : ''} onClick={() => setOpen(!open)} title={tr ? 'Dünya’dan başka bir gezegene en az yakıtla yolculuk' : 'The most fuel-efficient trip from Earth to another planet'}>
      🚀 {tr ? 'Yolculuk' : 'Transfer'}
    </button>
  )
}

/** Hohmann transferi: sonraki fırlatma pencereleri, süre ve hız değişimleri; yolculuğu canlandırır */
export function HohmannPanel() {
  const lang = useStore((s) => s.lang)
  const tr = lang === 'tr'
  const setOpen = useStore((s) => s.setHohmannOpen)
  const setPlan = useStore((s) => s.setHohmann)
  const plan = useStore((s) => s.hohmann)
  const [target, setTarget] = useState('mars')
  const [from] = useState(() => Math.floor(clock.jd))
  // Önümüzdeki üç pencere
  const windows = useMemo(() => {
    const out: Transfer[] = []
    let jd = from - 30
    for (let k = 0; k < 3; k++) {
      const x = nextTransfer(target, jd)
      if (!x) break
      out.push(x)
      jd = x.launch + 5
    }
    return out
  }, [target, from])
  // Varsayılan: henüz kaçmamış ilk pencere
  useEffect(() => {
    setPlan(windows.find((w) => w.launch > from - 30) ?? windows[0] ?? null)
  }, [windows, from, setPlan])

  const loc = tr ? 'tr-TR' : 'en-US'
  const fmt = (n: number, d = 1) => n.toLocaleString(loc, { maximumFractionDigits: d, minimumFractionDigits: d })
  const date = (jd: number) => jdToDate(jd).toLocaleDateString(loc, { day: 'numeric', month: 'long', year: 'numeric' })
  const dur = (days: number) =>
    days > 700
      ? `${fmt(days / 365.25, 1)} ${tr ? 'yıl' : 'years'}`
      : `${Math.round(days)} ${tr ? 'gün' : 'days'} (~${fmt(days / 30.44, 1)} ${tr ? 'ay' : 'months'})`
  const name = (id: string) => BODY_MAP[id].name[lang]

  const watch = (w: Transfer) => {
    setPlan(w)
    const st = useStore.getState()
    clock.jd = w.launch - Math.min(20, w.days * 0.08)
    // Bir yolculuk ~30–40 saniyede izlensin
    st.setSpeed(w.days > 700 ? 5 : 4)
    if (st.paused) st.togglePause()
    if (st.reverse) st.toggleReverse()
    st.goHome()
  }

  const p = plan && plan.target === target ? plan : null
  const syn = synodicDays(target)
  const rows: [string, string][] = p
    ? [
        [tr ? 'Fırlatma' : 'Launch', date(p.launch)],
        [tr ? 'Varış' : 'Arrival', date(p.arrive)],
        [tr ? 'Yolculuk' : 'Flight time', dur(p.days)],
        [tr ? 'Fırlatmada açı' : 'Phase angle', `${fmt(p.phase, 0)}° ${p.phase >= 0 ? (tr ? '(hedef önde)' : '(target ahead)') : tr ? '(hedef geride)' : '(target behind)'}`],
        [tr ? 'Alçak Dünya yörüngesinden ayrılış' : 'Departure from low Earth orbit', `${fmt(p.dvLeo, 2)} km/s`],
        [tr ? 'Güneş çevresinde hız farkı (ayrılış / varış)' : 'Heliocentric Δv (depart / arrive)', `${fmt(p.dv1, 2)} / ${fmt(p.dv2, 2)} km/s`],
        p.dvCapture != null
          ? [tr ? `${name(target)} yörüngesine giriş` : `${name(target)} orbit insertion`, `${fmt(p.dvCapture, 2)} km/s`]
          : [tr ? 'Varışta fazla hız' : 'Arrival excess speed', `${fmt(p.vInfArr, 2)} km/s`],
        [tr ? 'Toplam Δv' : 'Total Δv', `${fmt(p.dvLeo + (p.dvCapture ?? p.vInfArr), 2)} km/s`],
      ]
    : []

  return (
    <aside className="panel info hohmann">
      <button className="close" onClick={() => setOpen(false)} aria-label={tr ? 'Kapat' : 'Close'}>×</button>
      <header>
        <div className="swatch" style={{ ['--c' as string]: '#ffb86b' }} />
        <div>
          <h2>{tr ? 'Hohmann transferi' : 'Hohmann transfer'}</h2>
          <div className="type">{tr ? 'Dünya’dan en az yakıtla yolculuk' : 'The cheapest trip from Earth'}</div>
        </div>
      </header>
      <div className="chips">
        {LIST.map((id) => (
          <button key={id} className={id === target ? 'on' : ''} onClick={() => setTarget(id)} style={{ ['--c' as string]: BODY_MAP[id].color }}>
            <i />
            {name(id)}
          </button>
        ))}
      </div>
      <p className="desc">
        {tr
          ? `Araç Dünya’nın yörüngesine teğet bir yarım elips çizer ve elipsin öbür ucunda ${name(target)} ile buluşur. Bunun için fırlatma, gezegenler doğru açıya geldiğinde yapılmalı: bu pencere yaklaşık ${fmt(syn / 365.25, 1)} yılda bir açılır.`
          : `The craft flies half an ellipse tangent to Earth’s orbit and meets ${name(target)} at the far end. That only works when the planets are at the right angle: this window opens about every ${fmt(syn / 365.25, 1)} years.`}
      </p>
      {p && (
        <>
          <dl className="stats">
            {rows.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <button className="back hohmann-go" onClick={() => watch(p)}>
            ▶ {tr ? 'Yolculuğu izle' : 'Watch the trip'}
          </button>
        </>
      )}
      {windows.length > 1 && (
        <section>
          <h3>{tr ? 'Pencereler' : 'Launch windows'}</h3>
          <div className="chips">
            {windows.map((w) => (
              <button key={w.launch} className={p?.launch === w.launch ? 'on' : ''} onClick={() => setPlan(w)}>
                {jdToDate(w.launch).toLocaleDateString(loc, { month: 'short', year: 'numeric' })}
              </button>
            ))}
          </div>
        </section>
      )}
      <p className="moon-hint">
        {tr
          ? 'Yörüngeler aynı düzlemde ve o anki uzaklıklarında dairesel kabul edilir; gerçek görevler daha hızlı ya da yerçekimi yardımlı yollar seçebilir. Δv: hız değişimi, yani yakıt bütçesi.'
          : 'Orbits are treated as coplanar and circular at their current distances; real missions may pick faster or gravity-assist routes. Δv is the change in speed, i.e. the fuel budget.'}
      </p>
    </aside>
  )
}
