import { useEffect, useState } from 'react'
import { Vector3 } from 'three'
import { poleToScene } from '../lib/orbit'
import type { Lang } from './bodies'
import { CONSTELLATIONS, genitive } from './constellations'

export const LY_PER_PC = 3.26156

export interface Star {
  ra: number
  dec: number
  /** parsek; 0 = bilinmiyor (Güneş için de 0) */
  distPc: number
  mag: number
  absmag: number | null
  ci: number | null
  spect: string
  proper: string
  bayer: string
  flam: string
  con: string
  hip: number
  hd: number
  gl: string
  lum: number | null
  /** Öz hareket (mas/yıl): sağ açıklık yönünde μα·cosδ ve dik açıklık yönünde μδ */
  pmra?: number
  pmdec?: number
  /** Dikine hız (km/s, uzaklaşan +) */
  rv?: number
  sun?: boolean
  /** NASA Exoplanet Archive'dan gelen etkin sıcaklık (yalnızca HYG'de olmayan konak yıldızlar) */
  teff?: number | null
  /** Ötegezegen konağıysa `Catalog.hosts` içindeki indeksi */
  host?: number
  hostName?: string
}

export interface ExoHost {
  name: string
  /** Katalogdaki yıldız indeksi; uzaklığı bilinmiyorsa -1 */
  star: number
  teff: number | null
  radius: number | null
  mass: number | null
  /** Sistemdeki yıldız sayısı */
  snum: number
  planets: number[]
}

export interface Exoplanet {
  host: number
  name: string
  /** Yarı büyük eksen (AB) */
  a: number | null
  /** Yörünge dönemi (gün) */
  period: number | null
  ecc: number | null
  /** Dünya yarıçapı cinsinden */
  radius: number | null
  /** Dünya kütlesi cinsinden */
  mass: number | null
  /** Denge sıcaklığı (K) */
  teq: number | null
  /** Aldığı ışınım, Dünya = 1 */
  insol: number | null
  year: number | null
  method: string
  facility: string
}

export interface Catalog {
  stars: Star[]
  /** Sahne eksenlerinde birim yön vektörleri (gökyüzü için) */
  dir: Float32Array
  /** Işık yılı cinsinden 3B konumlar (uzaklığı bilinmeyenler için 0) */
  pos: Float32Array
  /** Doğrusal RGB renkler */
  color: Float32Array
  /** Uzaklığı bilinen yıldızların indeksleri */
  located: number[]
  /** Etiketlenmeye aday yıldızlar (özel adlılar, Güneş ve yakın komşular) */
  named: number[]
  /** Takımyıldız çizgileri: [kısaltma, çoklu çizgi [ra, dec][]] */
  lines: [string, [number, number][][]][]
  hosts: ExoHost[]
  planets: Exoplanet[]
  /** Haritada yeri bilinen konak yıldızların katalog indeksleri */
  hostStars: number[]
}

const SUN: Star = {
  ra: 0, dec: 0, distPc: 0, mag: -26.74, absmag: 4.83, ci: 0.656, spect: 'G2V', proper: 'Sol',
  bayer: '', flam: '', con: '', hip: 0, hd: 0, gl: '', lum: 1, sun: true,
}

/** B−V renk indeksinden yüzey sıcaklığı (Ballesteros 2012) */
export function temperatureFromBV(bv: number) {
  return 4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62))
}

/** Tayf alt sınıfı 0–9 için etkin sıcaklık (K), Pecaut & Mamajek (2013) anakol tablosundan yuvarlanmış */
const SPECTRAL_T: Record<string, number[]> = {
  O: [50000, 50000, 50000, 46000, 43000, 41400, 39500, 37100, 35100, 33300],
  B: [31400, 26000, 20600, 17000, 16400, 15700, 14500, 14000, 12300, 10700],
  A: [9700, 9300, 8800, 8600, 8250, 8100, 7910, 7760, 7590, 7400],
  F: [7220, 7020, 6820, 6750, 6670, 6550, 6350, 6280, 6180, 6050],
  G: [5930, 5860, 5770, 5720, 5680, 5660, 5600, 5550, 5480, 5380],
  K: [5270, 5170, 5100, 4830, 4600, 4440, 4300, 4100, 3990, 3930],
  M: [3850, 3660, 3560, 3430, 3210, 3060, 2810, 2680, 2570, 2380],
}

/**
 * Yüzey sıcaklığı: tayf türü okunabiliyorsa ondan (sıcak yıldızlarda B−V çok duyarsızdır),
 * yoksa B−V renk indeksinden.
 */
