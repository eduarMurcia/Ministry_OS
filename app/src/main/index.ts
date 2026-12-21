// Proceso principal de Electron: abre la ventana y guarda la configuración local de este PC.
import { app, BrowserWindow, ipcMain, shell } from 'electron'
import { randomBytes } from 'node:crypto'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as bandeja from './bandeja'
import { buscar as buscarActualizacion, estadoActualizacion, iniciarActualizaciones, instalarYReiniciar } from './actualizaciones'
import { confirmarSenal, estadoSenales, iniciarSenales, detenerSenales, type NombresCanales } from './senales'

export type Modo = 'oficina' | 'salon'

export interface ConfigLocal {
  /** Qué modo abre este PC. null = todavía no se ha elegido. */
  modo: Modo | null
  /** Ocupar toda la pantalla, como un escritorio propio. */
  pantallaCompleta: boolean
  /** Abrir la app al iniciar sesión en Windows. */
  iniciarConWindows: boolean
  /** Nombres de los canales de la consola para las señales de sonido. */
  canales: NombresCanales
  /** Puerto de la red local para las señales de sonido (solo PC del salón). */
  puertoSenales: number
  /** Clave que va en el QR de las señales; sin ella nadie más se conecta. */
  claveSenales: string
}

const CONFIG_INICIAL: ConfigLocal = {
  modo: null,
  pantallaCompleta: false,
  iniciarConWindows: false,
  canales: { mic1: 'Mic de Eduard (canal 1)', mic2: 'Mic de Lore (canal 3)', pistas: 'Pistas (entrada aux 3,5 mm)' },
  puertoSenales: 4300,
  claveSenales: ''
}
const aqui = dirname(fileURLToPath(import.meta.url))
const rutaConfig = (): string => join(app.getPath('userData'), 'config.json')

function leerConfig(): ConfigLocal {
  let c: ConfigLocal
  try {
    c = { ...CONFIG_INICIAL, ...JSON.parse(readFileSync(rutaConfig(), 'utf8')) }
  } catch {
    c = { ...CONFIG_INICIAL }
  }
  if (!c.claveSenales) {
    c.claveSenales = randomBytes(9).toString('base64url')
    mkdirSync(dirname(rutaConfig()), { recursive: true })
    writeFileSync(rutaConfig(), JSON.stringify(c, null, 2))
  }
  return c
}

function guardarConfig(cambios: Partial<ConfigLocal>): ConfigLocal {
  const nueva = { ...leerConfig(), ...cambios }
  if (nueva.modo !== null && nueva.modo !== 'oficina' && nueva.modo !== 'salon') {
    throw new Error('Modo no válido')
  }
  if (!Number.isInteger(nueva.puertoSenales) || nueva.puertoSenales < 1024 || nueva.puertoSenales > 65535) {
    throw new Error('Puerto no válido')
  }
  mkdirSync(dirname(rutaConfig()), { recursive: true })
  writeFileSync(rutaConfig(), JSON.stringify(nueva, null, 2))
  app.setLoginItemSettings({ openAtLogin: nueva.iniciarConWindows })
  for (const ventana of BrowserWindow.getAllWindows()) ventana.setFullScreen(nueva.pantallaCompleta)
  aplicarSenales(nueva)
  return nueva
}

const aTodas = (canal: string, dato: unknown) => {
  for (const v of BrowserWindow.getAllWindows()) v.webContents.send(canal, dato)
}

/** Las señales de sonido solo corren en el PC del salón. */
function aplicarSenales(c: ConfigLocal): void {
  if (c.modo !== 'salon') {
    detenerSenales()
    aTodas('senales:estado', estadoSenales())
    return
  }
  iniciarSenales({
    puerto: c.puertoSenales,
    clave: c.claveSenales,
    canales: c.canales,
    alRecibir: (s) => aTodas('senales:senal', s),
    alConfirmar: (id) => aTodas('senales:confirmada', id),
    alCambiarEstado: (e) => aTodas('senales:estado', e)
  })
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

  // Enlaces de llamada y correo: los abre Windows con su programa, sin salir de la app.
  ventana.webContents.on('will-navigate', (evento, url) => {
    if (url.startsWith('tel:') || url.startsWith('mailto:') || url.startsWith('https://wa.me/')) {
      evento.preventDefault()
      void shell.openExternal(url)
    }
  })

  if (process.env.ELECTRON_RENDERER_URL) {
    void ventana.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    void ventana.loadFile(join(aqui, '../renderer/index.html'))
  }
}

ipcMain.handle('config:leer', () => leerConfig())
ipcMain.handle('config:guardar', (_evento, cambios: Partial<ConfigLocal>) => guardarConfig(cambios))

ipcMain.handle('senales:estado', () => estadoSenales())
ipcMain.handle('senales:confirmar', (_e, id: string) => {
  if (typeof id === 'string' && /^[a-z0-9]{1,12}$/.test(id)) confirmarSenal(id)
})

ipcMain.handle('bandeja:config', () => bandeja.configPublica())
ipcMain.handle('bandeja:configurar', (_e, datos: { correo: string; etiqueta?: string; clave?: string }) => bandeja.configurar(datos))
ipcMain.handle('bandeja:revisar', (_e, permitidos: string[]) => bandeja.revisar(Array.isArray(permitidos) ? permitidos.map(String) : []))
ipcMain.handle('bandeja:listar', () => bandeja.listar())
ipcMain.handle('bandeja:imprimir', (_e, id: string) => bandeja.imprimir(String(id)))
ipcMain.handle('bandeja:abrir', (_e, id: string) => bandeja.abrir(String(id)))
ipcMain.handle('bandeja:aprobar', (_e, id: string) => bandeja.cambiarEstado(String(id), 'imprimir'))
ipcMain.handle('bandeja:descartar', (_e, id: string) => bandeja.cambiarEstado(String(id), 'descartado'))
ipcMain.handle('bandeja:copias', (_e, id: string, copias: number) => bandeja.cambiarCopias(String(id), Number(copias)))

ipcMain.handle('app:version', () => app.getVersion())
ipcMain.handle('actualizacion:estado', () => estadoActualizacion())
ipcMain.handle('actualizacion:buscar', () => buscarActualizacion())
ipcMain.handle('actualizacion:instalar', () => instalarYReiniciar())

app.whenReady().then(() => {
  crearVentana()
  iniciarActualizaciones((e) => aTodas('actualizacion:estado', e))
  aplicarSenales(leerConfig())
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) crearVentana()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
