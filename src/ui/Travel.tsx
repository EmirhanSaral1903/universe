import { useStore } from '../store'

/** Uzaklığı farklı hızlarla aşmanın ne kadar süreceği: ölçek duygusu için */
const SPEEDS: { tr: string; en: string; kms: number }[] = [
  { tr: 'Işık hızıyla', en: 'At light speed', kms: 299_792.458 },
  { tr: 'Parker Güneş Sondası (en hızlı araç)', en: 'Parker Solar Probe (fastest craft)', kms: 191.2 },
  { tr: 'Voyager 1 hızıyla', en: 'At Voyager 1’s speed', kms: 17 },
  { tr: 'Yolcu uçağıyla', en: 'By airliner', kms: 900 / 3600 },
]

const YEAR = 365.25 * 86400
const UNIVERSE_AGE = 13.8e9

export function TravelTimes({ km }: { km: number }) {
  const lang = useStore((s) => s.lang)
  const tr = lang === 'tr'
  if (!(km > 0)) return null
  const loc = tr ? 'tr-TR' : 'en-US'
  const fmt = (n: number) => n.toLocaleString(loc, { maximumFractionDigits: n < 10 ? 1 : 0 })
  const dur = (sec: number) => {
    if (sec < 60) return `${fmt(sec)} ${tr ? 'saniye' : 'seconds'}`
    if (sec < 3600) return `${fmt(sec / 60)} ${tr ? 'dakika' : 'minutes'}`
    if (sec < 86400 * 2) return `${fmt(sec / 3600)} ${tr ? 'saat' : 'hours'}`
    if (sec < YEAR) return `${fmt(sec / 86400)} ${tr ? 'gün' : 'days'}`
    const y = sec / YEAR
    const big: [number, string, string][] = [[1e12, 'trilyon', 'trillion'], [1e9, 'milyar', 'billion'], [1e6, 'milyon', 'million'], [1e3, 'bin', 'thousand']]
    const unit = y >= 1e4 ? big.find(([v]) => y >= v) : undefined
    const text = unit ? `${fmt(y / unit[0])} ${tr ? unit[1] : unit[2]} ${tr ? 'yıl' : 'years'}` : `${fmt(y)} ${tr ? 'yıl' : 'years'}`
    return y > UNIVERSE_AGE ? `${text} (${tr ? 'evrenin yaşından uzun' : 'longer than the age of the universe'})` : text
  }
  return (
    <section className="travel">
      <h3>{tr ? 'Oraya yolculuk' : 'Getting there'}</h3>
      <dl className="stats">
        {SPEEDS.map((v) => (
          <div key={v.kms}>
            <dt>{tr ? v.tr : v.en}</dt>
            <dd>{dur(km / v.kms)}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

export const LY_KM = 9.4607e12
