import { useEffect, useRef, useState } from 'react'
import { useCatalog } from '../data/stars'
import { altAz, compass, observerAU } from '../lib/sky'
import { gameNow, pickTargets, ROUND } from '../lib/skyGame'
import { clock, siteFrame, skyLook, skySite, useStore } from '../store'

const KIND: Record<string, { tr: string; en: string }> = {
  star: { tr: 'yıldız', en: 'star' },
  planet: { tr: 'gezegen', en: 'planet' },
  dso: { tr: 'derin uzay', en: 'deep sky' },
}

/** Gökyüzü panelindeki "Bul" sekmesi: oyunu başlatır, skoru ve sonuçları gösterir */
export function SkyGamePanel() {
  const lang = useStore((s) => s.lang)
  const tr = lang === 'tr'
  const game = useStore((s) => s.skyGame)
  const start = useStore((s) => s.startSkyGame)
  const end = useStore((s) => s.endSkyGame)
  const cat = useCatalog()
  const best = Number(localStorage.getItem('skyGameBest') ?? 0)
  const [empty, setEmpty] = useState(false)

  const begin = () => {
    const st = useStore.getState()
    const site = skySite(st)
    const f = siteFrame(clock.jd)
    // Gece ya da havasız Ay'daysa sönük yıldızlar ve derin uzay nesneleri de hedef olur
    const sunAlt = altAz(observerAU(site.world, f, clock.jd).negate().normalize(), f).alt
    const nightish = sunAlt < -8 || site.world === 'moon'
    const targets = pickTargets(cat, site.world, f, clock.jd, nightish)
    setEmpty(targets.length === 0)
    if (targets.length === 0) return
    skyLook.follow = null
    skyLook.target = null
    if (skyLook.fov < 40) skyLook.fov = 60
    start(targets)
  }

  if (!game) {
    return (
      <div className="sky-game">
        <p className="sky-note">
          {tr
            ? `Gökyüzünde ${ROUND} hedef bulmaca: yıldızlar, gezegenler ve derin uzay nesneleri. Göğü sürükle (ya da “Göğe tut” ile telefonu çevir), hedefi ortadaki halkaya getir ve kısa bir süre tut. Ok, ekran dışındaki hedefin yönünü gösterir.`
            : `Find ${ROUND} targets in the sky: stars, planets and deep-sky objects. Drag the sky (or turn your phone with “Point at sky”), bring the target into the central ring and hold it there. The arrow points to off-screen targets.`}
        </p>
        <button className="sky-game-start" onClick={begin}>{tr ? '▶ Oyunu başlat' : '▶ Start game'}</button>
        {best > 0 && <p className="sky-note">{tr ? `En iyi skor: ${best}` : `Best score: ${best}`}</p>}
        {empty && <p className="sky-note err">{tr ? 'Şu an ufkun üstünde yeterince hedef yok.' : 'Not enough targets above the horizon right now.'}</p>}
      </div>
    )
  }

  return (
    <div className="sky-game">
      <div className="sky-game-score">
        <strong>{game.score}</strong> {tr ? 'puan' : 'points'}
        <span>{Math.min(game.index + 1, game.targets.length)} / {game.targets.length}</span>
      </div>
      <ol className="sky-game-list">
        {game.targets.map((t, k) => (
          <li key={t.kind + t.id} className={k < game.index ? (game.results[k] ? 'ok' : 'skip') : k === game.index && !game.done ? 'now' : ''}>
            <span>{k <= game.index || game.done ? t.name[lang] : '?'}</span>
            <small>{k < game.index ? (game.results[k] ? `+${game.results[k]}` : '—') : KIND[t.kind][lang]}</small>
          </li>
        ))}
      </ol>
      {game.done && (
        <p className="sky-note">
          {tr ? `Bitti! ${game.score} puan.` : `Done! ${game.score} points.`} {game.score >= best && game.score > 0 && (tr ? '🏆 Yeni rekor.' : '🏆 New best.')}
        </p>
      )}
      <div className="sky-game-actions">
        {game.done ? (
          <button onClick={begin}>{tr ? 'Yeniden oyna' : 'Play again'}</button>
        ) : (
          <button onClick={() => useStore.getState().advanceSkyGame(0)}>{tr ? 'Geç' : 'Skip'}</button>
        )}
        <button onClick={end}>{tr ? 'Kapat' : 'Close'}</button>
      </div>
    </div>
  )
}

/** Ekran üstü: hedef adı, yön oku, ortadaki halka ve tutma göstergesi */
export function SkyGameOverlay() {
  const lang = useStore((s) => s.lang)
  const game = useStore((s) => s.skyGame)
  const arrow = useRef<HTMLDivElement>(null)
  const mark = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  const hint = useRef<HTMLDivElement>(null)
  const [flash, setFlash] = useState<number | null>(null)
  const last = useRef(game?.index ?? 0)

  // Bulunca kısa bir "+puan" gösterimi
  useEffect(() => {
    if (!game) return
    if (game.index > last.current) {
      const p = game.results[game.index - 1]
      if (p) {
        setFlash(p)
        const h = setTimeout(() => setFlash(null), 1200)
        last.current = game.index
        return () => clearTimeout(h)
      }
    }
    last.current = game.index
  }, [game])

  useEffect(() => {
    if (!game || game.done) return
    let raf = 0
    const tick = () => {
      const s = gameNow
      if (arrow.current) {
        arrow.current.style.display = s.screen ? 'none' : ''
        arrow.current.style.transform = `translate(-50%, -50%) rotate(${-s.arrow}rad) translateX(min(30vw, 30vh))`
      }
      const secs = (performance.now() - (useStore.getState().skyGame?.startedAt ?? 0)) / 1000
      // Ekrandaki hedef işareti de ipucuyla birlikte (12 sn sonra) gelir; yoksa oyun kolaylaşır
      if (mark.current) {
        mark.current.style.display = s.screen && secs > 12 ? '' : 'none'
        if (s.screen) mark.current.style.transform = `translate(${s.screen.x}px, ${s.screen.y}px) translate(-50%, -50%)`
      }
      if (ring.current) ring.current.style.setProperty('--hold', String(s.hold))
      if (hint.current) {
        // 12 saniye sonra yazılı ipucu: pusula yönü ve yükseklik
        hint.current.textContent =
          secs > 12 ? (lang === 'tr' ? `İpucu: ${compass(s.az, lang)} yönünde, ${Math.round(s.alt)}° yükseklikte` : `Hint: ${compass(s.az, lang)}, ${Math.round(s.alt)}° up`) : ''
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [game, lang])

  if (!game) return null
  const t = game.targets[game.index]
  return (
    <div className="sky-game-overlay" aria-live="polite">
      {!game.done && (
        <>
          <div className="sky-game-target panel">
            <small>{lang === 'tr' ? 'Bul:' : 'Find:'}</small> <strong>{t.name[lang]}</strong>
            <div ref={hint} className="sky-game-hint" />
          </div>
          <div ref={ring} className="sky-game-ring" />
          <div ref={arrow} className="sky-game-arrow">➤</div>
          <div ref={mark} className="sky-game-mark" />
        </>
      )}
      {flash != null && <div className="sky-game-flash">+{flash}</div>}
    </div>
  )
}
