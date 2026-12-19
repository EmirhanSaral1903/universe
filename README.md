# universe

**Canlı:** https://universe-blush-phi.vercel.app/

Tarayıcıda çalışan interaktif 3B evren haritası. Beş görünüm var: **Güneş Sistemi**, **Yıldız Komşuluğu**, **Samanyolu Galaksisi**, **Kozmos** ve **Gökyüzü**.
Bunları Dünya'dan gözlemlenebilir evrenin sınırına kadar uzanan **rehberli turlar** birbirine bağlar.

### Güneş Sistemi

- Gezegenler JPL yörünge elemanlarıyla hesaplanan **gerçek konumlarında**
- 16 büyük uydu **gerçek konumlarında** (Ay: analitik seri; diğerleri: JPL Horizons verisi)
- Gezegen eksenleri IAU kutup yönlerinde (halkalar ve uydu yörüngeleri gerçek düzlemlerinde)
- Tıklayınca ayrıntılı bilgi paneli, canlı uzaklıklar
- Zaman kontrolü (gerçek zaman → 1 yıl/sn, geri sarma, tarih)
- **Gerçek ölçek modu**: görsel olarak sıkıştırılmış ölçekten gerçek uzaklık/boyut oranlarına yumuşak geçiş
- Arka planda **gerçek gökyüzü**: çıplak gözle görülen ~8.900 yıldız gerçek konumlarında, galaktik düzleme
  hizalı Samanyolu, isteğe bağlı takımyıldız çizgileri
- **Uzay araçları**: Voyager 1–2, Pioneer 10–11, New Horizons, Parker Solar Probe, Europa Clipper, JWST, Juno,
  JUICE, BepiColombo, Psyche, Lucy, Hera, Solar Orbiter ve OSIRIS-APEX JPL Horizons verisiyle gerçek konumlarında;
  kat edilen ve kalan yörünge, Güneş'e/Dünya'ya uzaklık, sinyal gecikmesi, hız ve görev süresi canlı olarak;
  tıklanabilir **görev çizelgesi** (yakın geçişler, varışlar, planlanan olaylar)
