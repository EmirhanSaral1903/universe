import { useSyncExternalStore } from 'react'
import { jdToDate } from './orbit'

// Hatırlatıcılar: uydu geçişi, tutulma, meteor yağmuru ve gezegen olayları için.
// Sunucu olmadığından bildirim yalnızca uygulama (ya da sekmesi) açıkken gelir; kalıcı hatırlatma için
// aynı olay .ics dosyası olarak telefonun/bilgisayarın takvimine eklenebilir (alarmıyla birlikte).

export interface Reminder {
  /** Olayı tekil tanımlar (ör. 'pass:25544:2461390.123') */
  id: string
  title: string
  body: string
  /** Olayın başlangıcı (ms, Unix) */
  at: number
  /** Olayın sonu (ms); takvim girdisi için */
  end: number
  /** Kaç dakika önce haber verilsin */
  lead: number
  /** Bildirime tıklayınca açılacak görünüm bağlantısı */
  link: string
  fired?: boolean
}

const KEY = 'reminders'
let list: Reminder[] = load()
const listeners = new Set<() => void>()

function load(): Reminder[] {
  try {
    const x = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(x) ? x : []
  } catch {
    return []
  }
}

function save(next: Reminder[]) {
  list = next
  localStorage.setItem(KEY, JSON.stringify(list))
  listeners.forEach((f) => f())
}

export function useReminders() {
  return useSyncExternalStore(
    (f) => (listeners.add(f), () => listeners.delete(f)),
    () => list,
  )
}

export async function addReminder(r: Reminder) {
  save([...list.filter((x) => x.id !== r.id), r])
  if ('Notification' in window && Notification.permission === 'default') {
    try {
      await Notification.requestPermission()
    } catch {
      /* izin penceresi açılamadı: uygulama içi uyarı yine çalışır */
    }
  }
}

export function removeReminder(id: string) {
  save(list.filter((x) => x.id !== id))
}

export const notificationsBlocked = () => 'Notification' in window && Notification.permission === 'denied'

/** Uygulama içi uyarı için olay (bildirim izni olmasa da görünür) */
export const REMINDER_EVENT = 'evren-reminder'

async function notify(r: Reminder) {
  window.dispatchEvent(new CustomEvent<Reminder>(REMINDER_EVENT, { detail: r }))
  if (!('Notification' in window) || Notification.permission !== 'granted') return
  const opts: NotificationOptions = { body: r.body, icon: '/icon-192.png', badge: '/icon-192.png', tag: r.id, data: { link: r.link } }
  try {
    // Telefonlarda bildirim yalnızca hizmet çalışanı üzerinden gösterilebilir
    const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined
    if (reg) await reg.showNotification(r.title, opts)
    else {
      const n = new Notification(r.title, opts)
      n.onclick = () => {
        window.focus()
        location.href = r.link
      }
    }
  } catch {
    /* bildirim gösterilemedi: uygulama içi uyarı yeterli */
  }
}

/** Zamanı gelen hatırlatıcıları yoklar; uygulama açılırken bir kez başlatılır */
export function startReminderLoop() {
  const tick = () => {
    const now = Date.now()
    let changed = false
    const next = list.filter((r) => r.end + 3600_000 > now)
    if (next.length !== list.length) changed = true
    for (const r of next) {
      if (!r.fired && now >= r.at - r.lead * 60_000) {
        r.fired = true
        changed = true
        // Olay çoktan bittiyse (uygulama kapalıyken) haber verme
        if (now < r.end) notify(r)
      }
    }
    if (changed) save([...next])
  }
  tick()
  const h = setInterval(tick, 15_000)
  // Sekme yeniden görünür olunca hemen kontrol et (arka planda zamanlayıcılar yavaşlar)
  document.addEventListener('visibilitychange', tick)
  return () => {
    clearInterval(h)
    document.removeEventListener('visibilitychange', tick)
  }
}

// ---- Takvim dosyası ----

const icsDate = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')
const icsText = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/[,;]/g, (c) => '\\' + c)

export function reminderIcs(r: Reminder) {
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Evren//Gokyuzu//TR',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${r.id.replace(/[^\w.-]/g, '-')}@evren`,
    `DTSTAMP:${icsDate(Date.now())}`,
    `DTSTART:${icsDate(r.at)}`,
    `DTEND:${icsDate(Math.max(r.end, r.at + 60_000))}`,
    `SUMMARY:${icsText(r.title)}`,
    `DESCRIPTION:${icsText(r.body + '\n' + r.link)}`,
    `URL:${r.link}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${icsText(r.title)}`,
    `TRIGGER:-PT${Math.max(0, Math.round(r.lead))}M`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n')
}

export function downloadIcs(r: Reminder) {
  const blob = new Blob([reminderIcs(r)], { type: 'text/calendar;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `evren-${new Date(r.at).toISOString().slice(0, 10)}.ics`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}

export const jdToMs = (jd: number) => jdToDate(jd).getTime()
