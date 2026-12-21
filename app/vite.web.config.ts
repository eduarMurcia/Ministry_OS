// Versión web para el celular: el mismo código de la interfaz, sin Electron.
import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { validarEnv } from './validar-env'

export default defineConfig({
  root: resolve('src/renderer'),
  envDir: resolve('.'),
  build: { outDir: resolve('out/web'), emptyOutDir: true },
  plugins: [react(), validarEnv(resolve('.'))]
})
