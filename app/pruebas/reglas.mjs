// Pruebas de las reglas de Firestore con el emulador. Correr con: npm run test:reglas
// (necesita Java 21 o más nuevo; firebase-tools baja el emulador la primera vez).
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing'
import { readFileSync } from 'node:fs'
import {
  doc, setDoc, getDoc, getDocs, updateDoc, deleteDoc, collection, query, where, runTransaction, writeBatch, serverTimestamp, increment
} from 'firebase/firestore'

const [host, puerto] = (process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8085').split(':')
const env = await initializeTestEnvironment({
  projectId: 'demo-pibb',
  firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'), host, port: Number(puerto) }
})
let ok = 0, mal = 0
async function caso(nombre, p, debe) {
  try { await (debe ? assertSucceeds(p) : assertFails(p)); ok++; console.log('✓', nombre) }
  catch (e) { mal++; console.log('✗', nombre, e.message) }
}

async function fase3() {
  console.log('\n— Fase 3: tesorería, cierres, consecutivos, secretaría')
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore()
    await setDoc(doc(db, 'usuarios/pastor'), { nombre: 'P', roles: ['pastor'], activo: true })
    await setDoc(doc(db, 'usuarios/teso'), { nombre: 'T', roles: ['tesoreria'], activo: true })
    await setDoc(doc(db, 'usuarios/secre'), { nombre: 'S', roles: ['secretaria'], activo: true })
    await setDoc(doc(db, 'usuarios/sonido'), { nombre: 'So', roles: ['sonido'], activo: true })
    await setDoc(doc(db, 'movimientos/viejo'), mov('2026-10-15'))
    await setDoc(doc(db, 'cierres/2026-10'), { ingresos: 1 })
    await setDoc(doc(db, 'movimientos/abierto'), mov('2026-11-20'))
  })
  function mov(fecha, extra = {}) {
    return { fecha, tipo: 'ingreso', categoria: 'Diezmo', fondo: 'General', medio: 'efectivo', monto: 50000, personaId: null, tercero: '',
      descripcion: '', soporte: '', conciliado: false, cultoId: null, creadoPor: 'T', creadoEn: 1, ...extra }
  }
  const db = (u) => env.authenticatedContext(u).firestore()
  const T = db('teso'), P = db('pastor'), S = db('secre'), So = db('sonido')
  await caso('tesorería crea movimiento en mes abierto', setDoc(doc(T, 'movimientos/a'), mov('2026-11-05')), true)
  await caso('tesorería no crea en mes cerrado', setDoc(doc(T, 'movimientos/b'), mov('2026-10-05')), false)
  await caso('pastor tampoco crea en mes cerrado', setDoc(doc(P, 'movimientos/b2'), mov('2026-10-05')), false)
  await caso('monto con decimales rechazado', setDoc(doc(T, 'movimientos/c'), mov('2026-11-05', { monto: 10.5 })), false)
  await caso('monto negativo rechazado', setDoc(doc(T, 'movimientos/c2'), mov('2026-11-05', { monto: -1 })), false)
  await caso('fecha mal escrita rechazada', setDoc(doc(T, 'movimientos/c3'), mov('5/11/2026')), false)
  await caso('sonido no crea movimientos', setDoc(doc(So, 'movimientos/d'), mov('2026-11-05')), false)
  await caso('secretaría no lee movimientos', getDoc(doc(S, 'movimientos/abierto')), false)
  await caso('tesorería lee movimientos', getDocs(query(collection(T, 'movimientos'), where('fecha', '>=', '2026-11-01'))), true)
  await caso('tesorería concilia en mes abierto', updateDoc(doc(T, 'movimientos/abierto'), { conciliado: true }), true)
  await caso('no se edita movimiento de mes cerrado', updateDoc(doc(T, 'movimientos/viejo'), { conciliado: true }), false)
  await caso('no se mueve un movimiento a un mes cerrado', updateDoc(doc(T, 'movimientos/abierto'), { fecha: '2026-10-30' }), false)
  await caso('no se borra movimiento de mes cerrado', deleteDoc(doc(T, 'movimientos/viejo')), false)
  await caso('tesorería cierra noviembre', setDoc(doc(T, 'cierres/2026-11'), { ingresos: 2 }), true)
  await caso('ya no se crea en noviembre cerrado', setDoc(doc(T, 'movimientos/e'), mov('2026-11-07')), false)
  await caso('tesorería no reabre', deleteDoc(doc(T, 'cierres/2026-11')), false)
  await caso('tesorería no rehace un cierre', setDoc(doc(T, 'cierres/2026-11'), { ingresos: 3 }), false)
  await caso('cierre con id raro rechazado', setDoc(doc(T, 'cierres/noviembre'), { ingresos: 2 }), false)
  await caso('secretaría no cierra mes', setDoc(doc(S, 'cierres/2026-12'), { ingresos: 2 }), false)
  await caso('pastor reabre noviembre', deleteDoc(doc(P, 'cierres/2026-11')), true)
  await caso('tras reabrir se puede crear', setDoc(doc(T, 'movimientos/f'), mov('2026-11-08')), true)
  await caso('lote de ofrendas en un culto', (async () => {
    const { writeBatch } = await import('firebase/firestore')
    const b = writeBatch(T)
    for (let i = 0; i < 12; i++) b.set(doc(collection(T, 'movimientos')), mov('2026-12-20', { medio: i % 2 ? 'nequi' : 'efectivo' }))
    await b.commit()
  })(), true)
  await caso('tesorería no lee personas', getDoc(doc(T, 'personas/x')), false)
  await caso('tesorería no lee familias', getDoc(doc(T, 'familias/x')), false)
  await caso('secretaría lee personas', getDoc(doc(S, 'personas/x')), true)
  await caso('tesorería lee el directorio', getDoc(doc(T, 'directorio/x')), true)
  await caso('tesorería no escribe el directorio', setDoc(doc(T, 'directorio/x'), { nombre: 'A', estado: 'miembro' }), false)
  await caso('secretaría escribe el directorio', setDoc(doc(S, 'directorio/x'), { nombre: 'A', estado: 'miembro' }), true)
  await caso('el directorio lleva el cumpleaños', setDoc(doc(S, 'directorio/z'), { nombre: 'B', estado: 'miembro', cumpleanos: '03-14' }), true)
  await caso('cumpleaños mal escrito rechazado', setDoc(doc(S, 'directorio/w'), { nombre: 'B', estado: 'miembro', cumpleanos: '14 de marzo' }), false)
  await caso('el directorio no lleva celular', setDoc(doc(S, 'directorio/y'), { nombre: 'A', estado: 'miembro', celular: '1' }), false)
  await caso('sonido marca la lista del culto', setDoc(doc(So, 'listas/c1'), { cultoId: 'c1', fecha: '2026-12-27', tipo: 'domingo', presentes: ['x'], actualizadoEn: 1 }), true)
  await caso('tesorería marca la lista del culto', setDoc(doc(T, 'listas/c1'), { cultoId: 'c1', fecha: '2026-12-27', tipo: 'domingo', presentes: ['x', 'y'], actualizadoEn: 2 }, { merge: true }), true)
  await caso('la lista no cambia de culto', setDoc(doc(T, 'listas/c2'), { cultoId: 'otro', fecha: '2026-12-27', tipo: 'domingo', presentes: [], actualizadoEn: 1 }), false)
  await caso('todos leen config', getDoc(doc(So, 'config/iglesia')), true)
  await caso('tesorería no cambia config', setDoc(doc(T, 'config/tesoreria'), { fondos: [] }), false)
  await caso('pastor cambia config/tesoreria', setDoc(doc(P, 'config/tesoreria'), { fondos: ['General'] }), true)
  await caso('pastor no crea otros config', setDoc(doc(P, 'config/otra'), { a: 1 }), false)
  await caso('consecutivo arranca en 1', runTransaction(S, async (t) => { const r = doc(S, 'consecutivos/carta'); const a = (await t.get(r)).data()?.ultimo ?? 0; t.set(r, { ultimo: a + 1 }) }), true)
  await caso('consecutivo sube a 2', runTransaction(S, async (t) => { const r = doc(S, 'consecutivos/carta'); const a = (await t.get(r)).data()?.ultimo ?? 0; t.set(r, { ultimo: a + 1 }) }), true)
  await caso('consecutivo no salta', setDoc(doc(S, 'consecutivos/carta'), { ultimo: 9 }), false)
  await caso('consecutivo no retrocede', setDoc(doc(S, 'consecutivos/carta'), { ultimo: 1 }), false)
  await caso('tesorería no toca consecutivos', setDoc(doc(T, 'consecutivos/constancia'), { ultimo: 1 }), false)
  const d = { tipo: 'carta', consecutivo: 2, fecha: '2026-12-21', destinatario: 'X', asunto: 'Y', cuerpo: 'Z', firma: 'P', creadoEn: 1 }
  await caso('secretaría emite carta', setDoc(doc(S, 'documentos/c1'), d), true)
  await caso('carta emitida no se edita', updateDoc(doc(S, 'documentos/c1'), { cuerpo: 'otro' }), false)
  await caso('secretaría no borra carta', deleteDoc(doc(S, 'documentos/c1')), false)
  await caso('tesorería no lee cartas', getDoc(doc(T, 'documentos/c1')), false)
  await caso('pastor borra carta', deleteDoc(doc(P, 'documentos/c1')), true)
  await caso('secretaría crea acta', setDoc(doc(S, 'actas/a1'), { titulo: 'Junta' }), true)
  await caso('secretaría edita acta', updateDoc(doc(S, 'actas/a1'), { titulo: 'Junta 2' }), true)
  await caso('sonido no lee actas', getDoc(doc(So, 'actas/a1')), false)
  await caso('secretaría no borra actas', deleteDoc(doc(S, 'actas/a1')), false)
  await caso('reglas viejas: sonido no lee personas', getDoc(doc(So, 'personas/x')), false)
  await caso('reglas viejas: todos leen cultos', getDoc(doc(So, 'cultos/x')), true)
}

