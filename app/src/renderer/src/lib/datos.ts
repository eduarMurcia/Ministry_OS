// Lectura y escritura de las colecciones de la Fase 0.
import { useEffect, useState } from 'react'
import {
  addDoc, arrayRemove, arrayUnion, collection, deleteDoc, doc, getDoc, getDocs, increment, limit, onSnapshot, orderBy, query, runTransaction, serverTimestamp, setDoc, updateDoc,
  where, writeBatch, type DocumentData, type QueryConstraint
} from 'firebase/firestore'
import { db } from './firebase'
import { cumpleDe } from './fechasEspeciales'
import { checklistModelo, fechaLocal, ordenModelo, proximasFechas } from './plantillas'
import type {
  Acta, Bien, Cierre, ConfigTesoreria, DatosIglesia, DocumentoSecretaria, Evento, FechaPlan, Inscripcion, Movimiento,
  Archivo, Asistencia, Aviso, Culto, EntradaDirectorio, Familia, Grupo, Himno, ListaCulto, Persona, Peticion, Seguimiento, Sermon, Solicitud, TipoContacto, Usuario
} from './tipos'

/** Toda una colección, ordenada. Con `activo` en false no lee nada (para roles que no tienen acceso). */
export function useColeccion<T>(nombre: string, campoOrden: string, activo = true): T[] {
  const [items, setItems] = useState<T[]>([])
  useEffect(() => {
    if (!activo) return
    return onSnapshot(
      query(collection(db, nombre), orderBy(campoOrden)),
      (s) => setItems(s.docs.map((d) => ({ id: d.id, ...d.data() }) as T)),
      () => setItems([])
    )
  }, [nombre, campoOrden, activo])
  return items
}

/** Igual que useColeccion, pero dice si ya llegó la primera respuesta y si hubo error (para no quedarse en "Cargando…"). */
export function useColeccionConEstado<T>(nombre: string, campoOrden: string): { items: T[]; cargado: boolean; error: string } {
  const [estado, setEstado] = useState<{ items: T[]; cargado: boolean; error: string }>({ items: [], cargado: false, error: '' })
  useEffect(
    () =>
      onSnapshot(
        query(collection(db, nombre), orderBy(campoOrden)),
        (s) => setEstado({ items: s.docs.map((d) => ({ id: d.id, ...d.data() }) as T), cargado: true, error: '' }),
        (e) => setEstado({ items: [], cargado: true, error: e.message })
      ),
    [nombre, campoOrden]
  )
  return estado
}

export const usePersonas = (activo = true) => useColeccion<Persona>('personas', 'apellidos', activo)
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
export const useCultosConEstado = () => useColeccionConEstado<Culto>('cultos', 'fecha')
export const useHimnos = () => useColeccion<Himno>('himnos', 'titulo')

/** Himno tal como viene en himnos.json (el archivo que se arma en el PC desde el Word del himnario). */
export type HimnoImportado = Omit<Himno, 'id'>

/** Revisa y limpia el contenido de himnos.json. Lanza un error que se puede mostrar si no sirve. */
export function leerHimnosJSON(texto: string): HimnoImportado[] {
  let datos: unknown
  try { datos = JSON.parse(texto) } catch { throw new Error('El archivo no es un JSON válido.') }
  const lista = Array.isArray(datos) ? datos : (datos as { himnos?: unknown })?.himnos
  if (!Array.isArray(lista) || !lista.length) throw new Error('El archivo no trae una lista de himnos.')
  const cadena = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
  return lista.map((h, i) => {
    const x = h as Record<string, unknown>
    const titulo = cadena(x.titulo, 200)
    const estrofas = Array.isArray(x.estrofas) ? x.estrofas.map((e) => cadena(e, 3000)).filter(Boolean).slice(0, 30) : []
    if (!titulo || !estrofas.length) throw new Error(`El himno ${i + 1} no tiene título o estrofas.`)
    const numero = Number.isInteger(x.numero) && (x.numero as number) > 0 ? (x.numero as number) : null
    return { numero, titulo, estrofas, coro: cadena(x.coro, 3000), tono: cadena(x.tono, 20), notas: cadena(x.notas, 500) }
  })
}

