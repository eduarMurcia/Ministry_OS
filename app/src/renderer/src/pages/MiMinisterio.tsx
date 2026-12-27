import { useMemo, useState, type FormEvent } from 'react'
import { actualizarDoc, borrar, guardar, useDirectorio, useGrupos, useListasRecientes, usePlan } from '../lib/datos'
import { fechaLocal } from '../lib/plantillas'
import { useSesion } from '../lib/sesion'
import { NOMBRE_TIPO_GRUPO, type FechaPlan, type Grupo } from '../lib/tipos'

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const normal = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const corta = (f: string) => `${Number(f.slice(8, 10))} ${MESES[Number(f.slice(5, 7)) - 1].slice(0, 3)}`

/** Pantalla del líder: solo su ministerio (el pastor ve todos y elige). */
export default function MiMinisterio() {
  const { usuario } = useSesion()
  const esPastor = usuario?.roles.includes('pastor') ?? false
  const grupos = useGrupos()
  const mios = useMemo(
    () => grupos.filter((g) => g.tipo !== 'equipo' && (esPastor || (!!usuario && g.liderUid === usuario.uid))),
    [grupos, esPastor, usuario]
  )
  const [elegido, setElegido] = useState('')
  const grupo = mios.find((g) => g.id === elegido) ?? mios[0]

  if (!mios.length) {
    return (
      <>
        <h1>Mi ministerio</h1>
        <p className="nota">Todavía no tiene un ministerio a su cargo. La secretaria o el pastor lo asignan en Grupos y ministerios, en "Cuenta del líder".</p>
      </>
    )
  }

  return (
    <>
      <div className="fila">
        <h1>{mios.length === 1 ? grupo.nombre : 'Mi ministerio'}</h1>
        <span className="espacio" />
        {mios.length > 1 && (
          <select value={grupo.id} onChange={(e) => setElegido(e.target.value)}>
            {mios.map((g) => <option key={g.id} value={g.id}>{g.nombre}</option>)}
          </select>
        )}
      </div>
      <p className="nota">{NOMBRE_TIPO_GRUPO[grupo.tipo]}{grupo.reunion ? ` · se reúne ${grupo.reunion}` : ''}{grupo.lider ? ` · líder: ${grupo.lider}` : ''}</p>
      <Ministerio key={grupo.id} grupo={grupo} />
    </>
  )
}

