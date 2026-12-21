// Copia de seguridad: lee todas las colecciones que el usuario puede ver y las junta en un JSON.
import { collection, getDocs, Timestamp } from 'firebase/firestore'
import { db } from './firebase'

export const COLECCIONES = [
  'usuarios', 'personas', 'familias', 'cultos', 'himnos', 'sermones', 'avisos', 'archivos',
  'solicitudes', 'peticiones', 'seguimientos', 'grupos', 'asistencias',
  'movimientos', 'cierres', 'config', 'consecutivos', 'documentos', 'actas',
  'eventos', 'bienes', 'plan'
] as const

/** Las fechas de Firestore (Timestamp) pasan a texto ISO para que el JSON se pueda leer y guardar. */
function limpiar(v: unknown): unknown {
  if (v instanceof Timestamp) return { _fecha: v.toDate().toISOString() }
  if (Array.isArray(v)) return v.map(limpiar)
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, limpiar(x)]))
  return v
}

export interface Respaldo {
  creado: string
  proyecto: string
  colecciones: Record<string, Record<string, unknown>>
  /** Subcolecciones: eventos/{id}/inscripciones */
  inscripciones: Record<string, Record<string, unknown>>
  sinPermiso: string[]
}

export async function armarRespaldo(proyecto: string, avance: (texto: string) => void): Promise<Respaldo> {
  const r: Respaldo = { creado: new Date().toISOString(), proyecto, colecciones: {}, inscripciones: {}, sinPermiso: [] }
  for (const nombre of COLECCIONES) {
    avance(`Leyendo ${nombre}…`)
    try {
      const s = await getDocs(collection(db, nombre))
      r.colecciones[nombre] = Object.fromEntries(s.docs.map((d) => [d.id, limpiar(d.data())]))
    } catch {
      r.sinPermiso.push(nombre)
    }
  }
  for (const eventoId of Object.keys(r.colecciones.eventos ?? {})) {
    avance('Leyendo inscripciones…')
    try {
      const s = await getDocs(collection(db, 'eventos', eventoId, 'inscripciones'))
      r.inscripciones[eventoId] = Object.fromEntries(s.docs.map((d) => [d.id, limpiar(d.data())]))
    } catch {
      if (!r.sinPermiso.includes('inscripciones')) r.sinPermiso.push('inscripciones')
    }
  }
  return r
}

export function descargarJSON(nombre: string, datos: unknown): void {
  const url = URL.createObjectURL(new Blob([JSON.stringify(datos, null, 1)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = nombre
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
