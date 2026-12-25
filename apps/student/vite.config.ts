import { arduinoCompiler } from '@digital-lab/uploader/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  plugins: [react(), arduinoCompiler()],
  server: { port: 5173, strictPort: true },
})
