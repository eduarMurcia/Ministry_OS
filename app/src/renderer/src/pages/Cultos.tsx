import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { crearCultos, useCultos } from '../lib/datos'
import { fechaLocal } from '../lib/plantillas'
import { useSesion } from '../lib/sesion'

export const fechaLarga = (f: string): string =>
  new Date(`${f}T12:00:00`).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })

export default function Cultos() {
  const cultos = useCultos()
  const { usuario } = useSesion()
  const [aviso, setAviso] = useState('')
  const [verPasados, setVerPasados] = useState(false)
  const hoy = fechaLocal()
  const puedeCrear = usuario?.roles.some((r) => r === 'pastor' || r === 'secretaria')
  const lista = cultos.filter((c) => (verPasados ? c.fecha < hoy : c.fecha >= hoy))
  if (verPasados) lista.reverse()

  async function crear() {
    const n = await crearCultos(4)
    setAviso(n === 0 ? 'Los cultos de las próximas 4 semanas ya estaban creados.' : `Se crearon ${n} cultos.`)
  }

  return (
    <>
      <div className="fila">
        <h1>Cultos</h1>
        <span className="espacio" />
        <button className="secundario" onClick={() => setVerPasados(!verPasados)}>
          {verPasados ? 'Ver próximos' : 'Ver pasados'}
        </button>
        {puedeCrear && <button onClick={() => void crear()}>Crear las próximas 4 semanas</button>}
      </div>
      {aviso && <p className="nota">{aviso}</p>}
      <table className="tabla">
        <thead><tr><th>Fecha</th><th>Culto</th><th>Predica</th><th>Checklist</th></tr></thead>
        <tbody>
          {lista.map((c) => {
            const hechos = c.checklist.filter((i) => c.hechos?.[i.id]).length
            return (
              <tr key={c.id}>
                <td><Link to={`/cultos/${c.id}`}>{fechaLarga(c.fecha)}</Link></td>
                <td>{c.tipo === 'domingo' ? 'Domingo' : 'Miércoles'}</td>
                <td>{c.predica}</td>
                <td>{hechos} de {c.checklist.length}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {lista.length === 0 && <p className="nota">No hay cultos en esta lista.</p>}
    </>
  )
}

/** Atajo del módulo Checklist: abre la checklist del culto de hoy o del próximo. */
export function IrAChecklist() {
  const cultos = useCultos()
  const proximo = cultos.find((c) => c.fecha >= fechaLocal())
  if (cultos.length === 0) return <p>Cargando…</p>
  return proximo ? <Navigate to={`/cultos/${proximo.id}?pestana=checklist`} replace /> : <Navigate to="/cultos" replace />
}
