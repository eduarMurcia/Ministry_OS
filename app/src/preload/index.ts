// Puente seguro entre la interfaz y el proceso principal.
import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type { ConfigLocal } from '../main/index'
import type { ArchivoBandeja, ResultadoRevision, configPublica } from '../main/bandeja'

type ConfigBandejaPublica = ReturnType<typeof configPublica>
import type { EstadoActualizacion } from '../main/actualizaciones'
import type { EstadoSenales, OrdenControl, Senal } from '../main/senales'
import type { Diapositiva, EstadoProyeccion, ModoPantalla } from '../main/proyeccion'
import type { RespuestaFreeShow } from '../main/freeshow'
import type { EstadoPistas, Pista } from '../main/pistas'
import type { EstadoVideo, OrdenVideo, VideoHimno } from '../main/videos'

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
  },

  proyeccion: {
    estado: (): Promise<EstadoProyeccion> => ipcRenderer.invoke('proyeccion:estado'),
    cargar: (datos: { titulo: string; diapositivas: Diapositiva[]; indice?: number }): Promise<EstadoProyeccion> =>
      ipcRenderer.invoke('proyeccion:cargar', datos),
    ir: (indice: number): Promise<EstadoProyeccion> => ipcRenderer.invoke('proyeccion:ir', indice),
    siguiente: (): Promise<void> => ipcRenderer.invoke('proyeccion:siguiente'),
    anterior: (): Promise<void> => ipcRenderer.invoke('proyeccion:anterior'),
    modo: (m: ModoPantalla): Promise<EstadoProyeccion> => ipcRenderer.invoke('proyeccion:modo', m),
    logo: (texto: string): Promise<EstadoProyeccion> => ipcRenderer.invoke('proyeccion:logo', texto),
    abrir: (): Promise<EstadoProyeccion> => ipcRenderer.invoke('proyeccion:abrir'),
    cerrar: (): Promise<void> => ipcRenderer.invoke('proyeccion:cerrar'),
    alCambiar: (fn: (e: EstadoProyeccion) => void) => escuchar('proyeccion:estado', fn)
  },

  freeshow: {
    probar: (): Promise<RespuestaFreeShow> => ipcRenderer.invoke('freeshow:probar'),
    enviar: (accion: string, datos: Record<string, unknown> = {}): Promise<RespuestaFreeShow> => ipcRenderer.invoke('freeshow:enviar', accion, datos)
  },

  pistas: {
    listar: (): Promise<Pista[]> => ipcRenderer.invoke('pistas:listar'),
    carpeta: (): Promise<string> => ipcRenderer.invoke('pistas:carpeta'),
    abrirCarpeta: (): Promise<string> => ipcRenderer.invoke('pistas:abrirCarpeta'),
    informar: (e: EstadoPistas): Promise<void> => ipcRenderer.invoke('pistas:estado', e)
  },

  videos: {
    listar: (): Promise<VideoHimno[]> => ipcRenderer.invoke('videos:listar'),
    carpeta: (): Promise<string> => ipcRenderer.invoke('videos:carpeta'),
    abrirCarpeta: (): Promise<string> => ipcRenderer.invoke('videos:abrirCarpeta'),
    elegirCarpeta: (): Promise<string | null> => ipcRenderer.invoke('videos:elegirCarpeta'),
    reproducir: (archivo: string, titulo: string): Promise<EstadoProyeccion> => ipcRenderer.invoke('videos:reproducir', archivo, titulo),
    orden: (o: OrdenVideo): Promise<void> => ipcRenderer.invoke('videos:orden', o),
    estado: (): Promise<EstadoVideo> => ipcRenderer.invoke('videos:estado'),
    informar: (e: EstadoVideo): Promise<void> => ipcRenderer.invoke('videos:informar', e),
    alCambiar: (fn: (e: EstadoVideo) => void) => escuchar('videos:estado', fn),
    alOrden: (fn: (o: OrdenVideo) => void) => escuchar('videos:orden', fn)
  },

  control: {
    alOrden: (fn: (o: OrdenControl) => void) => escuchar('control:orden', fn),
    paso: (texto: string): Promise<void> => ipcRenderer.invoke('control:paso', texto)
  }
}

contextBridge.exposeInMainWorld('pibb', pibb)

export type PuentePibb = typeof pibb
