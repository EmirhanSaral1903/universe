// Uzay araçlarının yörüngelerini JPL Horizons'tan indirir → public/data/spacecraft.bin (biçim: spacecraft-pack.mjs)
//
// Her araç için Güneş merkezli (JWST için Dünya merkezli), ekliptik J2000 konum örnekleri.
// Örnekleme aralığı aracın hızına göre seçilir; uygulama örnekler arasında doğrusal ara değer bulur,
// son örnekten sonra son hızla doğrusal devam eder (kaçış yörüngeleri için yeterli).
//
// Kullanım: node scripts/fetch-spacecraft.mjs

import { packSpacecraft } from './spacecraft-pack.mjs'
import { writeFileSync } from 'node:fs'

const API = 'https://ssd.jpl.nasa.gov/api/horizons.api'

// id → Horizons kodu, merkez, örnekleme parçaları [başlangıç, bitiş, adım]
// after: son örnekten sonra ne olsun — 'linear' (son hızla düz devam; kaçış yörüngeleri), 'hide' (gizle)
// ya da bir gök cismi kimliği (araç o cismin yörüngesinde kalır: son göreli konumuyla onu izler)
const CRAFT = {
  voyager1: { code: -31, center: '500@10', after: 'linear', parts: [['1977-09-06', '1990-01-01', '5 d'], ['1990-01-01', '2100-01-01', '120 d']] },
  voyager2: { code: -32, center: '500@10', after: 'linear', parts: [['1977-08-21', '1990-01-01', '5 d'], ['1990-01-01', '2100-01-01', '120 d']] },
  pioneer10: { code: -23, center: '500@10', after: 'linear', parts: [['1972-03-04', '1976-01-01', '5 d'], ['1976-01-01', '2049-12-31', '120 d']] },
  pioneer11: { code: -24, center: '500@10', after: 'linear', parts: [['1973-04-07', '1981-01-01', '5 d'], ['1981-01-01', '2049-12-31', '120 d']] },
  newhorizons: { code: -98, center: '500@10', after: 'linear', parts: [['2006-01-20', '2016-01-01', '5 d'], ['2016-01-01', '2049-12-31', '60 d']] },
  parker: { code: -96, center: '500@10', after: 'hide', parts: [['2018-08-13', '2032-12-31', '1 d']] },
  europaclipper: { code: -159, center: '500@10', after: 'jupiter', parts: [['2024-10-15', '2034-09-01', '3 d']] },
  jwst: { code: -170, center: '500@399', after: 'hide', parts: [['2021-12-26', '2031-12-01', '2 d']] },
  juno: { code: -61, center: '500@10', after: 'jupiter', parts: [['2011-08-06', '2016-06-01', '4 d'], ['2016-06-01', '2028-09-01', '2 d']] },
  juice: { code: -28, center: '500@10', after: 'jupiter', parts: [['2023-04-15', '2031-07-20', '3 d']] },
  bepicolombo: { code: -121, center: '500@10', after: 'mercury', parts: [['2018-10-21', '2027-04-10', '2 d']] },
  psyche: { code: -255, center: '500@10', after: 'hide', parts: [['2023-10-14', '2029-02-27', '3 d']] },
  lucy: { code: -49, center: '500@10', after: 'hide', parts: [['2021-10-17', '2033-03-13', '3 d']] },
  hera: { code: -91, center: '500@10', after: 'didymos', parts: [['2024-10-08', '2027-01-12', '2 d']] },
  solarorbiter: { code: -144, center: '500@10', after: 'hide', parts: [['2020-02-11', '2030-11-20', '2 d']] },
  osirisapex: { code: -64, center: '500@10', after: 'hide', parts: [['2016-09-09', '2030-03-22', '3 d']] },
}

async function vectors(code, center, start, stop, step) {
  const params = {
    COMMAND: String(code), EPHEM_TYPE: 'VECTORS', CENTER: center, START_TIME: start, STOP_TIME: stop,
    STEP_SIZE: step, REF_PLANE: 'ECLIPTIC', REF_SYSTEM: 'ICRF', OUT_UNITS: center === '500@10' ? 'AU-D' : 'KM-S',
    VEC_TABLE: '1', CSV_FORMAT: 'YES', OBJ_DATA: 'NO', MAKE_EPHEM: 'YES',
  }
  const q = Object.entries(params).map(([k, v]) => `${k}=${encodeURIComponent(`'${v}'`)}`).join('&') + '&format=json'
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(`${API}?${q}`)
    if (res.ok) {
      const { result } = await res.json()
      const body = result.split('$$SOE')[1]?.split('$$EOE')[0]
      if (!body) throw new Error('Horizons yanıtı beklenmedik:\n' + result.slice(0, 600))
      return body.trim().split('\n').map((l) => l.split(',').map((s) => s.trim()))
    }
    await new Promise((r) => setTimeout(r, 2000))
  }
  throw new Error('Horizons isteği başarısız')
}

const out = {}
for (const [id, c] of Object.entries(CRAFT)) {
  const segments = []
  for (const [start, stop, step] of c.parts) {
    const rows = await vectors(c.code, c.center, start, stop, step)
    const jd0 = +rows[0][0]
    const dt = rows.length > 1 ? +rows[1][0] - jd0 : 1
    // AU: 5 basamak (~1.500 km); km: 1 km
    const d = c.center === '500@10' ? 5 : 0
    const pts = rows.flatMap((r) => [+(+r[2]).toFixed(d), +(+r[3]).toFixed(d), +(+r[4]).toFixed(d)])
    segments.push([+jd0.toFixed(4), +dt.toFixed(6), pts])
    console.log(`${id}: ${start} → ${stop}, ${rows.length} örnek`)
  }
  out[id] = { center: c.center === '500@10' ? 'sun' : 'earth', unit: c.center === '500@10' ? 'au' : 'km', after: c.after, segments }
}
const buf = packSpacecraft(out)
writeFileSync('public/data/spacecraft.bin', buf)
console.log(`public/data/spacecraft.bin yazıldı (${(buf.length / 1024).toFixed(0)} KB)`)
