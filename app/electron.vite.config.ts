import { resolve } from 'node:path'
import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'
import { validarEnv } from './validar-env'

export default defineConfig({
  main: {},
  preload: {},
  renderer: {
    root: resolve('src/renderer'),
    envDir: resolve('.'),
    build: { rollupOptions: { input: resolve('src/renderer/index.html') } },
    plugins: [react(), validarEnv(resolve('.'))]
  }
})
