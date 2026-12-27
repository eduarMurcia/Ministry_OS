// Proceso principal de Electron: abre la ventana y guarda la configuración local de este PC.
import { app, BrowserWindow, dialog, ipcMain, protocol, screen, shell } from 'electron'
import { randomBytes } from 'node:crypto'
import { createReadStream, readFileSync, statSync, writeFileSync, mkdirSync } from 'node:fs'
import { Readable } from 'node:stream'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as bandeja from './bandeja'
import { buscar as buscarActualizacion, estadoActualizacion, iniciarActualizaciones, instalarYReiniciar } from './actualizaciones'
import {
  confirmarSenal, difundirEstadoControl, estadoSenales, iniciarSenales, detenerSenales, type NombresCanales, type OrdenControl
} from './senales'
import * as proyeccion from './proyeccion'
import { enviarFreeShow, probarFreeShow, ACCIONES_FREESHOW, type AccionFreeShow } from './freeshow'
import { carpetaPistas, listarPistas, rutaPista, tipoAudio, type EstadoPistas } from './pistas'
import { carpetaVideos, listarVideos, ordenValida, rutaVideo, tipoVideo, type EstadoVideo } from './videos'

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
  /** Clave del control remoto de proyección y pistas (otro QR, para quien maneja el salón). */
  claveControl: string
  /** Proyección con la pantalla propia de la app o con FreeShow. */
  motorProyeccion: 'propia' | 'freeshow'
  freeshowPuerto: number
  freeshowClave: string
  /** Carpeta de los videos de himnos (MP4 con su audio). Vacía = Documentos\\PIBB\\Himnos en video. */
  carpetaVideos: string
}

const CONFIG_INICIAL: ConfigLocal = {
  modo: null,
  pantallaCompleta: false,
  iniciarConWindows: false,
  canales: { mic1: 'Mic de Eduard (canal 1)', mic2: 'Mic de Lore (canal 3)', pistas: 'Pistas (entrada aux 3,5 mm)' },
  puertoSenales: 4300,
  claveSenales: '',
  claveControl: '',
  motorProyeccion: 'propia',
  freeshowPuerto: 5506,
  freeshowClave: '',
  carpetaVideos: ''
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
  if (!c.claveSenales || !c.claveControl) {
    c.claveSenales ||= randomBytes(9).toString('base64url')
    c.claveControl ||= randomBytes(12).toString('base64url')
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
  if (nueva.motorProyeccion !== 'propia' && nueva.motorProyeccion !== 'freeshow') throw new Error('Proyección no válida')
  if (!Number.isInteger(nueva.freeshowPuerto) || nueva.freeshowPuerto < 1 || nueva.freeshowPuerto > 65535) {
    throw new Error('Puerto de FreeShow no válido')
  }
  if (typeof nueva.freeshowClave !== 'string' || nueva.freeshowClave.length > 200) throw new Error('Clave de FreeShow no válida')
  if (typeof nueva.carpetaVideos !== 'string' || nueva.carpetaVideos.length > 500) throw new Error('Carpeta de videos no válida')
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
    claveControl: c.claveControl,
    canales: c.canales,
    alRecibir: (s) => aTodas('senales:senal', s),
    alControl: (orden) => void ejecutarControl(orden),
    alConfirmar: (id) => aTodas('senales:confirmada', id),
    alCambiarEstado: (e) => aTodas('senales:estado', e)
  })
}

// ---------- Fase 4: proyección, pistas y control remoto ----------

let ventanaPrincipal: BrowserWindow | null = null
let ventanaPantalla: BrowserWindow | null = null
let estadoVideo: EstadoVideo = { archivo: null, sonando: false, posicion: 0, duracion: 0, volumen: 1, terminado: false }
let estadoPistas: EstadoPistas = { nombre: null, sonando: false, posicion: 0, duracion: 0, volumen: 1 }
let pasoCulto = ''

function cargarRuta(v: BrowserWindow, ruta: string): void {
  if (process.env.ELECTRON_RENDERER_URL) void v.loadURL(`${process.env.ELECTRON_RENDERER_URL}#${ruta}`)
  else void v.loadFile(join(aqui, '../renderer/index.html'), { hash: ruta })
}

function avisarControl(): void {
  difundirEstadoControl({ proyeccion: proyeccion.estadoProyeccion(), pistas: estadoPistas, paso: pasoCulto })
}

proyeccion.alCambiarProyeccion((e) => {
  aTodas('proyeccion:estado', e)
  avisarControl()
})

