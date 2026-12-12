import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const wsPort = process.env.SPEAKFUN_WS_PORT || '8765'

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 3000,
    proxy: {
      '/ws': {
        target: `ws://localhost:${wsPort}`,
        ws: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
})
