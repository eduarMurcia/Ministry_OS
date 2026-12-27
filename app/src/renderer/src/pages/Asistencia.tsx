import { useMemo, useState, type FormEvent } from 'react'
import { guardar, useAsistencias, useCultos, useGrupos, usePersonas } from '../lib/datos'
import { fechaLocal } from '../lib/plantillas'
import type { Asistencia as TAsistencia } from '../lib/tipos'
import { fechaLarga } from './Cultos'
import ListaMiembros from '../components/ListaMiembros'
import { tieneRol } from '../lib/roles'
import { useSesion } from '../lib/sesion'

type Borrador = Omit<TAsistencia, 'id'> & { id?: string }

export default function Asistencia() {
  const { usuario } = useSesion()
  // Tesorería y sonido solo llevan la lista de miembros; el conteo y los grupos son de secretaría y bienvenida.
  const cuenta = tieneRol(usuario, 'secretaria', 'bienvenida')
  if (!cuenta) return (<><h1>Asistencia</h1><ListaMiembros /></>)
  return <AsistenciaCompleta />
}

function AsistenciaCompleta() {
  const asistencias = useAsistencias()
  const cultos = useCultos()
  const grupos = useGrupos()
  const personas = usePersonas()
  const hoy = fechaLocal()
  const [borrador, setBorrador] = useState<Borrador | null>(null)

  // Cultos de las últimas dos semanas hasta hoy, para registrar o corregir el conteo.
  const cultosRecientes = useMemo(() => cultos.filter((c) => c.fecha <= hoy).slice(-6).reverse(), [cultos, hoy])
  const existente = (tipo: 'culto' | 'grupo', refId: string, fecha: string) =>
    asistencias.find((a) => a.tipo === tipo && a.refId === refId && a.fecha === fecha)

  function abrirCulto(id: string) {
    const c = cultos.find((x) => x.id === id)
    if (!c) return
    const nombre = `${c.tipo === 'domingo' ? 'Domingo' : 'Miércoles'} ${c.fecha}`
    setBorrador(existente('culto', c.id, c.fecha) ?? { fecha: c.fecha, tipo: 'culto', refId: c.id, refNombre: nombre, adultos: 0, ninos: 0, visitantes: 0, presentes: [], notas: '' })
  }

  function abrirGrupo(id: string) {
    const g = grupos.find((x) => x.id === id)
    if (!g) return
    setBorrador(existente('grupo', g.id, hoy) ?? { fecha: hoy, tipo: 'grupo', refId: g.id, refNombre: g.nombre, adultos: 0, ninos: 0, visitantes: 0, presentes: [], notas: '' })
  }

  function enviar(e: FormEvent) {
    e.preventDefault()
    if (!borrador) return
    const datos = borrador.tipo === 'grupo' ? { ...borrador, adultos: borrador.presentes.length + borrador.visitantes } : borrador
    void guardar('asistencias', datos)
    setBorrador(null)
  }

  const numero = (k: 'adultos' | 'ninos' | 'visitantes') => (
    <label className="corto">{k === 'ninos' ? 'Niños' : k === 'adultos' ? 'Adultos' : 'Visitantes'}
      <input type="number" min={0} value={borrador![k]} onChange={(e) => setBorrador({ ...borrador!, [k]: Math.max(0, Number(e.target.value)) })} />
    </label>
  )

  if (borrador) {
    const grupo = grupos.find((g) => g.id === borrador.refId)
    return (
      <form className="formulario" onSubmit={enviar}>
        <h1>Asistencia: {borrador.refNombre}</h1>
        {borrador.tipo === 'culto' ? (
          <>
            <div className="fila">{numero('adultos')}{numero('ninos')}{numero('visitantes')}</div>
            <p className="nota">Cuente a los visitantes solo en su casilla, no en adultos ni en niños.</p>
          </>
        ) : (
          <>
            <label className="corto">Fecha<input type="date" value={borrador.fecha} onChange={(e) => setBorrador({ ...borrador, fecha: e.target.value })} /></label>
            <div className="lista-marcar">
              {(grupo?.miembros ?? []).map((id) => {
                const p = personas.find((x) => x.id === id)
                return (
                  <label key={id} className="casilla">
                    <input type="checkbox" checked={borrador.presentes.includes(id)} onChange={() => setBorrador({
                      ...borrador,
                      presentes: borrador.presentes.includes(id) ? borrador.presentes.filter((x) => x !== id) : [...borrador.presentes, id]
                    })} />
                    {p ? `${p.nombres} ${p.apellidos}` : '(persona borrada)'}
                  </label>
                )
              })}
            </div>
            {numero('visitantes')}
          </>
        )}
        <label>Notas<input value={borrador.notas} onChange={(e) => setBorrador({ ...borrador, notas: e.target.value })} /></label>
        <div className="fila">
          <button type="submit">Guardar</button>
          <button type="button" className="secundario" onClick={() => setBorrador(null)}>Cancelar</button>
        </div>
      </form>
    )
  }

  const historial = [...asistencias].sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 30)
  return (
    <>
      <h1>Asistencia</h1>
      <ListaMiembros />
      <div className="fila arriba">
        <div className="tarjeta">
          <h2>Culto</h2>
          {cultosRecientes.map((c) => (
            <p key={c.id}>
              <button className={existente('culto', c.id, c.fecha) ? 'secundario' : ''} onClick={() => abrirCulto(c.id)}>
                {existente('culto', c.id, c.fecha) ? 'Corregir' : 'Contar'}
              </button>{' '}
              {c.tipo === 'domingo' ? 'Domingo' : 'Miércoles'}, {fechaLarga(c.fecha)}
            </p>
          ))}
          {cultosRecientes.length === 0 && <p className="nota">No hay cultos pasados todavía.</p>}
        </div>
        <div className="tarjeta">
          <h2>Grupo (hoy)</h2>
          {grupos.filter((g) => g.tipo !== 'equipo').map((g) => (
            <p key={g.id}><button className="secundario" onClick={() => abrirGrupo(g.id)}>Tomar lista</button> {g.nombre}</p>
          ))}
          {grupos.length === 0 && <p className="nota">Cree los grupos primero.</p>}
        </div>
      </div>
      <h2>Últimos registros</h2>
      <table className="tabla">
        <thead><tr><th>Fecha</th><th>Qué</th><th>Adultos</th><th>Niños</th><th>Visitantes</th><th>Total</th></tr></thead>
        <tbody>
          {historial.map((a) => (
            <tr key={a.id} className="sin-hover">
              <td>{a.fecha}</td><td>{a.refNombre}</td><td>{a.adultos}</td><td>{a.ninos}</td><td>{a.visitantes}</td>
              <td><strong>{a.tipo === 'culto' ? a.adultos + a.ninos + a.visitantes : a.adultos}</strong></td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}
