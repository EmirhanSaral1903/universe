import { BODY_MAP } from '../data/bodies'
import { COSMOS_MAP } from '../data/cosmos'
import { SMALL_BODY_MAP } from '../data/smallBodies'
import { FEATURED_MAP } from '../data/satellites'
import { SPACECRAFT_MAP } from '../data/spacecraft'
import { TOUR_MAP } from '../data/tours'
import { GALAXY_MAP } from '../data/galaxy'
import { loadCatalog, starName } from '../data/stars'
import { useStore, type Mode } from '../store'
import { applyShareParams } from './share'

/**
 * Görünüm ve seçimi adres çubuğunda tutar; böylece paylaşılan bir link aynı yerde açılır.
 *   ?v=galaxy&o=andromeda     galaksi görünümü, Andromeda seçili
 *   ?v=stars&s=32349          yıldız haritası, HIP 32349 (Sirius) seçili
 *   ?o=saturn&r=1             Güneş Sistemi, Satürn seçili, gerçek ölçek
 *   ?v=stars&h=TRAPPIST-1&p=TRAPPIST-1+e&x=1
 *                             HIP numarası olmayan gezegen konağı, seçili gezegen, ötegezegen katmanı açık
 */
const MODES: Mode[] = ['solar', 'stars', 'galaxy', 'cosmos', 'sky']
const TITLE = { tr: 'Evren', en: 'Universe' }

/** Sayfa açılırken URL'deki durumu uygular */
export function applyUrlState() {
  const p = new URLSearchParams(location.search)
  // ?tour=edge: tur doğrudan başlar
  const tour = p.get('tour')
  if (tour && TOUR_MAP[tour]) {
    useStore.getState().startTour(tour)
    return
  }
  const v = p.get('v') as Mode | null
  const mode: Mode = v && MODES.includes(v) ? v : 'solar'
  const st = useStore.getState()
  if (mode !== 'solar') st.setMode(mode)
  applyShareParams(p)
  if (p.get('r') === '1' && mode === 'solar') st.toggleScale()
  const o = p.get('o')
  if (o && mode === 'solar' && (BODY_MAP[o] || SPACECRAFT_MAP[o] || SMALL_BODY_MAP[o] || FEATURED_MAP[o])) st.select(o)
  if (o && mode === 'galaxy' && GALAXY_MAP[o]) st.selectGalaxy(o)
  if (o && mode === 'cosmos' && COSMOS_MAP[o]) st.selectCosmos(o)
  if (mode === 'stars' && p.get('x') === '1') st.toggleExoplanets()
  const s = p.get('s')
  const h = p.get('h')
  const pl = p.get('p')
  if ((s || h || pl) && mode === 'stars') {
    // Yıldızlar Hipparcos numarasıyla, HIP'i olmayan gezegen konakları adıyla (yoksa '#' + katalog sırasıyla) adreslenir
    loadCatalog().then((cat) => {
      let i = -1
      if (s) i = s === 'sun' ? 0 : s.startsWith('#') ? Number(s.slice(1)) : cat.stars.findIndex((x) => x.hip === Number(s))
      else if (h) i = cat.hosts.find((x) => x.name === h)?.star ?? -1
      const k = pl ? cat.planets.findIndex((x) => x.name === pl) : -1
      if (i < 0 && k >= 0) i = cat.hosts[cat.planets[k].host].star
      const store = useStore.getState()
      if (i < 0 || i >= cat.stars.length || store.mode !== 'stars') return
      store.selectStar(i)
      if (k >= 0 && cat.planets[k].host === cat.stars[i].host) store.selectPlanet(k)
    })
  }
}

/** Durum değiştikçe URL'yi ve sayfa başlığını günceller (geçmişi doldurmadan) */
export function syncUrlState() {
  const update = async () => {
    const st = useStore.getState()
    const p = new URLSearchParams()
    let name: string | null = null
    if (st.mode !== 'solar') p.set('v', st.mode)
    if (st.mode === 'solar') {
      if (st.selected) {
        p.set('o', st.selected)
        name = (BODY_MAP[st.selected] ?? SPACECRAFT_MAP[st.selected] ?? SMALL_BODY_MAP[st.selected] ?? FEATURED_MAP[st.selected]).name[st.lang]
      }
      if (st.realScale) p.set('r', '1')
    } else if (st.mode === 'cosmos' && st.selectedCosmos) {
      p.set('o', st.selectedCosmos)
      name = COSMOS_MAP[st.selectedCosmos].name[st.lang]
    } else if (st.mode === 'galaxy' && st.selectedGalaxy) {
      p.set('o', st.selectedGalaxy)
      name = GALAXY_MAP[st.selectedGalaxy].name[st.lang]
    } else if (st.mode === 'stars' && st.selectedStar != null) {
      const cat = await loadCatalog()
      const star = cat.stars[st.selectedStar]
      if (star.sun) p.set('s', 'sun')
      else if (star.hip) p.set('s', String(star.hip))
      else if (star.hostName) p.set('h', star.hostName)
      else p.set('s', `#${st.selectedStar}`)
      name = starName(star, st.lang)
      const planet = st.selectedPlanet != null ? cat.planets[st.selectedPlanet] : null
      if (planet) {
        p.set('p', planet.name)
        name = planet.name
      }
    }
    if (st.mode === 'stars' && st.showExoplanets) p.set('x', '1')
    // Tur sürerken bağlantı turun kendisini paylaşsın
    if (st.tour) {
      for (const k of [...p.keys()]) p.delete(k)
      p.set('tour', st.tour)
    }
    const q = p.toString()
    const url = location.pathname + (q ? `?${q}` : '')
    if (url !== location.pathname + location.search) history.replaceState(null, '', url)
    document.title = name ? `${name} · ${TITLE[st.lang]}` : TITLE[st.lang]
  }
  update()
  return useStore.subscribe((s, prev) => {
    if (
      s.mode !== prev.mode || s.selected !== prev.selected || s.selectedStar !== prev.selectedStar ||
      s.selectedPlanet !== prev.selectedPlanet || s.showExoplanets !== prev.showExoplanets ||
      s.selectedGalaxy !== prev.selectedGalaxy || s.selectedCosmos !== prev.selectedCosmos || s.tour !== prev.tour || s.realScale !== prev.realScale || s.lang !== prev.lang
    ) update()
  })
}
