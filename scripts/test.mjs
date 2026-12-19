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

  test('presesyon: 1054 yılında Yer’in kutbu J2000 kutbundan ~5,3° uzakta', async () => {
    const S = await load('/src/lib/sky.ts')
    const O = await load('/src/lib/orbit.ts')
    const pole = O.poleToScene(0, 90)
    const ang = (jd) => Math.acos(S.horizonFrame(90, 0, jd).up.dot(pole)) * 180 / Math.PI
    assert.ok(Math.abs(ang(O.dateToJD(new Date('1054-07-09T20:30Z'))) - 5.3) < 0.15, `1054: ${ang(O.dateToJD(new Date('1054-07-09T20:30Z')))}`)
    assert.ok(ang(2451545) < 1e-6, 'J2000')
  })

  test('Ay evresi: 2026-03-03 dolunay (tam Ay tutulması günü)', async () => {
    const S = await load('/src/lib/sky.ts')
    const O = await load('/src/lib/orbit.ts')
    const p = S.moonPhase(O.dateToJD(new Date('2026-03-03T11:35:00Z')))
    assert.ok(p.illum > 0.99, `aydınlanma ${p.illum}`)
  })
})

describe('başka dünyalardan gökyüzü', () => {
  const sunAlt = (S, world, lat, lon, jd) => {
    const f = S.worldFrame(world, lat, lon, jd)
    const o = S.observerAU(world, f, jd)
    const d = o.clone().negate().normalize()
    return S.altAz(d, f)
  }
  test('Mars güneş günü ~24 sa 40 dk; Güneş doğudan doğar', async () => {
    const S = await load('/src/lib/sky.ts')
    // Güneş'in en yüksek noktalarını bul (dakika adımlı)
    const jd0 = 2461387.5
    const peaks = []
    let prev = sunAlt(S, 'mars', 0, 0, jd0).alt, rising = false
    for (let k = 1; k < 3 * 1480; k++) {
      const jd = jd0 + k / 1440
      const a = sunAlt(S, 'mars', 0, 0, jd).alt
      if (rising && a < prev) peaks.push(jd - 1 / 1440)
      rising = a > prev
      prev = a
    }
    assert.ok(peaks.length >= 2, 'tepe sayısı')
    const h = (peaks[1] - peaks[0]) * 24
    assert.ok(Math.abs(h - 24.66) < 0.05, `güneş günü ${h} sa`)
    // Ekvatorda doğarken azimut ~ doğu (Mars eksen eğikliği 25° → ±25°)
    for (let k = 1; k < 1480; k++) {
      const jd = jd0 + k / 1440
      const a = sunAlt(S, 'mars', 0, 0, jd)
      if (a.alt > 0 && sunAlt(S, 'mars', 0, 0, jd - 1 / 1440).alt <= 0) {
        assert.ok(Math.abs(a.az - 90) < 27, `doğuş azimutu ${a.az}`)
        break
      }
    }
  })

  test('Ay: yakın yüzde Dünya hep gökte, uzak yüzde hiç görünmez', async () => {
    const S = await load('/src/lib/sky.ts')
    const dir = (lat, lon, jd) => {
      const f = S.worldFrame('moon', lat, lon, jd)
      const o = S.observerAU('moon', f, jd)
      const v = o.clone()
      S.worldDirection('earth', jd, o, v)
      return S.altAz(v, f).alt
    }
    for (let k = 0; k < 30; k++) {
      const jd = 2461387.5 + k
      // Apollo 11 (0,67° K, 23,47° D): Dünya ~66° yükseklikte (librasyonla ±8°)
      const a = dir(0.67, 23.47, jd)
      assert.ok(a > 55 && a < 78, `Apollo 11'den Dünya ${a}`)
      // Chang'e 4 (45,4° G, 177,6° D)
      assert.ok(dir(-45.44, 177.6, jd) < -20, 'uzak yüz')
    }
  })
})

