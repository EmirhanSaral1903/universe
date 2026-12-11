# universe

Tarayıcıda çalışan interaktif 3B evren haritası. İlk aşama: **Güneş Sistemi**.

- Gezegenler JPL yörünge elemanlarıyla hesaplanan **gerçek konumlarında**
- 16 büyük uydu **gerçek konumlarında** (Ay: analitik seri; diğerleri: JPL Horizons verisi)
- Gezegen eksenleri IAU kutup yönlerinde (halkalar ve uydu yörüngeleri gerçek düzlemlerinde)
- Tıklayınca ayrıntılı bilgi paneli, canlı uzaklıklar
- Zaman kontrolü (gerçek zaman → 1 yıl/sn, geri sarma, tarih)
- Türkçe / İngilizce arayüz

## Çalıştırma

```bash
npm install
npm run dev
```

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

## Teknoloji

Vite · React · TypeScript · Three.js · React Three Fiber · drei · postprocessing · Zustand

## Kaynaklar

- Fiziksel veriler: NASA Planetary Fact Sheet, NASA Solar System Exploration
- Yörünge elemanları: JPL *Approximate Positions of the Planets* (E. M. Standish)
- Uydu efemerisi: [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/); Ay: P. Schlyter, *How to compute planetary positions*
- Kutup yönleri: IAU WGCCRE 2015 (Archinal ve ark., 2018)
- Gezegen dokuları: [Solar System Scope](https://www.solarsystemscope.com/textures/) — CC BY 4.0