function Ministerio({ grupo }: { grupo: Grupo }) {
  const { usuario } = useSesion()
  const directorio = useDirectorio()
  const listas = useListasRecientes(6)
  const plan = usePlan()
  const hoy = fechaLocal()
  const [editandoMiembros, setEditandoMiembros] = useState(false)
  const [buscar, setBuscar] = useState('')
  const [nueva, setNueva] = useState<{ titulo: string; fecha: string; notas: string } | null>(null)
  const [error, setError] = useState('')

  const nombre = (id: string) => directorio.find((d) => d.id === id)?.nombre ?? '(sin nombre en el directorio)'
  const integrantes = [...grupo.miembros].sort((a, b) => nombre(a).localeCompare(nombre(b), 'es'))

  // Cumpleaños de este mes y del próximo.
  const mesHoy = hoy.slice(5, 7)
  const mesSig = String((Number(mesHoy) % 12) + 1).padStart(2, '0')
  const cumples = directorio
    .filter((d) => grupo.miembros.includes(d.id) && d.cumpleanos && (d.cumpleanos.startsWith(mesHoy) || d.cumpleanos.startsWith(mesSig)))
    .sort((a, b) => ((a.cumpleanos! < mesHoy ? '1' : '0') + a.cumpleanos!).localeCompare((b.cumpleanos! < mesHoy ? '1' : '0') + b.cumpleanos!))

  // Asistencia: las listas de los últimos cultos, de la más vieja a la más nueva.
  const cultos = [...listas].reverse()
  const domingos = listas.filter((l) => l.tipo === 'domingo').slice(0, 2)
  const faltaron = domingos.length === 2
    ? integrantes.filter((id) => !listas.filter((l) => l.fecha >= domingos[1].fecha).some((l) => l.presentes?.includes(id)))
    : []

  const fechas = plan.filter((p) => p.grupoId === grupo.id && (p.fechaFin || p.fecha) >= hoy)

  async function guardarMiembros(miembros: string[]) {
    setError('')
    try { await actualizarDoc('grupos', grupo.id, { miembros }) } catch (e) { setError(`No se pudo guardar: ${(e as Error).message}`) }
  }

  async function agregarFecha(e: FormEvent) {
    e.preventDefault()
    if (!nueva) return
    setError('')
    const f: Omit<FechaPlan, 'id'> = {
      titulo: nueva.titulo.trim(), fecha: nueva.fecha, fechaFin: nueva.fecha, categoria: 'ministerio', responsable: grupo.lider || usuario?.nombre || '',
      notas: nueva.notas.trim(), creadoPor: usuario?.nombre ?? '', actualizadoEn: Date.now(), grupoId: grupo.id
    }
    try { await guardar('plan', f); setNueva(null) } catch (err) { setError(`No se pudo guardar: ${(err as Error).message}`) }
  }

  const candidatas = directorio.filter((d) => d.estado !== 'inactivo' && (!buscar.trim() || normal(d.nombre).includes(normal(buscar.trim()))))

  return (
    <div className="ministerio">
      {error && <p className="error">{error}</p>}
      <div className="mosaico-ministerio">
        <section className="tarjeta">
          <div className="fila">
            <h2>Integrantes ({integrantes.length})</h2>
            <span className="espacio" />
            <button className="secundario" onClick={() => setEditandoMiembros(!editandoMiembros)}>{editandoMiembros ? 'Listo' : 'Agregar o quitar'}</button>
          </div>
          {editandoMiembros ? (
            <>
              <input className="buscador" placeholder="Buscar persona" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
              <div className="lista-marcar">
                {candidatas.map((d) => (
                  <label key={d.id} className="casilla">
                    <input type="checkbox" checked={grupo.miembros.includes(d.id)}
                      onChange={() => void guardarMiembros(grupo.miembros.includes(d.id) ? grupo.miembros.filter((m) => m !== d.id) : [...grupo.miembros, d.id])} />
                    {d.nombre}
                  </label>
                ))}
              </div>
            </>
          ) : (
            <ul className="lista-simple">{integrantes.map((id) => <li key={id}>{nombre(id)}</li>)}</ul>
          )}
          {!integrantes.length && !editandoMiembros && <p className="nota">Todavía no tiene integrantes.</p>}
        </section>

        <section className="tarjeta">
          <h2>Cumpleaños</h2>
          {cumples.length ? (
            <ul className="lista-simple">
              {cumples.map((d) => <li key={d.id}><strong>{Number(d.cumpleanos!.slice(3))} de {MESES[Number(d.cumpleanos!.slice(0, 2)) - 1]}</strong> · {d.nombre}</li>)}
            </ul>
          ) : <p className="nota">Nadie del grupo cumple años este mes ni el próximo, o falta poner su cumpleaños en Personas.</p>}
        </section>

        <section className="tarjeta">
          <div className="fila">
            <h2>Fechas del ministerio</h2>
            <span className="espacio" />
            {!nueva && <button className="secundario" onClick={() => setNueva({ titulo: '', fecha: hoy, notas: '' })}>Agregar fecha</button>}
          </div>
          {nueva && (
            <form className="formulario" onSubmit={agregarFecha}>
              <label>Qué<input value={nueva.titulo} required maxLength={120} placeholder="Reunión de damas, ensayo, salida…" onChange={(e) => setNueva({ ...nueva, titulo: e.target.value })} /></label>
              <label>Fecha<input type="date" value={nueva.fecha} required onChange={(e) => setNueva({ ...nueva, fecha: e.target.value })} /></label>
              <label>Notas<input value={nueva.notas} maxLength={1000} onChange={(e) => setNueva({ ...nueva, notas: e.target.value })} /></label>
              <div className="fila">
                <button type="submit">Guardar</button>
                <button type="button" className="secundario" onClick={() => setNueva(null)}>Cancelar</button>
              </div>
            </form>
          )}
          <ul className="lista-simple">
            {fechas.map((p) => (
              <li key={p.id} className="fila">
                <span><strong>{corta(p.fecha)}</strong> · {p.titulo}{p.notas ? ` · ${p.notas}` : ''}</span>
                <span className="espacio" />
                <button className="secundario chico" aria-label="Quitar" onClick={() => { if (confirm('¿Quitar esta fecha?')) void borrar('plan', p.id) }}>✕</button>
              </li>
            ))}
          </ul>
          {!fechas.length && !nueva && <p className="nota">No hay fechas próximas. Las que agregue salen también en el calendario de la iglesia.</p>}
        </section>
      </div>

      <section className="tarjeta">
        <h2>Asistencia a los cultos</h2>
        {!cultos.length ? <p className="nota">Todavía no hay listas de asistencia de los cultos.</p> : (
          <>
            {faltaron.length > 0 && <p className="nota">No vinieron los dos últimos domingos: {faltaron.map(nombre).join(', ')}.</p>}
            <div className="tabla-scroll">
              <table className="tabla asistencia-grupo">
                <thead><tr><th>Integrante</th>{cultos.map((l) => <th key={l.id}>{l.tipo === 'domingo' ? 'Dom' : 'Mié'} {corta(l.fecha)}</th>)}</tr></thead>
                <tbody>
                  {integrantes.map((id) => (
                    <tr key={id} className="sin-hover">
                      <td>{nombre(id)}</td>
                      {cultos.map((l) => <td key={l.id} className="centro">{l.presentes?.includes(id) ? '✓' : '·'}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  )
}
