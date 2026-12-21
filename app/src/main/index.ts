// Proceso principal de Electron: abre la ventana y guarda la configuración local de este PC.
import { app, BrowserWindow, ipcMain, shell } from 'electron'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

export type Modo = 'oficina' | 'salon'

export interface ConfigLocal {
  /** Qué modo abre este PC. null = todavía no se ha elegido. */
  modo: Modo | null
  /** Ocupar toda la pantalla, como un escritorio propio. */
  pantallaCompleta: boolean
  /** Abrir la app al iniciar sesión en Windows. */
  iniciarConWindows: boolean
}

const CONFIG_INICIAL: ConfigLocal = { modo: null, pantallaCompleta: false, iniciarConWindows: false }
const aqui = dirname(fileURLToPath(import.meta.url))
const rutaConfig = (): string => join(app.getPath('userData'), 'config.json')

function leerConfig(): ConfigLocal {
  try {
    return { ...CONFIG_INICIAL, ...JSON.parse(readFileSync(rutaConfig(), 'utf8')) }
  } catch {
    return { ...CONFIG_INICIAL }
  }
}

function guardarConfig(cambios: Partial<ConfigLocal>): ConfigLocal {
  const nueva = { ...leerConfig(), ...cambios }
  if (nueva.modo !== null && nueva.modo !== 'oficina' && nueva.modo !== 'salon') {
    throw new Error('Modo no válido')
  }
  mkdirSync(dirname(rutaConfig()), { recursive: true })
  writeFileSync(rutaConfig(), JSON.stringify(nueva, null, 2))
  app.setLoginItemSettings({ openAtLogin: nueva.iniciarConWindows })
  for (const ventana of BrowserWindow.getAllWindows()) ventana.setFullScreen(nueva.pantallaCompleta)
  return nueva
}

function crearVentana(): void {
  const config = leerConfig()
  const ventana = new BrowserWindow({
    width: 1280,
    height: 800,
    fullscreen: config.pantallaCompleta,
    autoHideMenuBar: true,
    title: 'PIBB Central',
    webPreferences: {
      preload: join(aqui, '../preload/index.mjs'),
      contextIsolation: true,
      sandbox: false
    }
  })

  // Los enlaces externos se abren en el navegador, no dentro de la app.
  ventana.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) void shell.openExternal(url)
    return { action: 'deny' }
  })

  if (process.env.ELECTRON_RENDERER_URL) {
    void ventana.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    void ventana.loadFile(join(aqui, '../renderer/index.html'))
  }
}

ipcMain.handle('config:leer', () => leerConfig())
ipcMain.handle('config:guardar', (_evento, cambios: Partial<ConfigLocal>) => guardarConfig(cambios))

app.whenReady().then(() => {
  crearVentana()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) crearVentana()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
