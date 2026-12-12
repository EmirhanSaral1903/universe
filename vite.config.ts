import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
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
