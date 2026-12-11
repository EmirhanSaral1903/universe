import { BODY_MAP } from '../data/bodies'
import { GALAXY_MAP } from '../data/galaxy'
import { loadCatalog, starName } from '../data/stars'
import { useStore, type Mode } from '../store'

/**
 * Görünüm ve seçimi adres çubuğunda tutar; böylece paylaşılan bir link aynı yerde açılır.
 *   ?v=galaxy&o=andromeda     galaksi görünümü, Andromeda seçili
 *   ?v=stars&s=32349          yıldız haritası, HIP 32349 (Sirius) seçili
 *   ?o=saturn&r=1             Güneş Sistemi, Satürn seçili, gerçek ölçek
 */
const MODES: Mode[] = ['solar', 'stars', 'galaxy']
const TITLE = { tr: 'Evren', en: 'Universe' }

/** Sayfa açılırken URL'deki durumu uygular */
export function applyUrlState() {
  const p = new URLSearchParams(location.search)
  const v = p.get('v') as Mode | null
  const mode: Mode = v && MODES.includes(v) ? v : 'solar'
  const st = useStore.getState()
  if (mode !== 'solar') st.setMode(mode)
  if (p.get('r') === '1' && mode === 'solar') st.toggleScale()
  const o = p.get('o')
  if (o && mode === 'solar' && BODY_MAP[o]) st.select(o)
  if (o && mode === 'galaxy' && GALAXY_MAP[o]) st.selectGalaxy(o)
  const s = p.get('s')
  if (s && mode === 'stars') {
    // Yıldızlar Hipparcos numarasıyla (yoksa '#' + katalog sırasıyla) adreslenir
    loadCatalog().then((cat) => {
      const i = s === 'sun' ? 0 : s.startsWith('#') ? Number(s.slice(1)) : cat.stars.findIndex((x) => x.hip === Number(s))
      if (i >= 0 && i < cat.stars.length && useStore.getState().mode === 'stars') useStore.getState().selectStar(i)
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
        name = BODY_MAP[st.selected].name[st.lang]
      }
      if (st.realScale) p.set('r', '1')
    } else if (st.mode === 'galaxy' && st.selectedGalaxy) {
      p.set('o', st.selectedGalaxy)
      name = GALAXY_MAP[st.selectedGalaxy].name[st.lang]
    } else if (st.mode === 'stars' && st.selectedStar != null) {
      const cat = await loadCatalog()
      const star = cat.stars[st.selectedStar]
      p.set('s', star.sun ? 'sun' : star.hip ? String(star.hip) : `#${st.selectedStar}`)
      name = starName(star, st.lang)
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
      s.selectedGalaxy !== prev.selectedGalaxy || s.realScale !== prev.realScale || s.lang !== prev.lang
    ) update()
  })
}
