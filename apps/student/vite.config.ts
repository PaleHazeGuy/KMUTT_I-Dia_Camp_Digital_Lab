import { arduinoCompiler } from '@digital-lab/uploader/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  // One .env.local for the whole project
  envDir: '../..',
  plugins: [react(), arduinoCompiler()],
  server: { port: 5173, strictPort: true },
})
