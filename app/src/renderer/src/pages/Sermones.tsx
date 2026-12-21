import { useMemo, useState, type FormEvent } from 'react'
import { borrar, guardar, useSermones } from '../lib/datos'
import { useSesion } from '../lib/sesion'
import type { Sermon } from '../lib/tipos'

type Borrador = Omit<Sermon, 'id'> & { id?: string }
const VACIO: Borrador = { titulo: '', serie: '', textoBiblico: '', fecha: null, bosquejo: '', video: '' }

export default function Sermones() {
  const sermones = useSermones()
  const { usuario } = useSesion()
  const esPastor = usuario?.roles.includes('pastor') ?? false
  const [buscar, setBuscar] = useState('')
  const [editando, setEditando] = useState<Borrador | null>(null)

  const lista = useMemo(() => {
    const t = buscar.trim().toLowerCase()
    const orden = [...sermones].sort((a, b) => (b.fecha ?? '').localeCompare(a.fecha ?? ''))
    return t ? orden.filter((s) => `${s.titulo} ${s.serie} ${s.textoBiblico}`.toLowerCase().includes(t)) : orden
  }, [sermones, buscar])

  function enviar(e: FormEvent) {
    e.preventDefault()
    if (!editando) return
    if (editando.video && !editando.video.startsWith('https://')) {
      alert('El enlace del video debe empezar con https://')
      return
    }
    void guardar('sermones', editando)
    setEditando(null)
  }

  if (editando) {
    const soloLectura = !esPastor
    return (
      <form className="formulario" onSubmit={enviar}>
        <h1>{editando.id ? editando.titulo || 'Sermón' : 'Nuevo sermón'}</h1>
        <div className="fila">
          <label>Título<input value={editando.titulo} disabled={soloLectura} onChange={(e) => setEditando({ ...editando, titulo: e.target.value })} required /></label>
          <label>Serie<input value={editando.serie} disabled={soloLectura} onChange={(e) => setEditando({ ...editando, serie: e.target.value })} /></label>
        </div>
        <div className="fila">
          <label>Texto bíblico<input value={editando.textoBiblico} disabled={soloLectura} placeholder="Mateo 5:5" onChange={(e) => setEditando({ ...editando, textoBiblico: e.target.value })} /></label>
          <label>Fecha<input type="date" value={editando.fecha ?? ''} disabled={soloLectura} onChange={(e) => setEditando({ ...editando, fecha: e.target.value || null })} /></label>
        </div>
        <label>Bosquejo<textarea rows={12} value={editando.bosquejo} disabled={soloLectura} onChange={(e) => setEditando({ ...editando, bosquejo: e.target.value })} /></label>
        <label>Enlace al video<input value={editando.video} disabled={soloLectura} placeholder="https://youtube.com/…" onChange={(e) => setEditando({ ...editando, video: e.target.value })} /></label>
        {editando.video.startsWith('https://') && <p><a href={editando.video} target="_blank" rel="noreferrer">Abrir el video</a></p>}
        <div className="fila">
          {!soloLectura && <button type="submit">Guardar</button>}
          <button type="button" className="secundario" onClick={() => setEditando(null)}>Volver</button>
          <span className="espacio" />
          {esPastor && editando.id && (
            <button type="button" className="secundario peligro" onClick={() => {
              if (confirm('¿Borrar este sermón?')) { void borrar('sermones', editando.id!); setEditando(null) }
            }}>Borrar</button>
          )}
        </div>
      </form>
    )
  }

  return (
    <>
      <div className="fila">
        <h1>Sermones</h1>
        <span className="espacio" />
        {esPastor && <button onClick={() => setEditando({ ...VACIO })}>Nuevo sermón</button>}
      </div>
      <input className="buscador" placeholder="Buscar por título, serie o texto" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
      <table className="tabla">
        <thead><tr><th>Fecha</th><th>Título</th><th>Serie</th><th>Texto</th></tr></thead>
        <tbody>
          {lista.map((s) => (
            <tr key={s.id} onClick={() => setEditando({ ...s })}>
              <td>{s.fecha ?? ''}</td><td>{s.titulo}</td><td>{s.serie}</td><td>{s.textoBiblico}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}
