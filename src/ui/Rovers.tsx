import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useStore } from '../store'
import { ROVERS, cameraName, loadRoverPhotos, loadRoverStatus, type RoverId, type RoverPhoto, type RoverStatus } from '../lib/rovers'

/** Mars bilgi panelinde: çalışan gezginlerin konumu, aldığı yol ve son ham fotoğraflar */
export function RoverSection() {
  const lang = useStore((s) => s.lang)
  const tr = lang === 'tr'
  const [rover, setRover] = useState<RoverId>('perseverance')
  const [status, setStatus] = useState<RoverStatus | null>(null)
  const [photos, setPhotos] = useState<RoverPhoto[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [open, setOpen] = useState<RoverPhoto | null>(null)

  useEffect(() => {
    let alive = true
    setStatus(null)
    setPhotos(null)
    setFailed(false)
    loadRoverStatus(rover).then((s) => alive && setStatus(s), () => {})
    loadRoverPhotos(rover).then((p) => alive && setPhotos(p), () => alive && setFailed(true))
    return () => void (alive = false)
  }, [rover])

  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(null)
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [open])

  const loc = tr ? 'tr-TR' : 'en-US'
  const fmt = (n: number, d = 0) => n.toLocaleString(loc, { maximumFractionDigits: d, minimumFractionDigits: d })
  const ll = (s: RoverStatus) =>
    `${fmt(Math.abs(s.lat), 3)}° ${s.lat >= 0 ? (tr ? 'K' : 'N') : tr ? 'G' : 'S'}, ${fmt(Math.abs(s.lon), 3)}° ${s.lon >= 0 ? (tr ? 'D' : 'E') : tr ? 'B' : 'W'}`
  const r = ROVERS[rover]
  const when = (iso: string) => new Date(iso.endsWith('Z') ? iso : iso + 'Z').toLocaleString(loc, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

  return (
    <section className="rovers">
      <h3>{tr ? 'Gezginler şu an' : 'Rovers right now'}</h3>
      <div className="sky-tabs small" role="tablist">
        {(Object.keys(ROVERS) as RoverId[]).map((id) => (
          <button key={id} role="tab" aria-selected={rover === id} className={rover === id ? 'on' : ''} onClick={() => setRover(id)}>
            {ROVERS[id].name}
          </button>
        ))}
      </div>
      <p className="rover-status">
        <b>{r.place[lang]}</b>
        {status ? (
          <>
            {' · '}Sol {fmt(status.sol)} · {ll(status)}
            {status.km != null && <> · {tr ? `inişten beri ${fmt(status.km, 1)} km yol` : `${fmt(status.km, 1)} km driven since landing`}</>}
          </>
        ) : (
          ' · …'
        )}
        <br />
        <span>{r.mission[lang]}</span>
      </p>
      {!photos && !failed && <p className="moon-hint">{tr ? 'Son fotoğraflar yükleniyor…' : 'Loading latest photos…'}</p>}
      {failed && <p className="moon-hint">{tr ? 'Fotoğraflar alınamadı.' : 'Could not load photos.'}</p>}
      {photos && (
        <div className="rover-grid">
          {photos.map((p) => (
            <button key={p.id} onClick={() => setOpen(p)} title={`Sol ${p.sol} · ${cameraName(p.camera, lang)}`}>
              <img src={p.thumb} alt={`${r.name} · Sol ${p.sol} · ${cameraName(p.camera, lang)}`} loading="lazy" referrerPolicy="no-referrer" />
            </button>
          ))}
        </div>
      )}
      {open && createPortal(
        <div className="rover-view" onClick={() => setOpen(null)} role="dialog" aria-label={r.name}>
          <img src={open.large} alt={`${r.name} · Sol ${open.sol}`} referrerPolicy="no-referrer" />
          <p>
            {r.name} · Sol {fmt(open.sol)} · {cameraName(open.camera, lang)} · {when(open.taken)} UTC ·{' '}
            <a href={open.large} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>
              {tr ? 'Tam boy' : 'Full size'}
            </a>
          </p>
        </div>,
        document.body,
      )}
      <p className="moon-hint">
        {tr
          ? 'Ham görüntüler gezginden geldiği gibi, işlenmeden: siyah-beyaz ya da renk dengesi bozuk olabilir. Kaynak: NASA/JPL-Caltech. Haritadaki işaretler gezginlerin son konumunda.'
          : 'Raw images straight from the rover, unprocessed: some are black-and-white or oddly coloured. Credit: NASA/JPL-Caltech. Map markers show each rover’s latest position.'}
      </p>
    </section>
  )
}
