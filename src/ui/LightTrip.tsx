import { useEffect, useState } from 'react'
import { AU_LIGHT_S, YEAR_S, distanceText, lightTime } from '../lib/lightTrip'
import { autoSpeed, lightRun } from '../scene/LightTrip'
import { useStore } from '../store'

/** Araç çubuğunda: ışık hızında yolculuğu başlatır */
export function LightTripButton() {
  const trip = useStore((s) => s.lightTrip)
  const set = useStore((s) => s.setLightTrip)
  const tr = useStore((s) => s.lang) === 'tr'
  return (
    <button className={trip ? 'on' : ''} onClick={() => set(trip ? null : 'sun')} title={tr ? 'Işık hızında Güneş’ten en yakın yıldıza' : 'From the Sun to the nearest star at light speed'}>
      ⚡ {tr ? 'Işık hızı' : 'Light speed'}
    </button>
  )
}

const SPEEDS: { v: 'auto' | number; tr: string; en: string }[] = [
  { v: 'auto', tr: 'Otomatik', en: 'Auto' },
  { v: 1, tr: 'Gerçek', en: 'Real' },
  { v: 60, tr: '1 dk/sn', en: '1 min/s' },
  { v: 3600, tr: '1 sa/sn', en: '1 h/s' },
  { v: 86400, tr: '1 gün/sn', en: '1 day/s' },
  { v: YEAR_S, tr: '1 yıl/sn', en: '1 yr/s' },
]

/** Sayaç, geçilen ve sıradaki kilometre taşları, hız ve başlangıç seçimi */
export function LightTripPanel() {
  const lang = useStore((s) => s.lang)
  const tr = lang === 'tr'
  const trip = useStore((s) => s.lightTrip)
  const set = useStore((s) => s.setLightTrip)
  const [, tick] = useState(0)
  useEffect(() => {
    const h = setInterval(() => tick((x) => x + 1), 50)
    return () => clearInterval(h)
  }, [])
  if (!trip) return null

  const t = lightRun.t
  const au = t / AU_LIGHT_S
  const list = lightRun.list
  const passed = list.filter((m) => m.au <= au)
  const next = list.find((m) => m.au > au)
  const sp = lightRun.speed === 'auto' ? autoSpeed(t, list) : lightRun.speed
  const done = !next && list.length > 0
  const fmt = (n: number) => n.toLocaleString(tr ? 'tr-TR' : 'en-US', { maximumFractionDigits: 0 })
  const restart = (o: 'sun' | 'earth') => {
    if (o === trip) {
      lightRun.t = 0
      lightRun.paused = false
    } else set(o)
  }

  return (
    <div className="panel light-trip" role="region" aria-label={tr ? 'Işık hızında yolculuk' : 'Light-speed trip'}>
      <button className="close" onClick={() => set(null)} aria-label={tr ? 'Kapat' : 'Close'}>×</button>
      <div className="lt-origin">
        {(['sun', 'earth'] as const).map((o) => (
          <button key={o} className={trip === o ? 'on' : ''} onClick={() => restart(o)}>
            {o === 'sun' ? (tr ? 'Güneş’ten' : 'From the Sun') : tr ? 'Dünya’dan' : 'From Earth'}
          </button>
        ))}
      </div>
      <div className="lt-clock">{lightTime(t, lang)}</div>
      <div className="lt-dist">
        {distanceText(au, lang)} · {tr ? 'saniyede' : 'per second'} 299.792 km
      </div>
      {next && (
        <div className="lt-next">
          {tr ? 'Sıradaki' : 'Next'}: <b>{next.name[lang]}</b> · {lightTime(next.au * AU_LIGHT_S, lang)}
          <em> ({tr ? 'kalan' : 'in'} {lightTime(next.au * AU_LIGHT_S - t, lang)})</em>
        </div>
      )}
      {done && <div className="lt-next"><b>{tr ? 'Proxima Centauri’ye vardın: 4 yıl 3 ay.' : 'You reached Proxima Centauri: 4 years 3 months.'}</b></div>}
      <ol className="lt-list">
        {passed.slice(-4).map((m) => (
          <li key={m.id}>
            <span>{m.name[lang]}{m.note ? <em> · {m.note[lang]}</em> : null}</span>
            <b>{lightTime(m.au * AU_LIGHT_S, lang)}</b>
          </li>
        ))}
      </ol>
      <div className="lt-speed">
        <button onClick={() => (lightRun.paused = !lightRun.paused)} aria-label={lightRun.paused ? (tr ? 'Sürdür' : 'Resume') : tr ? 'Duraklat' : 'Pause'}>
          {lightRun.paused ? '▶' : '❚❚'}
        </button>
        {SPEEDS.map((s) => (
          <button key={String(s.v)} className={lightRun.speed === s.v ? 'on' : ''} onClick={() => (lightRun.speed = s.v)}>
            {s[lang]}
          </button>
        ))}
      </div>
      <p className="lt-note">
        {lightRun.speed === 'auto' && !done && (tr ? `Şu an gerçeğin ${fmt(sp)} katı hızlı. ` : `Now ${fmt(sp)}× faster than reality. `)}
        {tr
          ? 'Uzaklıklar seçili tarihteki gerçek konumlardan; görüntüde uzaklıklar sıkıştırılmıştır. Hiçbir şey ışıktan hızlı gidemez: Voyager 1 bu yolu 75.000 yılda alırdı.'
          : 'Distances come from real positions at the selected date; the view compresses distances. Nothing travels faster than light: Voyager 1 would need 75,000 years for this trip.'}
      </p>
    </div>
  )
}
