import type { L } from './bodies'
import type { MoonFeature } from './moonFeatures'

// Mars yüzeyindeki önemli yerler: gezegen merkezli enlem ve doğu boylamı (derece).
// Kaynak: IAU Gezegen Adlandırma Gazetesi ve görev raporları (iniş noktaları).

const s = (tr: string, en: string): L => ({ tr, en })

export const MARS_FEATURES: MoonFeature[] = [
  // ---- İnişler ve gezginler ----
  { id: 'mars3', kind: 'landing', name: s('Mars 3', 'Mars 3'), lat: -45, lon: -158, note: s('1971 · SSCB · ilk yumuşak iniş; 20 saniye sonra sustu', '1971 · USSR · first soft landing; went silent after 20 seconds') },
  { id: 'viking1', kind: 'landing', name: s('Viking 1', 'Viking 1'), lat: 22.27, lon: -47.95, note: s('1976 · ABD · yüzeyden ilk renkli fotoğraflar, 6 yıl çalıştı', '1976 · USA · first colour photos from the surface, worked for 6 years') },
  { id: 'viking2', kind: 'landing', name: s('Viking 2', 'Viking 2'), lat: 47.64, lon: 134.29, note: s('1976 · ABD · Utopia ovasında kırağı fotoğrafladı', '1976 · USA · photographed frost in Utopia Planitia') },
  { id: 'pathfinder', kind: 'landing', name: s('Pathfinder · Sojourner', 'Pathfinder · Sojourner'), lat: 19.13, lon: -33.22, note: s('1997 · ABD · Mars’taki ilk gezgin', '1997 · USA · the first rover on Mars') },
  { id: 'spirit', kind: 'landing', name: s('Spirit', 'Spirit'), lat: -14.57, lon: 175.47, note: s('2004 · ABD · Gusev kraterinde 7,7 km yol aldı', '2004 · USA · drove 7.7 km in Gusev crater') },
  { id: 'opportunity', kind: 'landing', name: s('Opportunity', 'Opportunity'), lat: -1.95, lon: -5.53, note: s('2004 · ABD · 90 günlük görev 14 yıl sürdü, 45 km', '2004 · USA · a 90-day mission that lasted 14 years and 45 km') },
  { id: 'phoenix', kind: 'landing', name: s('Phoenix', 'Phoenix'), lat: 68.22, lon: -125.75, note: s('2008 · ABD · toprağın altında su buzunu kazıp buldu', '2008 · USA · dug up water ice just below the soil') },
  { id: 'curiosity', kind: 'landing', name: s('Curiosity', 'Curiosity'), lat: -4.59, lon: 137.44, note: s('2012 · ABD · Gale kraterinde Sharp Dağı’na tırmanıyor', '2012 · USA · climbing Mount Sharp in Gale crater') },
  { id: 'insight', kind: 'landing', name: s('InSight', 'InSight'), lat: 4.5, lon: 135.62, note: s('2018 · ABD · 1.300’den fazla Mars depremi kaydetti', '2018 · USA · recorded over 1,300 marsquakes') },
  { id: 'perseverance', kind: 'landing', name: s('Perseverance · Ingenuity', 'Perseverance · Ingenuity'), lat: 18.44, lon: 77.45, note: s('2021 · ABD · eski göl yatağında örnek topluyor; Ingenuity başka gezegendeki ilk motorlu uçuşu yaptı', '2021 · USA · collecting samples in an ancient lake bed; Ingenuity made the first powered flight on another planet') },
  { id: 'zhurong', kind: 'landing', name: s('Tianwen-1 · Zhurong', 'Tianwen-1 · Zhurong'), lat: 25.07, lon: 109.93, note: s('2021 · Çin · Çin’in ilk Mars gezgini', '2021 · China · China’s first Mars rover') },

  // ---- Volkanlar, kanyonlar ve havzalar ----
  { id: 'olympus', kind: 'mare', name: s('Olympus Dağı', 'Olympus Mons'), lat: 18.65, lon: -133.8, note: s('~22 km · Güneş Sistemi’nin en yüksek volkanı', '~22 km · the tallest volcano in the Solar System') },
  { id: 'tharsis', kind: 'mare', name: s('Tharsis Dağları', 'Tharsis Montes'), lat: 1.5, lon: -113, note: s('Üç dev kalkan volkan: Arsia, Pavonis, Ascraeus', 'Three giant shield volcanoes: Arsia, Pavonis, Ascraeus') },
  { id: 'valles', kind: 'mare', name: s('Mariner Vadileri', 'Valles Marineris'), lat: -13.9, lon: -59.2, note: s('~4.000 km uzunluk, 7 km derinlik', '~4,000 km long and up to 7 km deep') },
  { id: 'noctis', kind: 'mare', name: s('Gece Labirenti', 'Noctis Labyrinthus'), lat: -6.9, lon: -101.9, note: s('', '') },
  { id: 'elysium', kind: 'mare', name: s('Elysium Dağı', 'Elysium Mons'), lat: 25.02, lon: 147.21, note: s('', '') },
  { id: 'hellas', kind: 'mare', name: s('Hellas Havzası', 'Hellas Planitia'), lat: -42.4, lon: 70.5, note: s('~2.300 km · Mars’ın en derin çukuru (−7 km)', '~2,300 km · the deepest point on Mars (−7 km)') },
  { id: 'argyre', kind: 'mare', name: s('Argyre Havzası', 'Argyre Planitia'), lat: -49.7, lon: -42.9, note: s('', '') },
  { id: 'utopia', kind: 'mare', name: s('Utopia Ovası', 'Utopia Planitia'), lat: 46.7, lon: 117.5, note: s('Güneş Sistemi’nin bilinen en büyük çarpma havzası', 'The largest known impact basin in the Solar System') },
  { id: 'acidalia', kind: 'mare', name: s('Acidalia Ovası', 'Acidalia Planitia'), lat: 46.7, lon: -22, note: s('', '') },
  { id: 'syrtis', kind: 'mare', name: s('Syrtis Major', 'Syrtis Major'), lat: 8.4, lon: 69.5, note: s('Teleskopla görülen ilk Mars yüzey ayrıntısı (Huygens, 1659)', 'The first Martian feature seen through a telescope (Huygens, 1659)') },
  { id: 'boreum', kind: 'mare', name: s('Kuzey kutup başlığı', 'North polar cap'), lat: 86, lon: 15, note: s('Su buzu; kışın üstünü kuru buz örter', 'Water ice, coated with dry ice in winter') },
  { id: 'australe', kind: 'mare', name: s('Güney kutup başlığı', 'South polar cap'), lat: -85, lon: 160, note: s('', '') },

  // ---- Kraterler ----
  { id: 'gale', kind: 'crater', name: s('Gale', 'Gale'), lat: -5.4, lon: 137.8, note: s('154 km · ortasında 5 km’lik Sharp Dağı', '154 km · with 5 km high Mount Sharp at its centre') },
  { id: 'jezero', kind: 'crater', name: s('Jezero', 'Jezero'), lat: 18.38, lon: 77.58, note: s('45 km · eski bir göl ve nehir deltası', '45 km · an ancient lake with a river delta') },
  { id: 'gusev', kind: 'crater', name: s('Gusev', 'Gusev'), lat: -14.5, lon: 175.4, note: s('', '') },
  { id: 'endeavour', kind: 'crater', name: s('Endeavour', 'Endeavour'), lat: -2.3, lon: -5.2, note: s('', '') },
  { id: 'huygensM', kind: 'crater', name: s('Huygens', 'Huygens'), lat: -13.9, lon: 55.6, note: s('', '') },
  { id: 'schiaparelli', kind: 'crater', name: s('Schiaparelli', 'Schiaparelli'), lat: -2.7, lon: 16.7, note: s('', '') },
]
