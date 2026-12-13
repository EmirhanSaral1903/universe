// HYG v4.1 yıldız kataloğundan ve d3-celestial takımyıldız çizgilerinden
// uygulamanın kullandığı küçük JSON dosyalarını üretir.
//
//   node scripts/build-stars.mjs <hygdata_v41.csv> <constellations.lines.json>
//
// Kaynaklar:
//   HYG Database v4.1 — https://github.com/astronexus/HYG-Database (CC BY-SA 4.0)
//   d3-celestial constellations.lines.json — https://github.com/ofrohn/d3-celestial (BSD-3-Clause)
//
// Seçim: çıplak gözle görülebilen yıldızlar (V ≤ 6,5) + 25 parsek içindeki tüm yıldızlar.
import fs from 'node:fs'
import path from 'node:path'

const [hygPath, linesPath] = process.argv.slice(2)
if (!hygPath || !linesPath) {
  console.error('Kullanım: node scripts/build-stars.mjs <hyg.csv> <lines.json>')
  process.exit(1)
}

const MAG_LIMIT = 6.5
const NEAR_PC = 25
const OUT = path.resolve('public/data')
fs.mkdirSync(OUT, { recursive: true })

/** Tırnaklı alanları destekleyen basit CSV satır ayrıştırıcı */
function parseLine(line) {
  const out = []
  let cur = ''
  let q = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (q) {
      if (ch === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++ } else q = false
      } else cur += ch
    } else if (ch === '"') q = true
    else if (ch === ',') { out.push(cur); cur = '' }
    else cur += ch
  }
  out.push(cur)
  return out
}

const rows = fs.readFileSync(hygPath, 'utf8').split(/\r?\n/)
const head = parseLine(rows[0])
const col = Object.fromEntries(head.map((h, i) => [h, i]))
const r = (x, d) => (x === '' || x == null || Number.isNaN(+x) ? null : Math.round(+x * 10 ** d) / 10 ** d)

const stars = []
for (const line of rows.slice(1)) {
  if (!line) continue
  const f = parseLine(line)
  if (f[col.id] === '0') continue // Güneş
  const mag = +f[col.mag]
  let dist = +f[col.dist]
  const known = dist > 0 && dist < 100000
  if (!(mag <= MAG_LIMIT || (known && dist <= NEAR_PC))) continue
  if (!known) dist = 0
  const lum = f[col.lum] === '' ? null : +f[col.lum]
  stars.push([
    r(+f[col.ra] * 15, 4), // RA (derece)
    r(f[col.dec], 4), // Dec (derece)
    r(dist, 3), // uzaklık (parsek, 0 = bilinmiyor)
    r(mag, 2), // görünür parlaklık (V)
    r(f[col.absmag], 2), // mutlak parlaklık
    r(f[col.ci], 3), // B−V renk indeksi
    f[col.spect] || '', // tayf türü
    f[col.proper] || '', // özel ad
    f[col.bayer] || '', // Bayer harfi (ör. Alp, Alp-1)
    f[col.flam] || '', // Flamsteed numarası
    f[col.con] || '', // takımyıldız kısaltması
    f[col.hip] ? +f[col.hip] : 0, // Hipparcos no
    f[col.hd] ? +f[col.hd] : 0, // Henry Draper no
    f[col.gl] || '', // Gliese no
    lum == null || !Number.isFinite(lum) ? null : r(lum, lum < 1 ? 6 : 2), // ışınım gücü (Güneş = 1)
    r(f[col.pmra], 2) ?? 0, // öz hareket, sağ açıklık yönünde (μα·cosδ, mas/yıl)
    r(f[col.pmdec], 2) ?? 0, // öz hareket, dik açıklık yönünde (mas/yıl)
    r(f[col.rv], 1) ?? 0, // dikine hız (km/s, uzaklaşan +)
  ])
}
// Parlak yıldızlar önce: çizimde ve seçimde öncelik
stars.sort((a, b) => a[3] - b[3])

const fields = ['ra', 'dec', 'distPc', 'mag', 'absmag', 'ci', 'spect', 'proper', 'bayer', 'flam', 'con', 'hip', 'hd', 'gl', 'lum', 'pmra', 'pmdec', 'rv']
fs.writeFileSync(path.join(OUT, 'stars.json'), JSON.stringify({ source: 'HYG v4.1 (CC BY-SA 4.0)', fields, stars }))

const lines = JSON.parse(fs.readFileSync(linesPath, 'utf8'))
const out = lines.features.map((ft) => [
  ft.id,
  ft.geometry.coordinates.map((poly) => poly.map(([ra, dec]) => [r(((ra % 360) + 360) % 360, 3), r(dec, 3)])),
])
fs.writeFileSync(path.join(OUT, 'constellation-lines.json'), JSON.stringify({ source: 'd3-celestial (BSD-3-Clause)', lines: out }))

const named = stars.filter((s) => s[7]).length
console.log(`${stars.length} yıldız (${named} özel adlı), ${out.length} takımyıldız çizimi → ${OUT}`)
