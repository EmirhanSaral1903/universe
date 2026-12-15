import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

import jpl from './api/jpl'

/** Geliştirme sunucusunda /api/jpl: Vercel işlevinin aynısı */
const devApi = {
  name: 'dev-api',
  configureServer(server: { middlewares: { use: (p: string, h: (req: unknown, res: unknown) => void) => void } }) {
    server.middlewares.use('/api/jpl', (req, res) => {
      const r = req as { url: string; originalUrl?: string }
      void jpl({ url: r.originalUrl ?? r.url }, res as Parameters<typeof jpl>[1])
    })
  },
}

export default defineConfig({
  plugins: [react(), devApi],
  build: {
    // three.js tek başına ~740 kB; bölünemez, uyarı sınırını ona göre ayarla
    chunkSizeWarningLimit: 800,
    rolldownOptions: {
      output: {
        // Kütüphaneler ayrı parçalarda: uygulama değiştiğinde tarayıcı önbelleğinde kalırlar
        codeSplitting: {
          groups: [
            { name: 'three', test: /node_modules[\\/]three[\\/]/ },
            { name: 'r3f', test: /node_modules[\\/](@react-three|postprocessing|three-stdlib|troika|camera-controls|maath|@monogrid)/ },
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler|zustand)[\\/]/ },
          ],
        },
      },
    },
  },
})