async function fase5() {
  console.log('\n— Fase 5: eventos, inscripciones, inventario')
  const ev = (x = {}) => ({ titulo: 'Retiro', descripcion: '', fecha: '2027-01-10', fechaFin: '2027-01-11', hora: '', lugar: '', cupo: 5, costo: 0, abierto: true, inscritos: 0, ultimaInscripcion: '', creadoEn: 1, ...x })
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore()
    await setDoc(doc(db, 'usuarios/pastor'), { nombre: 'P', roles: ['pastor'], activo: true })
    await setDoc(doc(db, 'usuarios/secre'), { nombre: 'S', roles: ['secretaria'], activo: true })
    await setDoc(doc(db, 'usuarios/bien'), { nombre: 'B', roles: ['bienvenida'], activo: true })
    await setDoc(doc(db, 'usuarios/sonido'), { nombre: 'So', roles: ['sonido'], activo: true })
    await setDoc(doc(db, 'eventos/e1'), ev())
    await setDoc(doc(db, 'eventos/cerrado'), ev({ abierto: false }))
    await setDoc(doc(db, 'eventos/libre'), ev({ cupo: 0 }))
  })
  const ins = (x = {}) => ({ nombres: 'Ana', apellidos: 'P', celular: '3001234567', correo: '', acompanantes: 1, notas: '', autorizaDatos: true, creadoEn: serverTimestamp(), pagado: false, asistio: false, ...x })
  const pub = env.unauthenticatedContext().firestore()
  const db = (u) => env.authenticatedContext(u).firestore()
  const S = db('secre'), B = db('bien'), So = db('sonido'), P = db('pastor')
  function inscribir(dbx, evId, datos = ins(), ajuste = 0, idForzado = null) {
    return runTransaction(dbx, async (t) => {
      const r = doc(dbx, 'eventos', evId); const e = (await t.get(r)).data()
      const ri = idForzado ? doc(dbx, 'eventos', evId, 'inscripciones', idForzado) : doc(collection(dbx, 'eventos', evId, 'inscripciones'))
      t.update(r, { inscritos: e.inscritos + 1 + datos.acompanantes + ajuste, ultimaInscripcion: ri.id })
      t.set(ri, datos)
    })
  }
  await caso('público lee un evento', getDoc(doc(pub, 'eventos/e1')), true)
  await caso('público no lista eventos', getDocs(collection(pub, 'eventos')), false)
  await caso('público se inscribe con un acompañante (2 de 5)', inscribir(pub, 'e1'), true)
  await caso('público se inscribe con 2 acompañantes (5 de 5)', inscribir(pub, 'e1', ins({ acompanantes: 2 })), true)
  await caso('ya no cabe nadie más', inscribir(pub, 'e1', ins({ acompanantes: 0 })), false)
  await caso('evento cerrado no recibe', inscribir(pub, 'cerrado'), false)
  await caso('contador que no sube lo justo', inscribir(pub, 'libre', ins(), -1), false)
  await caso('contador inflado', inscribir(pub, 'libre', ins(), 3), false)
  await caso('inscripción sin contador', setDoc(doc(pub, 'eventos/libre/inscripciones/x1'), ins()), false)
  await caso('contador sin inscripción', updateDoc(doc(pub, 'eventos/libre'), { inscritos: 2, ultimaInscripcion: 'fantasma' }), false)
  await caso('público no cambia el título', updateDoc(doc(pub, 'eventos/libre'), { titulo: 'X' }), false)
  await caso('inscripción sin autorización de datos', inscribir(pub, 'libre', ins({ autorizaDatos: false })), false)
  await caso('inscripción que se pone pagada', inscribir(pub, 'libre', ins({ pagado: true })), false)
  await caso('11 acompañantes rechazado', inscribir(pub, 'libre', ins({ acompanantes: 11 })), false)
  await caso('campo extra rechazado', inscribir(pub, 'libre', ins({ rol: 'pastor' })), false)
  await caso('sin límite: entra', inscribir(pub, 'libre'), true)
  await caso('público no lee inscripciones', getDocs(collection(pub, 'eventos/e1/inscripciones')), false)
  await caso('sonido no lee inscripciones', getDocs(collection(So, 'eventos/e1/inscripciones')), false)
  const lista = await getDocs(collection(S, 'eventos/e1/inscripciones'))
  await caso('secretaría lee inscripciones', Promise.resolve(lista), true)
  const una = lista.docs[0]
  await caso('bienvenida marca pagado', updateDoc(una.ref, { pagado: true }), true)
  await caso('bienvenida no cambia el nombre', updateDoc(doc(B, una.ref.path), { nombres: 'Otro' }), false)
  await caso('bienvenida no borra inscripciones', deleteDoc(doc(B, una.ref.path)), false)
  await caso('secretaría quita y descuenta', (async () => { const b = writeBatch(S); b.delete(doc(S, una.ref.path)); b.update(doc(S, 'eventos/e1'), { inscritos: increment(-2) }); await b.commit() })(), true)
  await caso('secretaría crea evento', setDoc(doc(S, 'eventos/e2'), ev()), true)
  await caso('bienvenida no crea eventos', setDoc(doc(B, 'eventos/e3'), ev()), false)
  await caso('sonido no edita eventos', updateDoc(doc(So, 'eventos/e2'), { titulo: 'x' }), false)
  await caso('todos los activos listan eventos', getDocs(collection(So, 'eventos')), true)
  await caso('secretaría crea bien', setDoc(doc(S, 'bienes/b1'), { nombre: 'Consola' }), true)
  await caso('sonido lee inventario', getDoc(doc(So, 'bienes/b1')), true)
  await caso('sonido no edita inventario', updateDoc(doc(So, 'bienes/b1'), { nombre: 'x' }), false)
  await caso('público no lee inventario', getDoc(doc(pub, 'bienes/b1')), false)
  await caso('secretaría no borra bienes', deleteDoc(doc(S, 'bienes/b1')), false)
  await caso('pastor borra bienes', deleteDoc(doc(P, 'bienes/b1')), true)
}

await fase3()
await env.clearFirestore()
await fase5()
console.log(`\n${ok} bien, ${mal} mal`)
await env.cleanup()
process.exit(mal ? 1 : 0)
