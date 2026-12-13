// Aktif uyduların yörünge elemanlarını CelesTrak'tan indirir → public/data/satellites.csv
//
// Uygulama Dünya'ya yaklaşıldığında güncel listeyi doğrudan CelesTrak'tan almayı dener;
// bu dosya yalnızca CelesTrak'a ulaşılamazsa kullanılan yedektir.
//
// Kullanım: node scripts/fetch-satellites.mjs [indirilmiş.csv]
// (CelesTrak aynı veriyi 2 saat içinde ikinci kez vermez; o durumda önceden indirilmiş dosya verilebilir)
import fs from 'node:fs'

const URL_ACTIVE = 'https://celestrak.org/NORAD/elements/gp.php?GROUP=active&FORMAT=csv'
const KEEP = [
  'OBJECT_NAME', 'EPOCH', 'MEAN_MOTION', 'ECCENTRICITY', 'INCLINATION', 'RA_OF_ASC_NODE',
  'ARG_OF_PERICENTER', 'MEAN_ANOMALY', 'NORAD_CAT_ID', 'MEAN_MOTION_DOT',
]

const [file] = process.argv.slice(2)
const text = file ? fs.readFileSync(file, 'utf8') : await (await fetch(URL_ACTIVE)).text()
const [head, ...rows] = text.trim().split(/\r?\n/)
const cols = head.split(',')
const idx = KEEP.map((k) => cols.indexOf(k))
if (idx.includes(-1)) throw new Error('Beklenmeyen sütunlar: ' + head)
// Ad sütununda virgül yok (CelesTrak CSV); yine de tırnaklı alanları atla
const out = [KEEP.join(',')]
for (const r of rows) {
  if (r.includes('"')) continue
  const f = r.split(',')
  out.push(idx.map((i) => f[i]).join(','))
}
// CelesTrak sınırına takılınca kısa bir uyarı metni döner: eksik listeyle eski dosyanın üzerine yazma
if (out.length < 5000) throw new Error(`Yalnızca ${out.length - 1} uydu geldi; dosya güncellenmedi`)
fs.writeFileSync('public/data/satellites.csv', out.join('\n') + '\n')
console.log(`satellites.csv: ${out.length - 1} uydu, ${(fs.statSync('public/data/satellites.csv').size / 1024).toFixed(0)} KB`)
