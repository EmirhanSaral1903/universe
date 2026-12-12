// Küçük cisimleri JPL SBDB'den indirir:
//   public/data/asteroids.bin      → toplu asteroit/Kuiper kuşağı yörünge elemanları (ekran kartında çizilir)
//   src/data/smallBodyOrbits.json  → adı geçen cisimlerin (Ceres, Plüton, Halley…) yörünge elemanları
//
// Kullanım: node scripts/build-small-bodies.mjs
//
// Toplu seçim: H < 15 (yaklaşık > 4–5 km) asteroitler + a > 30 AU tüm cisimler + H < 18 Dünya'ya yakın asteroitler.
// Elemanlar oskülatör (o anki) elemanlardır; uygulama bunları iki cisim problemiyle ilerletir — gezegen
// pertürbasyonları yok sayılır, bu yüzden konumlar on yıllarca sonra yavaş yavaş kayar.
//
// asteroids.bin biçimi (küçük endian), n cisim, dizi dizi (SoA):
//   uint32 n | float64 referans JD
//   uint16 × n  ln(a) (0,3–3000 AU arası doğrusal)
//   uint16 × n  e (0–1)
//   uint16 × n  i (0–180°)
//   uint16 × n  çıkış düğümü boylamı (0–360°)
//   uint16 × n  periapsis argümanı (0–360°)
//   uint16 × n  referans JD'deki ortalama anomali (0–360°)
//   uint8  × n  sınıf: 0 Dünya'ya yakın, 1 ana kuşak, 2 Jüpiter Truva, 3 Kentaur, 4 Neptün ötesi
//   uint8  × n  mutlak parlaklık H × 10 (0–25,5)
import fs from 'node:fs'

const API = 'https://ssd-api.jpl.nasa.gov/sbdb_query.api'
const ONE = 'https://ssd-api.jpl.nasa.gov/sbdb.api'
const REF_JD = 2461000.5 // 2025-11-21
const K_DEG = 0.9856076686 // Gauss sabiti, derece/gün (a = 1 AU)
const LN_A0 = Math.log(0.3), LN_A1 = Math.log(3000)

const CLASS = { IEO: 0, ATE: 0, APO: 0, AMO: 0, MCA: 1, IMB: 1, MBA: 1, OMB: 1, AST: 1, TJN: 2, CEN: 3, PAA: 3, HYA: 3, TNO: 4 }

async function query(cdata) {
  const u = new URL(API)
  u.searchParams.set('fields', 'a,e,i,om,w,ma,epoch,H,class')
  u.searchParams.set('sb-kind', 'a')
  u.searchParams.set('full-prec', 'true')
  u.searchParams.set('sb-cdata', JSON.stringify(cdata))
  const r = await fetch(u)
  if (!r.ok) throw new Error(`${r.status} ${await r.text()}`)
  const j = await r.json()
  console.log(`  ${JSON.stringify(cdata)} → ${j.count}`)
  return j.data
}

async function bulk() {
  const rows = [
    ...(await query({ AND: ['H|LT|15', 'a|LT|30'] })),
    ...(await query({ AND: ['a|GE|30'] })),
    ...(await query({ AND: ['H|GE|15', 'H|LT|18', 'q|LT|1.3'] })),
  ]
  const out = []
  for (const [a, e, i, om, w, ma, epoch, H, cls] of rows) {
    const A = +a, E = +e
    if (!(A > 0.3 && A < 3000 && E >= 0 && E < 0.99)) continue
    const n = K_DEG / Math.pow(A, 1.5)
    const M = ((((+ma + n * (REF_JD - +epoch)) % 360) + 360) % 360)
    out.push({ A, E, i: +i, om: +om, w: +w, M, c: CLASS[cls] ?? 1, H: H == null || H === '' ? 18 : +H })
  }
  const n = out.length
  const buf = Buffer.alloc(4 + 8 + n * 12 + n * 2)
  let o = 0
  buf.writeUInt32LE(n, o); o += 4
  buf.writeDoubleLE(REF_JD, o); o += 8
  const u16 = (f) => { for (const x of out) { buf.writeUInt16LE(Math.max(0, Math.min(65535, Math.round(f(x) * 65535))), o); o += 2 } }
  u16((x) => (Math.log(x.A) - LN_A0) / (LN_A1 - LN_A0))
  u16((x) => x.E)
  u16((x) => x.i / 180)
  u16((x) => (((x.om % 360) + 360) % 360) / 360)
  u16((x) => (((x.w % 360) + 360) % 360) / 360)
  u16((x) => x.M / 360)
  for (const x of out) buf.writeUInt8(x.c, o++)
  for (const x of out) buf.writeUInt8(Math.max(0, Math.min(255, Math.round(x.H * 10))), o++)
  fs.writeFileSync('public/data/asteroids.bin', buf)
  const byClass = [0, 0, 0, 0, 0]
  for (const x of out) byClass[x.c]++
  console.log(`asteroids.bin: ${n} cisim, ${(buf.length / 1024).toFixed(0)} KB, sınıflar ${byClass.join(' / ')}`)
}

// Adı geçen cisimler: uygulamadaki kimlik → SBDB arama metni
const NAMED = {
  ceres: '1', pallas: '2', vesta: '4', hygiea: '10', psyche: '16', eros: '433', itokawa: '25143',
  ryugu: '162173', bennu: '101955', apophis: '99942', didymos: '65803', hektor: '624',
  pluto: '134340', haumea: '136108', makemake: '136472', eris: '136199', sedna: '90377', arrokoth: '486958',
  halley: '1P', encke: '2P', churyumov: '67P', halebopp: 'C/1995 O1', neowise: 'C/2020 F3',
  oumuamua: '1I', borisov: '2I', atlas3i: '3I',
}

async function named() {
  const res = {}
  for (const [id, s] of Object.entries(NAMED)) {
    const u = new URL(ONE)
    u.searchParams.set('sstr', s)
    u.searchParams.set('full-prec', 'true')
    u.searchParams.set('phys-par', 'true')
    const j = await (await fetch(u)).json()
    if (!j.orbit) throw new Error(`${id}: ${JSON.stringify(j).slice(0, 200)}`)
    const el = Object.fromEntries(j.orbit.elements.map((x) => [x.name, x.value == null ? null : +x.value]))
    const phys = Object.fromEntries((j.phys_par ?? []).map((x) => [x.name, parseFloat(x.value)]))
    res[id] = {
      e: el.e, q: el.q, i: el.i, om: el.om, w: el.w, tp: el.tp,
      ...(phys.diameter ? { diameter: phys.diameter } : {}),
    }
    console.log(`  ${id.padEnd(10)} ${j.object.fullname}  e=${el.e} q=${el.q}`)
  }
  fs.writeFileSync('src/data/smallBodyOrbits.json', JSON.stringify(res, null, 1) + '\n')
}

console.log('Toplu sorgu…')
await bulk()
console.log('Adı geçen cisimler…')
await named()
