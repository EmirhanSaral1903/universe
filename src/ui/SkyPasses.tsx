import { useEffect, useMemo, useState } from 'react'
import { FEATURED_MAP, loadSatellites, type SatCatalog } from '../data/satellites'
import { jdToDate } from '../lib/orbit'
import { findPasses, type SatPass } from '../lib/passes'
import { compass } from '../lib/sky'
import { clock, skyLook, useStore } from '../store'
import { jdToMs } from '../lib/reminders'
import { skyLink } from '../lib/share'
import { RemindNote, RemindRow } from './Remind'

/** Geçişi aranabilecek uydular ve standart parlaklıkları (1000 km, yarı aydınlık) */
export const PASS_SATS = [
  { id: 'iss', mag: -1.8 },
  { id: 'tiangong', mag: -1.0 },
  { id: 'hubble', mag: 2.2 },
] as const

const DAYS = 7

export function SkyPasses() {
  const lang = useStore((s) => s.lang)
  const tr = lang === 'tr'
  const observer = useStore((s) => s.observer)
  const skyPass = useStore((s) => s.skyPass)
  const setSkyPass = useStore((s) => s.setSkyPass)
  const [cat, setCat] = useState<SatCatalog | null>(null)
  const [failed, setFailed] = useState(false)
  const [satId, setSatId] = useState<(typeof PASS_SATS)[number]['id']>('iss')
  const [showAll, setShowAll] = useState(false)
  // Hesap başlangıcı: panel açıldığında saatin gösterdiği gün (saat ilerledikçe liste 10 dakikada bir yenilenir)
  const [from, setFrom] = useState(() => Math.floor(clock.jd * 144) / 144)
  useEffect(() => {
    const h = setInterval(() => {
      const f = Math.floor(clock.jd * 144) / 144
      setFrom((old) => (Math.abs(f - old) >= 1 / 144 ? f : old))
    }, 2000)
    return () => clearInterval(h)
  }, [])

  useEffect(() => {
    loadSatellites().then(setCat, () => setFailed(true))
  }, [])

  const info = PASS_SATS.find((s) => s.id === satId)!
  const feat = FEATURED_MAP[satId]
  const sat = cat?.byNorad.get(feat.norad)
  const passes = useMemo(
    () => (sat ? findPasses(sat, observer.lat, observer.lon, from - 0.02, DAYS, info.mag).filter((p) => p.end.jd > from) : []),
    [sat, observer.lat, observer.lon, from, info.mag],
  )
  const list = showAll ? passes : passes.filter((p) => p.visStart)
  const loc = tr ? 'tr-TR' : 'en-US'
  const day = (jd: number) => jdToDate(jd).toLocaleDateString(loc, { day: 'numeric', month: 'short', weekday: 'short' })
  const time = (jd: number) => jdToDate(jd).toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' })
  const fmt = (n: number, d = 0) => n.toLocaleString(loc, { maximumFractionDigits: d, minimumFractionDigits: d })
  const ageDays = sat ? from - sat.epoch : 0

  const go = (p: SatPass) => {
    const a = p.visStart ?? p.start
    clock.jd = a.jd - 45 / 86400
    const st = useStore.getState()
    st.setSpeed(0)
    if (st.paused) st.togglePause()
    if (st.reverse) st.toggleReverse()
    setSkyPass({ norad: feat.norad, label: feat.name[lang], start: p.start.jd, end: p.end.jd })
    // Geçişin ortasına, en yüksek noktaya doğru bak
    skyLook.follow = null, skyLook.target = { az: p.max.az, alt: Math.min(Math.max(p.max.alt * 0.6, 15), 55) }
  }

  return (
    <div className="sky-passes">
      <div className="sky-place">
        <select value={satId} onChange={(e) => setSatId(e.target.value as typeof satId)} aria-label={tr ? 'Uydu' : 'Satellite'}>
          {PASS_SATS.map((s) => (
            <option key={s.id} value={s.id}>{FEATURED_MAP[s.id].name[lang]}</option>
          ))}
        </select>
      </div>
      <label className="sky-check">
        <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} />
        {tr ? 'Görünmeyen geçişleri de göster' : 'Include invisible passes'}
      </label>
      {!cat && !failed && <p className="sky-note">{tr ? 'Yörünge verisi yükleniyor…' : 'Loading orbital data…'}</p>}
      {failed && <p className="sky-note err">{tr ? 'Uydu verisi yüklenemedi.' : 'Could not load satellite data.'}</p>}
      {cat && !sat && <p className="sky-note">{tr ? 'Bu uydunun verisi yok.' : 'No data for this satellite.'}</p>}
      {sat && list.length === 0 && (
        <p className="sky-note">
          {tr ? `Önümüzdeki ${DAYS} günde buradan görünür geçiş yok.` : `No visible passes from here in the next ${DAYS} days.`}
        </p>
      )}
      {list.map((p) => {
        const a = p.visStart ?? p.start
        const b = p.visEnd ?? p.end
        const active = skyPass && Math.abs(skyPass.start - p.start.jd) < 1e-6
        const name = feat.name[lang]
        const reminder = p.visStart
          ? {
              id: `pass:${feat.norad}:${Math.round(a.jd * 1440)}`,
              title: tr ? `${name} geçişi` : `${name} pass`,
              body: `${time(a.jd)} · ${compass(a.az, lang)} → ${fmt(p.max.alt)}° → ${compass(b.az, lang)}${p.mag != null ? ` · ${fmt(p.mag, 1)} ${tr ? 'kadir' : 'mag'}` : ''}`,
              at: jdToMs(a.jd),
              end: jdToMs(b.jd),
              lead: 10,
              link: skyLink(a.jd - 45 / 86400, p.max.az, Math.min(Math.max(p.max.alt * 0.6, 15), 55), 70),
            }
          : null
        return (
          <RemindRow key={p.start.jd} reminder={reminder}>
          <button className={`sky-pass${active ? ' on' : ''}${p.visStart ? '' : ' dim'}`} onClick={() => go(p)}>
            <span className="when">
              <b>{time(a.jd)}</b> {day(a.jd)}
            </span>
            <span className="path">
              {compass(a.az, lang)} → {fmt(p.max.alt)}° → {compass(b.az, lang)}
              {p.mag != null && <em> · {fmt(p.mag, 1)} {tr ? 'kadir' : 'mag'}</em>}
              {!p.visStart && <em> · {tr ? 'görünmez' : 'not visible'}</em>}
            </span>
          </button>
          </RemindRow>
        )
      })}
      {sat && list.length > 0 && <RemindNote />}
      {sat && (
        <p className="sky-note">
          {tr
            ? `Saatler bu cihazın saat dilimindedir. Görünür geçiş: uydu güneş ışığında, gökyüzü karanlık. ${cat?.live ? 'Yörünge verisi CelesTrak’tan canlı.' : 'Yörünge verisi kayıtlı kopyadan.'}`
            : `Times are in this device’s time zone. Visible: satellite sunlit, sky dark. ${cat?.live ? 'Orbital data live from CelesTrak.' : 'Orbital data from a saved copy.'}`}
          {ageDays > 3 &&
            (tr
              ? ` Veri ${fmt(ageDays)} gün önceye ait: saatler birkaç dakika kayabilir.`
              : ` Data is ${fmt(ageDays)} days old: times may be off by a few minutes.`)}
        </p>
      )}
    </div>
  )
}