export function starTemperature(st: Star): number | null {
  if (st.sun) return 5772
  if (st.teff) return st.teff
  const m = st.spect.trim().match(/^([OBAFGKM])(\d(?:\.\d+)?)?/)
  if (m) {
    const row = SPECTRAL_T[m[1]]
    const sub = m[2] ? Math.min(9, parseFloat(m[2])) : 5
    const k = Math.floor(sub)
    const f = sub - k
    return k < 9 ? row[k] * (1 - f) + row[k + 1] * f : row[9]
  }
  return st.ci != null ? temperatureFromBV(st.ci) : null
}

/** Bolometrik düzeltme BC_V(T) — Torres (2010) polinomu (Flower 1996 uyarlaması) */
function bolometricCorrection(T: number) {
  const x = Math.log10(Math.max(T, 3200))
  const c =
    x < 3.7
      ? [-0.190537291496456e5, 0.155144866764412e5, -0.421278819301717e4, 0.381476328422343e3]
      : x < 3.9
        ? [-0.370510203809015e5, 0.385672629965804e5, -0.150651486316025e5, 0.261724637119416e4, -0.170623810323864e3]
        : [-0.118115450538963e6, 0.137145973583929e6, -0.636233812100225e5, 0.147412923562646e5, -0.170587278406872e4, 0.78873172180499e2]
  return c.reduce((s, a, i) => s + a * x ** i, 0)
}

/**
 * Toplam (bolometrik) ışınım gücü, Güneş = 1. HYG'deki `lum` yalnızca görsel banttaki ışınımdır;
 * çok sıcak ve çok soğuk yıldızlar enerjilerinin büyük kısmını görünür ışık dışında yaydığı için düzeltilir.
 */
export function bolometricLuminosity(st: Star) {
  if (st.sun) return 1
  const T = starTemperature(st)
  if (st.absmag == null || T == null) return st.lum
  const mbol = st.absmag + bolometricCorrection(T)
  return Math.pow(10, -0.4 * (mbol - 4.74))
}

/** Kara cisim rengine yakın sRGB (0–1), Tanner Helland yaklaşımı */
export function colorFromTemperature(T: number): [number, number, number] {
  const t = Math.min(40000, Math.max(1000, T)) / 100
  let r: number, g: number, b: number
  if (t <= 66) {
    r = 255
    g = 99.4708025861 * Math.log(t) - 161.1195681661
    b = t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307
  } else {
    r = 329.698727446 * Math.pow(t - 60, -0.1332047592)
    g = 288.1221695283 * Math.pow(t - 60, -0.0755148492)
    b = 255
  }
  const c = (x: number) => Math.min(1, Math.max(0, x / 255))
  return [c(r), c(g), c(b)]
}

let promise: Promise<Catalog> | null = null

export function loadCatalog() {
  promise ??= (async () => {
    const base = import.meta.env.BASE_URL
    const [s, l, x] = await Promise.all([
      fetch(`${base}data/stars.json`).then((r) => r.json()),
      fetch(`${base}data/constellation-lines.json`).then((r) => r.json()),
      // Güneş Sistemi açılışında dokularla yarışmasın
      fetch(`${base}data/exoplanets.json`, { priority: 'low' }).then((r) => r.json()),
    ])
    const stars: Star[] = [SUN]
    // Ötegezegen konaklarından HYG kataloğunda olmayanlar listenin sonuna eklenir (indeksler build betiğiyle uyumlu)
    for (const a of [...s.stars, ...x.stars] as unknown[][]) {
      stars.push({
        ra: a[0] as number, dec: a[1] as number, distPc: a[2] as number, mag: a[3] as number,
        absmag: a[4] as number | null, ci: a[5] as number | null, spect: a[6] as string, proper: a[7] as string,
        bayer: a[8] as string, flam: a[9] as string, con: a[10] as string, hip: a[11] as number,
        hd: a[12] as number, gl: a[13] as string, lum: a[14] as number | null,
        pmra: (a[15] as number) ?? 0, pmdec: (a[16] as number) ?? 0, rv: (a[17] as number) ?? 0,
      })
    }
    const hosts: ExoHost[] = (x.hosts as unknown[][]).map((h) => ({
      name: h[0] as string, star: h[1] as number, teff: h[2] as number | null, radius: h[3] as number | null,
      mass: h[4] as number | null, snum: h[5] as number, planets: [],
    }))
    const planets: Exoplanet[] = (x.planets as unknown[][]).map((p, k) => {
      hosts[p[0] as number].planets.push(k)
      return {
        host: p[0] as number, name: p[1] as string, a: p[2] as number | null, period: p[3] as number | null,
        ecc: p[4] as number | null, radius: p[5] as number | null, mass: p[6] as number | null,
        teq: p[7] as number | null, insol: p[8] as number | null, year: p[9] as number | null,
        method: x.methods[p[10] as number], facility: x.facilities[p[11] as number],
      }
    })
    const hostStars: number[] = []
    hosts.forEach((h, k) => {
      if (h.star < 0) return
      const st = stars[h.star]
      st.host = k
      st.hostName = h.name
      // HYG'de olmayan yıldızlarda arşivin sıcaklığı tayf türünden daha güvenilir
      if (h.star >= s.stars.length + 1) st.teff = h.teff
      hostStars.push(h.star)
    })

    const n = stars.length
    const dir = new Float32Array(n * 3)
    const pos = new Float32Array(n * 3)
    const color = new Float32Array(n * 3)
    const located: number[] = []
    const named: number[] = []
    const v = new Vector3()
    stars.forEach((st, i) => {
      poleToScene(st.ra, st.dec, v)
      dir.set([v.x, v.y, v.z], i * 3)
      if (st.distPc > 0 || st.sun) {
        located.push(i)
        v.multiplyScalar(st.distPc * LY_PER_PC)
        pos.set([v.x, v.y, v.z], i * 3)
      }
      const [r, g, b] = colorFromTemperature(starTemperature(st) ?? 5800)
      color.set([r, g, b], i * 3)
      if (st.proper || st.sun || (st.distPc > 0 && st.distPc < 4.5)) named.push(i)
    })
    return { stars, dir, pos, color, located, named, lines: l.lines, hosts, planets, hostStars }
  })()
  return promise
}

