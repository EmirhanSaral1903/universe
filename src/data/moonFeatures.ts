import type { L } from './bodies'

// Ay yüzeyindeki önemli yerler: selenografik enlem/boylam (derece; kuzey ve doğu pozitif).
// Kaynak: IAU Gezegen Adlandırma Gazetesi (denizler, kraterler) ve görev raporları (iniş noktaları).

export type MoonFeatureKind = 'landing' | 'mare' | 'crater'

export interface MoonFeature {
  id: string
  kind: MoonFeatureKind
  name: L
  lat: number
  lon: number
  /** İnişlerde yıl ve ülke/kurum; diğerlerinde kısa not */
  note: L
}

const s = (tr: string, en: string): L => ({ tr, en })

export const MOON_FEATURES: MoonFeature[] = [
  // ---- İnişler ----
  { id: 'apollo11', kind: 'landing', name: s('Apollo 11', 'Apollo 11'), lat: 0.674, lon: 23.473, note: s('1969 · ABD · Ay’a ilk insanlı iniş (Huzur Denizi)', '1969 · USA · first crewed landing (Sea of Tranquility)') },
  { id: 'apollo12', kind: 'landing', name: s('Apollo 12', 'Apollo 12'), lat: -3.012, lon: -23.422, note: s('1969 · ABD · Surveyor 3’ün yanına indi', '1969 · USA · landed next to Surveyor 3') },
  { id: 'apollo14', kind: 'landing', name: s('Apollo 14', 'Apollo 14'), lat: -3.645, lon: -17.471, note: s('1971 · ABD · Fra Mauro tepeleri', '1971 · USA · Fra Mauro highlands') },
  { id: 'apollo15', kind: 'landing', name: s('Apollo 15', 'Apollo 15'), lat: 26.132, lon: 3.634, note: s('1971 · ABD · ilk Ay aracı (LRV), Hadley Vadisi', '1971 · USA · first lunar rover, Hadley Rille') },
  { id: 'apollo16', kind: 'landing', name: s('Apollo 16', 'Apollo 16'), lat: -8.973, lon: 15.5, note: s('1972 · ABD · Descartes yüksek arazisi', '1972 · USA · Descartes highlands') },
  { id: 'apollo17', kind: 'landing', name: s('Apollo 17', 'Apollo 17'), lat: 20.191, lon: 30.772, note: s('1972 · ABD · şimdilik son insanlı iniş', '1972 · USA · the last crewed landing so far') },
  { id: 'luna9', kind: 'landing', name: s('Luna 9', 'Luna 9'), lat: 7.08, lon: -64.37, note: s('1966 · SSCB · ilk yumuşak iniş ve yüzeyden ilk fotoğraf', '1966 · USSR · first soft landing and first photo from the surface') },
  { id: 'luna16', kind: 'landing', name: s('Luna 16', 'Luna 16'), lat: -0.513, lon: 56.364, note: s('1970 · SSCB · ilk robotik örnek getirme', '1970 · USSR · first robotic sample return') },
  { id: 'luna17', kind: 'landing', name: s('Lunokhod 1', 'Lunokhod 1'), lat: 38.24, lon: -35.0, note: s('1970 · SSCB · başka bir gök cismindeki ilk gezgin', '1970 · USSR · first rover on another world') },
  { id: 'change3', kind: 'landing', name: s('Chang’e 3', 'Chang’e 3'), lat: 44.12, lon: -19.51, note: s('2013 · Çin · Yutu gezgini', '2013 · China · Yutu rover') },
  { id: 'change4', kind: 'landing', name: s('Chang’e 4', 'Chang’e 4'), lat: -45.44, lon: 177.6, note: s('2019 · Çin · uzak yüzdeki ilk iniş (Von Kármán krateri)', '2019 · China · first landing on the far side (Von Kármán crater)') },
  { id: 'change5', kind: 'landing', name: s('Chang’e 5', 'Chang’e 5'), lat: 43.06, lon: -51.92, note: s('2020 · Çin · 1,7 kg örnek getirdi', '2020 · China · returned 1.7 kg of samples') },
  { id: 'change6', kind: 'landing', name: s('Chang’e 6', 'Chang’e 6'), lat: -41.64, lon: -153.99, note: s('2024 · Çin · uzak yüzden ilk örnek', '2024 · China · first samples from the far side') },
  { id: 'chandrayaan3', kind: 'landing', name: s('Chandrayaan-3', 'Chandrayaan-3'), lat: -69.37, lon: 32.32, note: s('2023 · Hindistan · güney kutbu yakınına ilk iniş', '2023 · India · first landing near the south pole') },
  { id: 'slim', kind: 'landing', name: s('SLIM', 'SLIM'), lat: -13.32, lon: 25.25, note: s('2024 · Japonya · hedefin 55 m yakınına hassas iniş', '2024 · Japan · pinpoint landing within 55 m of target') },
  { id: 'im1', kind: 'landing', name: s('Odysseus (IM-1)', 'Odysseus (IM-1)'), lat: -80.13, lon: 1.44, note: s('2024 · ABD · ilk ticari iniş', '2024 · USA · first commercial landing') },
  { id: 'blueghost', kind: 'landing', name: s('Blue Ghost 1', 'Blue Ghost 1'), lat: 18.56, lon: 61.81, note: s('2025 · ABD · Krizler Denizi’ne tam başarılı ticari iniş', '2025 · USA · fully successful commercial landing in Mare Crisium') },

  // ---- Denizler (bazalt ovaları) ----
  { id: 'tranquillitatis', kind: 'mare', name: s('Huzur Denizi', 'Mare Tranquillitatis'), lat: 8.5, lon: 31.4, note: s('Apollo 11’in indiği deniz', 'Where Apollo 11 landed') },
  { id: 'serenitatis', kind: 'mare', name: s('Dinginlik Denizi', 'Mare Serenitatis'), lat: 28.0, lon: 17.5, note: s('', '') },
  { id: 'imbrium', kind: 'mare', name: s('Yağmurlar Denizi', 'Mare Imbrium'), lat: 32.8, lon: -15.6, note: s('Ön yüzün en büyük çarpma havzası', 'The largest impact basin on the near side') },
  { id: 'procellarum', kind: 'mare', name: s('Fırtınalar Okyanusu', 'Oceanus Procellarum'), lat: 18.4, lon: -57.4, note: s('Ay’ın en büyük karanlık ovası', 'The Moon’s largest dark plain') },
  { id: 'crisium', kind: 'mare', name: s('Krizler Denizi', 'Mare Crisium'), lat: 17.0, lon: 59.1, note: s('', '') },
  { id: 'fecunditatis', kind: 'mare', name: s('Bereket Denizi', 'Mare Fecunditatis'), lat: -7.8, lon: 51.3, note: s('', '') },
  { id: 'nectaris', kind: 'mare', name: s('Nektar Denizi', 'Mare Nectaris'), lat: -15.2, lon: 35.5, note: s('', '') },
  { id: 'nubium', kind: 'mare', name: s('Bulutlar Denizi', 'Mare Nubium'), lat: -21.3, lon: -16.6, note: s('', '') },
  { id: 'humorum', kind: 'mare', name: s('Nemler Denizi', 'Mare Humorum'), lat: -24.4, lon: -38.6, note: s('', '') },
  { id: 'frigoris', kind: 'mare', name: s('Soğuk Denizi', 'Mare Frigoris'), lat: 56.0, lon: 1.4, note: s('', '') },
  { id: 'vaporum', kind: 'mare', name: s('Buharlar Denizi', 'Mare Vaporum'), lat: 13.3, lon: 3.6, note: s('', '') },
  { id: 'cognitum', kind: 'mare', name: s('Bilinen Deniz', 'Mare Cognitum'), lat: -10.0, lon: -23.1, note: s('Ranger 7’nin yakından fotoğrafladığı ilk yer', 'First area imaged up close, by Ranger 7') },
  { id: 'orientale', kind: 'mare', name: s('Doğu Denizi', 'Mare Orientale'), lat: -19.4, lon: -92.8, note: s('Halka halka iç içe dağlarla çevrili genç havza', 'A young basin ringed by concentric mountains') },
  { id: 'moscoviense', kind: 'mare', name: s('Moskova Denizi', 'Mare Moscoviense'), lat: 27.3, lon: 147.9, note: s('Uzak yüzdeki birkaç denizden biri', 'One of the few maria on the far side') },

  // ---- Kraterler ve havzalar ----
  { id: 'tycho', kind: 'crater', name: s('Tycho', 'Tycho'), lat: -43.31, lon: -11.36, note: s('86 km · ~108 milyon yaşında; parlak ışınları dolunayda yüzeyin yarısını sarar', '86 km · ~108 million years old; its bright rays wrap half the disc at full Moon') },
  { id: 'copernicus', kind: 'crater', name: s('Copernicus', 'Copernicus'), lat: 9.62, lon: -20.08, note: s('93 km · “Ay’ın kraterlerinin kralı”', '93 km · “monarch of the Moon”') },
  { id: 'kepler', kind: 'crater', name: s('Kepler', 'Kepler'), lat: 8.1, lon: -38.0, note: s('31 km · ışınlı genç krater', '31 km · young rayed crater') },
  { id: 'aristarchus', kind: 'crater', name: s('Aristarchus', 'Aristarchus'), lat: 23.7, lon: -47.4, note: s('40 km · ön yüzün en parlak noktası', '40 km · the brightest spot on the near side') },
  { id: 'plato', kind: 'crater', name: s('Plato', 'Plato'), lat: 51.6, lon: -9.4, note: s('101 km · lavla dolmuş koyu taban', '101 km · dark lava-flooded floor') },
  { id: 'clavius', kind: 'crater', name: s('Clavius', 'Clavius'), lat: -58.4, lon: -14.4, note: s('231 km · SOFIA burada su molekülü buldu (2020)', '231 km · SOFIA detected water molecules here (2020)') },
  { id: 'grimaldi', kind: 'crater', name: s('Grimaldi', 'Grimaldi'), lat: -5.2, lon: -68.6, note: s('', '') },
  { id: 'ptolemaeus', kind: 'crater', name: s('Ptolemaeus', 'Ptolemaeus'), lat: -9.3, lon: -1.9, note: s('', '') },
  { id: 'theophilus', kind: 'crater', name: s('Theophilus', 'Theophilus'), lat: -11.4, lon: 26.4, note: s('', '') },
  { id: 'langrenus', kind: 'crater', name: s('Langrenus', 'Langrenus'), lat: -8.9, lon: 61.0, note: s('', '') },
  { id: 'shackleton', kind: 'crater', name: s('Shackleton', 'Shackleton'), lat: -89.9, lon: 0, note: s('Güney kutbunda; tabanı hiç güneş görmez, buz içerebilir', 'At the south pole; its floor never sees sunlight and may hold ice') },
  { id: 'tsiolkovskiy', kind: 'crater', name: s('Tsiolkovsky', 'Tsiolkovskiy'), lat: -20.4, lon: 129.1, note: s('Uzak yüzde koyu tabanlı büyük krater', 'Large dark-floored crater on the far side') },
  { id: 'spa', kind: 'crater', name: s('Güney Kutbu–Aitken Havzası', 'South Pole–Aitken Basin'), lat: -53, lon: -169, note: s('~2.500 km · Güneş Sistemi’nin bilinen en büyük çarpma havzalarından', '~2,500 km · one of the largest known impact basins in the Solar System') },
]
