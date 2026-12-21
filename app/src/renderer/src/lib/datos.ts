// Lectura y escritura de las colecciones de la Fase 0.
import { useEffect, useState } from 'react'
import {
  addDoc, collection, deleteDoc, doc, getDoc, onSnapshot, orderBy, query, setDoc, updateDoc, type DocumentData
} from 'firebase/firestore'
import { db } from './firebase'
import { checklistModelo, ordenModelo, proximasFechas } from './plantillas'
import type { Archivo, Aviso, Culto, Familia, Himno, Persona, Sermon, Usuario } from './tipos'

export function useColeccion<T>(nombre: string, campoOrden: string): T[] {
  const [items, setItems] = useState<T[]>([])
  useEffect(
    () => onSnapshot(query(collection(db, nombre), orderBy(campoOrden)), (s) =>
      setItems(s.docs.map((d) => ({ id: d.id, ...d.data() }) as T))
    ),
    [nombre, campoOrden]
  )
  return items
}

export const usePersonas = () => useColeccion<Persona>('personas', 'apellidos')
export const useFamilias = () => useColeccion<Familia>('familias', 'nombre')
export const useUsuarios = () =>
  useColeccion<Usuario & { id: string }>('usuarios', 'nombre').map((u) => ({ ...u, uid: u.id }))

const sinId = <T extends object>(obj: T & { id?: string }): DocumentData => {
  const { id: _id, ...resto } = obj
  return resto
}

export type PersonaNueva = Omit<Persona, 'id' | 'creadoEn' | 'actualizadoEn'>

export async function guardarPersona(p: PersonaNueva & { id?: string }): Promise<void> {
  const ahora = Date.now()
  if (p.id) {
    await updateDoc(doc(db, 'personas', p.id), { ...sinId(p), actualizadoEn: ahora })
  } else {
    await addDoc(collection(db, 'personas'), { ...sinId(p), creadoEn: ahora, actualizadoEn: ahora })
  }
}

export async function crearFamilia(nombre: string, direccion: string): Promise<void> {
  await addDoc(collection(db, 'familias'), { nombre, direccion, creadoEn: Date.now() })
}

export async function actualizarUsuario(uid: string, cambios: Partial<Omit<Usuario, 'uid'>>): Promise<void> {
  await updateDoc(doc(db, 'usuarios', uid), cambios)
}

/** Ficha inicial de quien crea su cuenta: sin roles y sin acceso hasta que el pastor la active. */
export async function crearFichaUsuario(uid: string, nombre: string): Promise<void> {
  await setDoc(doc(db, 'usuarios', uid), { nombre, roles: [], activo: false })
}

// ---------- Fase 1 ----------

export const useCultos = () => useColeccion<Culto>('cultos', 'fecha')
export const useHimnos = () => useColeccion<Himno>('himnos', 'titulo')
export const useSermones = () => useColeccion<Sermon>('sermones', 'titulo')
export const useAvisos = () => useColeccion<Aviso>('avisos', 'desde')
export const useArchivos = () => useColeccion<Archivo>('archivos', 'nombre')

/** Crea o actualiza un documento; sin id lo crea con id automático. */
export async function guardar<T extends object>(coleccion: string, obj: T & { id?: string }): Promise<string> {
  if (obj.id) {
    await setDoc(doc(db, coleccion, obj.id), sinId(obj))
    return obj.id
  }
  const ref = await addDoc(collection(db, coleccion), sinId(obj))
  return ref.id
}

export async function borrar(coleccion: string, id: string): Promise<void> {
  await deleteDoc(doc(db, coleccion, id))
}

export async function actualizarCulto(id: string, cambios: Partial<Omit<Culto, 'id'>>): Promise<void> {
  await updateDoc(doc(db, 'cultos', id), cambios)
}

export async function marcarPaso(cultoId: string, pasoId: string, por: string | null): Promise<void> {
  await updateDoc(doc(db, 'cultos', cultoId), { [`hechos.${pasoId}`]: por ? { por, en: Date.now() } : null })
}

/** Crea los domingos y miércoles de las próximas semanas que todavía no existan. Devuelve cuántos creó. */
export async function crearCultos(semanas: number): Promise<number> {
  let creados = 0
  for (const { fecha, tipo } of proximasFechas(semanas)) {
    const ref = doc(db, 'cultos', `${fecha}-${tipo}`)
    if ((await getDoc(ref)).exists()) continue
    await setDoc(ref, {
      fecha, tipo, predica: '', items: ordenModelo(tipo), checklist: checklistModelo(tipo), hechos: {}, actual: 0, notas: ''
    })
    creados++
  }
  return creados
}
