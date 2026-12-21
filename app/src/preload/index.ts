// Puente seguro entre la interfaz y el proceso principal.
import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type { ConfigLocal } from '../main/index'
import type { ArchivoBandeja, ResultadoRevision, configPublica } from '../main/bandeja'

type ConfigBandejaPublica = ReturnType<typeof configPublica>
import type { EstadoSenales, Senal } from '../main/senales'
import type { EstadoActualizacion } from '../main/actualizaciones'

function escuchar<T>(canal: string, fn: (dato: T) => void): () => void {
  const manejador = (_e: IpcRendererEvent, dato: T) => fn(dato)
  ipcRenderer.on(canal, manejador)
  return () => ipcRenderer.removeListener(canal, manejador)
}

const pibb = {
  esEscritorio: true as const,
  version: (): Promise<string> => ipcRenderer.invoke('app:version'),
  actualizacion: {
    estado: (): Promise<EstadoActualizacion> => ipcRenderer.invoke('actualizacion:estado'),
    buscar: (): Promise<void> => ipcRenderer.invoke('actualizacion:buscar'),
    instalar: (): Promise<void> => ipcRenderer.invoke('actualizacion:instalar'),
    alCambiar: (fn: (e: EstadoActualizacion) => void) => escuchar('actualizacion:estado', fn)
  },
  leerConfig: (): Promise<ConfigLocal> => ipcRenderer.invoke('config:leer'),
  guardarConfig: (cambios: Partial<ConfigLocal>): Promise<ConfigLocal> =>
    ipcRenderer.invoke('config:guardar', cambios),

  senales: {
    estado: (): Promise<EstadoSenales> => ipcRenderer.invoke('senales:estado'),
    confirmar: (id: string): Promise<void> => ipcRenderer.invoke('senales:confirmar', id),
    alRecibir: (fn: (s: Senal) => void) => escuchar('senales:senal', fn),
    alConfirmar: (fn: (id: string) => void) => escuchar('senales:confirmada', fn),
    alCambiarEstado: (fn: (e: EstadoSenales) => void) => escuchar('senales:estado', fn)
  },

  bandeja: {
    config: (): Promise<ConfigBandejaPublica> => ipcRenderer.invoke('bandeja:config'),
    configurar: (datos: { correo: string; etiqueta?: string; clave?: string }): Promise<ConfigBandejaPublica> =>
      ipcRenderer.invoke('bandeja:configurar', datos),
    revisar: (permitidos: string[]): Promise<ResultadoRevision> => ipcRenderer.invoke('bandeja:revisar', permitidos),
    listar: (): Promise<ArchivoBandeja[]> => ipcRenderer.invoke('bandeja:listar'),
    imprimir: (id: string): Promise<void> => ipcRenderer.invoke('bandeja:imprimir', id),
    abrir: (id: string): Promise<void> => ipcRenderer.invoke('bandeja:abrir', id),
    aprobar: (id: string): Promise<void> => ipcRenderer.invoke('bandeja:aprobar', id),
    descartar: (id: string): Promise<void> => ipcRenderer.invoke('bandeja:descartar', id),
    copias: (id: string, copias: number): Promise<void> => ipcRenderer.invoke('bandeja:copias', id, copias)
  }
}

contextBridge.exposeInMainWorld('pibb', pibb)

export type PuentePibb = typeof pibb
