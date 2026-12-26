import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  // One .env.local for the whole project
  envDir: '../..',
  plugins: [react()],
  server: { port: 5174, strictPort: true },
})