- **Ay ve Mars yüzeyi**: Ay seçiliyken 17 iniş yeri (Apollo, Luna, Chang'e, Chandrayaan-3, SLIM…), denizler ve
  kraterler; Mars seçiliyken 11 iniş yeri ve gezgin (Viking, Sojourner, Spirit, Opportunity, Curiosity,
  Perseverance, Zhurong…), Olympus Dağı, Mariner Vadileri, Hellas gibi yerler — hepsi gerçek koordinatlarında;
  Mars normal hızlarda IAU ana meridyenine göre gerçek yönünde döner
- **Mars gezginleri**: Perseverance ve Curiosity'nin güncel sol'ü, konumu ve aldığı yol (JPL harita katmanı),
  NASA ham görüntü akışından farklı kameralardan son fotoğraflar; yüzeydeki işaretler gezginlerin son konumunda
- **Hohmann transferi** (🚀 Yolculuk): Venüs, Mars, Jüpiter ve Satürn'e en az yakıtlı yolculuk; uygulamanın
  efemerisinden çözülen sonraki fırlatma pencereleri, süre, faz açısı ve Δv; transfer yayında ilerleyen araç
- **Işık hızı** (⚡): Güneş'ten ya da Dünya'dan Proxima Centauri'ye ışıkla yolculuk; sayaç ve gerçek
  uzaklıklardan kilometre taşları (Ay 1,3 sn, Mars dakikalar, heliyopoz, Voyager 1, Oort bulutu, Proxima 4,25 yıl)
- **Küçük cisimler**: JPL SBDB'den ~86.000 asteroit ve Kuiper kuşağı cismi GPU'da gerçek yörüngelerinde
  (ana kuşak, Truva asteroitleri, Kuiper kuşağı); cüce gezegenler, adlı asteroitler, iyon ve toz kuyruklu
  kuyruklu yıldızlar ('Oumuamua, Borisov gibi yıldızlararası ziyaretçiler dahil)
- **Dünya yörüngesindeki uydular**: CelesTrak'tan ~17.000 aktif uydu (J2 ve sürtünmeli Kepler yayılımı);
  ISS, Tiangong, Hubble, Türksat 6A, İMECE, GPS ve GOES-19 için ayrıntılı panel; Dünya yıldız zamanına göre döner

### Yıldız Komşuluğu
- ~11.600 yıldız (V ≤ 6,5 + 25 parsek içindeki tüm yıldızlar) Güneş'ten gerçek 3B uzaklıklarında (1 birim = 1 ışık yılı)
- Parlaklıklar kameranın bulunduğu yerden hesaplanır: yıldızlar arasında uçtukça değişir
- Tıklayınca bilgi paneli: uzaklık, tayf türü, sıcaklık, ışınım gücü, tahmini yarıçap, takımyıldız, katalog adları
- En yakın ve en parlak yıldız listeleri
- **Ötegezegenler**: NASA Exoplanet Archive'dan ~6.500 doğrulanmış gezegen ve ~4.900 konak yıldız;
  gezegen araması, keşif yöntemi/yılı, yaşanabilir bölge ve yörünge şeması
- Konak yıldıza yaklaşınca sistem **3B olarak** açılır: gerçek yarı büyük eksen, dışmerkezlik ve periyotlarla dönen
  gezegenler, yaşanabilir bölge halkası; geçiş (transit) yöntemiyle bulunan sistemler Güneş'ten yandan görünecek şekilde yönlenir

### Samanyolu Galaksisi
- yüz binlerce parçacıktan oluşan çubuklu sarmal galaksi modeli: şişkinlik, çubuk, dört ana kol, Orion Kolu,
  HII bölgeleri ve toz şeritleri; galaktik koordinat sistemine göre doğru yönde (1 birim = 100 ışık yılı)
- Kollar Reid ve ark. (2019) maser ölçümlerine dayalı log-sarmallardır; gözlenemeyen uzak taraf görsel olarak tamamlanmıştır
- Güneş'in konumu, Sagittarius A*, bulutsular, kümeler ve uydu galaksiler tıklanabilir
- **Yerel Grup**: Andromeda (M31), Üçgen (M33), M32, M110 ve cüce galaksiler gerçek yön ve uzaklıklarında;
  sarmalların diskleri gökyüzündeki gerçek eğiklik ve konum açılarına göre yönlendirilmiştir
- **Messier nesneleri**: küresel kümeler, açık kümeler ve bulutsular 3B konumlarında

### Kozmos
- 2MASS Redshift Survey'den ~43.500 gerçek galaksi 3B konumlarında (1 birim = 1 milyon ışık yılı);
  kozmik ağ, duvarlar ve boşluklar doğrudan veriden görünür
- Uzaklıklar Hubble yasasıyla (H₀ = 70); yakın galaksilerde ölçülmüş uzaklıklar kullanılır
- Yerel Grup, M81, Erboğa A, Başak, Fornaks, Hydra–Erboğa kümeleri, Büyük Çekici, Laniakea Üstkümesi,
  Perseus–Balık, Saç, Shapley, Çoban Boşluğu, Sloan Büyük Duvarı tıklanabilir
- Gözlemlenebilir evrenin sınırı (46,5 milyar ışık yılı) ve kozmik mikrodalga arka plan küresi;
  2MRS'in ötesindeki büyük ölçekli yapı görsel temsildir

### Gökyüzü
- **Bu gece**: panelin ilk sekmesi; seçilen yerden bu gecenin karanlık saatleri ve görülebilecek her şey saat
  sırasıyla: Ay, gezegenlerin görünür aralığı, ISS/Tiangong geçişleri, Algol'ün kararması, meteor yağmuru,
  tutulma, parlak kuyruklu yıldızlar ve öne çıkan Messier nesneleri; dokununca o ana ve yöne gider,
  hatırlatıcı kurulur, liste paylaşılır. **Bulut tahmini** (Open-Meteo, önümüzdeki 15 gün): her satırda o saatin
  göğü, gecenin özeti ve en iyi gözlem aralığı (gök açık, mümkünse Ay yokken)
- Seçilen şehirden (ya da konumundan) ve saatten **gerçek gökyüzü**: yıldızlar, gezegenler, evreli Ay, Güneş
- Gündüz, alacakaranlık ve gece gök rengi; geceleri Samanyolu ve takımyıldızlar; ufuk ve yön işaretleri
- **110 Messier nesnesi** tür simgeleriyle (galaksi, bulutsu, küme); uzaklık, parlaklık, görünen boyut,
  şu anki yükseklik ve nasıl görüleceği; Wikimedia Commons fotoğrafı; aramada `M13`, `NGC 6720` gibi adlar
- **Uydu geçişleri**: ISS, Tiangong ve Hubble'ın seçilen yerden 7 günlük geçişleri (görünürlük, parlaklık, yön);
  geçişe tıklayınca gökyüzünde izi ve uydunun kendisi
- **Takvim**: önümüzdeki 10 yılın Güneş ve Ay tutulmaları (buradan görünürlük, örtülme, saatler; gökyüzünde
  kararan gün ışığı ve bakır renkli Ay ile canlandırma), meteor yağmurları (beklenen sayı, Ay ışığı, radyanttan
  dağılan kayan yıldızlar), gezegen olayları (karşı konum, en büyük uzanım, yakınlaşma) ve **kuyruklu yıldızlar**
  (JPL'den güncel liste, beklenen parlaklık, buradan en iyi gece; Hale–Bopp, NEOWISE, Tsuchinshan–ATLAS gibi
  geçmişin büyükleri; gökyüzünde iyon ve toz kuyruklarıyla)
- **Değişen yıldızlar**: Algol, Mira, δ Cephei ve Betelgeuse'ün parlaklığı tarihe göre değişir; takvimde ışık
  eğrileri ve Algol'ün buradan görülebilen kararmaları
- **Yakın geçiş asteroitleri**: JPL Close Approach verisinden önümüzdeki 60 günde Dünya'ya yaklaşanlar
  (Ay uzaklığı cinsinden, çap tahmini); seçilen asteroidin gökteki izi JPL Horizons efemerisinden, paralaks
  bulunduğun yere göre tarayıcıda düzeltilir (konum gönderilmez)
- **Hatırlatıcılar**: geçiş, tutulma, meteor yağmuru, gezegen olayı ve kuyruklu yıldız için 🔕 ile bildirim
  (uygulama açıkken) ya da 📅 ile alarmlı takvim dosyası (.ics)
- **Göğe tut**: telefonda yön sensörü ve pusulayla, telefonu çevirdiğin yöndeki gökyüzü; 📷 ile arka kameranın
  canlı görüntüsü gökyüzünün arkasında (görüntü cihazda kalır)
- **Işık kirliliği**: Bortle 1–9 kaydırıcısı; görülebilen en sönük yıldız, Samanyolu'nun kayboluşu, şehir
  parlaklığı ve ufkun üstündeki yıldız sayısı; dar görüş açısında dürbün etkisi
- **Başka dünyalardan gökyüzü**: Ay, Mars ve Titan'dan bakış (IAU dönme elemanları). Mars'ta sarı-kahve gündüz,
  mavi gün batımı, batıdan doğan Phobos; Ay'da kara gök ve gökte asılı, evreli Dünya; Titan'da turuncu pus
- **Yıldızların öz hareketi**: göğü ±100.000 yıl kaydır; yıldızlar uzaydaki gerçek hızlarıyla ilerler,
  takımyıldızlar biçim değiştirir, yaklaşan yıldızlar parlaklaşır
- Dar görüş açısında gezegenler gerçek boyutlu disk, Jüpiter'in Galileo uyduları ve Titan görünür;
  ufuk çerçevesi presesyonu (Yer ekseninin yalpalaması) hesaba katar
- **Gökte bul** oyunu: ufkun üstündeki yıldız, gezegen ve Messier nesnelerinden 8 hedef; bakışı (ya da telefonu)
  hedefe çevir, puan ve en iyi skor
- **Gözlem günlüğü**: gördüklerini işaretle (zaman ve yerle, cihazda saklanır), Messier maratonu ilerlemesi
  (110 kutu), CSV indirme
- **Teleskop görünümü**: dürbün, mercekli, Newton, Dobson ve SCT; göz merceğine göre büyütme, gerçek görüş alanı,
  sınır parlaklık (ışık kirliliği dahil) ve çıkış göz bebeği; Newton'da ters, zenit aynalı aletlerde aynalı görüntü

### Boyut karşılaştırma
- Nötron yıldızından VY Canis Majoris'e 28 cisim yan yana gerçek oranlarında; çap ve hacim oranı,
  basamak basamak büyütme
- Gezegen, yıldız, galaksi ve Messier panellerinde **oraya yolculuk** süreleri: ışık, Parker Güneş Sondası,
  Voyager 1 ve yolcu uçağı hızıyla

### Rehberli turlar
- **Dünya'dan evrenin sınırına** (12 adım), **Gezegenler turu**, **Başka dünyalar** (ötegezegenler),
  **Küçükten büyüğe** (boyut karşılaştırması), **Bu gece gökyüzü** (konuma ve tarihe göre o gece görülebilecekler) ve
  **Tarihî gök olayları** (1054 süpernovası, Galileo'nun Jüpiter uyduları 1610, Halley 1910, 1999 tam Güneş tutulması —
  o günün yerinden ve saatinden)
- Adımlar kendiliğinden ilerler; duraklatma, ← / → ve Esc ile kontrol
- Doğrudan bağlantı: `?tour=edge`, `?tour=planets`, `?tour=worlds`, `?tour=sizes`, `?tour=tonight`, `?tour=history`

İlk açılışta kısa bir karşılama dört başlangıç noktası ve kullanım ipuçları sunar (araç çubuğundaki **?** ile
yeniden açılır). Türkçe / İngilizce arayüz. Telefonda liste ve gökyüzü paneli alttan açılır; uygulama ana ekrana eklenebilir
(PWA) ve bir kez açıldıktan sonra bağlantı olmadan da çalışır. **Paylaş** menüsü zamanı, gözlem yerini ve bakış
yönünü içeren bir bağlantı ya da ekran görüntüsü verir. Zayıf cihazlarda **düşük güç modu** (🔋) kendiliğinden açılır.

## Çalıştırma

```bash
npm install
npm run dev
```

## Testler

```bash
npm test
```

Tutulmaları, gezegen olaylarını, meteor doruklarını, kuyruklu yıldız konumlarını ve gökyüzü geometrisini bilinen
sonuçlarla karşılaştırır (ağ bağlantısı gerekmez).

```bash
npm run build
npx playwright install chromium   # bir kez
npm run test:e2e
```

Tarayıcı testleri (`e2e/`, Playwright) derlenmiş uygulamayı başsız Chromium'da açar: beş görünümü (Güneş Sistemi,
Yıldızlar, Galaksi, Kozmos, Gökyüzü), Bu gece ve Takvim sekmelerini, teleskop görünümünü, Hohmann transferini,
ışık hızında yolculuğu, boyut karşılaştırmayı, Mars panelini, turu ve karşılama ekranını dener. Konsolda hata
çıkmamalı, tuval boş kalmamalıdır. Dış ağ istekleri bilerek engellenir: testler ağa bağlı değildir ve
veri kaynakları yanıt vermediğinde uygulamanın sessizce toparlandığı da denenmiş olur.

GitHub Actions her gönderimde tür denetimi, derleme, birim ve tarayıcı testlerini çalıştırır (başarısız tarayıcı
testinin izi indirilebilir olarak saklanır); her pazartesi uydu ve kuyruklu yıldız verisini, ayda bir uzay aracı yörüngelerini yenileyip gönderir
(`.github/workflows/refresh-data.yml`, elle de başlatılabilir).

## Doğruluk

`node scripts/validate-ephemeris.mjs` hesaplanan konumları JPL Horizons ile karşılaştırır
(2015–2040 arası örnek tarihler, merkez cisimden bakıldığında açısal hata):

| Cisim | Tipik hata |
| --- | --- |
| Gezegenler | ≤ 0,12° |
| Ay | ≤ 0,05° |
| Galileo uyduları, Titan, Rhea, Iapetus, Uranüs uyduları, Triton | ≤ 0,2° (Io/Europa ≤ 1,4°) |
| Phobos, Enceladus | ≤ 1,5° |
| Mimas (Tethys rezonansı) | ≤ 6° |

Uydu verisi `node scripts/fetch-moon-ephemeris.mjs` ile yeniden üretilebilir (2000–2050 yıllık epoklar).

Yıldız verisi `node scripts/build-stars.mjs <hygdata_v41.csv> <constellations.lines.json>` ile üretilir.
Yıldız sıcaklıkları tayf türünden (Pecaut & Mamajek 2013), toplam ışınım gücü bolometrik düzeltmeyle
(Torres 2010), yarıçap Stefan–Boltzmann bağıntısıyla tahmin edilir.

Diğer veri dosyaları:

- Ötegezegenler: `node scripts/build-exoplanets.mjs <pscomppars.csv>` (önce `build-stars.mjs`)
- Galaksiler: `node scripts/build-galaxies.mjs <2mrs.tsv>`
- Uzay araçları: `node scripts/fetch-spacecraft.mjs` (JPL Horizons API; sıkıştırılmış ikili `spacecraft.bin`,
  biçim `scripts/spacecraft-pack.mjs` içinde)
- Küçük cisimler: `node scripts/build-small-bodies.mjs` (JPL SBDB API)
- Kuyruklu yıldızlar: `node scripts/fetch-comets.mjs` (JPL SBDB API)
- Gezegen dokuları: `node scripts/make-webp.mjs` (Solar System Scope JPG/PNG → WebP, %57 daha küçük)
- Yapay uydular: `node scripts/fetch-satellites.mjs` (CelesTrak; uygulama önce canlı veriyi dener, olmazsa bu
  anlık görüntüyü kullanır; haftalık iş akışı yeniler)

İndirme sorguları her betiğin başındaki açıklamadadır.

## Teknoloji

Vite · React · TypeScript · Three.js · React Three Fiber · drei · postprocessing · Zustand

## Kaynaklar

- Fiziksel veriler: NASA Planetary Fact Sheet, NASA Solar System Exploration
- Yörünge elemanları: JPL *Approximate Positions of the Planets* (E. M. Standish)
- Uydu efemerisi: [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/); Ay: P. Schlyter, *How to compute planetary positions*
- Kutup yönleri: IAU WGCCRE 2015 (Archinal ve ark., 2018)
- Gezegen dokuları: [Solar System Scope](https://www.solarsystemscope.com/textures/) — CC BY 4.0
- Yıldız kataloğu: [HYG Database v4.1](https://github.com/astronexus/HYG-Database) — CC BY-SA 4.0
  (`public/data/stars.json` bu verinin türevidir ve aynı lisansla paylaşılır)
- Sarmal kol modeli: Reid ve ark. 2019, ApJ 885, 131; Güneş–merkez uzaklığı: GRAVITY 2019
- Takımyıldız çizgileri: [d3-celestial](https://github.com/ofrohn/d3-celestial) — BSD-3-Clause
- Ötegezegenler: [NASA Exoplanet Archive](https://exoplanetarchive.ipac.caltech.edu/) (NASA/Caltech-IPAC)
- Uzay aracı konumları: [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/)
- Galaksiler: 2MASS Redshift Survey, Huchra ve ark. 2012, ApJS 199, 26 ([VizieR](https://vizier.cds.unistra.fr/viz-bin/VizieR?-source=J/ApJS/199/26))
- Laniakea: Tully ve ark. 2014, Nature 513, 71
- Asteroitler ve kuyruklu yıldızlar: [JPL Small-Body Database](https://ssd.jpl.nasa.gov/tools/sbdb_query.html)
- Yapay uydular: [CelesTrak](https://celestrak.org/) GP verisi
- Messier kataloğu: SEDS Messier verisi ve Wikipedia *Messier object* tablosu
- Meteor yağmurları: Uluslararası Meteor Örgütü (IMO) takvimi
- Ay yüzey adları: IAU Gezegen Adlandırma Gazetesi; iniş noktaları görev raporlarından
- Kuyruklu yıldızlar: [JPL SBDB](https://ssd.jpl.nasa.gov/tools/sbdb_query.html); ünlülerin parlaklığı gözlenen en yüksek değere göre ayarlanmıştır
- Değişen yıldız efemerisleri: GCVS (Samus ve ark.); Betelgeuse için kaba model
- Yakın geçişler: [JPL SBDB Close Approach Data API](https://ssd-api.jpl.nasa.gov/doc/cad.html) ve
  [JPL Horizons API](https://ssd-api.jpl.nasa.gov/doc/horizons.html) (CORS için `api/jpl.ts` aktarıcısı)
- Bulut tahmini: [Open-Meteo](https://open-meteo.com/) (CC BY 4.0); konum ~1 km'ye yuvarlanarak gönderilir
- Mars gezginleri: NASA/JPL-Caltech ham görüntü akışları ve MMGIS yol noktası katmanları
- Messier fotoğrafları: Wikipedia sayfa özetleri üzerinden Wikimedia Commons (lisanslar görsele göre değişir; her görsel kaynağına bağlanır)
- `src/vendor/drei-html.js`: @react-three/drei `Html` bileşeninin küçük bir düzeltmeyle kopyası (MIT)

## Lisans

Kod [MIT](LICENSE) lisansıyla dağıtılır. Üçüncü taraf veri, görsel ve kütüphaneler kendi lisanslarına tabidir.
