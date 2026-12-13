import { useEffect, useState, type ReactNode } from 'react'
import { addReminder, downloadIcs, notificationsBlocked, REMINDER_EVENT, removeReminder, useReminders, type Reminder } from '../lib/reminders'
import { useStore } from '../store'

/** Liste satırı: ana düğme ve sağ üstte hatırlat / takvime ekle düğmeleri */
export function RemindRow({ reminder, children }: { reminder: Reminder | null; children: ReactNode }) {
  const tr = useStore((s) => s.lang) === 'tr'
  const list = useReminders()
  if (!reminder) return <>{children}</>
  const on = list.some((r) => r.id === reminder.id)
  const lead = reminder.lead
  return (
    <div className="sky-row">
      {children}
      <div className="sky-acts">
        <button
          className={on ? 'on' : ''}
          aria-pressed={on}
          title={
            on
              ? tr ? 'Hatırlatıcıyı kaldır' : 'Remove reminder'
              : tr ? `${lead} dakika önce hatırlat (uygulama açıkken)` : `Remind me ${lead} minutes before (while the app is open)`
          }
          onClick={() => (on ? removeReminder(reminder.id) : addReminder(reminder))}
        >
          {on ? '🔔' : '🔕'}
        </button>
        <button title={tr ? 'Takvimime ekle (.ics, alarmlı)' : 'Add to my calendar (.ics, with alarm)'} onClick={() => downloadIcs(reminder)}>
          📅
        </button>
      </div>
    </div>
  )
}

/** Hatırlatıcı listesi altında kısa açıklama */
export function RemindNote() {
  const tr = useStore((s) => s.lang) === 'tr'
  const list = useReminders()
  const blocked = notificationsBlocked()
  if (!list.length && !blocked) {
    return (
      <p className="sky-note">
        {tr
          ? '🔕 ile hatırlatıcı kur (uygulama açıkken bildirim gelir); 📅 ile alarmlı takvim girdisi indir.'
          : 'Use 🔕 to set a reminder (notifies while the app is open); 📅 downloads a calendar entry with an alarm.'}
      </p>
    )
  }
  return (
    <p className="sky-note">
      {list.length > 0 && (tr ? `${list.length} hatırlatıcı kurulu. ` : `${list.length} reminder(s) set. `)}
      {blocked &&
        (tr
          ? 'Tarayıcı bildirimleri engelli: uyarı yalnızca uygulamanın içinde görünür.'
          : 'Browser notifications are blocked: alerts only show inside the app.')}
    </p>
  )
}

/** Zamanı gelen hatırlatıcının uygulama içi uyarısı */
export function ReminderToast() {
  const tr = useStore((s) => s.lang) === 'tr'
  const [r, setR] = useState<Reminder | null>(null)
  useEffect(() => {
    const on = (e: Event) => setR((e as CustomEvent<Reminder>).detail)
    window.addEventListener(REMINDER_EVENT, on)
    return () => window.removeEventListener(REMINDER_EVENT, on)
  }, [])
  if (!r) return null
  return (
    <div className="panel reminder-toast" role="alert">
      <strong>🔔 {r.title}</strong>
      <span>{r.body}</span>
      <div>
        <button className="on" onClick={() => (location.href = r.link)}>{tr ? 'Göster' : 'Show'}</button>
        <button onClick={() => setR(null)}>{tr ? 'Kapat' : 'Dismiss'}</button>
      </div>
    </div>
  )
}
