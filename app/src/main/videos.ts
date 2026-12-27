// Videos de himnos en el PC del salón: archivos MP4 (con su audio) en una carpeta del PC,
// nombrados "NNN Título.mp4". La pantalla del proyector los reproduce por el protocolo
// video://, que solo entrega videos de esa carpeta (nada de rutas con carpetas).
import { app } from 'electron'
import { mkdirSync, readdirSync, statSync } from 'node:fs'
import { basename, extname, join } from 'node:path'

export const EXTENSIONES_VIDEO = ['.mp4', '.m4v', '.webm', '.mov'] as const

export interface VideoHimno {
  archivo: string
  /** Número del himno, tomado del comienzo del nombre ("012 Santo, Santo.mp4" → 12). */
  numero: number | null
  titulo: string
  tamano: number
}

/** Lo que la pantalla del proyector cuenta del video que suena. */
export interface EstadoVideo {
  archivo: string | null
  sonando: boolean
  posicion: number
  duracion: number
  volumen: number
  terminado: boolean
}

export type OrdenVideo =
  | { accion: 'seguir' }
  | { accion: 'pausar' }
  | { accion: 'reiniciar' }
  | { accion: 'ir'; segundos: number }
  | { accion: 'volumen'; valor: number }

export const carpetaVideosPorDefecto = (): string => join(app.getPath('documents'), 'PIBB', 'Himnos en video')

/** La carpeta elegida en Configuración, o la de siempre si no se ha elegido ninguna. */
export function carpetaVideos(elegida: string): string {
  const c = elegida || carpetaVideosPorDefecto()
  if (!elegida) mkdirSync(c, { recursive: true })
  return c
}

/** "012 Santo, santo, santo.mp4", "12 - Santo.mp4" o "12. Santo.mp4" → número 12 y el título. */
export function leerNombre(archivo: string): { numero: number | null; titulo: string } {
  const sinExtension = archivo.slice(0, archivo.length - extname(archivo).length)
  const m = /^(\d{1,4})\s*[-._)]?\s*(.*)$/.exec(sinExtension)
  if (!m) return { numero: null, titulo: sinExtension.trim() }
  return { numero: Number(m[1]), titulo: m[2].trim() || sinExtension.trim() }
}

export function listarVideos(carpeta: string): VideoHimno[] {
  let nombres: string[]
  try {
    nombres = readdirSync(carpeta)
  } catch {
    return []
  }
  return nombres
    .filter((n) => !n.startsWith('.') && (EXTENSIONES_VIDEO as readonly string[]).includes(extname(n).toLowerCase()))
    .map((archivo) => {
      let tamano = 0
      try { tamano = statSync(join(carpeta, archivo)).size } catch { /* se borró mientras se listaba */ }
      return { archivo, ...leerNombre(archivo), tamano }
    })
    .sort((a, b) => (a.numero ?? 99999) - (b.numero ?? 99999) || a.titulo.localeCompare(b.titulo, 'es'))
}

/** Ruta segura de un video por su nombre; null si el nombre trae carpetas o no es video. */
export function rutaVideo(carpeta: string, nombre: string): string | null {
  if (!nombre || basename(nombre) !== nombre || nombre.startsWith('.')) return null
  if (!(EXTENSIONES_VIDEO as readonly string[]).includes(extname(nombre).toLowerCase())) return null
  return join(carpeta, nombre)
}

const TIPOS: Record<string, string> = { '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime' }
export const tipoVideo = (nombre: string): string => TIPOS[extname(nombre).toLowerCase()] ?? 'application/octet-stream'

/** Limpia una orden que llega de la interfaz. */
export function ordenValida(o: unknown): OrdenVideo | null {
  const x = o as { accion?: unknown; segundos?: unknown; valor?: unknown } | null
  switch (x?.accion) {
    case 'seguir': case 'pausar': case 'reiniciar': return { accion: x.accion }
    case 'ir': return Number.isFinite(x.segundos) ? { accion: 'ir', segundos: Math.max(0, Number(x.segundos)) } : null
    case 'volumen': return Number.isFinite(x.valor) ? { accion: 'volumen', valor: Math.min(1, Math.max(0, Number(x.valor))) } : null
    default: return null
  }
}
