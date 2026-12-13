// Uzay aracı yörüngelerinin sıkıştırılmış ikili biçimi (public/data/spacecraft.bin).
//
//   node scripts/spacecraft-pack.mjs [girdi.json]  → JSON biçimindeki izleri .bin'e çevirir
//   import { packSpacecraft }               → fetch-spacecraft.mjs doğrudan .bin yazar
//
// Biçim:  "SCB1" | u32 üstbilgi uzunluğu | üstbilgi (UTF-8 JSON) | değişken uzunluklu tamsayı akışı
//   üstbilgi: { [id]: { center, unit, after, segments: [[jd0, dt, n]] } }
//   Konumlar tamsayıya çevrilir (AU × 10⁵ ≈ 1.500 km, km × 1 — JSON'daki yuvarlamayla aynı),
//   her eksende ikinci fark alınır (yörünge düzgün olduğu için küçük sayılar kalır),
//   zigzag + LEB128 varint olarak yazılır. Çözme src/data/spacecraft.ts içinde.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export const AU_SCALE = 1e5

export function packSpacecraft(tracks) {
  const head = {}
  const bytes = []
  const varint = (v) => {
    let z = v >= 0 ? v * 2 : -v * 2 - 1 // zigzag
    while (z >= 128) {
      bytes.push((z % 128) | 128)
      z = Math.floor(z / 128)
    }
    bytes.push(z)
  }
  for (const [id, t] of Object.entries(tracks)) {
    const scale = t.unit === 'au' ? AU_SCALE : 1
    head[id] = { center: t.center, unit: t.unit, after: t.after, segments: [] }
    for (const [jd0, dt, p] of t.segments) {
      const n = p.length / 3
      head[id].segments.push([jd0, dt, n])
      for (let k = 0; k < 3; k++) {
        let a = 0, b = 0 // önceki iki değer
        for (let i = 0; i < n; i++) {
          const q = Math.round(p[i * 3 + k] * scale)
          const pred = i === 0 ? 0 : i === 1 ? a : 2 * a - b
          varint(q - pred)
          b = a
          a = q
        }
      }
    }
  }
  const h = Buffer.from(JSON.stringify(head), 'utf8')
  const out = Buffer.alloc(8 + h.length + bytes.length)
  out.write('SCB1', 0, 'ascii')
  out.writeUInt32LE(h.length, 4)
  h.copy(out, 8)
  Buffer.from(bytes).copy(out, 8 + h.length)
  return out
}

if (process.argv[1] === fileURLToPath(import.meta.url) && process.argv[2]) {
  const tracks = JSON.parse(readFileSync(process.argv[2], 'utf8'))
  const buf = packSpacecraft(tracks)
  writeFileSync('public/data/spacecraft.bin', buf)
  console.log(`spacecraft.bin: ${(buf.length / 1024).toFixed(0)} KB`)
}