/**
 * Guarda los himnos importados: el que tiene el mismo número que uno existente lo reemplaza
 * (conserva las notas si el archivo no trae); los demás se agregan. Devuelve cuántos de cada uno.
 */
export async function importarHimnos(nuevos: HimnoImportado[], existentes: Himno[]): Promise<{ actualizados: number; agregados: number }> {
  const porNumero = new Map(existentes.filter((h) => h.numero !== null).map((h) => [h.numero, h]))
  let actualizados = 0
  let agregados = 0
  for (let i = 0; i < nuevos.length; i += 400) {
    const lote = writeBatch(db)
    for (const h of nuevos.slice(i, i + 400)) {
      const previo = h.numero !== null ? porNumero.get(h.numero) : undefined
      if (previo) {
        lote.set(doc(db, 'himnos', previo.id), { ...h, notas: h.notas || previo.notas || '', tono: h.tono || previo.tono || '' })
        actualizados++
      } else {
        lote.set(doc(collection(db, 'himnos')), h)
        agregados++
      }
    }
    await lote.commit()
  }
  return { actualizados, agregados }
}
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

// ---------- Lista de asistencia de miembros por culto ----------

/** Las listas de los últimos cultos, de la más nueva a la más vieja. */
export function useListasRecientes(cantidad: number, activo = true): ListaCulto[] {
  const [listas, setListas] = useState<ListaCulto[]>([])
  useEffect(() => {
    if (!activo) return
    return onSnapshot(
      query(collection(db, 'listas'), orderBy('fecha', 'desc'), limit(cantidad)),
      (s) => setListas(s.docs.map((d) => ({ id: d.id, ...d.data() }) as ListaCulto)),
      () => setListas([])
    )
  }, [cantidad, activo])
  return listas
}

export const useDirectorio = (activo = true) => useColeccion<EntradaDirectorio>('directorio', 'nombre', activo)

/** Copia nombre y estado de las personas al directorio (lo hace quien puede ver personas). Solo escribe lo que cambió. */
export async function sincronizarDirectorio(personas: Persona[], directorio: EntradaDirectorio[]): Promise<number> {
  const actual = new Map(directorio.map((d) => [d.id, d]))
  const cambios: (() => void)[] = []
  const lote = writeBatch(db)
  for (const p of personas) {
    const nombre = `${p.nombres} ${p.apellidos}`.trim().slice(0, 120)
    const cumpleanos = cumpleDe(p) ?? ''
    const d = actual.get(p.id)
    if (!d || d.nombre !== nombre || d.estado !== p.estado || (d.cumpleanos ?? '') !== cumpleanos) {
      cambios.push(() => lote.set(doc(db, 'directorio', p.id), { nombre, estado: p.estado, cumpleanos }))
    }
    actual.delete(p.id)
  }
  for (const id of actual.keys()) cambios.push(() => lote.delete(doc(db, 'directorio', id)))
  if (!cambios.length) return 0
  for (const c of cambios.slice(0, 450)) c()
  await lote.commit()
  return cambios.length
}

export function useLista(cultoId: string | null): ListaCulto | null {
  const [lista, setLista] = useState<ListaCulto | null>(null)
  useEffect(() => {
    setLista(null)
    if (!cultoId) return
    return onSnapshot(doc(db, 'listas', cultoId), (d) => setLista(d.exists() ? ({ id: d.id, ...d.data() } as ListaCulto) : null), () => setLista(null))
  }, [cultoId])
  return lista
}

