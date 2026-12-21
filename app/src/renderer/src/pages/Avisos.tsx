import { useState, type FormEvent } from 'react'
import { borrar, guardar, useAvisos } from '../lib/datos'
import { fechaLocal } from '../lib/plantillas'
import { useSesion } from '../lib/sesion'
import type { Aviso } from '../lib/tipos'

type Borrador = Omit<Aviso, 'id'> & { id?: string }

export const avisosVigentes = (avisos: Aviso[], dia = fechaLocal()): Aviso[] =>
  avisos.filter((a) => a.desde <= dia && dia <= a.hasta)

export default function Avisos() {
  const avisos = useAvisos()
  const { usuario } = useSesion()
  const puedeEditar = usuario?.roles.some((r) => ['pastor', 'secretaria', 'proyeccion'].includes(r)) ?? false
  const [editando, setEditando] = useState<Borrador | null>(null)
  const hoy = fechaLocal()

  function enviar(e: FormEvent) {
    e.preventDefault()
    if (!editando) return
    if (editando.hasta < editando.desde) {
      alert('La fecha final no puede ser antes de la inicial.')
      return
    }
    void guardar('avisos', editando)
    setEditando(null)
  }

  if (editando) {
    return (
      <form className="formulario" onSubmit={enviar}>
        <h1>{editando.id ? 'Editar aviso' : 'Nuevo aviso'}</h1>
        <label>Título<input value={editando.titulo} onChange={(e) => setEditando({ ...editando, titulo: e.target.value })} required /></label>
        <label>Texto<textarea rows={4} value={editando.texto} onChange={(e) => setEditando({ ...editando, texto: e.target.value })} /></label>
        <div className="fila">
          <label>Se muestra desde<input type="date" value={editando.desde} onChange={(e) => setEditando({ ...editando, desde: e.target.value })} required /></label>
          <label>Hasta<input type="date" value={editando.hasta} onChange={(e) => setEditando({ ...editando, hasta: e.target.value })} required /></label>
        </div>
        <div className="fila">
          <button type="submit">Guardar</button>
          <button type="button" className="secundario" onClick={() => setEditando(null)}>Cancelar</button>
          <span className="espacio" />
          {editando.id && (
            <button type="button" className="secundario peligro" onClick={() => { void borrar('avisos', editando.id!); setEditando(null) }}>Borrar</button>
          )}
        </div>
      </form>
    )
  }

  const ordenados = [...avisos].sort((a, b) => b.desde.localeCompare(a.desde))
  return (
    <>
      <div className="fila">
        <h1>Avisos</h1>
        <span className="espacio" />
        {puedeEditar && (
          <button onClick={() => setEditando({ titulo: '', texto: '', desde: hoy, hasta: hoy })}>Nuevo aviso</button>
        )}
      </div>
      <table className="tabla">
        <thead><tr><th>Aviso</th><th>Desde</th><th>Hasta</th><th>Estado</th></tr></thead>
        <tbody>
          {ordenados.map((a) => (
            <tr key={a.id} onClick={() => puedeEditar && setEditando({ ...a })}>
              <td><strong>{a.titulo}</strong><br /><span className="nota">{a.texto}</span></td>
              <td>{a.desde}</td><td>{a.hasta}</td>
              <td>{a.hasta < hoy ? 'Vencido' : a.desde > hoy ? 'Programado' : 'Vigente'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}
