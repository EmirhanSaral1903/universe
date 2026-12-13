// Çevrimdışı birim testleri: hesap modüllerini Vite ile yükleyip bilinen sonuçlarla karşılaştırır.
// Ek paket gerektirmez (node:test + Vite'ın sunucu tarafı modül yükleyicisi).
//   npm test
import assert from 'node:assert/strict'
import { after, before, describe, test } from 'node:test'
import { createServer } from 'vite'

let server
const load = (p) => server.ssrLoadModule(p)

before(async () => {
  server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' })
})
after(() => server.close())

const day = (jd, O) => O.jdToDate(jd).toISOString().slice(0, 10)

describe('gökyüzü geometrisi', () => {
  test('yükseklik/azimut → yön → yükseklik/azimut gidiş-dönüş', async () => {
    const S = await load('/src/lib/sky.ts')
    const f = S.horizonFrame(41, 29, 2461387.5)
    for (const [alt, az] of [[10, 0], [45, 135], [80, 270], [-20, 300]]) {
      const r = S.altAz(S.dirFromAltAz(alt, az, f), f)
      assert.ok(Math.abs(r.alt - alt) < 1e-9, `alt ${alt}`)
      assert.ok(Math.abs(((r.az - az + 540) % 360) - 180) < 1e-7, `az ${az}`)
    }
  })

  test('Ay evresi: 2026-03-03 dolunay (tam Ay tutulması günü)', async () => {
    const S = await load('/src/lib/sky.ts')
    const O = await load('/src/lib/orbit.ts')
    const p = S.moonPhase(O.dateToJD(new Date('2026-03-03T11:35:00Z')))
    assert.ok(p.illum > 0.99, `aydınlanma ${p.illum}`)
  })
})

describe('tutulmalar', () => {
  test('2026–2030 arası tutulmalar bilinen listeyle örtüşür', async () => {
    const E = await load('/src/lib/eclipses.ts')
    const O = await load('/src/lib/orbit.ts')
    const list = E.findEclipses(O.dateToJD(new Date('2026-01-01')), 5, 41.01, 28.98)
    const got = list.map((e) => `${day(e.greatest, O)} ${e.body} ${e.kind}`)
    // NASA Five Millennium Canon (Espenak & Meeus)
    const expected = [
      '2026-02-17 sun annular', '2026-03-03 moon total', '2026-08-12 sun total', '2026-08-28 moon partial',
      '2027-02-06 sun annular', '2027-02-20 moon penumbral', '2027-08-02 sun total', '2027-08-17 moon penumbral',
      '2028-01-12 moon partial', '2028-01-26 sun annular', '2028-07-06 moon partial', '2028-07-22 sun total',
      '2028-12-31 moon total', '2029-01-14 sun partial', '2029-06-12 sun partial', '2029-06-26 moon total',
      '2029-07-11 sun partial', '2029-12-05 sun partial', '2029-12-20 moon total',
    ]
    for (const x of expected) assert.ok(got.includes(x), `eksik: ${x}\nbulunan: ${got.join(', ')}`)
  })

  test('2 Ağustos 2027: İstanbul’dan parçalı, Luksor’dan tam görülür', async () => {
    const E = await load('/src/lib/eclipses.ts')
    const O = await load('/src/lib/orbit.ts')
    const from = O.dateToJD(new Date('2027-07-25'))
    const ist = E.findEclipses(from, 0.05, 41.01, 28.98).find((e) => e.body === 'sun')
    assert.ok(ist?.local?.visible && !ist.local.central)
    assert.ok(ist.local.obscuration > 0.5 && ist.local.obscuration < 0.75, `örtülme ${ist.local.obscuration}`)
    const luxor = E.findEclipses(from, 0.05, 25.69, 32.64).find((e) => e.body === 'sun')
    assert.ok(luxor?.local?.central, 'Luksor tam tutulma görmeli')
  })
})