/** Marca o desmarca a una persona. Usa arrayUnion/arrayRemove para que dos personas puedan marcar a la vez. */
export async function marcarPresente(culto: Culto, personaId: string, presente: boolean): Promise<void> {
  await setDoc(doc(db, 'listas', culto.id), {
    cultoId: culto.id, fecha: culto.fecha, tipo: culto.tipo,
    presentes: presente ? arrayUnion(personaId) : arrayRemove(personaId),
    actualizadoEn: Date.now()
  }, { merge: true })
}

/**
 * Quiénes faltaron dos domingos seguidos: no aparecen en la lista de este domingo, ni en la del domingo anterior,
 * ni en las de los cultos entre los dos (el miércoles cuenta como asistencia). Quien ya pasó a seguimiento
 * por la misma racha (en la lista del domingo anterior) no se repite. Si el domingo anterior no tiene lista,
 * no se marca a nadie: sin datos no se puede saber quién faltó.
 */
export async function ausentesDosDomingos(culto: Culto, cultos: Culto[], directorio: EntradaDirectorio[]): Promise<{ ausentes: EntradaDirectorio[]; motivo: string }> {
  if (culto.tipo !== 'domingo') return { ausentes: [], motivo: 'Solo la lista del domingo revisa las ausencias.' }
  const anterior = cultos.filter((c) => c.tipo === 'domingo' && c.fecha < culto.fecha).sort((a, b) => b.fecha.localeCompare(a.fecha))[0]
  if (!anterior) return { ausentes: [], motivo: 'No hay un domingo anterior con qué comparar.' }
  const s = await getDocs(query(collection(db, 'listas'), where('fecha', '>=', anterior.fecha), where('fecha', '<=', culto.fecha)))
  const listas = s.docs.map((d) => ({ id: d.id, ...d.data() }) as ListaCulto)
  const listaAnterior = listas.find((l) => l.cultoId === anterior.id)
  if (!listaAnterior) return { ausentes: [], motivo: `El domingo ${anterior.fecha} no tiene lista, así que todavía no se puede saber quién faltó dos domingos.` }
  const fueron = new Set(listas.flatMap((l) => l.presentes ?? []))
  const yaEnSeguimiento = new Set(listaAnterior.alSeguimiento ?? [])
  const ausentes = directorio.filter((p) => (p.estado === 'miembro' || p.estado === 'asistente') && !fueron.has(p.id) && !yaEnSeguimiento.has(p.id))
  return { ausentes, motivo: '' }
}

/** Cierra la lista y crea un seguimiento de llamada para cada ausente, a nombre del responsable. */
export async function cerrarLista(culto: Culto, cerradaPor: string, ausentes: EntradaDirectorio[], responsable: { uid: string; nombre: string } | null): Promise<void> {
  const lote = writeBatch(db)
  const hoy = fechaLocal()
  const alSeguimiento = responsable ? ausentes.map((a) => a.id) : []
  lote.set(doc(db, 'listas', culto.id), {
    cultoId: culto.id, fecha: culto.fecha, tipo: culto.tipo, cerrada: true, cerradaPor: cerradaPor.slice(0, 80), alSeguimiento, actualizadoEn: Date.now()
  }, { merge: true })
  if (responsable) {
    for (const a of ausentes) {
      lote.set(doc(collection(db, 'seguimientos')), {
        personaId: a.id, personaNombre: a.nombre, celular: '', responsableUid: responsable.uid, responsableNombre: responsable.nombre,
        tipo: 'llamada', fecha: hoy, motivo: 'Faltó a los cultos dos domingos seguidos', estado: 'pendiente', notas: '', creadoEn: Date.now()
      })
    }
  }
  await lote.commit()
}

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

// ---------- Fase 3 ----------

export function useDocumento<T>(ruta: string, inicial: T): T {
  const [valor, setValor] = useState<T>(inicial)
  useEffect(
    () => onSnapshot(doc(db, ruta), (d) => setValor(d.exists() ? ({ ...inicial, ...d.data() } as T) : inicial), () => setValor(inicial)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ruta]
  )
  return valor
}