/** Katalog yüklendiğinde dolan React kancası */
export function useCatalog() {
  const [cat, setCat] = useState<Catalog | null>(null)
  useEffect(() => {
    let alive = true
    loadCatalog().then((c) => alive && setCat(c))
    return () => void (alive = false)
  }, [])
  return cat
}

const GREEK: Record<string, string> = {
  Alp: 'α', Bet: 'β', Gam: 'γ', Del: 'δ', Eps: 'ε', Zet: 'ζ', Eta: 'η', The: 'θ', Iot: 'ι', Kap: 'κ', Lam: 'λ',
  Mu: 'μ', Nu: 'ν', Xi: 'ξ', Omi: 'ο', Pi: 'π', Rho: 'ρ', Sig: 'σ', Tau: 'τ', Ups: 'υ', Phi: 'φ', Chi: 'χ',
  Psi: 'ψ', Ome: 'ω',
}
const SUP: Record<string, string> = { '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' }

function bayerSymbol(bayer: string) {
  const [letter, num] = bayer.split('-')
  return (GREEK[letter] ?? letter) + (num ? num.split('').map((c) => SUP[c] ?? c).join('') : '')
}

/** Kısa Bayer/Flamsteed adı, ör. "α Ori", "61 Cyg" */
export function shortDesignation(st: Star) {
  if (st.bayer && st.con) return `${bayerSymbol(st.bayer)} ${st.con}`
  if (st.flam && st.con) return `${st.flam} ${st.con}`
  return ''
}

function catalogName(st: Star) {
  if (st.gl) return st.gl.replace(/^Gl /, 'Gliese ')
  if (st.hip) return `HIP ${st.hip}`
  if (st.hd) return `HD ${st.hd}`
  return '—'
}

export function starName(st: Star, lang: Lang) {
  if (st.sun) return lang === 'tr' ? 'Güneş' : 'Sun'
  // Katalog numarası yerine gezegen araştırmalarındaki adı (ör. TRAPPIST-1, Kepler-452) tercih et
  return st.proper || shortDesignation(st) || (st.gl ? catalogName(st) : st.hostName) || catalogName(st)
}

/** Yıldızın bilinen tüm katalog adları */
export function designations(st: Star) {
  const out: string[] = []
  if (st.bayer && st.con) out.push(`${bayerSymbol(st.bayer)} ${genitive(st.con)}`)
  if (st.flam && st.con) out.push(`${st.flam} ${genitive(st.con)}`)
  if (st.gl) out.push(st.gl.replace(/^Gl /, 'Gliese '))
  if (st.hip) out.push(`HIP ${st.hip}`)
  if (st.hd) out.push(`HD ${st.hd}`)
  // Gezegen araştırmalarındaki ad (ör. "tau Cet", "Kepler-452") farklıysa
  if (st.hostName && !out.includes(st.hostName) && starName(st, 'en') !== st.hostName) out.push(st.hostName)
  return out
}

export function constellationOf(st: Star) {
  return CONSTELLATIONS[st.con.slice(0, 3)] ?? CONSTELLATIONS[st.con] ?? null
}
