import type { L } from './bodies'

// Başlıca meteor yağmurları: Uluslararası Meteor Örgütü (IMO) takvimi.
// Doruk ve etkinlik aralığı Güneş'in ekliptik boylamıyla (λ☉) verilir; böylece her yıl için tarih hesaplanabilir.
// ZHR: ideal koşullarda (radyant başucunda, gök çok karanlık) saatte görülecek meteor sayısı.

export interface MeteorShower {
  id: string
  name: L
  /** Doruk anındaki Güneş boylamı (°) */
  peak: number
  /** Etkinlik başlangıcı/bitişi (Güneş boylamı, °) */
  from: number
  to: number
  /** Radyant (ışınım noktası), J2000 sağ açıklık ve dik açıklık (°) */
  ra: number
  dec: number
  zhr: number
  /** Atmosfere giriş hızı (km/s) */
  speed: number
  parent: L
}

const s = (tr: string, en: string): L => ({ tr, en })

export const METEOR_SHOWERS: MeteorShower[] = [
  { id: 'qua', name: s('Kuadrantidler', 'Quadrantids'), peak: 283.15, from: 277, to: 292, ra: 230, dec: 49, zhr: 110, speed: 41, parent: s('2003 EH1 asteroidi', 'asteroid 2003 EH1') },
  { id: 'lyr', name: s('Liridler', 'Lyrids'), peak: 32.32, from: 24, to: 40, ra: 271, dec: 34, zhr: 18, speed: 49, parent: s('Thatcher kuyruklu yıldızı (C/1861 G1)', 'Comet Thatcher (C/1861 G1)') },
  { id: 'eta', name: s('Eta Akuaridler', 'Eta Aquariids'), peak: 45.5, from: 29, to: 67, ra: 338, dec: -1, zhr: 50, speed: 66, parent: s('Halley kuyruklu yıldızı', 'Halley’s Comet') },
  { id: 'sda', name: s('Güney Delta Akuaridler', 'Southern Delta Aquariids'), peak: 127, from: 110, to: 151, ra: 340, dec: -16, zhr: 25, speed: 41, parent: s('96P/Machholz (olası)', '96P/Machholz (probable)') },
  { id: 'per', name: s('Perseidler', 'Perseids'), peak: 140.0, from: 115, to: 151, ra: 48, dec: 58, zhr: 100, speed: 59, parent: s('Swift–Tuttle kuyruklu yıldızı', 'Comet Swift–Tuttle') },
  { id: 'dra', name: s('Drakonidler', 'Draconids'), peak: 195.4, from: 193, to: 197, ra: 262, dec: 54, zhr: 10, speed: 20, parent: s('Giacobini–Zinner kuyruklu yıldızı', 'Comet Giacobini–Zinner') },
  { id: 'ori', name: s('Orionidler', 'Orionids'), peak: 208, from: 189, to: 225, ra: 95, dec: 16, zhr: 20, speed: 66, parent: s('Halley kuyruklu yıldızı', 'Halley’s Comet') },
  { id: 'leo', name: s('Leonidler', 'Leonids'), peak: 235.27, from: 224, to: 248, ra: 152, dec: 22, zhr: 15, speed: 71, parent: s('Tempel–Tuttle kuyruklu yıldızı', 'Comet Tempel–Tuttle') },
  { id: 'gem', name: s('Geminidler', 'Geminids'), peak: 262.2, from: 252, to: 268, ra: 112, dec: 33, zhr: 150, speed: 35, parent: s('3200 Phaethon asteroidi', 'asteroid 3200 Phaethon') },
  { id: 'urs', name: s('Ursidler', 'Ursids'), peak: 270.7, from: 265, to: 274, ra: 217, dec: 76, zhr: 10, speed: 33, parent: s('Tuttle kuyruklu yıldızı (8P)', 'Comet 8P/Tuttle') },
]

export const SHOWER_MAP: Record<string, MeteorShower> = Object.fromEntries(METEOR_SHOWERS.map((m) => [m.id, m]))