export const CONFIG_TESORERIA_INICIAL: ConfigTesoreria = {
  fondos: ['General', 'Construcción del templo'],
  categoriasIngreso: ['Diezmo', 'Ofrenda', 'Ofrenda especial', 'Donación', 'Otro ingreso'],
  categoriasEgreso: ['Servicios públicos', 'Arriendo', 'Mantenimiento', 'Materiales e impresión', 'Ayuda social',
    'Honorarios y emolumentos', 'Construcción', 'Comisiones bancarias', 'Otro egreso'],
  saldosIniciales: {}
}

export const IGLESIA_INICIAL: DatosIglesia = {
  nombre: 'Primera Iglesia Bíblica Bautista de Montenegro', nit: '', direccion: '', ciudad: 'Montenegro, Quindío',
  telefono: '', correo: '', pastor: ''
}

export const useConfigTesoreria = () => useDocumento<ConfigTesoreria>('config/tesoreria', CONFIG_TESORERIA_INICIAL)
export const useDatosIglesia = () => useDocumento<DatosIglesia>('config/iglesia', IGLESIA_INICIAL)

export async function guardarConfig(ruta: 'config/tesoreria' | 'config/iglesia', datos: object): Promise<void> {
  await setDoc(doc(db, ruta), datos)
}

/** Movimientos entre dos fechas (AAAA-MM-DD, ambas incluidas). */
export const useMovimientos = (desde: string, hasta: string, activo = true) =>
  useConsulta<Movimiento>('movimientos', `${desde}_${hasta}`, activo ? [where('fecha', '>=', desde), where('fecha', '<=', hasta)] : null)

/** Todos los movimientos hasta una fecha, para calcular saldos. */
export const useMovimientosHasta = (hasta: string, activo = true) =>
  useConsulta<Movimiento>('movimientos', `hasta_${hasta}`, activo ? [where('fecha', '<=', hasta)] : null)

export const useCierres = (activo = true) => useColeccion<Cierre>('cierres', 'cerradoEn', activo)
export const useActas = () => useColeccion<Acta>('actas', 'fecha')
export const useDocumentos = () => useColeccion<DocumentoSecretaria>('documentos', 'creadoEn')

export async function guardarMovimientos(lista: (Omit<Movimiento, 'id'> & { id?: string })[]): Promise<void> {
  const lote = writeBatch(db)
  for (const m of lista) {
    const ref = m.id ? doc(db, 'movimientos', m.id) : doc(collection(db, 'movimientos'))
    lote.set(ref, sinId(m))
  }
  await lote.commit()
}

export async function marcarConciliados(ids: string[], conciliado: boolean): Promise<void> {
  for (let i = 0; i < ids.length; i += 400) {
    const lote = writeBatch(db)
    for (const id of ids.slice(i, i + 400)) lote.update(doc(db, 'movimientos', id), { conciliado })
    await lote.commit()
  }
}

export async function cerrarMes(cierre: Cierre): Promise<void> {
  await setDoc(doc(db, 'cierres', cierre.id), sinId(cierre))
}

export async function reabrirMes(mes: string): Promise<void> {
  await deleteDoc(doc(db, 'cierres', mes))
}

/** Toma el siguiente número de la serie (cartas o constancias) sin repetir, aunque dos PC lo pidan a la vez. */
export async function siguienteConsecutivo(serie: 'carta' | 'constancia'): Promise<number> {
  const ref = doc(db, 'consecutivos', serie)
  return runTransaction(db, async (t) => {
    const actual = (await t.get(ref)).data()?.ultimo ?? 0
    t.set(ref, { ultimo: actual + 1 })
    return actual + 1
  })
}