/** Abre la pantalla de proyección: a pantalla completa en el proyector si hay un segundo monitor, o en una ventana. */
function abrirPantalla(): proyeccion.EstadoProyeccion {
  if (ventanaPantalla && !ventanaPantalla.isDestroyed()) {
    ventanaPantalla.focus()
    return proyeccion.estadoProyeccion()
  }
  const principal = screen.getPrimaryDisplay()
  const otro = screen.getAllDisplays().find((d) => d.id !== principal.id)
  const area = (otro ?? principal).bounds
  ventanaPantalla = new BrowserWindow({
    x: area.x + (otro ? 0 : 60), y: area.y + (otro ? 0 : 60),
    width: otro ? area.width : 960, height: otro ? area.height : 540,
    fullscreen: !!otro, frame: !otro, autoHideMenuBar: true, backgroundColor: '#000000',
    title: 'PIBB Central: pantalla',
    webPreferences: { preload: join(aqui, '../preload/index.mjs'), contextIsolation: true, sandbox: false }
  })
  cargarRuta(ventanaPantalla, '/pantalla')
  ventanaPantalla.on('closed', () => {
    ventanaPantalla = null
    proyeccion.ponerPantalla('cerrada')
  })
  return proyeccion.ponerPantalla(otro ? 'proyector' : 'ventana')
}

function cerrarPantalla(): void {
  ventanaPantalla?.close()
}

/** Con FreeShow, avanzar y retroceder también mueve FreeShow. */
async function moverFreeShow(accion: AccionFreeShow): Promise<void> {
  const c = leerConfig()
  if (c.motorProyeccion === 'freeshow') await enviarFreeShow({ puerto: c.freeshowPuerto, clave: c.freeshowClave }, accion)
}

