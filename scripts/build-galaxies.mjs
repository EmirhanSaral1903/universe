// 2MASS Redshift Survey (Huchra ve ark. 2012, ApJS 199, 26) kataloğundan kozmos görünümünün
// galaksi dosyası public/data/galaxies.bin'i üretir.
//
//   node scripts/build-galaxies.mjs <2mrs.tsv>
//
// TSV, VizieR'den şu sorguyla indirilir:
//   https://vizier.cfa.harvard.edu/viz-bin/asu-tsv?-source=J/ApJS/199/26/table3
//     &-out=RAJ2000,DEJ2000,Ktmag,type,cz,CAT&-out.max=unlimited
//
// Uzaklık: Hubble yasasıyla, d = v / H0 (H0 = 70 km/s/Mpc), hız Yerel Grup'a göre düzeltilir.
// Çok yakın galaksilerde kendi hareketleri kırmızıya kaymayı bastırdığı için ölçülmüş uzaklıklar kullanılır;
// Başak Kümesi üyeleri ("Tanrı'nın parmakları" etkisi) kümenin uzaklığına toplanır.
//
// Dosya biçimi (küçük endian):
//   uint32 n | int16 x,y,z × n (birim 0,1 milyon ışık yılı, sahne eksenleri) | uint8 parlaklık × n | uint8 tür × n
//   parlaklık = (M_K + 28) × 10, tür = Hubble T-türü + 8
import fs from 'node:fs'
import path from 'node:path'

const [tsvPath] = process.argv.slice(2)
if (!tsvPath) {
  console.error('Kullanım: node scripts/build-galaxies.mjs <2mrs.tsv>')
  process.exit(1)
}

const DEG = Math.PI / 180
const H0 = 70
const MLY_PER_MPC = 3.26156
const UNIT = 0.1 // milyon ışık yılı (100.000 ışık yılı çözünürlük; en uzak galaksiler ~3,2 milyar ışık yılına sığar)
const OBL = 23.4392911 * DEG

/** RA/Dec → sahne eksenleri (src/lib/orbit.ts poleToScene ile aynı) */
function toScene(ra, dec) {
  const xe = Math.cos(dec * DEG) * Math.cos(ra * DEG)
  const ye = Math.cos(dec * DEG) * Math.sin(ra * DEG)
  const ze = Math.sin(dec * DEG)
  const c = Math.cos(OBL), s = Math.sin(OBL)
  const y = c * ye + s * ze
  const z = -s * ye + c * ze
  return [xe, z, -y]
}

/** Güneş merkezli hızı Yerel Grup merkezli hıza çevirir (Yahil ve ark. 1977) */
function vLG(cz, ra, dec) {
  const [x, y, z] = [Math.cos(dec * DEG) * Math.cos(ra * DEG), Math.cos(dec * DEG) * Math.sin(ra * DEG), Math.sin(dec * DEG)]
  // Galaktik (l, b) yaklaşık: J2000 → galaktik dönüşüm matrisi
  const gx = -0.0548755604 * x - 0.8734370902 * y - 0.4838350155 * z
  const gy = 0.4941094279 * x - 0.4448296300 * y + 0.7469822445 * z
  const gz = -0.8676661490 * x - 0.1980763734 * y + 0.4559837762 * z
  const l = Math.atan2(gy, gx)
  const b = Math.asin(gz)
  return cz + 300 * Math.sin(l) * Math.cos(b)
}

