// JPL SSD API'leri tarayıcıya CORS başlığı göndermez: yalnızca iki uç nokta için
// küçük bir aktarıcı. Vercel'de /api/jpl olarak çalışır; geliştirmede Vite aynı işleyiciyi kullanır.
// Kullanıcının konumu buradan geçmez: istemci yalnızca yer merkezli efemeris ister.

interface Req { url?: string }
interface Res { statusCode: number; setHeader(k: string, v: string): void; end(b?: string): void }

const TARGETS: Record<string, string> = {
  cad: 'https://ssd-api.jpl.nasa.gov/cad.api',
  horizons: 'https://ssd.jpl.nasa.gov/api/horizons.api',
}

export default async function handler(req: Req, res: Res) {
  const url = new URL(req.url ?? '/', 'http://local')
  const target = TARGETS[url.searchParams.get('api') ?? '']
  if (!target) {
    res.statusCode = 400
    res.setHeader('Content-Type', 'application/json')
    res.end('{"error":"unknown api"}')
    return
  }
  url.searchParams.delete('api')
  try {
    const r = await fetch(`${target}?${url.searchParams}`, { headers: { 'User-Agent': 'evren-sky-app' } })
    const body = await r.text()
    res.statusCode = r.status
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Access-Control-Allow-Origin', '*')
    // Yaklaşma listesi saatte bir, efemeris günde bir değişir: kenar önbelleği yeterli
    res.setHeader('Cache-Control', r.ok ? 'public, s-maxage=3600, stale-while-revalidate=86400' : 'no-store')
    res.end(body)
  } catch {
    res.statusCode = 502
    res.setHeader('Content-Type', 'application/json')
    res.end('{"error":"upstream"}')
  }
}
