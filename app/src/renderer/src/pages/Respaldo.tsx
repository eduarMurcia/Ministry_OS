import { useState } from 'react'
import { fechaLocal } from '../lib/plantillas'
import { armarRespaldo, descargarJSON } from '../lib/respaldo'
import { tieneRol } from '../lib/roles'
import { useSesion } from '../lib/sesion'

const CLAVE_ULTIMO = 'pibb-ultimo-respaldo'

/** Copia de seguridad de todos los datos de la iglesia en un archivo, para guardarlo fuera de Firebase. */
export default function Respaldo() {
  const { usuario } = useSesion()
  const [avance, setAvance] = useState('')
  const [resultado, setResultado] = useState('')
  const ultimo = localStorage.getItem(CLAVE_ULTIMO)

  if (!tieneRol(usuario, 'pastor')) return <p>Solo el pastor puede sacar la copia de seguridad.</p>

  async function sacar() {
    setResultado('')
    try {
      const r = await armarRespaldo(String(import.meta.env.VITE_FIREBASE_PROJECT_ID ?? ''), setAvance)
      const total = Object.values(r.colecciones).reduce((s, c) => s + Object.keys(c).length, 0)
      descargarJSON(`pibb-respaldo-${fechaLocal()}.json`, r)
      localStorage.setItem(CLAVE_ULTIMO, fechaLocal())
      setResultado(`Listo: ${total} registros en ${Object.keys(r.colecciones).length} colecciones.` +
        (r.sinPermiso.length ? ` No se pudieron leer: ${r.sinPermiso.join(', ')}.` : ''))
    } catch (e) {
      setResultado(`No se pudo: ${(e as Error).message}`)
    } finally {
      setAvance('')
    }
  }

  return (
    <>
      <h1>Copia de seguridad</h1>
      <p>Baja en un archivo todos los datos de la iglesia: personas, cultos, tesorería, secretaría, eventos e inventario.</p>
      <p className="nota">
        Firebase guarda los datos, pero si alguien borra algo por error o se pierde el acceso a la cuenta, esta copia es la forma de recuperarlos.
        Guárdela en una memoria USB o en una carpeta de Drive que solo vea el pastor: tiene datos personales de los miembros (Ley 1581).
      </p>
      <p>{ultimo ? `Última copia desde este equipo: ${ultimo}.` : 'Todavía no se ha sacado una copia desde este equipo.'} Se recomienda una vez al mes, después del cierre de tesorería.</p>
      <div className="fila">
        <button disabled={!!avance} onClick={() => void sacar()}>{avance || 'Sacar copia de seguridad'}</button>
      </div>
      {resultado && <p className="nota">{resultado}</p>}
    </>
  )
}
