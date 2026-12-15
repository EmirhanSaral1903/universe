import { useMemo } from 'react'
import { Vector3 } from 'three'
import type { L } from '../data/bodies'
import { BODY_MAP } from '../data/bodies'
import { MESSIER, MESSIER_MAP } from '../data/messier'
import { PLACE_MAP } from '../data/places'
import { jdToDate, poleToScene } from '../lib/orbit'
import { altAz, observerAU, worldDirection, worldSkyBodies } from '../lib/sky'
import { clock, siteFrame, skyLook, skySite, useStore } from '../store'

/** Gözlemin yer adı: hazır yer, başka dünyadaki yer ya da koordinat */
function placeName(lang: 'tr' | 'en') {
  const st = useStore.getState()
  const site = skySite(st)
  if (site.name) return site.name[lang]
  const p = PLACE_MAP[st.observer.place]
  if (p) return p.name[lang]
  if (st.observer.place === 'tour' && st.tourPlace) return st.tourPlace[lang]
  return `${site.lat.toFixed(2)}°, ${site.lon.toFixed(2)}°`
}

/** "Gördüm" düğmesi: şu anki gökyüzü saatiyle ve yeriyle günlüğe yazar */
export function SeenButton({ obsKey, name }: { obsKey: string; name: L }) {
  const lang = useStore((s) => s.lang)
  const n = useStore((s) => s.observations.filter((o) => o.key === obsKey).length)
  const log = useStore((s) => s.logObservation)
  const add = () => {
    const site = skySite(useStore.getState())
    log({ key: obsKey, name, jd: clock.jd, lat: site.lat, lon: site.lon, place: placeName(lang) })
  }
  return (
    <button className={'seen-btn' + (n ? ' on' : '')} onClick={add} title={lang === 'tr' ? 'Gözlem günlüğüne ekle' : 'Add to observing log'}>
      {n ? `✓ ${lang === 'tr' ? 'Gördüm' : 'Seen'} · ${n}` : `＋ ${lang === 'tr' ? 'Gördüm' : 'I saw it'}`}
    </button>
  )
}

const PLANETS = ['moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune']

/** Gökyüzü panelindeki "Günlük" sekmesi */
export function SkyLogPanel() {
  const lang = useStore((s) => s.lang)
  const tr = lang === 'tr'
  const obs = useStore((s) => s.observations)
  const remove = useStore((s) => s.removeObservation)
  const world = useStore((s) => s.skyWorld)
  const seen = useMemo(() => new Set(obs.map((o) => o.key)), [obs])
  const dsoSeen = MESSIER.filter((o) => seen.has('dso:' + o.id)).length

  // Şu an ufkun üstündekiler (Güneş hariç): hızlı işaretleme için
  const f = siteFrame(clock.jd)
  const o = observerAU(world, f, clock.jd)
  const v = new Vector3()
  const up = worldSkyBodies(world)
    .filter((id) => id !== 'sun')
    .filter((id) => {
      worldDirection(id, clock.jd, o, v)
      return altAz(v, f).alt > 0
    })

  const lookAt = (id: string) => {
    const m = MESSIER_MAP[id]
    const p = altAz(poleToScene(m.ra, m.dec), siteFrame(clock.jd))
    skyLook.follow = null
    skyLook.target = { az: p.az, alt: Math.max(p.alt, 5) }
    skyLook.fov = Math.min(skyLook.fov, 30)
    useStore.getState().selectSky(id)
  }

  const fmtDate = (jd: number) =>
    jdToDate(jd).toLocaleString(tr ? 'tr-TR' : 'en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })

  const exportCsv = () => {
    const rows = [['date_utc', 'object', 'place', 'lat', 'lon'], ...obs.map((x) => [jdToDate(x.jd).toISOString(), x.name[lang], x.place, x.lat.toFixed(2), x.lon.toFixed(2)])]
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    a.download = 'evren-gozlem-gunlugu.csv'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }

  return (
    <div className="sky-log">
      <h4>{tr ? 'Şu an gökte' : 'Up right now'}</h4>
      {up.length === 0 && <p className="sky-note">{tr ? 'Ufkun üstünde gezegen ya da Ay yok.' : 'No planets or Moon above the horizon.'}</p>}
      {up.map((id) => (
        <div key={id} className="sky-log-row">
          <span>{BODY_MAP[id].name[lang]}</span>
          <SeenButton obsKey={'planet:' + id} name={BODY_MAP[id].name} />
        </div>
      ))}

      <h4>{tr ? 'Gezegenler' : 'Planets'}</h4>
      <div className="sky-log-planets">
        {PLANETS.map((id) => (
          <span key={id} className={seen.has('planet:' + id) ? 'on' : ''} title={BODY_MAP[id].name[lang]}>
            {BODY_MAP[id].name[lang]}
          </span>
        ))}
      </div>

      <h4>
        {tr ? 'Messier maratonu' : 'Messier marathon'} · {dsoSeen}/110
      </h4>
      <div className="sky-log-messier" role="list">
        {MESSIER.map((m) => (
          <button
            key={m.id}
            role="listitem"
            className={seen.has('dso:' + m.id) ? 'on' : ''}
            onClick={() => lookAt(m.id)}
            title={m.name[lang] ? `M${m.m} · ${m.name[lang]}` : `M${m.m}`}
          >
            {m.m}
          </button>
        ))}
      </div>
      <p className="sky-note">
        {tr
          ? 'Bir nesneye tıkla, bilgi panelindeki “Gördüm” ile işaretle. Kayıtlar yalnızca bu cihazda tutulur.'
          : 'Click an object and mark it with “I saw it” in its panel. Entries are kept only on this device.'}
      </p>

      <h4>{tr ? `Kayıtlar (${obs.length})` : `Entries (${obs.length})`}</h4>
      <ul className="sky-log-list">
        {[...obs].reverse().map((x) => (
          <li key={x.at}>
            <div>
              <b>{x.name[lang]}</b>
              <small>
                {fmtDate(x.jd)} · {x.place}
              </small>
            </div>
            <button onClick={() => remove(x.at)} aria-label={tr ? 'Sil' : 'Delete'}>×</button>
          </li>
        ))}
      </ul>
      {obs.length > 0 && (
        <button className="sky-log-export" onClick={exportCsv}>
          ⬇ {tr ? 'CSV olarak indir' : 'Download as CSV'}
        </button>
      )}
    </div>
  )
}
