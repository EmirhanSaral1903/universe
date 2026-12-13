// Uygulama simgelerini (PWA) üretir: public/icon-192.png, public/icon-512.png, public/icon-maskable-512.png
// favicon.svg ile aynı çizim: lacivert zemin, iki sarmal kol, ortada parlayan çekirdek.
// Ek paket gerektirmez: PNG, Node'un zlib modülüyle doğrudan yazılır.
//   node scripts/make-icons.mjs
import { writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc = (buf) => {
  let c = 0xffffffff
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const c = Buffer.alloc(4)
  c.writeUInt32BE(crc(td))
  return Buffer.concat([len, td, c])
}
function png(size, rgba) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  const raw = Buffer.alloc((size * 4 + 1) * size)
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4)
  }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}

// Sarmal kollar: favicon.svg'deki kübik Bézier eğrileri (64 birimlik tuval)
const bez = (p0, p1, p2, p3, n = 60) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, u = 1 - t
    return [
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    ]
  })
const arm = [...bez([32, 32], [38, 25], [48, 26], [51, 33]), ...bez([51, 33], [54, 41], [47, 50], [36, 51])]
const pts = [...arm, ...arm.map(([x, y]) => [64 - x, 64 - y])]

const mix = (a, b, t) => a + (b - a) * t
const smooth = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}

function draw(size, { pad = 0, rounded = true }) {
  const buf = Buffer.alloc(size * size * 4)
  const s = 64 / (size * (1 - 2 * pad))
  const off = pad * size
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      // Simge koordinatına çevir (maskelenebilir simgede kenarlarda güvenli boşluk)
      const ux = (x + 0.5 - off) * s, uy = (y + 0.5 - off) * s
      let r = 5, g = 7, b = 15, a = 255
      if (rounded) {
        // Köşeleri yuvarlatılmış kare (rx = 14)
        const qx = Math.max(Math.abs(x + 0.5 - size / 2) - (size / 2 - (14 / 64) * size), 0)
        const qy = Math.max(Math.abs(y + 0.5 - size / 2) - (size / 2 - (14 / 64) * size), 0)
        const d = Math.hypot(qx, qy) - (14 / 64) * size
        a = Math.round(255 * (1 - smooth(-0.5, 0.5, d)))
      }
      // Kollar
      let dmin = 1e9
      for (const [px, py] of pts) dmin = Math.min(dmin, Math.hypot(ux - px, uy - py))
      const armA = (1 - smooth(1.5 - s * 0.6, 1.5 + s * 0.6, dmin)) * 0.9
      r = mix(r, 156, armA); g = mix(g, 184, armA); b = mix(b, 255, armA)
      // Çekirdek: radyal geçiş
      const rc = Math.hypot(ux - 32, uy - 32) / 11
      if (rc < 1) {
        let cr, cg, cb, ca
        if (rc < 0.35) {
          const t = rc / 0.35
          cr = mix(255, 255, t); cg = mix(246, 201, t); cb = mix(224, 121, t); ca = 1
        } else {
          const t = (rc - 0.35) / 0.65
          cr = mix(255, 255, t); cg = mix(201, 179, t); cb = mix(121, 71, t); ca = 1 - t
        }
        r = mix(r, cr, ca); g = mix(g, cg, ca); b = mix(b, cb, ca)
      }
      const i = (y * size + x) * 4
      buf[i] = Math.round(r); buf[i + 1] = Math.round(g); buf[i + 2] = Math.round(b); buf[i + 3] = a
    }
  return png(size, buf)
}

writeFileSync('public/icon-192.png', draw(192, {}))
writeFileSync('public/icon-512.png', draw(512, {}))
writeFileSync('public/icon-maskable-512.png', draw(512, { pad: 0.1, rounded: false }))
writeFileSync('public/apple-touch-icon.png', draw(180, { rounded: false }))
console.log('simgeler yazıldı')