describe('öz hareket', () => {
  test('Arcturus 1000 yılda ~0,63° kayar; Sirius yaklaştıkça parlaklaşır', async () => {
    const P = await load('/src/lib/properMotion.ts')
    const fs = await import('node:fs')
    const raw = JSON.parse(fs.readFileSync('public/data/stars.json', 'utf8')).stars
    const toStar = (a) => ({ ra: a[0], dec: a[1], distPc: a[2], mag: a[3], proper: a[7], pmra: a[15], pmdec: a[16], rv: a[17] })
    const pick = (name) => raw.find((a) => a[7] === name)
    const stars = [{ sun: true, mag: -26.7 }, toStar(pick('Arcturus')), toStar(pick('Sirius'))]
    const O = await load('/src/lib/orbit.ts')
    const dir = new Float32Array(stars.length * 3)
    stars.forEach((st, i) => {
      if (st.sun) return
      const v = O.poleToScene(st.ra, st.dec)
      dir.set([v.x, v.y, v.z], i * 3)
    })
    const cat = { stars, dir }
    const d = P.driftCatalog(cat, 1000)
    const ang = Math.acos(dir[3] * d.dir[3] + dir[4] * d.dir[4] + dir[5] * d.dir[5]) * 180 / Math.PI
    assert.ok(Math.abs(ang - 0.633) < 0.02, `Arcturus ${ang}°`)
    // Sirius yaklaşıyor: ~60 000 yıl sonra en parlak hâli ≈ −1,7 kadir
    const s = P.driftCatalog(cat, 60000)
    assert.ok(s.mag[2] < stars[2].mag - 0.2 && s.mag[2] > -1.9, `Sirius ${s.mag[2]}`)
  })
})

