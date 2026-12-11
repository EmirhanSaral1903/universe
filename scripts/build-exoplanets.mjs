// NASA Exoplanet Archive "Planetary Systems Composite Parameters" tablosundan
// uygulamanın kullandığı public/data/exoplanets.json dosyasını üretir.
// Önce build-stars.mjs çalıştırılmalıdır: konak yıldızlar stars.json'daki yıldızlarla eşleştirilir,
// katalogda olmayanlar yeni yıldız olarak eklenir.
//
//   node scripts/build-exoplanets.mjs <pscomppars.csv>
//
// CSV şu sorguyla indirilir (https://exoplanetarchive.ipac.caltech.edu/TAP/sync?format=csv&query=...):
//   select pl_name,hostname,hip_name,hd_name,gaia_dr3_id,ra,dec,sy_dist,sy_vmag,st_spectype,st_teff,st_rad,
//   st_mass,st_lum,sy_snum,sy_pnum,pl_letter,pl_orbsmax,pl_orbper,pl_orbeccen,pl_rade,pl_bmasse,pl_eqt,
//   pl_insol,disc_year,discoverymethod,disc_facility from pscomppars
//
// Kaynak: NASA Exoplanet Archive (NASA/Caltech-IPAC). Veri kamu malıdır; atıf istenir.
import fs from 'node:fs'
import path from 'node:path'

const [csvPath] = process.argv.slice(2)
if (!csvPath) {
  console.error('Kullanım: node scripts/build-exoplanets.mjs <pscomppars.csv>')
  process.exit(1)
}
const OUT = path.resolve('public/data')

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

const num = (x, d) => (x === '' || x == null || Number.isNaN(+x) ? null : Math.round(+x * 10 ** d) / 10 ** d)
/** Anlamlı basamağa yuvarlama (çok küçük ve çok büyük değerler için) */
const sig = (x, s = 4) => (x === '' || x == null || Number.isNaN(+x) || +x === 0 ? (x === '' ? null : +x || null) : +(+x).toPrecision(s))

const rows = fs.readFileSync(csvPath, 'utf8').split(/\r?\n/).filter(Boolean)
const head = parseLine(rows[0])
const col = Object.fromEntries(head.map((h, i) => [h, i]))
const recs = rows.slice(1).map((l) => {
  const f = parseLine(l)
  return Object.fromEntries(head.map((h) => [h, f[col[h]]]))
})

// --- Mevcut yıldız kataloğu (indeks 0 = Güneş, stars.json'daki sıra +1) ---
const starsJson = JSON.parse(fs.readFileSync(path.join(OUT, 'stars.json'), 'utf8'))
const F = Object.fromEntries(starsJson.fields.map((f, i) => [f, i]))
const base = starsJson.stars.length + 1
const byHip = new Map()
const byHd = new Map()
starsJson.stars.forEach((s, k) => {
  if (s[F.hip]) byHip.set(s[F.hip], k + 1)
  if (s[F.hd]) byHd.set(s[F.hd], k + 1)
})
const rad = Math.PI / 180
function sep(ra1, de1, ra2, de2) {
  const c = Math.sin(de1 * rad) * Math.sin(de2 * rad) + Math.cos(de1 * rad) * Math.cos(de2 * rad) * Math.cos((ra1 - ra2) * rad)
  return Math.acos(Math.min(1, c)) / rad
}
/** Konum, uzaklık ve parlaklık uyuşuyorsa katalogdaki yıldızı bul (HIP/HD numarası olmayanlar için) */
function matchByPosition(h) {
  let best = -1
  let bestSep = 2 / 60 // 2′: özdevinimi büyük yakın yıldızlar için pay
  starsJson.stars.forEach((s, k) => {
    if (Math.abs(s[F.dec] - h.dec) > 0.05) return
    const d = sep(s[F.ra], s[F.dec], h.ra, h.dec)
    if (d >= bestSep) return
    if (s[F.distPc] > 0 && h.dist && Math.abs(s[F.distPc] - h.dist) / h.dist > 0.2) return
    if (h.vmag != null && Math.abs(s[F.mag] - h.vmag) > 1.5) return
    best = k + 1
    bestSep = d
  })
  return best
}

