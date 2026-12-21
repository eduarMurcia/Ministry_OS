// Lectura y escritura de las colecciones de la Fase 0.
import { useEffect, useState } from 'react'
import {
  addDoc, collection, doc, onSnapshot, orderBy, query, setDoc, updateDoc, type DocumentData
} from 'firebase/firestore'
import { db } from './firebase'
import type { Familia, Persona, Usuario } from './tipos'

function useColeccion<T>(nombre: string, campoOrden: string): T[] {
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

const sinId = <T extends { id?: string }>(obj: T): DocumentData => {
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
