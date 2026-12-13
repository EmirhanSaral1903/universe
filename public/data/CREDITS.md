# Veri kaynakları

- `stars.json` — [HYG Database v4.1](https://github.com/astronexus/HYG-Database), David Nash / astronexus.
  Lisans: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Bu dosya HYG verisinden süzülerek
  (V ≤ 6,5 ve 25 parsek içindeki yıldızlar, seçili sütunlar) üretilmiş türev bir veridir ve aynı lisansla paylaşılır.
- `constellation-lines.json` — [d3-celestial](https://github.com/ofrohn/d3-celestial), Olaf Frohn.
  Lisans: BSD-3-Clause. Koordinatlar 0–360° aralığına çevrildi.

Her ikisi de `scripts/build-stars.mjs` ile üretilir.

- `exoplanets.json` — [NASA Exoplanet Archive](https://exoplanetarchive.ipac.caltech.edu/), Planetary Systems
  Composite Parameters tablosu (NASA/Caltech-IPAC). Kamu malı veri; NASA Exoplanet Archive'a atıf yapılır.
  `scripts/build-exoplanets.mjs` ile üretilir: konak yıldızlar `stars.json` ile eşleştirilir, katalogda olmayanlar
  (çoğu sönük Kepler ve TESS yıldızı) yeni yıldız olarak eklenir.

- `galaxies.bin` — [2MASS Redshift Survey](https://doi.org/10.1088/0067-0049/199/2/26) (Huchra ve ark. 2012, ApJS 199, 26),
  VizieR J/ApJS/199/26. `scripts/build-galaxies.mjs` ile üretilir: konumlar Hubble yasasıyla (H0 = 70 km/s/Mpc),
  yakın galaksilerde ölçülmüş uzaklıklarla.

- `spacecraft.json` — [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/) (NASA/JPL) uzay aracı efemerisleri.
  `scripts/fetch-spacecraft.mjs` ile üretilir.

- `comets.json`: JPL Small-Body Database (SBDB) yörünge elemanları ve toplam parlaklık parametreleri; `scripts/fetch-comets.mjs` ile üretilir. Ünlü kuyruklu yıldızların parlaklığı gözlenen en yüksek değere göre ayarlanır.
