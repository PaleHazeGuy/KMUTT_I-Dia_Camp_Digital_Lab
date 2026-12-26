import { arduinoCompiler } from '@digital-lab/uploader/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  // One .env.local for the whole project
  envDir: '../..',
  plugins: [react(), arduinoCompiler()],
  // Found late, it would reload the page in the middle of the class
  optimizeDeps: { include: ['fflate'] },
  server: { port: 5173, strictPort: true },
})
