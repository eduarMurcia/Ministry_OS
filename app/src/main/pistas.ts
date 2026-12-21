// Pistas de alabanza en el PC del salón: archivos de audio en una carpeta del PC.
// La interfaz las reproduce con la etiqueta <audio> por el protocolo pista://, que solo
// entrega archivos de audio de esa carpeta (nada de rutas con carpetas).
import { app } from 'electron'
import { mkdirSync, readdirSync, statSync } from 'node:fs'
import { basename, extname, join } from 'node:path'

export const EXTENSIONES_AUDIO = ['.mp3', '.wav', '.m4a', '.aac', '.ogg', '.flac', '.wma'] as const

export interface Pista {
  nombre: string
  tamano: number
}

/** Lo que el reproductor de la interfaz le cuenta al proceso principal, para el celular de control. */
export interface EstadoPistas {
  nombre: string | null
  sonando: boolean
  posicion: number
  duracion: number
  volumen: number
}

export const carpetaPistas = (): string => {
  const c = join(app.getPath('documents'), 'PIBB', 'Pistas')
  mkdirSync(c, { recursive: true })
  return c
}

export function listarPistas(): Pista[] {
  const c = carpetaPistas()
  return readdirSync(c)
    .filter((n) => (EXTENSIONES_AUDIO as readonly string[]).includes(extname(n).toLowerCase()))
    .map((nombre) => ({ nombre, tamano: statSync(join(c, nombre)).size }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
}

/** Ruta segura de una pista por su nombre; null si el nombre trae carpetas o no es audio. */
export function rutaPista(nombre: string): string | null {
  if (!nombre || basename(nombre) !== nombre || nombre.startsWith('.')) return null
  if (!(EXTENSIONES_AUDIO as readonly string[]).includes(extname(nombre).toLowerCase())) return null
  return join(carpetaPistas(), nombre)
}

const TIPOS: Record<string, string> = {
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.ogg': 'audio/ogg', '.flac': 'audio/flac', '.wma': 'audio/x-ms-wma'
}
export const tipoAudio = (nombre: string): string => TIPOS[extname(nombre).toLowerCase()] ?? 'application/octet-stream'