/** Kırmızıya kayması uzaklık için güvenilmez olan yakın galaksilerin ölçülmüş uzaklıkları (milyon ışık yılı) */
const KNOWN = {
  MESSIER_031: 2.5, MESSIER_033: 2.7, MESSIER_032: 2.5, MESSIER_110: 2.7, NGC_0253: 11.4, MESSIER_081: 11.8,
  MESSIER_082: 11.4, NGC_5128: 12.0, NGC_4945: 12.0, IC_0342: 10.7, MESSIER_083: 15.0, MESSIER_104: 31.1,
  MESSIER_094: 16.0, MESSIER_064: 17.3, NGC_6946: 25.2, MESSIER_051a: 23.0, MESSIER_106: 23.7, MESSIER_063: 29.3,
  NGC_0891: 30.0, MESSIER_066: 35.0, MESSIER_065: 35.0, NGC_2903: 30.0, NGC_7331: 47.0, NGC_3115: 32.0,
  MESSIER_077: 47.0, NGC_3521: 26.0, NGC_4565: 40.0, NGC_1316: 62.0, NGC_2841: 46.0, NGC_6744: 31.0,
  NGC_1023: 36.0, IC_0356: 59.0, MESSIER_049: 56.0, MESSIER_087: 53.5, MESSIER_060: 54.0, MESSIER_086: 52.0,
  MESSIER_085: 60.0, '14031253+5420561': 20.9,
}
// Başak Kümesi: M87 merkezli, ~6° yarıçap, hızı küme aralığında olanlar
const VIRGO = { ra: 187.706, dec: 12.391, d: 54, r: 6, vmax: 2800 }

function sep(ra1, de1, ra2, de2) {
  const c = Math.sin(de1 * DEG) * Math.sin(de2 * DEG) + Math.cos(de1 * DEG) * Math.cos(de2 * DEG) * Math.cos((ra1 - ra2) * DEG)
  return Math.acos(Math.min(1, c)) / DEG
}

// Sabit tohumlu rastgele sayı: çıktı her çalıştırmada aynı olsun
let seed = 12345
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296)
const gauss = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand())

const lines = fs.readFileSync(tsvPath, 'utf8').split(/\r?\n/).filter((l) => l && !l.startsWith('#'))
const head = lines[0].split('\t').map((s) => s.trim())
const col = Object.fromEntries(head.map((h, i) => [h, i]))
const out = []
let known = 0, virgo = 0, dropped = 0
for (const line of lines.slice(3)) {
  const f = line.split('\t').map((s) => s.trim())
  const ra = +f[col.RAJ2000], dec = +f[col.DEJ2000], K = +f[col.Ktmag], cz = +f[col.cz]
  if (!Number.isFinite(ra) || !Number.isFinite(cz) || !Number.isFinite(K)) continue
  const name = f[col.CAT]
  let d
  if (KNOWN[name]) {
    d = KNOWN[name]
    known++
  } else if (sep(ra, dec, VIRGO.ra, VIRGO.dec) < VIRGO.r && cz < VIRGO.vmax) {
    // Kümenin derinliği (~±4 milyon ışık yılı) içinde dağıt
    d = VIRGO.d + gauss() * 3.5
    virgo++
  } else {
    const v = vLG(cz, ra, dec)
    if (v < 350) { dropped++; continue } // Kendi hareketi baskın; uzaklık belirsiz
    d = (v / H0) * MLY_PER_MPC
  }
  const [x, y, z] = toScene(ra, dec)
  const MK = K - 5 * Math.log10(d * 1e6 / 3.26156) + 5
  const t = parseInt(f[col.type], 10)
  out.push([x * d, y * d, z * d, MK, Number.isFinite(t) ? t : 3])
}

const n = out.length
const buf = Buffer.alloc(4 + n * 6 + n * 2)
buf.writeUInt32LE(n, 0)
let max = 0
out.forEach(([x, y, z], i) => {
  for (const [k, v] of [x, y, z].entries()) {
    const q = Math.round(v / UNIT)
    if (Math.abs(q) > 32767) throw new Error('Uzaklık int16 aralığını aşıyor')
    buf.writeInt16LE(q, 4 + (i * 3 + k) * 2)
  }
  max = Math.max(max, Math.hypot(x, y, z))
})
out.forEach(([, , , MK, t], i) => {
  buf.writeUInt8(Math.max(0, Math.min(255, Math.round((MK + 28) * 10))), 4 + n * 6 + i)
  buf.writeUInt8(Math.max(0, Math.min(255, t + 8)), 4 + n * 7 + i)
})
const file = path.resolve('public/data/galaxies.bin')
fs.writeFileSync(file, buf)
console.log(`${n} galaksi (${known} ölçülmüş uzaklık, ${virgo} Başak üyesi, ${dropped} atlandı), en uzak ${max.toFixed(0)} milyon ışık yılı, ${(buf.length / 1024).toFixed(0)} KB`)