describe('gök olayları', () => {
  test('Mars karşı konumu 19 Şubat 2027, ~101 milyon km', async () => {
    const V = await load('/src/lib/events.ts')
    const O = await load('/src/lib/orbit.ts')
    const ev = V.planetEvents(O.dateToJD(new Date('2026-12-01')), 120).find((e) => e.kind === 'opposition' && e.a === 'mars')
    assert.equal(day(ev.jd, O), '2027-02-19')
    assert.ok(Math.abs(ev.value - 101.4) < 1.5, `uzaklık ${ev.value}`)
  })

  test('Perseidlerin doruğu 12–13 Ağustos', async () => {
    const V = await load('/src/lib/events.ts')
    const O = await load('/src/lib/orbit.ts')
    const p = V.upcomingShowers(O.dateToJD(new Date('2027-07-01')), 41, 29, 60).find((x) => x.shower.id === 'per')
    assert.ok(['2027-08-12', '2027-08-13'].includes(day(p.peak, O)), day(p.peak, O))
  })
})

describe('uydu geçişleri', () => {
  test('yer eşzamanlı uydu için geçiş aranmaz, alçak yörüngede günde birkaç geçiş bulunur', async () => {
    const P = await load('/src/lib/passes.ts')
    const n = 2 * Math.PI
    const base = { name: 'test', norad: 1, epoch: 2461387.5, e: 0.0005, node: 1, peri: 0, M: 0, nodeDot: 0, periDot: 0, Mddot: 0 }
    const geo = { ...base, n: 1.0027 * n, Mdot: 1.0027 * n, i: 0.001, a: 42164 }
    assert.equal(P.findPasses(geo, 41, 29, base.epoch, 1, null).length, 0)
    const leo = { ...base, n: 15.5 * n, Mdot: 15.5 * n, i: (51.6 * Math.PI) / 180, a: 6790 }
    const passes = P.findPasses(leo, 41, 29, base.epoch, 1, -1.8)
    assert.ok(passes.length >= 2 && passes.length <= 8, `geçiş sayısı ${passes.length}`)
    for (const p of passes) assert.ok(p.end.jd > p.start.jd && p.max.alt >= 10)
  })
})

describe('kuyruklu yıldızlar', () => {
  // C/2023 A3 (Tsuchinshan–ATLAS), JPL SBDB elemanları: 12 Ekim 2024'te Dünya'ya en yakın (~0,47 AU), r ≈ 0,58 AU
  const A3 = { e: 1.000115, q: 0.391, i: 139.11, om: 21.56, w: 308.49, tp: 2460581.241, M1: 8.9, K1: 5.5 }
  test('Tsuchinshan–ATLAS 12 Ekim 2024: uzaklıklar ve akşam göğünde konum', async () => {
    const C = await load('/src/lib/comets.ts')
    const O = await load('/src/lib/orbit.ts')
    const jd = O.dateToJD(new Date('2024-10-12T12:00:00Z'))
    const g = C.cometGeo(A3, jd)
    assert.ok(Math.abs(g.delta - 0.47) < 0.03, `Δ ${g.delta}`)
    assert.ok(Math.abs(g.r - 0.58) < 0.04, `r ${g.r}`)
    // Güneş'ten ~15° uzakta, akşam alacakaranlığında batı ufkunun üstünde görünüyordu
    const el = C.elongation(g.dir, jd)
    assert.ok(el > 10 && el < 25, `uzanım ${el}`)
  })
  test('parabolik yörünge (e = 1) günberide q uzaklığında', async () => {
    const SB = await load('/src/data/smallBodies.ts')
    const p = SB.helioFromElements({ e: 1, q: 0.5, i: 10, om: 20, w: 30, tp: 2461000 }, 2461000)
    assert.ok(Math.abs(p.length() - 0.5) < 1e-9)
    const later = SB.helioFromElements({ e: 1, q: 0.5, i: 10, om: 20, w: 30, tp: 2461000 }, 2461100)
    assert.ok(later.length() > 1.5 && later.length() < 3, `r ${later.length()}`)
  })
})
