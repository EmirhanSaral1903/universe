import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'
import { applyUrlState, syncUrlState } from './lib/urlState'
import { startReminderLoop } from './lib/reminders'

// Not: StrictMode, drei <Html> etiketlerinin çift mount edilmesine ve konsol hatalarına yol açtığı için kullanılmıyor.
// Paylaşılan linkteki görünümü uygula, sonra adres çubuğunu durumla eşzamanlı tut
applyUrlState()
syncUrlState()
startReminderLoop()

createRoot(document.getElementById('root')!).render(<App />)

// Çevrimdışı çalışma ve hızlı açılış için hizmet çalışanı (yalnızca derlenmiş sürümde)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}))
}
