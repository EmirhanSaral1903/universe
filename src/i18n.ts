import { useStore } from './store'

const dict = {
  title: { tr: 'Evren', en: 'Universe' },
  subtitle: { tr: 'Güneş Sistemi', en: 'Solar System' },
  orbits: { tr: 'Yörüngeler', en: 'Orbits' },
  labels: { tr: 'Etiketler', en: 'Labels' },
  realScale: { tr: 'Gerçek ölçek', en: 'Real scale' },
  realNote: {
    tr: 'Gerçek ölçek: uzaklıklar ve boyutlar birbiriyle orantılı. Gezegenler bu uzaklıktan görünemeyecek kadar küçük — birini seçip yaklaşın.',
    en: 'Real scale: distances and sizes are proportional. Planets are far too small to see from here — select one to fly in.',
  },
  overview: { tr: 'Genel bakış', en: 'Overview' },
  close: { tr: 'Kapat', en: 'Close' },
  today: { tr: 'Bugün', en: 'Today' },
  pause: { tr: 'Durdur', en: 'Pause' },
  play: { tr: 'Oynat', en: 'Play' },
  reverse: { tr: 'Zamanı geri sar', en: 'Reverse time' },
  hint: {
    tr: 'Sürükle: döndür · Tekerlek: yakınlaş · Sağ tık: kaydır · Tıkla: incele',
    en: 'Drag: rotate · Wheel: zoom · Right-drag: pan · Click: inspect',
  },
  diameter: { tr: 'Çap', en: 'Diameter' },
  mass: { tr: 'Kütle', en: 'Mass' },
  gravity: { tr: 'Yüzey çekimi', en: 'Surface gravity' },
  distanceSun: { tr: 'Güneş’e ort. uzaklık', en: 'Mean distance from Sun' },
  distancePlanet: { tr: 'Gezegenine ort. uzaklık', en: 'Mean distance from planet' },
  majorMoons: { tr: 'Büyük uyduları', en: 'Major moons' },
  orbitalPeriod: { tr: 'Yörünge süresi', en: 'Orbital period' },
  rotation: { tr: 'Dönüş süresi', en: 'Rotation period' },
  temp: { tr: 'Ortalama sıcaklık', en: 'Mean temperature' },
  surfaceTemp: { tr: 'Yüzey sıcaklığı', en: 'Surface temperature' },
  moons: { tr: 'Bilinen uydu', en: 'Known moons' },
  tilt: { tr: 'Eksen eğikliği', en: 'Axial tilt' },
  now: { tr: 'Şu an (simülasyon tarihinde)', en: 'Now (at simulation date)' },
  nowPlanet: { tr: 'Gezegenine uzaklık', en: 'Distance to planet' },
  nowSun: { tr: 'Güneş’e uzaklık', en: 'Distance to Sun' },
  nowEarth: { tr: 'Dünya’ya uzaklık', en: 'Distance to Earth' },
  lightTime: { tr: 'Işık süresi (Dünya’dan)', en: 'Light time (from Earth)' },
  facts: { tr: 'Biliyor muydunuz?', en: 'Did you know?' },
  days: { tr: 'gün', en: 'days' },
  hours: { tr: 'saat', en: 'hours' },
  years: { tr: 'yıl', en: 'years' },
  minutes: { tr: 'dk', en: 'min' },
  retro: { tr: 'ters yönde', en: 'retrograde' },
  millionKm: { tr: 'milyon km', en: 'million km' },
  loading: { tr: 'Evren oluşturuluyor…', en: 'Building the universe…' },
  credits: { tr: 'Dokular', en: 'Textures' },
  bodies: { tr: 'Gök cisimleri', en: 'Bodies' },
} as const

export type DictKey = keyof typeof dict

export function useT() {
  const lang = useStore((s) => s.lang)
  return (k: DictKey) => dict[k][lang]
}
