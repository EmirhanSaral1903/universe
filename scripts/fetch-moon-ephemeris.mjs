// Uydu efemeris verisini JPL Horizons'tan üretir → src/data/moonEphemeris.json
//
// Her uydu için:
//   1) 2000–2050 arasında yıllık epoklarda gezegen merkezli, ekliptik J2000 oskülatör yörünge elemanları
//      (uygulama en yakın epoğu kullanır; rezonans salınımları ve düzlem presesyonu böylece sınırlı kalır)
//   2) Epok etrafında 1 yıllık günlük konumlardan, yörünge düzlemindeki açının doğrusal uydurulmasıyla
//      ortalama hareket (deg/gün). Bu, oblateness ve rezonans etkilerini ortalamaya katar;
//      böylece uygulama, M(t) = M0 + n·(t − t0) ile yıllar boyunca doğru faz verir.
//
// Kullanım: node scripts/fetch-moon-ephemeris.mjs

import { writeFileSync } from 'node:fs'

const API = 'https://ssd.jpl.nasa.gov/api/horizons.api'
const EPOCH_START = '2000-01-01'
const EPOCH_STOP = '2050-01-02'
const FIT_START = '2026-07-01'
const FIT_STOP = '2027-07-02'

// id → [Horizons kodu, gezegen merkezi kodu, yaklaşık periyot (gün; açı açmak için)]
const MOONS = {
  phobos: [401, 499, 0.31891],
  deimos: [402, 499, 1.26244],
  io: [501, 599, 1.769138],
  europa: [502, 599, 3.551181],
  ganymede: [503, 599, 7.154553],
  callisto: [504, 599, 16.689018],
  mimas: [601, 699, 0.942422],
  enceladus: [602, 699, 1.370218],
  rhea: [605, 699, 4.518212],
  titan: [606, 699, 15.945421],
  iapetus: [608, 699, 79.3215],
  miranda: [705, 799, 1.413479],
  titania: [703, 799, 8.705869],
  oberon: [704, 799, 13.463237],
  triton: [801, 899, 5.876854],
}

async function horizons(params) {
  const q = Object.entries({
    OBJ_DATA: 'NO', MAKE_EPHEM: 'YES', REF_PLANE: 'ECLIPTIC', REF_SYSTEM: 'ICRF',
    OUT_UNITS: 'KM-S', CSV_FORMAT: 'YES', ...params,
  }).map(([k, v]) => `${k}=${encodeURIComponent(`'${v}'`)}`).join('&') + '&format=json'
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(`${API}?${q}`)
    if (res.ok) {
      const { result } = await res.json()
      const body = result.split('$$SOE')[1]?.split('$$EOE')[0]
      if (!body) throw new Error('Horizons yanıtı beklenmedik:\n' + result.slice(0, 800))
      return body.trim().split('\n').map((l) => l.split(',').map((s) => s.trim()))
    }
    await new Promise((r) => setTimeout(r, 2000))
  }
  throw new Error('Horizons isteği başarısız')
}

const sub = (a, b) => a.map((x, i) => x - b[i])
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const norm = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l) }
const wrap180 = (x) => ((((x + 180) % 360) + 360) % 360) - 180

const out = {
  source: 'JPL Horizons (https://ssd.jpl.nasa.gov/horizons/), ecliptic J2000, planet-centred',
  generated: new Date().toISOString().slice(0, 10),
  format: 'moons[id] = { n: ortalama hareket (deg/gün), epochs: [[t0 JD TDB, a km, e, i, node, peri, M0], ...] }',
  moons: {},
}

for (const [id, [code, center, period]] of Object.entries(MOONS)) {
  const common = { COMMAND: String(code), CENTER: `500@${center}` }

  // 1) Yıllık epoklardaki elemanlar: JDTDB, Cal, EC, QR, IN, OM, W, Tp, N, MA, TA, A, AD, PR
  const els = await horizons({ ...common, EPHEM_TYPE: 'ELEMENTS', START_TIME: EPOCH_START, STOP_TIME: EPOCH_STOP, STEP_SIZE: '365d' })
  const r6 = (x) => +(+x).toPrecision(9)
  const epochs = els.map((el) => [r6(el[0]), r6(el[11]), r6(el[2]), r6(el[4]), r6(el[5]), r6(el[6]), r6(el[9])])
  const t0 = 2461406.5 // uydurma için referans (2027-01-01)

  // 2) Günlük konum/hız vektörleri: JDTDB, Cal, X, Y, Z, VX, VY, VZ
  const rows = await horizons({ ...common, EPHEM_TYPE: 'VECTORS', VEC_TABLE: '2', START_TIME: FIT_START, STOP_TIME: FIT_STOP, STEP_SIZE: '1d' })
  const t = rows.map((r) => +r[0])
  const r = rows.map((r) => [+r[2], +r[3], +r[4]])
  const v = rows.map((r) => [+r[5], +r[6], +r[7]])
  // Ortalama yörünge kutbu ve düzlem tabanı
  const h = norm(r.map((ri, k) => norm(cross(ri, v[k]))).reduce((s, x) => s.map((y, j) => y + x[j]), [0, 0, 0]))
  const e1 = norm(sub(r[0], h.map((x) => x * dot(r[0], h))))
  const e2 = cross(h, e1)
  const ang = r.map((ri) => (Math.atan2(dot(ri, e2), dot(ri, e1)) * 180) / Math.PI)
  // Açıyı aç: günlük beklenen ilerleme etrafında sar
  const step = 360 / period
  const theta = [0]
  for (let k = 1; k < ang.length; k++) {
    const dt = t[k] - t[k - 1]
    theta.push(theta[k - 1] + step * dt + wrap180(ang[k] - ang[k - 1] - step * dt))
  }
  // En küçük kareler: theta = c + n·(t − t0)
  const N = t.length
  const xs = t.map((x) => x - t0)
  const mx = xs.reduce((s, x) => s + x, 0) / N
  const my = theta.reduce((s, y) => s + y, 0) / N
  let sxy = 0, sxx = 0
  for (let k = 0; k < N; k++) { sxy += (xs[k] - mx) * (theta[k] - my); sxx += (xs[k] - mx) ** 2 }
  const n = sxy / sxx
  const resid = Math.max(...theta.map((y, k) => Math.abs(y - (my + n * (xs[k] - mx)))))

  // epochs: [t0 (JD TDB), a (km), e, i, node, peri, M0] — açılar derece, ekliptik J2000
  out.moons[id] = { n: +n.toFixed(9), epochs }
  console.log(`${id.padEnd(10)} n=${n.toFixed(7)}°/d  P=${(360 / n).toFixed(6)} d  epok=${epochs.length}  maks.sapma=${resid.toFixed(2)}°`)
}

const file = new URL('../src/data/moonEphemeris.json', import.meta.url)
writeFileSync(file, JSON.stringify(out) + '\n')
console.log('Yazıldı:', file.pathname)