// --- Konak yıldızlar ---
const hosts = new Map()
for (const r of recs) {
  if (hosts.has(r.hostname)) continue
  hosts.set(r.hostname, {
    name: r.hostname,
    hip: r.hip_name ? +r.hip_name.replace(/\D+/g, '') : 0,
    hd: r.hd_name ? +r.hd_name.replace(/^HD\s*/, '').replace(/\D.*$/, '') : 0,
    ra: +r.ra,
    dec: +r.dec,
    dist: num(r.sy_dist, 3),
    vmag: num(r.sy_vmag, 2),
    spect: r.st_spectype,
    teff: num(r.st_teff, 0),
    rad: sig(r.st_rad, 3),
    mass: sig(r.st_mass, 3),
    loglum: num(r.st_lum, 3),
    snum: +r.sy_snum || 1,
  })
}

const extra = []
let matched = 0
let skipped = 0
for (const h of hosts.values()) {
  let idx = (h.hip && byHip.get(h.hip)) || (h.hd && byHd.get(h.hd)) || -1
  if (idx < 0) idx = matchByPosition(h)
  if (idx > 0) {
    matched++
    h.star = idx
    continue
  }
  if (!h.dist) {
    // Uzaklığı bilinmeyen konaklar haritaya yerleştirilemez; gezegenleri yine aramada çıkar
    skipped++
    h.star = -1
    continue
  }
  // Mutlak parlaklık: V kadirinden; yoksa yarıçap ve sıcaklıktan kabaca
  let absmag = null
  if (h.vmag != null) absmag = h.vmag + 5 - 5 * Math.log10(h.dist)
  else if (h.loglum != null) absmag = 4.83 - 2.5 * h.loglum
  else if (h.rad && h.teff) absmag = 4.83 - 2.5 * Math.log10(h.rad ** 2 * (h.teff / 5772) ** 4)
  h.star = base + extra.length
  extra.push([
    num(h.ra, 4), num(h.dec, 4), h.dist, h.vmag ?? (absmag != null ? num(absmag + 5 * Math.log10(h.dist) - 5, 2) : 99),
    absmag != null ? num(absmag, 2) : null, null, h.spect, '', '', '', '', h.hip, h.hd, '',
    h.loglum != null ? sig(10 ** h.loglum, 4) : null,
  ])
}

// --- Gezegenler ---
/** Tekrarlanan metinler (yöntem, gözlemevi) dizinle saklanır */
const lookup = (list) => (m) => {
  let i = list.indexOf(m)
  if (i < 0) i = list.push(m) - 1
  return i
}
const METHODS = []
const FACILITIES = []
const methodId = lookup(METHODS)
const facilityId = lookup(FACILITIES)
const hostList = [...hosts.values()]
const hostIndex = new Map(hostList.map((h, i) => [h.name, i]))
const planets = recs
  .map((r) => [
    hostIndex.get(r.hostname), r.pl_name, sig(r.pl_orbsmax, 4), sig(r.pl_orbper, 5), num(r.pl_orbeccen, 3),
    sig(r.pl_rade, 3), sig(r.pl_bmasse, 3), num(r.pl_eqt, 0), sig(r.pl_insol, 3), +r.disc_year || null,
    methodId(r.discoverymethod), facilityId(r.disc_facility),
  ])
  // Her sistemde gezegenler yıldıza yakından uzağa
  .sort((a, b) => a[0] - b[0] || (a[2] ?? a[3] ?? 0) - (b[2] ?? b[3] ?? 0))

const out = {
  source: 'NASA Exoplanet Archive, Planetary Systems Composite Parameters (pscomppars)',
  date: new Date().toISOString().slice(0, 10),
  methods: METHODS,
  facilities: FACILITIES,
  hostFields: ['name', 'star', 'teff', 'radius', 'mass', 'snum'],
  hosts: hostList.map((h) => [h.name, h.star, h.teff, h.rad, h.mass, h.snum]),
  starFields: starsJson.fields,
  stars: extra,
  planetFields: ['host', 'name', 'a', 'period', 'ecc', 'radius', 'mass', 'teq', 'insol', 'year', 'method', 'facility'],
  planets,
}
fs.writeFileSync(path.join(OUT, 'exoplanets.json'), JSON.stringify(out))
console.log(
  `${planets.length} gezegen, ${hostList.length} konak: ${matched} katalogla eşleşti, ${extra.length} yeni yıldız, ` +
    `${skipped} uzaklığı bilinmiyor. ${(fs.statSync(path.join(OUT, 'exoplanets.json')).size / 1024).toFixed(0)} KB`,
)