async function ejecutarControl(orden: OrdenControl): Promise<void> {
  switch (orden) {
    case 'siguiente': proyeccion.siguiente(); await moverFreeShow('next_slide'); break
    case 'anterior': proyeccion.anterior(); await moverFreeShow('previous_slide'); break
    case 'negro': proyeccion.modo('negro'); await moverFreeShow('clear_all'); break
    case 'logo': proyeccion.modo('logo'); break
    case 'mostrar': proyeccion.modo('diapositiva'); break
    default:
      // Pasos del culto y pistas los maneja la interfaz (Firestore y el reproductor viven allí).
      ventanaPrincipal?.webContents.send('control:orden', orden)
  }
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
  ventanaPrincipal = ventana
  ventana.on('closed', () => {
    ventanaPrincipal = null
    cerrarPantalla()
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
ipcMain.handle('proyeccion:estado', () => proyeccion.estadoProyeccion())
ipcMain.handle('proyeccion:cargar', (_e, datos) => proyeccion.cargar(datos ?? {}))
ipcMain.handle('proyeccion:ir', (_e, i: number) => proyeccion.ir(Number(i)))
ipcMain.handle('proyeccion:siguiente', () => void ejecutarControl('siguiente'))
ipcMain.handle('proyeccion:anterior', () => void ejecutarControl('anterior'))
ipcMain.handle('proyeccion:modo', (_e, m: string) => (m === 'negro' ? void ejecutarControl('negro') : proyeccion.modo(m)))
ipcMain.handle('proyeccion:logo', (_e, texto: string) => proyeccion.ponerLogo(texto))
ipcMain.handle('proyeccion:abrir', () => abrirPantalla())
ipcMain.handle('proyeccion:cerrar', () => cerrarPantalla())
ipcMain.handle('freeshow:probar', () => {
  const c = leerConfig()
  return probarFreeShow({ puerto: c.freeshowPuerto, clave: c.freeshowClave })
})
ipcMain.handle('freeshow:enviar', (_e, accion: string, datos: Record<string, unknown>) => {
  if (!(ACCIONES_FREESHOW as readonly string[]).includes(accion)) return { ok: false, error: 'Acción no permitida' }
  const c = leerConfig()
  return enviarFreeShow({ puerto: c.freeshowPuerto, clave: c.freeshowClave }, accion as AccionFreeShow, datos && typeof datos === 'object' ? datos : {})
})

ipcMain.handle('pistas:listar', () => listarPistas())
ipcMain.handle('pistas:carpeta', () => carpetaPistas())
ipcMain.handle('pistas:abrirCarpeta', () => shell.openPath(carpetaPistas()))
ipcMain.handle('pistas:estado', (_e, e: EstadoPistas) => {
  if (e && typeof e === 'object') {
    estadoPistas = {
      nombre: typeof e.nombre === 'string' ? e.nombre.slice(0, 200) : null,
      sonando: !!e.sonando, posicion: Number(e.posicion) || 0, duracion: Number(e.duracion) || 0, volumen: Number(e.volumen) || 0
    }
    avisarControl()
  }
})
ipcMain.handle('videos:carpeta', () => carpetaVideos(leerConfig().carpetaVideos))
ipcMain.handle('videos:listar', () => listarVideos(carpetaVideos(leerConfig().carpetaVideos)))
ipcMain.handle('videos:abrirCarpeta', () => shell.openPath(carpetaVideos(leerConfig().carpetaVideos)))
ipcMain.handle('videos:elegirCarpeta', async () => {
  const dueño = ventanaPrincipal ?? undefined
  const opciones = { title: 'Carpeta de los videos de himnos', properties: ['openDirectory'] as Array<'openDirectory'> }
  const r = dueño ? await dialog.showOpenDialog(dueño, opciones) : await dialog.showOpenDialog(opciones)
  if (r.canceled || !r.filePaths[0]) return null
  guardarConfig({ carpetaVideos: r.filePaths[0] })
  return r.filePaths[0]
})
ipcMain.handle('videos:reproducir', (_e, archivo: string, titulo: string) => {
  const nombre = String(archivo ?? '')
  if (!rutaVideo(carpetaVideos(leerConfig().carpetaVideos), nombre)) throw new Error('Video no válido')
  if (!ventanaPantalla || ventanaPantalla.isDestroyed()) abrirPantalla()
  estadoVideo = { ...estadoVideo, archivo: nombre, sonando: false, posicion: 0, duracion: 0, terminado: false }
  aTodas('videos:estado', estadoVideo)
  return proyeccion.ponerVideo(nombre, titulo)
})
ipcMain.handle('videos:orden', (_e, orden: unknown) => {
  const o = ordenValida(orden)
  if (o && ventanaPantalla && !ventanaPantalla.isDestroyed()) ventanaPantalla.webContents.send('videos:orden', o)
})
ipcMain.handle('videos:estado', () => estadoVideo)
ipcMain.handle('videos:informar', (_e, v: Partial<EstadoVideo>) => {
  estadoVideo = {
    archivo: typeof v?.archivo === 'string' ? v.archivo.slice(0, 300) : null,
    sonando: !!v?.sonando, posicion: Number(v?.posicion) || 0, duracion: Number(v?.duracion) || 0,
    volumen: Math.min(1, Math.max(0, Number(v?.volumen ?? 1))), terminado: !!v?.terminado
  }
  aTodas('videos:estado', estadoVideo)
})
ipcMain.handle('control:paso', (_e, texto: string) => {
  pasoCulto = typeof texto === 'string' ? texto.slice(0, 200) : ''
  avisarControl()
})

// pista://archivo/NOMBRE entrega un audio de la carpeta de pistas y video://archivo/NOMBRE un video
// de la carpeta de videos, con soporte de saltos (Range) para poder adelantar.
protocol.registerSchemesAsPrivileged([
  { scheme: 'pista', privileges: { standard: true, secure: true, stream: true, supportFetchAPI: true, corsEnabled: true } },
  { scheme: 'video', privileges: { standard: true, secure: true, stream: true, supportFetchAPI: true, corsEnabled: true } }
])

function servirArchivo(req: Request, ruta: string | null, tipo: string): Response {
  if (!ruta) return new Response('No permitido', { status: 403 })
  let tamano: number
  try {
    tamano = statSync(ruta).size
  } catch {
    return new Response('No encontrado', { status: 404 })
  }
  const rango = /bytes=(\d*)-(\d*)/.exec(req.headers.get('range') ?? '')
  if (rango) {
    const inicio = rango[1] ? Number(rango[1]) : 0
    const fin = rango[2] ? Math.min(Number(rango[2]), tamano - 1) : tamano - 1
    if (inicio >= tamano || inicio > fin) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${tamano}` } })
    const cuerpo = Readable.toWeb(createReadStream(ruta, { start: inicio, end: fin })) as ReadableStream
    return new Response(cuerpo, {
      status: 206,
      headers: { 'Content-Type': tipo, 'Content-Length': String(fin - inicio + 1), 'Content-Range': `bytes ${inicio}-${fin}/${tamano}`, 'Accept-Ranges': 'bytes' }
    })
  }
  const cuerpo = Readable.toWeb(createReadStream(ruta)) as ReadableStream
  return new Response(cuerpo, { status: 200, headers: { 'Content-Type': tipo, 'Content-Length': String(tamano), 'Accept-Ranges': 'bytes' } })
}

const nombreDe = (req: Request) => decodeURIComponent(new URL(req.url).pathname.replace(/^\//, ''))

function servirPista(req: Request): Response {
  const nombre = nombreDe(req)
  return servirArchivo(req, rutaPista(nombre), tipoAudio(nombre))
}

function servirVideo(req: Request): Response {
  const nombre = nombreDe(req)
  return servirArchivo(req, rutaVideo(carpetaVideos(leerConfig().carpetaVideos), nombre), tipoVideo(nombre))
}

app.whenReady().then(() => {
  protocol.handle('pista', servirPista)
  protocol.handle('video', servirVideo)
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
