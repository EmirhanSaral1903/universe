import { useEffect, useState } from 'react'
import { dateToJD } from '../lib/orbit'
import { clock, useStore } from '../store'

// İlk açılışta kısa karşılama: uygulamanın beş görünümü ve en çok kullanılan özelliklere giriş.
// Bir kez kapatılınca açılmaz; araç çubuğundaki "?" ile yeniden açılır.

const KEY = 'welcomed'

/** Paylaşılan bağlantıyla ya da turla açıldıysa karşılama gösterilmez */
const shouldShow = () => {
  if (localStorage.getItem(KEY)) return false
  // Bağlantı belirli bir görünüme, cisme ya da tura gidiyorsa araya girme
  return location.search.length <= 1
}

export const welcome = { open: () => window.dispatchEvent(new Event('evren:welcome')) }

export function HelpButton() {
  const tr = useStore((s) => s.lang) === 'tr'
  return (
    <button onClick={welcome.open} title={tr ? 'Neler yapabilirim?' : 'What can I do here?'} aria-label={tr ? 'Yardım' : 'Help'}>
      ?
    </button>
  )
}

export function Welcome() {
  const lang = useStore((s) => s.lang)
  const tr = lang === 'tr'
  const [open, setOpen] = useState(shouldShow)
  useEffect(() => {
    const h = () => setOpen(true)
    window.addEventListener('evren:welcome', h)
    return () => window.removeEventListener('evren:welcome', h)
  }, [])
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  })
  if (!open) return null

  const close = () => {
    localStorage.setItem(KEY, '1')
    setOpen(false)
  }
  const st = useStore.getState()
  const choices: { icon: string; title: string; text: string; run: () => void }[] = [
    {
      icon: '🔭',
      title: tr ? 'Bu gece gökte ne var?' : 'What’s up tonight?',
      text: tr ? 'Bulunduğun yerden gezegenler, uydu geçişleri, meteorlar' : 'Planets, satellite passes and meteors from where you are',
      run: () => {
        // Bu gece = gerçek şimdi: Güneş Sistemi'nde hızlandırılmış saat kalmasın
        clock.jd = dateToJD(new Date())
        st.setSpeed(0)
        if (st.paused) st.togglePause()
        st.setMode('sky')
      },
    },
    {
      icon: '▶',
      title: tr ? 'Evrenin sınırına tur' : 'Tour to the edge of the universe',
      text: tr ? 'Dünya’dan gözlemlenebilir evrene 12 adım' : '12 steps from Earth to the observable universe',
      run: () => st.startTour('edge'),
    },
    {
      icon: '🪐',
      title: tr ? 'Güneş Sistemi’ni gez' : 'Explore the Solar System',
      text: tr ? 'Gezegenler, uzay araçları, Mars gezginlerinin fotoğrafları' : 'Planets, spacecraft, photos from the Mars rovers',
      run: () => st.setMode('solar'),
    },
    {
      icon: '⚡',
      title: tr ? 'Işık hızında yolculuk' : 'Travel at light speed',
      text: tr ? 'Güneş’ten en yakın yıldıza: 4 yıl 3 ay' : 'From the Sun to the nearest star: 4 years 3 months',
      run: () => (st.setMode('solar'), st.setLightTrip('sun')),
    },
  ]

  return (
    <div className="welcome" role="dialog" aria-modal="true" aria-labelledby="welcome-title" onClick={close}>
      <div className="panel welcome-card" onClick={(e) => e.stopPropagation()}>
        <button className="close" onClick={close} aria-label={tr ? 'Kapat' : 'Close'}>×</button>
        <h2 id="welcome-title">{tr ? 'Evren’e hoş geldin' : 'Welcome to Evren'}</h2>
        <p>
          {tr
            ? 'Güneş Sistemi’nden kozmik ağa, gerçek verilerle ve gerçek konumlarda bir evren. Nereden başlamak istersin?'
            : 'A universe built from real data in real positions, from the Solar System to the cosmic web. Where would you like to start?'}
        </p>
        <div className="welcome-grid">
          {choices.map((c) => (
            <button key={c.title} onClick={() => (close(), c.run())}>
              <span className="icon" aria-hidden>{c.icon}</span>
              <b>{c.title}</b>
              <small>{c.text}</small>
            </button>
          ))}
        </div>
        <ul className="welcome-tips">
          <li>{tr ? 'Sürükle: döndür · Tekerlek ya da iki parmak: yakınlaş · Tıkla: incele' : 'Drag: rotate · Wheel or pinch: zoom · Click: inspect'}</li>
          <li>{tr ? <><kbd>/</kbd> ara · <kbd>Boşluk</kbd> zamanı durdur · alttaki çubukla zamanı hızlandır</> : <><kbd>/</kbd> search · <kbd>Space</kbd> pause time · speed up time with the bar below</>}</li>
          <li>{tr ? 'Üstteki düğmeler: Güneş Sistemi, Yıldızlar, Galaksi, Kozmos ve Gökyüzü görünümleri' : 'Top buttons: Solar System, Stars, Galaxy, Cosmos and Sky views'}</li>
        </ul>
        <button className="welcome-skip" onClick={close}>
          {tr ? 'Kendim keşfedeceğim' : 'I’ll explore on my own'}
        </button>
      </div>
    </div>
  )
}
