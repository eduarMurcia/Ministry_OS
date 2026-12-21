import { useMemo, useState, type FormEvent } from 'react'
import { guardarPersona, useFamilias, usePersonas, type PersonaNueva } from '../lib/datos'
import { ESTADOS_PERSONA, type EstadoPersona, type Persona } from '../lib/tipos'

const VACIA: PersonaNueva = {
  nombres: '', apellidos: '', celular: '', correo: '', estado: 'visitante',
  familiaId: null, parentesco: '', fechaNacimiento: null, fechaBautismo: null,
  notas: '', autorizaDatos: false, fechaAutorizacion: null
}

const hoy = () => new Date().toISOString().slice(0, 10)

export default function Personas() {
  const personas = usePersonas()
  const familias = useFamilias()
  const [buscar, setBuscar] = useState('')
  const [editando, setEditando] = useState<(PersonaNueva & { id?: string }) | null>(null)
  const [error, setError] = useState('')

  const filtradas = useMemo(() => {
    const t = buscar.trim().toLowerCase()
    if (!t) return personas
    return personas.filter((p) =>
      `${p.nombres} ${p.apellidos} ${p.celular} ${p.correo}`.toLowerCase().includes(t)
    )
  }, [personas, buscar])

  const nombreFamilia = (id: string | null) => familias.find((f) => f.id === id)?.nombre ?? ''

  async function guardar(e: FormEvent) {
    e.preventDefault()
    if (!editando) return
    if (!editando.autorizaDatos) {
      setError('Sin la autorización de datos (Ley 1581) no se puede guardar la ficha.')
      return
    }
    setError('')
    // Con la caché sin conexión, la escritura queda guardada aunque no haya internet.
    void guardarPersona(editando)
    setEditando(null)
  }

  const campo = <K extends keyof PersonaNueva>(k: K, v: PersonaNueva[K]) =>
    setEditando((p) => (p ? { ...p, [k]: v } : p))

  if (editando) {
    return (
      <form className="formulario" onSubmit={guardar}>
        <h1>{editando.id ? 'Editar persona' : 'Nueva persona'}</h1>
        <div className="fila">
          <label>Nombres<input value={editando.nombres} onChange={(e) => campo('nombres', e.target.value)} required /></label>
          <label>Apellidos<input value={editando.apellidos} onChange={(e) => campo('apellidos', e.target.value)} required /></label>
        </div>
        <div className="fila">
          <label>Celular<input type="tel" value={editando.celular} onChange={(e) => campo('celular', e.target.value)} /></label>
          <label>Correo<input type="email" value={editando.correo} onChange={(e) => campo('correo', e.target.value)} /></label>
        </div>
        <div className="fila">
          <label>
            Estado
            <select value={editando.estado} onChange={(e) => campo('estado', e.target.value as EstadoPersona)}>
              {ESTADOS_PERSONA.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
          <label>
            Familia
            <select value={editando.familiaId ?? ''} onChange={(e) => campo('familiaId', e.target.value || null)}>
              <option value="">Sin familia</option>
              {familias.map((f) => <option key={f.id} value={f.id}>{f.nombre}</option>)}
            </select>
          </label>
          <label>Parentesco<input value={editando.parentesco} onChange={(e) => campo('parentesco', e.target.value)} placeholder="Esposa, hijo…" /></label>
        </div>
        <div className="fila">
          <label>Fecha de nacimiento<input type="date" value={editando.fechaNacimiento ?? ''} onChange={(e) => campo('fechaNacimiento', e.target.value || null)} /></label>
          <label>Fecha de bautismo<input type="date" value={editando.fechaBautismo ?? ''} onChange={(e) => campo('fechaBautismo', e.target.value || null)} /></label>
        </div>
        <label>Notas<textarea value={editando.notas} onChange={(e) => campo('notas', e.target.value)} rows={3} /></label>
        <label className="casilla">
          <input
            type="checkbox"
            checked={editando.autorizaDatos}
            onChange={(e) => {
              campo('autorizaDatos', e.target.checked)
              campo('fechaAutorizacion', e.target.checked ? editando.fechaAutorizacion ?? hoy() : null)
            }}
          />
          La persona firmó la autorización de tratamiento de datos (Ley 1581 de 2012)
        </label>
        {error && <p className="error">{error}</p>}
        <div className="fila">
          <button type="submit">Guardar</button>
          <button type="button" className="secundario" onClick={() => setEditando(null)}>Cancelar</button>
        </div>
      </form>
    )
  }

  return (
    <>
      <div className="fila">
        <h1>Personas</h1>
        <span className="espacio" />
        <button onClick={() => setEditando({ ...VACIA })}>Nueva persona</button>
      </div>
      <input className="buscador" placeholder="Buscar por nombre, celular o correo" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
      <p className="nota">{filtradas.length} de {personas.length} personas</p>
      <table className="tabla">
        <thead><tr><th>Nombre</th><th>Celular</th><th>Estado</th><th>Familia</th></tr></thead>
        <tbody>
          {filtradas.map((p: Persona) => (
            <tr key={p.id} onClick={() => setEditando({ ...p })}>
              <td>{p.nombres} {p.apellidos}</td>
              <td>{p.celular}</td>
              <td>{p.estado}</td>
              <td>{nombreFamilia(p.familiaId)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}
