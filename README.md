# universe

Tarayıcıda çalışan interaktif 3B evren haritası. İlk aşama: **Güneş Sistemi**.

- Gezegenler JPL yörünge elemanlarıyla hesaplanan **gerçek konumlarında**
- Güneş, 8 gezegen ve 16 büyük uydu; tıklayınca ayrıntılı bilgi paneli
- Zaman kontrolü (gerçek zaman → 1 yıl/sn, geri sarma, tarih)
- Türkçe / İngilizce arayüz

## Çalıştırma

```bash
npm install
npm run dev
```

## Teknoloji

Vite · React · TypeScript · Three.js · React Three Fiber · drei · postprocessing · Zustand

## Kaynaklar

- Fiziksel veriler: NASA Planetary Fact Sheet, NASA Solar System Exploration
- Yörünge elemanları: JPL *Approximate Positions of the Planets* (E. M. Standish)
- Gezegen dokuları: [Solar System Scope](https://www.solarsystemscope.com/textures/) — CC BY 4.0
