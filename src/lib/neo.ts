import { Vector3 } from 'three'
import { AU_KM, jdToDate, poleToScene } from './orbit'

// Dünya'ya yakın geçiş yapacak asteroitler: JPL Close Approach Data (liste) ve Horizons
// (yer merkezli efemeris). İkisi de /api/jpl aktarıcısından geçer; gözlem yeri gönderilmez,
// paralaks düzeltmesi burada yapılır.

export const LD_KM = 384_400

export interface Approach {
  des: string
  name: string
  /** En yakın an (JD, TDB ≈ UT) */
  jd: number
  /** Yer merkezine uzaklık (km), belirsizlik aralığıyla */
  km: number
  kmMin: number
  kmMax: number
  /** Göreli hız (km/s) */
  v: number
  /** Mutlak kadir */
  h: number
  /** Ölçülmüş çap (km) varsa */
  diameter: number | null
}

/** Mutlak kadirden çap aralığı (m): yansıtma oranı 0,25 (parlak) ile 0,05 (koyu) arası */
export function sizeRange(h: number): [number, number] {
  const d = (p: number) => (1329 / Math.sqrt(p)) * Math.pow(10, -h / 5) * 1000
  return [d(0.25), d(0.05)]
}

let cache: Promise<Approach[]> | null = null

/** Önümüzdeki 60 günde 0,05 AB (~19 Ay uzaklığı) içinden geçecekler */
export function loadApproaches(): Promise<Approach[]> {
  if (cache) return cache
  const q = new URLSearchParams({ api: 'cad', 'date-min': 'now', 'date-max': '+60', 'dist-max': '0.05', diameter: 'true', fullname: 'true', sort: 'date' })
  cache = fetch(`/api/jpl?${q}`)
    .then((r) => {
      if (!r.ok) throw new Error(String(r.status))
      return r.json()
    })
    .then((j: { fields: string[]; data: (string | null)[][] | undefined }) => {
      const ix = (k: string) => j.fields.indexOf(k)
      const num = (row: (string | null)[], k: string) => Number(row[ix(k)])
      return (j.data ?? []).map((row) => ({
        des: String(row[ix('des')]),
        name: String(row[ix('fullname')] ?? row[ix('des')]).trim().replace(/^\((.*)\)$/, '$1'),
        jd: num(row, 'jd'),
        km: num(row, 'dist') * AU_KM,
        kmMin: num(row, 'dist_min') * AU_KM,
        kmMax: num(row, 'dist_max') * AU_KM,
        v: num(row, 'v_rel'),
        h: num(row, 'h'),
        diameter: row[ix('diameter')] != null ? Number(row[ix('diameter')]) : null,
      }))
    })
  cache.catch(() => (cache = null))
  return cache
}

export interface TrackPoint {
  jd: number
  /** Yer merkezli gerçek yön (J2000, sahne eksenleri) ve uzaklık (km) */
  dir: Vector3
  km: number
  mag: number | null
}

export interface NeoTrack {
  des: string
  name: string
  closest: number
  points: TrackPoint[]
}

const pad = (n: number) => String(n).padStart(2, '0')
const hzTime = (jd: number) => {
  const d = jdToDate(jd)
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`
}

const tracks = new Map<string, Promise<NeoTrack>>()

/** En yakın anın ±2 günü, 20 dakikada bir yer merkezli konum */
export function loadTrack(a: Approach): Promise<NeoTrack> {
  const key = a.des
  const hit = tracks.get(key)
  if (hit) return hit
  const q = new URLSearchParams({
    api: 'horizons',
    format: 'json',
    COMMAND: `'DES=${a.des};'`,
    EPHEM_TYPE: 'OBSERVER',
    CENTER: "'500@399'",
    START_TIME: `'${hzTime(a.jd - 2)}'`,
    STOP_TIME: `'${hzTime(a.jd + 2)}'`,
    STEP_SIZE: "'20 m'",
    QUANTITIES: "'1,9,20'",
    ANG_FORMAT: 'DEG',
    CSV_FORMAT: 'YES',
    OBJ_DATA: 'NO',
    CAL_FORMAT: 'JD',
  })
  const p = fetch(`/api/jpl?${q}`)
    .then((r) => {
      if (!r.ok) throw new Error(String(r.status))
      return r.json()
    })
    .then((j: { result?: string }) => {
      const text = j.result ?? ''
      const s = text.indexOf('$$SOE'), e = text.indexOf('$$EOE')
      if (s < 0 || e < 0) throw new Error('no ephemeris')
      const points: TrackPoint[] = []
      for (const line of text.slice(s + 5, e).trim().split('\n')) {
        const c = line.split(',').map((x) => x.trim())
        // JD, güneş/ay işaretleri (2 sütun), RA, Dec, kadir, yüzey parlaklığı, delta (AB), deldot
        const jd = Number(c[0]), ra = Number(c[3]), dec = Number(c[4]), mag = Number(c[5]), au = Number(c[7])
        if (!isFinite(jd) || !isFinite(ra) || !isFinite(au)) continue
        points.push({ jd, dir: poleToScene(ra, dec), km: au * AU_KM, mag: isFinite(mag) ? mag : null })
      }
      if (points.length < 2) throw new Error('no ephemeris')
      return { des: a.des, name: a.name, closest: a.jd, points }
    })
  tracks.set(key, p)
  p.catch(() => tracks.delete(key))
  return p
}

const EARTH_R = 6371
const tmp = new Vector3()

/** Gözlemcinin bulunduğu yerden görünen yön (paralaks dahil). `up`: yerel başucu (sahne eksenleri) */
export function topocentric(p: TrackPoint, up: Vector3, out = new Vector3()) {
  return out.copy(p.dir).multiplyScalar(p.km).sub(tmp.copy(up).multiplyScalar(EARTH_R)).normalize()
}

/** İzde verilen andaki nokta (doğrusal ara değer); iz dışındaysa null */
export function trackAt(t: NeoTrack, jd: number, out: TrackPoint = { jd: 0, dir: new Vector3(), km: 0, mag: null }): TrackPoint | null {
  const pts = t.points
  if (jd < pts[0].jd || jd > pts[pts.length - 1].jd) return null
  const step = pts[1].jd - pts[0].jd
  const k = Math.min(pts.length - 2, Math.floor((jd - pts[0].jd) / step))
  const a = pts[k], b = pts[k + 1]
  const u = (jd - a.jd) / (b.jd - a.jd)
  out.jd = jd
  out.dir.copy(a.dir).lerp(b.dir, u).normalize()
  out.km = a.km + (b.km - a.km) * u
  out.mag = a.mag != null && b.mag != null ? a.mag + (b.mag - a.mag) * u : a.mag
  return out
}
