import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  // One .env.local for the whole project
  envDir: '../..',
  plugins: [react()],
  // Found late, they would reload the page in the middle of the first import
  optimizeDeps: { include: ['pdfjs-dist', 'fflate'] },
  server: { port: 5174, strictPort: true },
})
