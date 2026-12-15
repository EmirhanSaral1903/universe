import type { L } from '../data/bodies'

// Mars gezginleri: NASA'nın ham görüntü akışlarından son fotoğraflar ve JPL MMGIS harita
// katmanından güncel konum (ikisi de CORS'a açık, anahtar gerektirmez).

export type RoverId = 'perseverance' | 'curiosity'

export interface RoverStatus {
  sol: number
  lat: number
  lon: number
  /** İnişten bu yana alınan toplam yol (km) */
  km: number | null
}

export interface RoverPhoto {
  id: string
  sol: number
  /** Kamera adı (ham akıştaki kısaltma) */
  camera: string
  /** UTC çekim zamanı */
  taken: string
  thumb: string
  large: string
}

export const ROVERS: Record<RoverId, { name: string; landed: string; place: L; waypoints: string; mission: L }> = {
  perseverance: {
    name: 'Perseverance',
    landed: '2021-02-18',
    place: { tr: 'Jezero krateri', en: 'Jezero crater' },
    waypoints: 'https://mars.nasa.gov/mmgis-maps/M20/Layers/json/M20_waypoints_current.json',
    mission: { tr: 'Eski bir göl yatağında yaşam izi arıyor, Dünya’ya getirilecek örnekleri tüplere dolduruyor.', en: 'Searching an ancient lake bed for signs of life and sealing samples for return to Earth.' },
  },
  curiosity: {
    name: 'Curiosity',
    landed: '2012-08-06',
    place: { tr: 'Gale krateri · Sharp Dağı', en: 'Gale crater · Mount Sharp' },
    waypoints: 'https://mars.nasa.gov/mmgis-maps/MSL/Layers/json/MSL_waypoints_current.json',
    mission: { tr: 'Sharp Dağı’nın katmanlarına tırmanarak Mars’ın ıslak geçmişinin nasıl kuruduğunu okuyor.', en: 'Climbing the layers of Mount Sharp to read how Mars dried out.' },
  },
}

const statusCache = new Map<RoverId, Promise<RoverStatus>>()

export function loadRoverStatus(id: RoverId): Promise<RoverStatus> {
  const hit = statusCache.get(id)
  if (hit) return hit
  const p = fetch(ROVERS[id].waypoints)
    .then((r) => {
      if (!r.ok) throw new Error(String(r.status))
      return r.json()
    })
    .then((j: { features: { properties: Record<string, unknown> }[] }) => {
      const f = j.features[j.features.length - 1].properties
      const km = Number(f.dist_km ?? (f.dist_total_m != null ? Number(f.dist_total_m) / 1000 : NaN))
      return { sol: Number(f.sol), lat: Number(f.lat), lon: Number(f.lon), km: isFinite(km) ? km : null }
    })
  statusCache.set(id, p)
  p.catch(() => statusCache.delete(id))
  return p
}

/** Farklı kameralardan sırayla seç (her kameradan en yeni, sonra ikinci en yeni…) */
function diverse(list: RoverPhoto[], n: number) {
  const groups = new Map<string, RoverPhoto[]>()
  for (const p of list) {
    const cam = p.camera.replace(/_(LEFT|RIGHT)(_[A-Z])?$/, '').replace(/^(NAV|FHAZ|RHAZ|MAST)_.*/, '$1')
    if (!groups.has(cam)) groups.set(cam, [])
    groups.get(cam)!.push(p)
  }
  const out: RoverPhoto[] = []
  for (let k = 0; out.length < n; k++) {
    let any = false
    for (const g of groups.values()) {
      if (g[k] && out.length < n) (out.push(g[k]), (any = true))
    }
    if (!any) break
  }
  return out
}

const photoCache = new Map<RoverId, Promise<RoverPhoto[]>>()

export function loadRoverPhotos(id: RoverId, n = 9): Promise<RoverPhoto[]> {
  const hit = photoCache.get(id)
  if (hit) return hit
  const p =
    id === 'perseverance'
      ? fetch('https://mars.nasa.gov/rss/api/?feed=raw_images&category=mars2020&feedtype=json&num=50&page=0&order=sol+desc&extended=sample_type::full,')
          .then((r) => r.json())
          .then((j: { images: { imageid: string; sol: number; camera: { instrument: string }; date_taken_utc: string; image_files: { small: string; large: string } }[] }) =>
            diverse(
              j.images.map((x) => ({ id: x.imageid, sol: x.sol, camera: x.camera.instrument, taken: x.date_taken_utc, thumb: x.image_files.small, large: x.image_files.large })),
              n,
            ),
          )
      : fetch('https://mars.nasa.gov/api/v1/raw_image_items/?order=sol%20desc&per_page=100&page=0&condition_1=msl:mission')
          .then((r) => r.json())
          .then((j: { items: { imageid: string; sol: number; instrument: string; date_taken: string; url: string; is_thumbnail: boolean; extended?: { sample_type?: string } }[] }) =>
            diverse(
              j.items
                .filter((x) => !x.is_thumbnail && x.extended?.sample_type !== 'thumbnail')
                .map((x) => ({ id: x.imageid, sol: x.sol, camera: x.instrument, taken: x.date_taken, thumb: x.url, large: x.url })),
              n,
            ),
          )
  photoCache.set(id, p)
  p.catch(() => photoCache.delete(id))
  return p
}

const CAMERA: Record<string, L> = {
  NAVCAM: { tr: 'Gezinme kamerası', en: 'Navigation camera' },
  NAV_: { tr: 'Gezinme kamerası', en: 'Navigation camera' },
  FRONT_HAZCAM: { tr: 'Ön engel kamerası', en: 'Front hazard camera' },
  REAR_HAZCAM: { tr: 'Arka engel kamerası', en: 'Rear hazard camera' },
  FHAZ: { tr: 'Ön engel kamerası', en: 'Front hazard camera' },
  RHAZ: { tr: 'Arka engel kamerası', en: 'Rear hazard camera' },
  MAST: { tr: 'Direk kamerası (Mastcam)', en: 'Mast camera (Mastcam)' },
  MCZ: { tr: 'Mastcam-Z', en: 'Mastcam-Z' },
  SHERLOC_WATSON: { tr: 'WATSON yakın çekim', en: 'WATSON close-up' },
  MAHLI: { tr: 'MAHLI yakın çekim', en: 'MAHLI close-up' },
  SUPERCAM: { tr: 'SuperCam', en: 'SuperCam' },
  CHEMCAM: { tr: 'ChemCam', en: 'ChemCam' },
  SKYCAM: { tr: 'Gök kamerası', en: 'Sky camera' },
  CACHECAM: { tr: 'Örnek kamerası', en: 'Sample camera' },
  MARDI: { tr: 'İniş kamerası', en: 'Descent camera' },
}

export function cameraName(raw: string, lang: 'tr' | 'en') {
  const k = Object.keys(CAMERA).find((c) => raw.toUpperCase().startsWith(c) || raw.toUpperCase().includes(c))
  return k ? CAMERA[k][lang] : raw.replace(/_/g, ' ').toLowerCase()
}
