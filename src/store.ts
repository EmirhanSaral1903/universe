import { create } from 'zustand'
import type { Lang } from './data/bodies'
import { dateToJD } from './lib/orbit'
import type { Object3D } from 'three'

export const SPEEDS = [
  { days: 1 / 86400, tr: 'Gerçek zaman', en: 'Real time' },
  { days: 1 / 24, tr: '1 saat/sn', en: '1 hour/s' },
  { days: 1, tr: '1 gün/sn', en: '1 day/s' },
  { days: 7, tr: '1 hafta/sn', en: '1 week/s' },
  { days: 30.44, tr: '1 ay/sn', en: '1 month/s' },
  { days: 365.25, tr: '1 yıl/sn', en: '1 year/s' },
]

/** Simülasyon saati: her karede değiştiği için React state'i yerine düz nesnede tutulur. */
export const clock = { jd: dateToJD(new Date()) }

/** Sahnedeki cisimlerin 3B nesneleri (kamera takibi için) */
export const registry = new Map<string, Object3D>()

export type Mode = 'solar' | 'stars' | 'galaxy' | 'cosmos'

interface State {
  lang: Lang
  /** Güneş Sistemi ya da yıldız komşuluğu görünümü */
  mode: Mode
  setMode: (m: Mode) => void
  /** Yıldız haritasında seçili yıldızın katalog indeksi */
  selectedStar: number | null
  selectStar: (i: number | null) => void
  /** Galaksi görünümünde seçili nesne */
  selectedGalaxy: string | null
  selectGalaxy: (id: string | null) => void
  /** Kozmos görünümünde seçili yapı */
  selectedCosmos: string | null
  selectCosmos: (id: string | null) => void
  showConstellations: boolean
  toggleConstellations: () => void
  /** Yıldız haritasında ötegezegen konaklarını işaretle */
  showExoplanets: boolean
  toggleExoplanets: () => void
  /** Seçili yıldızın panelinde açık olan gezegen (`Catalog.planets` indeksi) */
  selectedPlanet: number | null
  selectPlanet: (i: number | null) => void
  selected: string | null
  paused: boolean
  reverse: boolean
  speedIndex: number
  showOrbits: boolean
  /** Rehberli tur: etkin turun kimliği ve adımı */
  tour: string | null
  tourStep: number
  tourPaused: boolean
  startTour: (id: string) => void
  stopTour: () => void
  setTourStep: (i: number) => void
  toggleTourPause: () => void
  /** Güneş Sistemi görünümünde uzay araçları */
  showSpacecraft: boolean
  toggleSpacecraft: () => void
  /** Asteroitler, cüce gezegenler ve kuyruklu yıldızlar */
  showSmallBodies: boolean
  toggleSmallBodies: () => void
  /** Dünya yörüngesindeki uydular */
  showSatellites: boolean
  toggleSatellites: () => void
  showLabels: boolean
  homeTick: number
  realScale: boolean
  toggleScale: () => void
  ready: boolean
  setReady: () => void
  setLang: (l: Lang) => void
  select: (id: string | null) => void
  togglePause: () => void
  toggleReverse: () => void
  setSpeed: (i: number) => void
  toggleOrbits: () => void
  toggleLabels: () => void
  goHome: () => void
}

const initialLang = (localStorage.getItem('lang') as Lang) || (navigator.language.startsWith('tr') ? 'tr' : 'en')

export const useStore = create<State>((set) => ({
  lang: initialLang,
  mode: 'solar',
  setMode: (mode) => set((s) => (s.mode === mode ? {} : { mode, selected: null, selectedStar: null, selectedPlanet: null, selectedGalaxy: null, selectedCosmos: null })),
  selectedStar: null,
  selectStar: (selectedStar) => set((s) => (s.selectedStar === selectedStar ? {} : { selectedStar, selectedPlanet: null })),
  selectedGalaxy: null,
  selectGalaxy: (selectedGalaxy) => set({ selectedGalaxy }),
  selectedCosmos: null,
  selectCosmos: (selectedCosmos) => set({ selectedCosmos }),
  showConstellations: false,
  toggleConstellations: () => set((s) => ({ showConstellations: !s.showConstellations })),
  showExoplanets: false,
  toggleExoplanets: () => set((s) => ({ showExoplanets: !s.showExoplanets })),
  selectedPlanet: null,
  selectPlanet: (selectedPlanet) => set({ selectedPlanet }),
  selected: null,
  paused: false,
  reverse: false,
  speedIndex: 2,
  showOrbits: true,
  tour: null,
  tourStep: 0,
  tourPaused: false,
  startTour: (tour) => set({ tour, tourStep: 0, tourPaused: false }),
  stopTour: () => set({ tour: null, tourStep: 0, tourPaused: false }),
  setTourStep: (tourStep) => set({ tourStep }),
  toggleTourPause: () => set((s) => ({ tourPaused: !s.tourPaused })),
  showSpacecraft: true,
  toggleSpacecraft: () => set((s) => ({ showSpacecraft: !s.showSpacecraft })),
  showSmallBodies: true,
  toggleSmallBodies: () => set((s) => ({ showSmallBodies: !s.showSmallBodies })),
  showSatellites: true,
  toggleSatellites: () => set((s) => ({ showSatellites: !s.showSatellites })),
  showLabels: true,
  homeTick: 0,
  realScale: false,
  toggleScale: () => set((s) => ({ realScale: !s.realScale })),
  ready: false,
  setReady: () => set({ ready: true }),
  setLang: (lang) => {
    localStorage.setItem('lang', lang)
    document.documentElement.lang = lang
    set({ lang })
  },
  select: (selected) => set({ selected }),
  togglePause: () => set((s) => ({ paused: !s.paused })),
  toggleReverse: () => set((s) => ({ reverse: !s.reverse })),
  setSpeed: (speedIndex) => set({ speedIndex }),
  toggleOrbits: () => set((s) => ({ showOrbits: !s.showOrbits })),
  toggleLabels: () => set((s) => ({ showLabels: !s.showLabels })),
  goHome: () => set((s) => ({ selected: null, selectedStar: null, selectedPlanet: null, selectedGalaxy: null, selectedCosmos: null, homeTick: s.homeTick + 1 })),
}))

/** Simülasyonun saniyedeki gün cinsinden hızı (yön dahil, duraklatılmışsa 0) */
export function simDaysPerSecond() {
  const s = useStore.getState()
  if (s.paused) return 0
  return SPEEDS[s.speedIndex].days * (s.reverse ? -1 : 1)
}
