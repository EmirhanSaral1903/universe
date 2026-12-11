import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'

// Not: StrictMode, drei <Html> etiketlerinin çift mount edilmesine ve konsol hatalarına yol açtığı için kullanılmıyor.
createRoot(document.getElementById('root')!).render(<App />)
