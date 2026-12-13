import { useMemo, useState } from 'react'
import { findEclipses, type Eclipse } from '../lib/eclipses'
import { jdToDate } from '../lib/orbit'
import { compass } from '../lib/sky'
import { clock, skyLook, useStore } from '../store'

const YEARS = 10

function eclipseName(e: Eclipse, tr: boolean) {
  const sun = e.body === 'sun'
  const k = {
    total: tr ? 'Tam' : 'Total',
    annular: tr ? 'Halkalı' : 'Annular',
    hybrid: tr ? 'Karma' : 'Hybrid',
    partial: tr ? 'Parçalı' : 'Partial',
    penumbral: tr ? 'Yarı gölge' : 'Penumbral',
  }[e.kind]
  return `${k} ${sun ? (tr ? 'Güneş tutulması' : 'solar eclipse') : tr ? 'Ay tutulması' : 'lunar eclipse'}`
}

/** Takvim sekmesi: tutulmalar (meteor yağmurları ve gök olayları ayrı bölümlerde) */
export function SkyEvents() {
  const lang = useStore((s) => s.lang)
  const tr = lang === 'tr'
  const observer = useStore((s) => s.observer)
  const [onlyVisible, setOnlyVisible] = useState(true)
  // Liste, saatin gösterdiği günden başlar; gün değiştikçe yeniden hesaplanmaz (önbellek anahtarı başlangıç günü)
  const [from] = useState(() => Math.floor(clock.jd))
  const eclipses = useMemo(() => findEclipses(from, YEARS, observer.lat, observer.lon), [from, observer.lat, observer.lon])
  const list = onlyVisible ? eclipses.filter((e) => e.local?.visible) : eclipses
  const loc = tr ? 'tr-TR' : 'en-US'
  const date = (jd: number) => jdToDate(jd).toLocaleDateString(loc, { day: 'numeric', month: 'short', year: 'numeric' })
  const time = (jd: number) => jdToDate(jd).toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' })
  const pct = (x: number) => `%${Math.round(x * 100)}`

  const go = (e: Eclipse) => {
    const l = e.local
    const st = useStore.getState()
    if (l?.visible) {
      // En büyük andan biraz önce başla, dakikada bir saniye hızla oynat
      clock.jd = Math.max(l.start, l.max - 25 / 1440)
      st.setSpeed(1)
      if (st.paused) st.togglePause()
      if (st.reverse) st.toggleReverse()
      skyLook.target = { az: l.az, alt: Math.max(l.alt, 8) }
      skyLook.follow = e.body
      skyLook.fov = e.body === 'sun' ? 5 : 8
    } else {
      clock.jd = e.greatest
      if (!st.paused) st.togglePause()
    }
  }

  const detail = (e: Eclipse) => {
    const l = e.local
    if (!l || !l.visible) return tr ? 'Buradan görünmez' : 'Not visible from here'
    const parts: string[] = []
    if (e.body === 'sun') {
      if (l.central) parts.push(e.kind === 'total' ? (tr ? 'tam evre görülür' : 'totality visible') : tr ? 'halka görülür' : 'ring visible')
      else parts.push(`${pct(l.obscuration ?? 0)} ${tr ? 'örtülme' : 'covered'}`)
    } else if (e.kind !== 'penumbral') {
      parts.push(e.kind === 'total' ? (tr ? 'tam evre' : 'totality') : `${pct(Math.min(l.magnitude, 1))} ${tr ? 'gölgede' : 'in shadow'}`)
    } else parts.push(tr ? 'hafif kararma' : 'faint dimming')
    parts.push(`${time(l.start)}–${time(l.end)}`)
    if (l.alt > 0) parts.push(`${Math.round(l.alt)}° ${compass(l.az, lang)}`)
    else parts.push(tr ? 'en büyük anda ufkun altında' : 'below horizon at maximum')
    return parts.join(' · ')
  }

  return (
    <div className="sky-passes">
      <h4>{tr ? 'Tutulmalar' : 'Eclipses'}</h4>
      <label className="sky-check">
        <input type="checkbox" checked={onlyVisible} onChange={(e) => setOnlyVisible(e.target.checked)} />
        {tr ? 'Yalnızca buradan görünenler' : 'Only those visible from here'}
      </label>
      {list.length === 0 && (
        <p className="sky-note">{tr ? `Önümüzdeki ${YEARS} yılda buradan görünen tutulma yok.` : `No eclipses visible from here in the next ${YEARS} years.`}</p>
      )}
      {list.map((e) => (
        <button
          key={e.greatest}
          className={`sky-pass eclipse ${e.body}${e.local?.visible ? '' : ' dim'}${e.kind === 'total' || e.kind === 'annular' ? ' big' : ''}`}
          onClick={() => go(e)}
        >
          <span className="when">
            <b>{date(e.local?.visible ? e.local.max : e.greatest)}</b>
          </span>
          <span className="name">{eclipseName(e, tr)}</span>
          <span className="path">{detail(e)}</span>
        </button>
      ))}
      <p className="sky-note">
        {tr
          ? 'Tutulmalar uygulamanın kendi Güneş ve Ay konumlarından hesaplanır; saatler birkaç dakika kayabilir. Güneş’e asla korumasız gözle bakmayın.'
          : 'Eclipses are computed from the app’s own Sun and Moon positions; times may be off by a few minutes. Never look at the Sun without proper eye protection.'}
      </p>
    </div>
  )
}
