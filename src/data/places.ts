import type { L } from './bodies'

export interface Place {
  id: string
  name: L
  lat: number
  lon: number
}

const s = (tr: string, en: string): L => ({ tr, en })

/** Gökyüzü görünümü için hazır konumlar */
export const PLACES: Place[] = [
  { id: 'istanbul', name: s('İstanbul', 'Istanbul'), lat: 41.01, lon: 28.98 },
  { id: 'ankara', name: s('Ankara', 'Ankara'), lat: 39.93, lon: 32.86 },
  { id: 'izmir', name: s('İzmir', 'Izmir'), lat: 38.42, lon: 27.14 },
  { id: 'antalya', name: s('Antalya', 'Antalya'), lat: 36.9, lon: 30.7 },
  { id: 'erzurum', name: s('Erzurum', 'Erzurum'), lat: 39.9, lon: 41.27 },
  { id: 'london', name: s('Londra', 'London'), lat: 51.5, lon: -0.13 },
  { id: 'newyork', name: s('New York', 'New York'), lat: 40.71, lon: -74.0 },
  { id: 'tokyo', name: s('Tokyo', 'Tokyo'), lat: 35.68, lon: 139.69 },
  { id: 'reykjavik', name: s('Reykjavik', 'Reykjavik'), lat: 64.15, lon: -21.94 },
  { id: 'atacama', name: s('Atacama Çölü (Şili)', 'Atacama Desert (Chile)'), lat: -24.63, lon: -70.4 },
  { id: 'sydney', name: s('Sidney', 'Sydney'), lat: -33.87, lon: 151.21 },
  { id: 'capetown', name: s('Cape Town', 'Cape Town'), lat: -33.92, lon: 18.42 },
  { id: 'northpole', name: s('Kuzey Kutbu', 'North Pole'), lat: 89.99, lon: 0 },
  { id: 'equator', name: s('Ekvator (Quito)', 'Equator (Quito)'), lat: -0.18, lon: -78.47 },
]

export const PLACE_MAP: Record<string, Place> = Object.fromEntries(PLACES.map((p) => [p.id, p]))
