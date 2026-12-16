// Gezegen dokularını WebP'ye çevirir (aynı çözünürlük, %57 daha küçük). Solar System Scope'tan indirilen
// 2k JPG/PNG dokuları public/textures içine koyup çalıştır, sonra kaynakları sil: uygulama .webp kullanır.
//   node scripts/make-webp.mjs
import { readdir, stat } from 'node:fs/promises'
import { join } from 'node:path'
import sharp from 'sharp'

const dir = 'public/textures'
let before = 0, after = 0
for (const f of await readdir(dir)) {
  if (!/\.(jpe?g|png)$/i.test(f)) continue
  const src = join(dir, f)
  const out = src.replace(/\.(jpe?g|png)$/i, '.webp')
  const alpha = /\.png$/i.test(f)
  // Renk dokuları için kalite 86 gözle ayırt edilemez; alfa kanallı halka için kayıpsız alfa
  await sharp(src).webp(alpha ? { quality: 90, alphaQuality: 100 } : { quality: 86, effort: 6 }).toFile(out)
  const a = (await stat(src)).size, b = (await stat(out)).size
  before += a
  after += b
  console.log(`${f.padEnd(28)} ${(a / 1024).toFixed(0).padStart(5)} KB → ${(b / 1024).toFixed(0).padStart(5)} KB`)
}
console.log(`Toplam: ${(before / 1048576).toFixed(2)} MB → ${(after / 1048576).toFixed(2)} MB`)
