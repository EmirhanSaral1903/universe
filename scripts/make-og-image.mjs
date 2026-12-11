// Sosyal medya paylaşım görseli (1200×630) üretir: yıldızlı arka plan üzerinde eğik bir sarmal galaksi.
// Harici bağımlılık yok; PNG, Node'un zlib modülüyle elle kodlanır.
//
//   node scripts/make-og-image.mjs   →   public/og.png
import fs from 'node:fs'
import zlib from 'node:zlib'

const W = 1200
const H = 630
const img = new Float32Array(W * H * 3)

// Tekrarlanabilir rastgelelik
let seed = 7
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
const gauss = () => Math.sqrt(-2 * Math.log(rand() + 1e-12)) * Math.cos(2 * Math.PI * rand())

function add(x, y, r, g, b) {
  if (x < 0 || y < 0 || x >= W || y >= H) return
  const i = (y * W + x) * 3
  img[i] += r
  img[i + 1] += g
  img[i + 2] += b
}
function splat(cx, cy, r, g, b, s) {
  const R = Math.ceil(s * 2.5)
  for (let dy = -R; dy <= R; dy++)
    for (let dx = -R; dx <= R; dx++) {
      const k = Math.exp(-(dx * dx + dy * dy) / (2 * s * s))
      add(Math.round(cx) + dx, Math.round(cy) + dy, r * k, g * k, b * k)
    }
}

// Galaksi: merkez, eğiklik ve dönüş
const GX = 760
const GY = 330
const SCALE = 250
const INC = Math.cos(1.05) // ~60° eğik
const ROT = -0.42
const ARMS = 2
const PITCH = 1 / Math.tan((13 * Math.PI) / 180)

for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    // Ekran → galaksi düzlemi
    const dx = (x - GX) / SCALE
    const dy = (y - GY) / SCALE
    const u = dx * Math.cos(ROT) - dy * Math.sin(ROT)
    const v = (dx * Math.sin(ROT) + dy * Math.cos(ROT)) / INC
    const r = Math.hypot(u, v)
    const th = Math.atan2(v, u)
    let arm = 0
    for (let a = 0; a < ARMS; a++) {
      const phase = th - Math.log(Math.max(r, 0.05) / 0.25) * PITCH - (a * 2 * Math.PI) / ARMS
      const d = Math.atan2(Math.sin(phase), Math.cos(phase))
      arm += Math.exp(-(d * d) / 0.12)
    }
    const disk = Math.exp(-r / 0.32) * (r < 1.25 ? 1 : Math.exp(-(r - 1.25) * 6))
    const bulge = Math.exp(-((r / 0.13) ** 2)) * 1.6 + Math.exp(-r / 0.09) * 0.6
    const blue = disk * arm * 1.3
    const warm = disk * 0.22 + bulge
    const i = (y * W + x) * 3
    img[i] += warm * 1.0 + blue * 0.55
    img[i + 1] += warm * 0.82 + blue * 0.7
    img[i + 2] += warm * 0.6 + blue * 1.0
  }
}

// Kollar boyunca yıldız ve pembe yıldız doğum bölgeleri
for (let n = 0; n < 9000; n++) {
  const r = 0.12 + Math.abs(gauss()) * 0.42
  const a = Math.floor(rand() * ARMS)
  const th = Math.log(r / 0.25) * PITCH + (a * 2 * Math.PI) / ARMS + gauss() * 0.22
  const u = r * Math.cos(th)
  const v = r * Math.sin(th) * INC
  const x = GX + (u * Math.cos(ROT) + v * Math.sin(ROT)) * SCALE
  const y = GY + (-u * Math.sin(ROT) + v * Math.cos(ROT)) * SCALE
  if (rand() < 0.04) splat(x, y, 0.7, 0.25, 0.42, 1.2)
  else splat(x, y, 0.16, 0.2, 0.3, 0.6)
}

// Arka plan yıldızları
for (let n = 0; n < 650; n++) {
  const m = rand()
  const b = 0.06 + Math.pow(m, 8) * 1.6
  const warmStar = rand() < 0.35
  splat(rand() * W, rand() * H, b * (warmStar ? 1 : 0.8), b * 0.9, b * (warmStar ? 0.75 : 1), 0.5 + Math.pow(m, 10) * 1.2)
}

// Ton eşleme (ACES yaklaşımı) + sRGB
const aces = (x) => Math.min(1, Math.max(0, (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)))
const raw = Buffer.alloc((W * 3 + 1) * H)
for (let y = 0; y < H; y++) {
  raw[y * (W * 3 + 1)] = 0
  for (let x = 0; x < W; x++) {
    for (let c = 0; c < 3; c++) {
      const bg = [0.0008, 0.001, 0.003][c]
      const v = aces(img[(y * W + x) * 3 + c] * 1.15 + bg)
      raw[y * (W * 3 + 1) + 1 + x * 3 + c] = Math.round(Math.pow(v, 1 / 2.2) * 255)
    }
  }
}

// PNG kodlama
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
const chunk = (type, data) => {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const c = Buffer.alloc(4)
  c.writeUInt32BE(crc(td))
  return Buffer.concat([len, td, c])
}
const ihdr = Buffer.alloc(13)
ihdr.writeUInt32BE(W, 0)
ihdr.writeUInt32BE(H, 4)
ihdr[8] = 8 // bit derinliği
ihdr[9] = 2 // RGB
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk('IHDR', ihdr),
  chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
])
fs.writeFileSync('public/og.png', png)
console.log(`public/og.png yazıldı (${(png.length / 1024).toFixed(0)} KB)`)
