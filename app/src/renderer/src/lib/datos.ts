// Lectura y escritura de las colecciones de la Fase 0.
import { useEffect, useState } from 'react'
import {
  addDoc, collection, deleteDoc, doc, getDoc, onSnapshot, orderBy, query, serverTimestamp, setDoc, updateDoc,
  where, writeBatch, type DocumentData, type QueryConstraint
} from 'firebase/firestore'
import { db } from './firebase'
import { checklistModelo, ordenModelo, proximasFechas } from './plantillas'
import type {
  Archivo, Asistencia, Aviso, Culto, Familia, Grupo, Himno, Persona, Peticion, Seguimiento, Sermon, Solicitud, TipoContacto, Usuario
} from './tipos'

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

// ---------- Fase 2 ----------

/** Como useColeccion, con filtros. `clave` cambia cuando cambian los filtros. */
export function useConsulta<T>(nombre: string, clave: string, filtros: QueryConstraint[] | null): T[] {
  const [items, setItems] = useState<T[]>([])
  useEffect(() => {
    if (!filtros) return
    return onSnapshot(
      query(collection(db, nombre), ...filtros),
      (s) => setItems(s.docs.map((d) => ({ id: d.id, ...d.data() }) as T)),
      () => setItems([])
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nombre, clave])
  return items
}

export const useSolicitudesNuevas = () =>
  useConsulta<Solicitud>('solicitudes', 'nuevas', [where('estado', '==', 'nueva')])

/** El pastor ve todas las peticiones; el equipo de oración, solo las compartidas. */
export const usePeticiones = (esPastor: boolean) =>
  useConsulta<Peticion>('peticiones', esPastor ? 'todas' : 'compartidas', esPastor ? [] : [where('compartir', '==', true)])

/** Pastor y bienvenida ven todos los seguimientos; los demás, solo los suyos. */
export const useSeguimientos = (uid: string | undefined, verTodos: boolean) =>
  useConsulta<Seguimiento>('seguimientos', verTodos ? 'todos' : `de-${uid}`, uid ? (verTodos ? [] : [where('responsableUid', '==', uid)]) : null)

export const useGrupos = () => useColeccion<Grupo>('grupos', 'nombre')
export const useAsistencias = () => useColeccion<Asistencia>('asistencias', 'fecha')

// Formularios públicos (sin sesión). Las reglas solo dejan crear, nunca leer.

export async function enviarSolicitud(s: Omit<Solicitud, 'id' | 'creadoEn' | 'estado' | 'personaId'>): Promise<void> {
  await addDoc(collection(db, 'solicitudes'), { ...s, creadoEn: serverTimestamp(), estado: 'nueva', personaId: null })
}

export async function enviarPeticion(p: Omit<Peticion, 'id' | 'creadoEn' | 'estado'>): Promise<void> {
  await addDoc(collection(db, 'peticiones'), { ...p, creadoEn: serverTimestamp(), estado: 'nueva' })
}

function sumarDias(fecha: Date, dias: number): string {
  const d = new Date(fecha)
  d.setDate(d.getDate() + dias)
  const m = String(d.getMonth() + 1).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${String(d.getDate()).padStart(2, '0')}`
}

/**
 * Regla de seguimiento del plan de montaje: un contacto en las primeras 48 horas
 * y luego uno semanal durante cuatro semanas, todos con el mismo responsable.
 */
export function planSeguimiento(
  persona: { id: string; nombre: string; celular: string },
  responsable: { uid: string; nombre: string },
  tipo: TipoContacto,
  desde = new Date()
): Omit<Seguimiento, 'id'>[] {
  const base = {
    personaId: persona.id, personaNombre: persona.nombre, celular: persona.celular,
    responsableUid: responsable.uid, responsableNombre: responsable.nombre,
    estado: 'pendiente' as const, notas: '', creadoEn: Date.now()
  }
  return [
    { ...base, tipo, fecha: sumarDias(desde, 2), motivo: 'Primer contacto (48 horas)' },
    ...[1, 2, 3, 4].map((s) => ({ ...base, tipo, fecha: sumarDias(desde, 2 + 7 * s), motivo: `Seguimiento semana ${s}` }))
  ]
}

/** Convierte una solicitud de bienvenida en persona (visitante) y crea su plan de seguimiento. */
export async function registrarSolicitud(
  s: Solicitud,
  responsable: { uid: string; nombre: string } | null
): Promise<string> {
  const ahora = Date.now()
  const lote = writeBatch(db)
  const ref = doc(collection(db, 'personas'))
  lote.set(ref, {
    nombres: s.nombres, apellidos: s.apellidos, celular: s.celular, correo: s.correo, estado: 'visitante',
    familiaId: null, parentesco: '', fechaNacimiento: null, fechaBautismo: null,
    notas: [s.comoSeEntero && `Cómo nos conoció: ${s.comoSeEntero}`, s.peticion && `Petición: ${s.peticion}`].filter(Boolean).join('\n'),
    autorizaDatos: s.autorizaDatos, fechaAutorizacion: s.creadoEn ? new Date(s.creadoEn.toMillis()).toISOString().slice(0, 10) : null,
    creadoEn: ahora, actualizadoEn: ahora
  })
  lote.update(doc(db, 'solicitudes', s.id), { estado: 'registrada', personaId: ref.id })
  if (responsable && s.quiereContacto !== 'ninguno') {
    for (const seg of planSeguimiento({ id: ref.id, nombre: `${s.nombres} ${s.apellidos}`.trim(), celular: s.celular }, responsable, s.quiereContacto)) {
      lote.set(doc(collection(db, 'seguimientos')), seg)
    }
  }
  await lote.commit()
  return ref.id
}

export async function crearSeguimientos(segs: Omit<Seguimiento, 'id'>[]): Promise<void> {
  const lote = writeBatch(db)
  for (const s of segs) lote.set(doc(collection(db, 'seguimientos')), s)
  await lote.commit()
}

/** Importa personas en lotes de 400 (Firestore permite 500 escrituras por lote). */
export async function importarPersonas(filas: Omit<Persona, 'id' | 'creadoEn' | 'actualizadoEn'>[]): Promise<number> {
  const ahora = Date.now()
  for (let i = 0; i < filas.length; i += 400) {
    const lote = writeBatch(db)
    for (const f of filas.slice(i, i + 400)) lote.set(doc(collection(db, 'personas')), { ...f, creadoEn: ahora, actualizadoEn: ahora })
    await lote.commit()
  }
  return filas.length
}

/** Enlace de WhatsApp con el mensaje escrito; quien lo abre decide si lo envía. */
export function enlaceWhatsApp(celular: string, texto: string): string | null {
  let n = celular.replace(/\D/g, '')
  if (n.length === 10 && n.startsWith('3')) n = `57${n}`
  if (n.length < 11) return null
  return `https://wa.me/${n}?text=${encodeURIComponent(texto)}`
}

export async function actualizarDoc(coleccion: string, id: string, cambios: DocumentData): Promise<void> {
  await updateDoc(doc(db, coleccion, id), cambios)
}
