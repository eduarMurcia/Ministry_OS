// Actualización automática desde los Releases de GitHub (eduarMurcia/Ministry_OS).
// Solo funciona en la app instalada con el instalador de Windows (NSIS), no en la versión en zip
// ni al desarrollar. Baja solo los bloques que cambiaron (descarga diferencial).
import { app } from 'electron'
import electronUpdater from 'electron-updater'

const { autoUpdater } = electronUpdater

export type EstadoActualizacion =
  | { fase: 'no-disponible'; motivo: string }
  | { fase: 'buscando' }
  | { fase: 'al-dia'; version: string }
  | { fase: 'descargando'; version: string; porcentaje: number }
  | { fase: 'lista'; version: string }
  | { fase: 'error'; mensaje: string }

let estado: EstadoActualizacion = { fase: 'no-disponible', motivo: 'Todavía no se ha revisado.' }
let avisar: (e: EstadoActualizacion) => void = () => {}
let versionNueva = ''

function cambiar(e: EstadoActualizacion): void {
  estado = e
  avisar(e)
}

export const estadoActualizacion = (): EstadoActualizacion => estado

/** La app sabe actualizarse sola solo si se instaló con el instalador de Windows. */
function sePuede(): string | null {
  if (!app.isPackaged) return 'Las actualizaciones solo funcionan en la app instalada.'
  if (process.platform !== 'win32') return 'Las actualizaciones automáticas son para Windows.'
  if (process.env.PORTABLE_EXECUTABLE_DIR || /\\win-unpacked\\/i.test(process.execPath)) {
    return 'Esta copia viene del zip. Instale la app con el instalador para recibir actualizaciones.'
  }
  return null
}

export function iniciarActualizaciones(alCambiar: (e: EstadoActualizacion) => void): void {
  avisar = alCambiar
  const motivo = sePuede()
  if (motivo) {
    cambiar({ fase: 'no-disponible', motivo })
    return
  }
  autoUpdater.autoDownload = true
  autoUpdater.autoInstallOnAppQuit = true
  autoUpdater.on('checking-for-update', () => cambiar({ fase: 'buscando' }))
  autoUpdater.on('update-not-available', () => cambiar({ fase: 'al-dia', version: app.getVersion() }))
  autoUpdater.on('update-available', (i) => {
    versionNueva = i.version
    cambiar({ fase: 'descargando', version: i.version, porcentaje: 0 })
  })
  autoUpdater.on('download-progress', (p) => cambiar({ fase: 'descargando', version: versionNueva, porcentaje: Math.round(p.percent) }))
  autoUpdater.on('update-downloaded', (i) => cambiar({ fase: 'lista', version: i.version }))
  autoUpdater.on('error', (e) => cambiar({ fase: 'error', mensaje: e?.message?.split('\n')[0] ?? 'Error desconocido' }))
  buscar()
  // Vuelve a mirar cada 6 horas, por si el PC queda encendido varios días.
  setInterval(buscar, 6 * 60 * 60 * 1000)
}

export function buscar(): void {
  if (sePuede()) return
  autoUpdater.checkForUpdates().catch((e: Error) => cambiar({ fase: 'error', mensaje: e.message.split('\n')[0] }))
}

/** Cierra la app, instala la versión descargada y la vuelve a abrir. */
export function instalarYReiniciar(): void {
  if (estado.fase === 'lista') autoUpdater.quitAndInstall(true, true)
}