export async function guardarDocumento(d: Omit<DocumentoSecretaria, 'id' | 'consecutivo' | 'creadoEn'>): Promise<DocumentoSecretaria> {
  const consecutivo = await siguienteConsecutivo(d.tipo)
  const datos = { ...d, consecutivo, creadoEn: Date.now() }
  const ref = await addDoc(collection(db, 'documentos'), datos)
  return { id: ref.id, ...datos }
}

export type { Acta }

/** Un documento por id: undefined mientras carga, null si no existe o no hay permiso. */
export function useFicha<T>(coleccion: string, id: string | undefined): T | null | undefined {
  const [valor, setValor] = useState<T | null | undefined>(undefined)
  useEffect(() => {
    if (!id) { setValor(null); return }
    setValor(undefined)
    return onSnapshot(doc(db, coleccion, id), (d) => setValor(d.exists() ? ({ id: d.id, ...d.data() } as T) : null), () => setValor(null))
  }, [coleccion, id])
  return valor
}

/** Aportes con nombre de una persona (para la constancia anual). */
export const useAportesDe = (personaId: string | undefined) =>
  useConsulta<Movimiento>('movimientos', `aportes-${personaId}`, personaId ? [where('personaId', '==', personaId)] : null)

// ---------- Fase 5 ----------

export const useEventos = () => useColeccion<Evento>('eventos', 'fecha')
export const useInscripciones = (eventoId: string | undefined) =>
  useConsulta<Inscripcion>(`eventos/${eventoId}/inscripciones`, `ins-${eventoId}`, eventoId ? [] : null)
export const useBienes = () => useColeccion<Bien>('bienes', 'nombre')

/** Lee un evento una vez, sin sesión (para el formulario público). */
export async function leerEventoPublico(id: string): Promise<Evento | null> {
  const d = await getDoc(doc(db, 'eventos', id))
  return d.exists() ? ({ id: d.id, ...d.data() } as Evento) : null
}

/**
 * Inscripción desde el formulario público. Va en una transacción con el contador del evento:
 * las reglas solo la aceptan si el contador sube exactamente en las personas inscritas y no pasa del cupo.
 */
export async function inscribir(eventoId: string, i: Omit<Inscripcion, 'id' | 'creadoEn' | 'pagado' | 'asistio'>): Promise<void> {
  const refEvento = doc(db, 'eventos', eventoId)
  const refIns = doc(collection(db, 'eventos', eventoId, 'inscripciones'))
  await runTransaction(db, async (t) => {
    const ev = await t.get(refEvento)
    if (!ev.exists()) throw new Error('El evento no existe.')
    const e = ev.data() as Evento
    if (!e.abierto) throw new Error('Las inscripciones de este evento ya cerraron.')
    const personas = 1 + i.acompanantes
    if (e.cupo > 0 && (e.inscritos ?? 0) + personas > e.cupo) throw new Error(`No quedan cupos suficientes. Quedan ${Math.max(0, e.cupo - (e.inscritos ?? 0))}.`)
    t.update(refEvento, { inscritos: (e.inscritos ?? 0) + personas, ultimaInscripcion: refIns.id })
    t.set(refIns, { ...i, creadoEn: serverTimestamp(), pagado: false, asistio: false })
  })
}

/** Borra una inscripción y descuenta sus personas del contador. */
export async function borrarInscripcion(eventoId: string, ins: Inscripcion): Promise<void> {
  const lote = writeBatch(db)
  lote.delete(doc(db, 'eventos', eventoId, 'inscripciones', ins.id))
  lote.update(doc(db, 'eventos', eventoId), { inscritos: increment(-(1 + (ins.acompanantes ?? 0))) })
  await lote.commit()
}

export async function marcarInscripcion(eventoId: string, id: string, cambios: Partial<Pick<Inscripcion, 'pagado' | 'asistio'>>): Promise<void> {
  await updateDoc(doc(db, 'eventos', eventoId, 'inscripciones', id), cambios)
}
// ---------- Planeador del año ----------

export const usePlan = () => useColeccion<FechaPlan>('plan', 'fecha')
