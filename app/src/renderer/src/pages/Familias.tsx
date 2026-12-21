import { useState, type FormEvent } from 'react'
import { crearFamilia, useFamilias, usePersonas } from '../lib/datos'

export default function Familias() {
  const familias = useFamilias()
  const personas = usePersonas()
  const [nombre, setNombre] = useState('')
  const [direccion, setDireccion] = useState('')

  function crear(e: FormEvent) {
    e.preventDefault()
    void crearFamilia(nombre.trim(), direccion.trim())
    setNombre('')
    setDireccion('')
  }

  return (
    <>
      <h1>Familias</h1>
      <form className="fila" onSubmit={crear}>
        <input placeholder="Familia Pérez Gómez" value={nombre} onChange={(e) => setNombre(e.target.value)} required />
        <input placeholder="Dirección" value={direccion} onChange={(e) => setDireccion(e.target.value)} />
        <button type="submit">Crear familia</button>
      </form>
      <table className="tabla">
        <thead><tr><th>Familia</th><th>Dirección</th><th>Integrantes</th></tr></thead>
        <tbody>
          {familias.map((f) => {
            const miembros = personas.filter((p) => p.familiaId === f.id)
            return (
              <tr key={f.id}>
                <td>{f.nombre}</td>
                <td>{f.direccion}</td>
                <td>{miembros.map((m) => `${m.nombres}${m.parentesco ? ` (${m.parentesco})` : ''}`).join(', ')}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </>
  )
}