describe('uzay aracı verisi', () => {
  test('spacecraft.bin çözülünce paketleyicinin girdisini birebir verir', async () => {
    const fs = await import('node:fs')
    const { packSpacecraft } = await import('./spacecraft-pack.mjs')
    const SC = await load('/src/data/spacecraft.ts')
    // Örnek veri: AU ve km izleri, birden çok parça
    const tracks = {
      a: { center: 'sun', unit: 'au', after: 'linear', segments: [[2450000.5, 5, [1.23456, -0.5, 0.00001, 1.3, -0.49, 0.00002, 1.4, -0.47, 0]], [2450100.5, 1, [9.99999, -40, 3, 10, -40.00001, 3.00001]]] },
      b: { center: 'earth', unit: 'km', after: 'hide', segments: [[2459000.5, 2, [30766, 118377, -53609, 7357, 361025, -156419]]] },
    }
    const buf = packSpacecraft(tracks)
    const back = SC.unpackSpacecraft(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length))
    for (const [id, t] of Object.entries(tracks)) {
      assert.equal(back[id].after, t.after)
      t.segments.forEach(([jd0, dt, p], s) => {
        assert.equal(back[id].segments[s][0], jd0)
        assert.equal(back[id].segments[s][1], dt)
        p.forEach((v, i) => assert.ok(Math.abs(back[id].segments[s][2][i] - v) < 1e-9, `${id} ${s} ${i}`))
      })
    }
    // Gerçek dosya da çözülebilmeli
    const real = fs.readFileSync('public/data/spacecraft.bin')
    const sc = SC.unpackSpacecraft(real.buffer.slice(real.byteOffset, real.byteOffset + real.length))
    assert.ok(Object.keys(sc).length >= 16)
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

describe('değişen yıldızlar', () => {
  test('Algol minimumda ~3,4, tutulma dışında ~2,1; dönem 2,867 gün', async () => {
    const V = await load('/src/lib/variables.ts')
    const algol = V.VARIABLES.find((v) => v.id === 'algol')
    const m0 = V.nextExtremum(algol, 2461390)
    assert.ok(Math.abs(V.varMag(algol, m0) - 3.4) < 0.01, `min ${V.varMag(algol, m0)}`)
    assert.ok(Math.abs(V.varMag(algol, m0 + 0.7) - 2.1) < 0.01, 'tutulma dışı')
    const list = V.algolMinima(2461390, 41, 29, 10)
    assert.ok(Math.abs(list[1].jd - list[0].jd - 2.8673) < 1e-3)
  })
  test('Betelgeuse Şubat 2020 "Büyük Kararma"da ~1,5 kadir', async () => {
    const V = await load('/src/lib/variables.ts')
    const b = V.VARIABLES.find((v) => v.id === 'betelgeuse')
    assert.ok(V.varMag(b, 2458890) > 1.4, `${V.varMag(b, 2458890)}`)
    assert.ok(V.varMag(b, 2458890 - 200) < 1, 'kararmadan önce parlak')
  })
})

describe('Hohmann transferi', () => {
  test('Mars: 2028 sonu penceresi, ~8 ay, alçak yörüngeden ~3,6 km/s', async () => {
    const H = await load('/src/lib/hohmann.ts')
    const O = await load('/src/lib/orbit.ts')
    const x = H.nextTransfer('mars', O.dateToJD(new Date('2027-06-01T00:00Z')))
    const d = day(x.launch, O)
    assert.ok(d > '2028-10-15' && d < '2029-01-31', d)
    assert.ok(x.days > 235 && x.days < 275, `${x.days} gün`)
    assert.ok(Math.abs(x.dvLeo - 3.6) < 0.15, `Δv ${x.dvLeo}`)
    // Yayın iki ucu: fırlatmada Dünya, varışta Mars
    const B = await load('/src/data/bodies.ts')
    assert.ok(H.transferPoint(x, 0).distanceTo(O.heliocentric(B.BODY_MAP.earth.elements, x.launch)) < 1e-3)
    assert.ok(H.transferPoint(x, 1).distanceTo(O.heliocentric(B.BODY_MAP.mars.elements, x.arrive)) < 1e-3)
  })
  test('Venüs: içe transfer ~146 gün', async () => {
    const H = await load('/src/lib/hohmann.ts')
    const x = H.nextTransfer('venus', 2461000)
    assert.ok(x.inward && x.days > 135 && x.days < 155, `${x.days}`)
  })
})

describe('ışık hızı, teleskop, yakın geçiş', () => {
  test('ışık: Dünya→Ay ~1,28 sn, Güneş→Dünya ~8,3 dk, Proxima 4,25 yıl', async () => {
    const T = await load('/src/lib/lightTrip.ts')
    const fromEarth = T.milestones('earth', 2461390)
    assert.ok(Math.abs(fromEarth.find((m) => m.id === 'moon').au * T.AU_LIGHT_S - 1.28) < 0.01)
    const fromSun = T.milestones('sun', 2461390)
    const e = fromSun.find((m) => m.id === 'earth').au * T.AU_LIGHT_S / 60
    assert.ok(e > 8.1 && e < 8.4, `${e} dk`)
    assert.equal(fromSun[fromSun.length - 1].id, 'proxima')
  })
  test('teleskop: 200/1200 Dobson + 25 mm → 48×, ~1,1° görüş alanı', async () => {
    const S = await load('/src/lib/telescope.ts')
    const v = S.scopeView(S.INSTRUMENT_MAP.dob200, S.EYEPIECE_MAP.ep25, 6.6)
    assert.equal(Math.round(v.mag), 48)
    assert.ok(Math.abs(v.tfov - 1.08) < 0.05, `${v.tfov}`)
  })
  test('asteroit çapı: H = 22 → ~100–300 m', async () => {
    const N = await load('/src/lib/neo.ts')
    const [lo, hi] = N.sizeRange(22)
    assert.ok(lo > 90 && lo < 120 && hi > 220 && hi < 280, `${lo}–${hi}`)
  })
})

describe('bulut tahmini', () => {
  // Saatlik sahte tahmin: gece yarısına dek kapalı, sonra açık
  const fake = (t0, n, cloudAt) => {
    const jd = Array.from({ length: n }, (_, k) => t0 + k / 24)
    const c = jd.map(cloudAt)
    return { jd, cloud: c, low: c, mid: c, high: c.map(() => 0), pop: c.map(() => 0), rh: c.map(() => 60) }
  }
  test('kapalıdan açığa dönen gece: özet ve en iyi aralık', async () => {
    const W = await load('/src/lib/weather.ts')
    const t0 = 2461393.5 // 20 Aralık 2026 00:00 UT
    const f = fake(t0 - 0.5, 48, (t) => (t < t0 ? 100 : 5))
    const w = W.nightWeather(f, t0 - 0.25, t0 + 0.25, () => false, () => 'X')
    assert.ok(w.best && Math.abs(w.best.from - t0) < 1 / 24 + 1e-6, `en iyi ${w.best?.from}`)
    assert.match(w.summary.tr, /açılıyor/)
    assert.equal(W.skyWord(W.skyAt(f, t0 + 0.1)).tr, 'açık')
    assert.equal(W.skyWord(W.skyAt(f, t0 - 0.1)).tr, 'kapalı')
  })
  test('yalnızca ince yüksek bulut gözlemi tamamen engellemez', async () => {
    const W = await load('/src/lib/weather.ts')
    const f = { jd: [2461393.5], cloud: [100], low: [5], mid: [10], high: [100], pop: [0], rh: [50] }
    const s = W.skyAt(f, 2461393.5)
    assert.ok(s.clear > 0.25, `${s.clear}`)
    assert.equal(W.skyWord(s).tr, 'ince bulut')
  })
})
