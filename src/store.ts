import { create } from 'zustand'
import type { L, Lang } from './data/bodies'
import { worldFrame, type SkyWorld } from './lib/sky'
import { WORLD_MAP } from './data/worlds'
import type { GameTarget } from './lib/skyGame'
import type { NeoTrack } from './lib/neo'
import type { Transfer } from './lib/hohmann'
import { dateToJD } from './lib/orbit'
import type { Object3D } from 'three'

export const SPEEDS = [
  { days: 1 / 86400, tr: 'Gerçek zaman', en: 'Real time' },
  { days: 1 / 1440, tr: '1 dk/sn', en: '1 min/s' },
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

export type Mode = 'solar' | 'stars' | 'galaxy' | 'cosmos' | 'sky'

/** Gökyüzü görünümünde bakış yönü ve görüş açısı (her karede değiştiği için React state'i dışında) */
export const skyLook = {
  az: 180,
  alt: 25,
  fov: 70,
  target: null as { az: number; alt: number } | null,
  /** Bakışın sürekli izlediği cisim (tutulma izlerken); sürükleyince bırakılır */
  follow: null as 'sun' | 'moon' | null,
  /** Bakış paylaşılan bağlantıdan geldi: gökyüzü açılırken varsayılan yöne dönülmesin */
  lockedFromUrl: false,
}

export interface Observer {
  /** Hazır konum kimliği ya da 'here' (tarayıcının verdiği konum) */
  place: string
  lat: number
  lon: number
}

/** Gökyüzü görünümünde gözlemcinin bulunduğu dünya ve yer */
export function skySite(s: Pick<State, 'skyWorld' | 'worldPlace' | 'observer'>): { world: SkyWorld; lat: number; lon: number; name?: L } {
  if (s.skyWorld === 'earth') return { world: 'earth', lat: s.observer.lat, lon: s.observer.lon }
  const w = WORLD_MAP[s.skyWorld]
  const p = w.places.find((x) => x.id === s.worldPlace[s.skyWorld]) ?? w.places[0]
  return { world: s.skyWorld, lat: p.lat, lon: p.lon, name: p.name }
}

/** Gökyüzü görünümündeki gözlemcinin ufuk çerçevesi (hangi dünyadaysa) */
export function siteFrame(jd: number) {
  const s = skySite(useStore.getState())
  return worldFrame(s.world, s.lat, s.lon, jd)
}

let scopeReturnFov = 70

export interface Observation {
  /** 'planet:jupiter', 'dso:m42', 'star:<hip>' */
  key: string
  name: L
  /** Gözlemin simülasyon tarihi (JD) */
  jd: number
  lat: number
  lon: number
  place: string
  /** Kaydedildiği an (ms); kimlik olarak da kullanılır */
  at: number
}

export interface SkyGameState {
  targets: GameTarget[]
  index: number
  score: number
  /** Her hedefin puanı (0: geçildi) */
  results: number[]
  /** Şu anki hedefin başladığı an (performance.now) */
  startedAt: number
  done: boolean
}

const savedWorld = (): SkyWorld => {
  const w = localStorage.getItem('skyWorld') as SkyWorld
  return w in WORLD_MAP ? w : 'earth'
}

const savedObserver = (): Observer => {
  try {
    const o = JSON.parse(localStorage.getItem('observer') ?? '')
    if (typeof o.lat === 'number' && typeof o.lon === 'number') return o
  } catch {
    /* kayıt yok */
  }
  return { place: 'istanbul', lat: 41.01, lon: 28.98 }
}

export interface SkyPassSel {
  norad: number
  label: string
  start: number
  end: number
}

interface State {
  lang: Lang
  /** Güneş Sistemi ya da yıldız komşuluğu görünümü */
  mode: Mode
  /** Gökyüzü görünümünde gözlemcinin yeri */
  observer: Observer
  setObserver: (o: Observer) => void
  /** Gökyüzüne bakılan dünya ve oradaki hazır yer (Dünya'da `observer` kullanılır) */
  skyWorld: SkyWorld
  worldPlace: Record<string, string>
  setSkyWorld: (w: SkyWorld, place?: string) => void
  /** Gökyüzü görünümünde seçili derin uzay nesnesi (Messier kimliği) */
  skySelected: string | null
  selectSky: (id: string | null) => void
  showDeepSky: boolean
  toggleDeepSky: () => void
  /** Gökyüzü görünümünde izi çizilecek uydu geçişi */
  skyPass: SkyPassSel | null
  /** Gökyüzünde canlandırılan meteor yağmuru */
  skyMeteor: string | null
  setSkyMeteor: (id: string | null) => void
  /** Gökyüzü görünümünde ışık kirliliği (Bortle sınıfı 1–9) */
  bortle: number
  setBortle: (n: number) => void
  /** Yıldızların öz hareketi için zaman kayması (yıl; yalnızca yıldızlar, gezegenler ve saat değişmez) */
  starYears: number
  setStarYears: (y: number) => void
  /** Gözlem günlüğü: kullanıcının gerçekten gördüğünü işaretlediği cisimler (cihazda saklanır) */
  observations: Observation[]
  logObservation: (o: Omit<Observation, 'at'>) => void
  removeObservation: (at: number) => void
  /** Teleskop görünümü: alet ve göz merceği (kapalıysa null) */
  scope: { inst: string; ep: string } | null
  setScope: (s: { inst: string; ep: string } | null) => void
  /** "Gökte bul" oyunu */
  skyGame: SkyGameState | null
  startSkyGame: (targets: GameTarget[]) => void
  /** Hedef bulundu ya da geçildi (puan 0) */
  advanceSkyGame: (points: number) => void
  endSkyGame: () => void
  /** Gökyüzünde geçici olarak işaretlenen tarihî "konuk yıldız" (ör. 1054 süpernovası) */
  skyGuest: { ra: number; dec: number; mag: number; name: L } | null
  /** Tur adımının gözlem yeri adı (konum kaydedilmeden değiştirilir) */
  tourPlace: L | null
  /** Gökyüzünde işaretlenen kuyruklu yıldız (comets.json kimliği) */
  skyComet: string | null
  setSkyComet: (id: string | null) => void
  /** Gökyüzünde izi çizilen yakın geçiş asteroidi (Horizons efemerisi) */
  skyNeo: NeoTrack | null
  setSkyNeo: (t: NeoTrack | null) => void
  /** Hohmann transferi oyuncağı: panel açık mı ve gösterilen transfer */
  hohmannOpen: boolean
  setHohmannOpen: (on: boolean) => void
  hohmann: Transfer | null
  setHohmann: (t: Transfer | null) => void
  /** Işık hızında yolculuk: başlangıç noktası (null = kapalı) */
  lightTrip: 'sun' | 'earth' | null
  setLightTrip: (o: 'sun' | 'earth' | null) => void
  setSkyPass: (p: SkyPassSel | null) => void
  /** Gökyüzünde bakışı telefonun yön sensörü yönetir */
  skyAR: boolean
  setSkyAR: (on: boolean) => void
  /** "Göğe tut" modunda arka kameranın canlı görüntüsü gökyüzünün arkasında */
  skyCam: boolean
  setSkyCam: (on: boolean) => void
  /** Düşük güç modu: tek piksel yoğunluğu, ışıma (bloom) ve kenar yumuşatma kapalı */
  lowPower: boolean
  /** Kare hızı düştüğü için kendiliğinden açıldı mı */
  lowPowerAuto: boolean
  setLowPower: (on: boolean, auto?: boolean) => void
  compareOpen: boolean
  toggleCompare: () => void
  /** Boyut karşılaştırmasındaki iki cisim */
  comparePair: [string, string]
  setCompare: (a: string, b: string) => void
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
  setMode: (mode) =>
    set((s) =>
      s.mode === mode
        ? {}
        : {
            mode, skyAR: false, skyCam: false, skyGame: null, scope: null, lightTrip: null, selected: null, selectedStar: null, selectedPlanet: null, selectedGalaxy: null, selectedCosmos: null, skySelected: null,
            // Gökyüzünde günlük hız göğü saniyede bir tur döndürür: gerçek zamana geç
            ...(mode === 'sky' && s.speedIndex > 2 ? { speedIndex: 0 } : {}),
          },
    ),
  skySelected: null,
  selectSky: (skySelected) => set({ skySelected }),
  showDeepSky: true,
  toggleDeepSky: () => set((s) => ({ showDeepSky: !s.showDeepSky })),
  skyPass: null,
  skyMeteor: null,
  setSkyMeteor: (skyMeteor) => set({ skyMeteor }),
  skyComet: null,
  bortle: Number(localStorage.getItem('bortle')) || 3,
  setBortle: (bortle) => {
    localStorage.setItem('bortle', String(bortle))
    set({ bortle })
  },
  setSkyComet: (skyComet) => set({ skyComet }),
  skyNeo: null,
  setSkyNeo: (skyNeo) => set({ skyNeo }),
  hohmannOpen: false,
  setHohmannOpen: (hohmannOpen) => set(hohmannOpen ? { hohmannOpen } : { hohmannOpen, hohmann: null }),
  hohmann: null,
  setHohmann: (hohmann) => set({ hohmann }),
  lightTrip: null,
  setLightTrip: (lightTrip) => set(lightTrip ? { lightTrip, selected: null } : { lightTrip, homeTick: useStore.getState().homeTick + 1 }),
  observations: (() => {
    try {
      const a = JSON.parse(localStorage.getItem('observations') ?? '[]')
      return Array.isArray(a) ? a : []
    } catch {
      return []
    }
  })(),
  logObservation: (o) =>
    set((s) => {
      const observations = [...s.observations, { ...o, at: Date.now() }]
      localStorage.setItem('observations', JSON.stringify(observations))
      return { observations }
    }),
  removeObservation: (at) =>
    set((s) => {
      const observations = s.observations.filter((x) => x.at !== at)
      localStorage.setItem('observations', JSON.stringify(observations))
      return { observations }
    }),
  scope: null,
  setScope: (scope) =>
    set((s) => {
      // Açılırken eski görüş açısı saklanır, kapanınca geri gelir
      if (scope && !s.scope) scopeReturnFov = skyLook.fov
      if (!scope && s.scope) skyLook.fov = scopeReturnFov
      if (scope) localStorage.setItem('scope', JSON.stringify(scope))
      return { scope }
    }),
  skyGame: null,
  startSkyGame: (targets) =>
    set({ skyGame: { targets, index: 0, score: 0, results: [], startedAt: performance.now(), done: targets.length === 0 }, starYears: 0 }),
  advanceSkyGame: (points) =>
    set((s) => {
      const g = s.skyGame
      if (!g || g.done) return {}
      const results = [...g.results, points]
      const index = g.index + 1
      const done = index >= g.targets.length
      const score = g.score + points
      if (done && score > Number(localStorage.getItem('skyGameBest') ?? 0)) localStorage.setItem('skyGameBest', String(score))
      return { skyGame: { ...g, index, score, results, startedAt: performance.now(), done } }
    }),
  endSkyGame: () => set({ skyGame: null }),
  skyGuest: null,
  tourPlace: null,
  starYears: 0,
  setStarYears: (starYears) => set({ starYears }),
  setSkyPass: (skyPass) => set({ skyPass }),
  skyAR: false,
  setSkyAR: (skyAR) => set(skyAR ? { skyAR } : { skyAR, skyCam: false }),
  skyCam: false,
  setSkyCam: (skyCam) => set({ skyCam }),
  lowPower: localStorage.getItem('lowPower') === '1',
  lowPowerAuto: false,
  setLowPower: (lowPower, auto = false) => {
    // Kullanıcının seçimi saklanır; otomatik geçiş saklanmaz (bir sonraki açılışta yeniden ölçülür)
    if (!auto) localStorage.setItem('lowPower', lowPower ? '1' : '0')
    set({ lowPower, lowPowerAuto: auto && lowPower })
  },
  compareOpen: false,
  toggleCompare: () => set((s) => ({ compareOpen: !s.compareOpen })),
  comparePair: ['earth', 'sun'],
  setCompare: (a, b) => set({ comparePair: [a, b] }),
  observer: savedObserver(),
  setObserver: (observer) => {
    localStorage.setItem('observer', JSON.stringify(observer))
    // Güney yarımkürede varsayılan bakış kuzeye
    skyLook.target = { az: observer.lat < 0 ? 0 : 180, alt: 25 }
    set({ observer })
  },
  skyWorld: savedWorld(),
  worldPlace: (() => {
    try {
      return JSON.parse(localStorage.getItem('worldPlace') ?? '{}')
    } catch {
      return {}
    }
  })(),
  setSkyWorld: (skyWorld, place) =>
    set((s) => {
      const worldPlace = place ? { ...s.worldPlace, [skyWorld]: place } : s.worldPlace
      localStorage.setItem('skyWorld', skyWorld)
      localStorage.setItem('worldPlace', JSON.stringify(worldPlace))
      const lat = skySite({ ...s, skyWorld, worldPlace }).lat
      skyLook.target = { az: lat < 0 ? 0 : 180, alt: 25 }
      // Başka dünyada Dünya'ya özgü seçimler (uydu geçişi, meteor, kuyruklu yıldız) kapanır
      return { skyWorld, worldPlace, ...(skyWorld !== 'earth' ? { skyPass: null, skyMeteor: null, skyComet: null, skyNeo: null } : {}) }
    }),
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
  speedIndex: 3,
  showOrbits: true,
  tour: null,
  tourStep: 0,
  tourPaused: false,
  startTour: (tour) => set({ tour, tourStep: 0, tourPaused: false }),
  stopTour: () =>
    set((s) => ({
      tour: null, tourStep: 0, tourPaused: false, compareOpen: s.tour ? false : s.compareOpen, skyGuest: null,
      // Turun geçici olarak değiştirdiği gözlem yeri ve dünya kayıtlı hâline döner
      ...(s.tourPlace ? { tourPlace: null, observer: savedObserver(), skyComet: null } : {}),
      skyWorld: savedWorld(),
    })),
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
