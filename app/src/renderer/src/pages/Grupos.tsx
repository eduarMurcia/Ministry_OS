import { useMemo, useState, type FormEvent } from 'react'
import { borrar, guardar, useGrupos, usePersonas, useUsuarios } from '../lib/datos'
import { useSesion } from '../lib/sesion'
import { NOMBRE_TIPO_GRUPO, TIPOS_GRUPO, type Grupo, type TipoGrupo } from '../lib/tipos'

type Borrador = Omit<Grupo, 'id'> & { id?: string }
const VACIO: Borrador = { nombre: '', tipo: 'celula', lider: '', reunion: '', miembros: [] }

export default function Grupos() {
  const grupos = useGrupos()
  const personas = usePersonas()
  const usuarios = useUsuarios()
  const lideres = usuarios.filter((u) => u.activo && u.roles.includes('lider'))
  const { usuario } = useSesion()
  const puedeEditar = usuario?.roles.some((r) => r === 'pastor' || r === 'secretaria') ?? false
  const [editando, setEditando] = useState<Borrador | null>(null)
  const [buscar, setBuscar] = useState('')

  const nombre = (id: string) => {
    const p = personas.find((x) => x.id === id)
    return p ? `${p.nombres} ${p.apellidos}`.trim() : '(persona borrada)'
  }

  const candidatas = useMemo(() => {
    const t = buscar.trim().toLowerCase()
    return personas.filter((p) => !t || `${p.nombres} ${p.apellidos}`.toLowerCase().includes(t))
  }, [personas, buscar])

  function enviar(e: FormEvent) {
    e.preventDefault()
    if (editando) void guardar('grupos', { ...editando, nombre: editando.nombre.trim() })
    setEditando(null)
  }

  if (editando) {
    const alternar = (id: string) =>
      setEditando({ ...editando, miembros: editando.miembros.includes(id) ? editando.miembros.filter((m) => m !== id) : [...editando.miembros, id] })
    return (
      <form className="formulario" onSubmit={enviar}>
        <h1>{editando.id ? editando.nombre : 'Nuevo grupo'}</h1>
        <div className="fila">
          <label>Nombre<input value={editando.nombre} onChange={(e) => setEditando({ ...editando, nombre: e.target.value })} required /></label>
          <label>Tipo
            <select value={editando.tipo} onChange={(e) => setEditando({ ...editando, tipo: e.target.value as TipoGrupo })}>
              {TIPOS_GRUPO.map((t) => <option key={t} value={t}>{NOMBRE_TIPO_GRUPO[t]}</option>)}
            </select>
          </label>
        </div>
        <div className="fila">
          <label>Líder<input value={editando.lider} onChange={(e) => setEditando({ ...editando, lider: e.target.value })} /></label>
          <label>Cuenta del líder
            <select value={editando.liderUid ?? ''} onChange={(e) => {
              const u = lideres.find((x) => x.uid === e.target.value)
              setEditando({ ...editando, liderUid: u?.uid ?? null, lider: editando.lider || u?.nombre || '' })
            }}>
              <option value="">Sin cuenta</option>
              {lideres.map((u) => <option key={u.uid} value={u.uid}>{u.nombre}</option>)}
            </select>
          </label>
          <label>Cuándo se reúne<input value={editando.reunion} placeholder="Jueves 7 p. m." onChange={(e) => setEditando({ ...editando, reunion: e.target.value })} /></label>
        </div>
        <h2>Integrantes ({editando.miembros.length})</h2>
        <input className="buscador" placeholder="Buscar persona" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
        <div className="lista-marcar">
          {candidatas.map((p) => (
            <label key={p.id} className="casilla">
              <input type="checkbox" checked={editando.miembros.includes(p.id)} onChange={() => alternar(p.id)} />
              {p.nombres} {p.apellidos}
            </label>
          ))}
        </div>
        <div className="fila">
          <button type="submit">Guardar</button>
          <button type="button" className="secundario" onClick={() => setEditando(null)}>Cancelar</button>
          <span className="espacio" />
          {editando.id && usuario?.roles.includes('pastor') && (
            <button type="button" className="secundario peligro" onClick={() => {
              if (confirm('¿Borrar este grupo? Las personas no se borran.')) { void borrar('grupos', editando.id!); setEditando(null) }
            }}>Borrar grupo</button>
          )}
        </div>
      </form>
    )
  }

  return (
    <>
      <div className="fila">
        <h1>Grupos y ministerios</h1>
        <span className="espacio" />
        {puedeEditar && <button onClick={() => setEditando({ ...VACIO, miembros: [] })}>Nuevo grupo</button>}
      </div>
      <p className="nota">Para que un líder lleve su ministerio desde su cuenta, dele el perfil Líder de ministerio en Usuarios y roles y elíjalo aquí en "Cuenta del líder".</p>
      <p className="nota">Los equipos de servicio (sonido, proyección, bienvenida, aseo) también son grupos; sus integrantes salen en Turnos.</p>
      {TIPOS_GRUPO.map((t) => {
        const delTipo = grupos.filter((g) => g.tipo === t)
        if (!delTipo.length) return null
        return (
          <section key={t}>
            <h2>{NOMBRE_TIPO_GRUPO[t]}</h2>
            <table className="tabla">
              <thead><tr><th>Grupo</th><th>Líder</th><th>Reunión</th><th>Integrantes</th></tr></thead>
              <tbody>
                {delTipo.map((g) => (
                  <tr key={g.id} onClick={() => puedeEditar && setEditando({ ...g })}>
                    <td>{g.nombre}</td><td>{g.lider}</td><td>{g.reunion}</td>
                    <td>{g.miembros.length}: {g.miembros.slice(0, 4).map(nombre).join(', ')}{g.miembros.length > 4 ? '…' : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )
      })}
      {grupos.length === 0 && <p className="nota">Todavía no hay grupos.</p>}
    </>
  )
}
