import { useEffect, useState } from 'react'
import { useStore } from '../store'

// Wikipedia sayfa özetinden küçük görsel: https://en.wikipedia.org/api/rest_v1/page/summary/<başlık>
// Görseller Wikimedia Commons'tan gelir; lisansları görsele göre değişir, bu yüzden her görsel sayfasına bağlanır.

interface WikiImage {
  src: string
  /** Standart boyut yoksa kullanılacak özgün küçük görsel */
  fallback: string
  page: string
  file: string | null
}

const cache = new Map<string, Promise<WikiImage | null>>()

function fetchImage(title: string) {
  let p = cache.get(title)
  if (!p) {
    p = fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        const src: string | undefined = j?.thumbnail?.source
        if (!src) return null
        // Wikimedia yalnızca standart küçük görsel genişliklerini (ör. 330, 500, 960) üretir
        const sized = src.replace(/\/(\d+)px-/, '/500px-')
        const m = /\/commons\/(?:thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/([^/]+)/.exec(j.originalimage?.source ?? src)
        return { src: sized, fallback: src, page: j.content_urls?.desktop?.page ?? `https://en.wikipedia.org/wiki/${title}`, file: m ? decodeURIComponent(m[1]) : null }
      })
      .catch(() => null)
    cache.set(title, p)
  }
  return p
}

export function useWikiImage(title: string | null) {
  const [img, setImg] = useState<WikiImage | null>(null)
  useEffect(() => {
    setImg(null)
    if (!title) return
    let alive = true
    fetchImage(title).then((x) => alive && setImg(x))
    return () => {
      alive = false
    }
  }, [title])
  return img
}

/** Panel başında fotoğraf: yüklenmezse hiçbir şey göstermez */
export function WikiPhoto({ title, alt }: { title: string; alt: string }) {
  const lang = useStore((s) => s.lang)
  const img = useWikiImage(title)
  const [tries, setTries] = useState(0)
  useEffect(() => setTries(0), [title])
  if (!img || tries > 1) return null
  const fileUrl = img.file ? `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(img.file)}` : img.page
  return (
    <figure className="wiki-photo">
      <img src={tries === 0 ? img.src : img.fallback} alt={alt} loading="lazy" onError={() => setTries((t) => t + 1)} />
      <figcaption>
        <a href={fileUrl} target="_blank" rel="noreferrer">
          {lang === 'tr' ? 'Görsel ve lisansı: Wikimedia Commons' : 'Image and license: Wikimedia Commons'}
        </a>
      </figcaption>
    </figure>
  )
}
