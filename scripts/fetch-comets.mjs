// Güncel kuyruklu yıldızları JPL SBDB'den indirir → public/data/comets.json
//
// Kullanım: node scripts/fetch-comets.mjs
//
// Seçim: Güneş'e en yakın geçişi (günberi) bugünden 1 yıl önce ile 2,5 yıl sonra arasında olan,
// günberi uzaklığı 4 AU'dan küçük ve toplam mutlak parlaklığı (M1) 14'ten parlak kuyruklu yıldızlar.
// Uygulama parlaklığı m = M1 + 5 log10(Δ) + K1 log10(r) ile hesaplar ve yalnızca 12. kadirden parlaklaşanları listeler.
// Elemanlar oskülatördür; pertürbasyonlar yok sayılır (birkaç yıl içinde yeterince doğru).
import fs from 'node:fs'

const API = 'https://ssd-api.jpl.nasa.gov/sbdb_query.api'
const now = Date.now() / 86400000 + 2440587.5

const u = new URL(API)
u.searchParams.set('fields', 'full_name,pdes,e,q,i,om,w,tp,M1,K1')
u.searchParams.set('sb-kind', 'c')
u.searchParams.set('full-prec', 'true')
u.searchParams.set(
  'sb-cdata',
  JSON.stringify({ AND: [`tp|RG|${Math.round(now - 365)}|${Math.round(now + 913)}`, 'q|LT|4', 'M1|LT|14'] }),
)
const r = await fetch(u)
if (!r.ok) throw new Error(`${r.status} ${await r.text()}`)
const j = await r.json()

const comets = []
for (const [fullName, pdes, e, q, i, om, w, tp, M1, K1] of j.data) {
  if (M1 == null || K1 == null) continue
  // Parçalanmış çekirdeklerin ikincil parçalarını (…-B) atla
  if (/-[B-Z]\b/.test(pdes)) continue
  const name = fullName.trim()
  const m = name.match(/^(\d+P)\/(.+)$/) ?? name.match(/^([CPI]\/\d{4} [A-Z]+\d*) \((.+)\)$/)
  comets.push({
    id: pdes.replace(/[^\w]+/g, '').toLowerCase(),
    name,
    designation: m ? m[1] : pdes,
    discoverer: m ? m[2] : '',
    e: +e, q: +q, i: +i, om: +om, w: +w, tp: +tp,
    M1: +M1, K1: +K1,
  })
}
comets.sort((a, b) => a.tp - b.tp)
if (comets.length < 5) throw new Error(`Yalnızca ${comets.length} kuyruklu yıldız geldi; dosya güncellenmedi`)

// Geçmişin parlak kuyruklu yıldızları: gökyüzünde o günlere gidip görmek için.
// SBDB'nin M1/K1 değerleri çoğunlukla çekirdek ölçümlerinden gelir ve gözle görülen parlaklığı olduğundan sönük verir;
// bu yüzden ünlülerde K1 = 10 (n = 4) alınır ve M1, uygulamada gözlenen en yüksek parlaklığa (peakObs, yaklaşık) göre ayarlanır.
const FAMOUS = [
  ['1P', 2.5], // Halley, 1986
  ['C/1995 O1', -0.8], // Hale–Bopp, 1997
  ['C/1996 B2', 0], // Hyakutake, 1996
  ['C/2006 P1', -5.5], // McNaught, 2007 (gündüz bile görüldü)
  ['C/2020 F3', 1], // NEOWISE, 2020
  ['C/2023 A3', 0], // Tsuchinshan–ATLAS, 2024 (ileri saçılma parlamasını saymadan)
  ['C/2025 A6', 3], // Lemmon, 2025
]
const famous = []
for (const [sstr, peakObs] of FAMOUS) {
  const one = new URL('https://ssd-api.jpl.nasa.gov/sbdb.api')
  one.searchParams.set('sstr', sstr)
  one.searchParams.set('full-prec', 'true')
  one.searchParams.set('phys-par', 'true')
  const x = await (await fetch(one)).json()
  if (!x.orbit) throw new Error(`${sstr}: ${JSON.stringify(x).slice(0, 200)}`)
  const el = Object.fromEntries(x.orbit.elements.map((v) => [v.name, v.value == null ? null : +v.value]))
  const ph = Object.fromEntries((x.phys_par ?? []).map((v) => [v.name, parseFloat(v.value)]))
  const name = x.object.fullname.trim()
  const m = name.match(/^(\d+P)\/(.+)$/) ?? name.match(/^([CPI]\/\d{4} [A-Z]+\d*) \((.+)\)$/)
  famous.push({
    id: sstr.replace(/[^\w]+/g, '').toLowerCase(),
    name,
    designation: m ? m[1] : sstr,
    discoverer: m ? m[2] : '',
    e: el.e, q: el.q, i: el.i, om: el.om, w: el.w, tp: el.tp,
    M1: ph.M1 ?? 5, K1: 10, peakObs,
  })
  console.log(`  ${name}  M1=${ph.M1} K1=${ph.K1}`)
}

fs.writeFileSync(
  'public/data/comets.json',
  JSON.stringify({ generated: new Date().toISOString().slice(0, 10), source: 'JPL SBDB', comets, famous }, null, 1) + '\n',
)
console.log(`comets.json: ${comets.length} güncel, ${famous.length} ünlü kuyruklu yıldız`)
