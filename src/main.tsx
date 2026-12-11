import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'
import { applyUrlState, syncUrlState } from './lib/urlState'

// Not: StrictMode, drei <Html> etiketlerinin çift mount edilmesine ve konsol hatalarına yol açtığı için kullanılmıyor.
// Paylaşılan linkteki görünümü uygula, sonra adres çubuğunu durumla eşzamanlı tut
applyUrlState()
syncUrlState()

createRoot(document.getElementById('root')!).render(<App />)
