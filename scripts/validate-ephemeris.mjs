// Uygulamanın hesapladığı gezegen ve uydu konumlarını JPL Horizons ile karşılaştırır.
// Çıktı: merkez cisimden bakıldığında açısal hata (derece) ve uzaklık hatası (%).
//
// Kullanım: node scripts/validate-ephemeris.mjs

import { createServer } from 'vite'

const DATES = ['2015-06-01', '2020-01-01', '2026-12-11', '2027-01-01', '2030-06-15', '2040-01-01']

const MOONS = {
  moon: [301, 399], phobos: [401, 499], deimos: [402, 499],
  io: [501, 599], europa: [502, 599], ganymede: [503, 599], callisto: [504, 599],
  mimas: [601, 699], enceladus: [602, 699], rhea: [605, 699], titan: [606, 699], iapetus: [608, 699],
  miranda: [705, 799], titania: [703, 799], oberon: [704, 799], triton: [801, 899],
}
const PLANETS = { mercury: 199, venus: 299, earth: 3, mars: 4, jupiter: 5, saturn: 6, uranus: 7, neptune: 8 }

async function horizonsVector(code, center, date) {
  const p = {
    COMMAND: String(code), CENTER: `500@${center}`, EPHEM_TYPE: 'VECTORS', VEC_TABLE: '1', REF_PLANE: 'ECLIPTIC',
    REF_SYSTEM: 'ICRF', OUT_UNITS: 'KM-S', CSV_FORMAT: 'YES', OBJ_DATA: 'NO', TIME_TYPE: 'UT',
    START_TIME: date, STOP_TIME: date + ' 00:01', STEP_SIZE: '1',
  }
  const q = Object.entries(p).map(([k, v]) => `${k}=${encodeURIComponent(`'${v}'`)}`).join('&') + '&format=json'
  const res = await fetch(`https://ssd.jpl.nasa.gov/api/horizons.api?${q}`)
  const { result } = await res.json()
  const row = result.split('$$SOE')[1].trim().split('\n')[0].split(',').map((s) => s.trim())
  return [+row[2], +row[3], +row[4]]
}

const angle = (a, b) => {
  const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  return (Math.acos(Math.min(1, d / (Math.hypot(...a) * Math.hypot(...b)))) * 180) / Math.PI
}

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const { moonPositionKm } = await server.ssrLoadModule('/src/lib/moonPosition.ts')
const { heliocentric, dateToJD, AU_KM } = await server.ssrLoadModule('/src/lib/orbit.ts')
const { BODY_MAP } = await server.ssrLoadModule('/src/data/bodies.ts')

// Sahne eksenleri (x, z_ekl, −y_ekl) → ekliptik
const toEcl = (v) => [v.x, -v.z, v.y]

const rows = []
async function check(kind, id, code, center, compute) {
  const errs = []
  for (const date of DATES) {
    const jd = dateToJD(new Date(date + 'T00:00:00Z'))
    const ref = await horizonsVector(code, center, date)
    const mine = compute(jd)
    errs.push({ ang: angle(ref, mine), dist: (Math.hypot(...mine) / Math.hypot(...ref) - 1) * 100 })
  }
  const line = `${kind.padEnd(7)} ${id.padEnd(10)} ` + errs.map((e) => `${e.ang.toFixed(2).padStart(6)}°`).join(' ') +
    `   maks. uzaklık hatası ${Math.max(...errs.map((e) => Math.abs(e.dist))).toFixed(2)}%`
  console.log(line)
  rows.push(line)
}

console.log(`${''.padEnd(18)} ${DATES.map((d) => d.padStart(7).slice(0, 7)).join(' ')}`)
for (const [id, code] of Object.entries(PLANETS)) {
  await check('gezegen', id, code, 10, (jd) => {
    const v = heliocentric(BODY_MAP[id].elements, jd)
    return toEcl(v).map((x) => x * AU_KM)
  })
}
for (const [id, [code, center]] of Object.entries(MOONS)) {
  await check('uydu', id, code, center, (jd) => toEcl(moonPositionKm(id, jd)))
}
await server.close()
