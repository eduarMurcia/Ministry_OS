import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { borrar, guardar, useDirectorio, useEventos, useGrupos, usePlan } from '../lib/datos'
import { cumpleanosEnRango } from '../lib/fechasEspeciales'
import { festivosColombia } from '../lib/festivos'
import { fechaLocal } from '../lib/plantillas'
import { tieneRol } from '../lib/roles'
import { useSesion } from '../lib/sesion'
import { CATEGORIAS_PLAN, NOMBRE_CATEGORIA_PLAN, type CategoriaPlan, type FechaPlan } from '../lib/tipos'

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']

/** Una fila del calendario, venga de donde venga. */
export interface Entrada {
  clave: string
  fecha: string
  fechaFin: string
  titulo: string
  tipo: CategoriaPlan | 'evento' | 'festivo' | 'cristiana' | 'cumpleanos'
  detalle: string
  plan?: FechaPlan
  enlace?: string
}

const NOMBRE_TIPO: Record<Entrada['tipo'], string> = {
  ...NOMBRE_CATEGORIA_PLAN, evento: 'Evento con inscripción', festivo: 'Festivo', cristiana: 'Fecha cristiana', cumpleanos: 'Cumpleaños'
}

type Borrador = Omit<FechaPlan, 'id'> & { id?: string }

/** Junta en una sola lista las fechas del plan, los eventos, los festivos y (si se piden) los cumpleaños. */
export function usarEntradasDelAño(año: number, conCumpleanos: boolean): Entrada[] {
  const plan = usePlan()
  const eventos = useEventos()
  const directorio = useDirectorio(conCumpleanos)
  return useMemo(() => {
    const desde = `${año}-01-01`, hasta = `${año}-12-31`
    const r: Entrada[] = []
    for (const p of plan) {
      if ((p.fechaFin || p.fecha) < desde || p.fecha > hasta) continue
      r.push({ clave: `p-${p.id}`, fecha: p.fecha, fechaFin: p.fechaFin || p.fecha, titulo: p.titulo, tipo: p.categoria,
        detalle: [p.responsable && `A cargo: ${p.responsable}`, p.notas].filter(Boolean).join(' · '), plan: p })
    }
    for (const e of eventos) {
      if ((e.fechaFin || e.fecha) < desde || e.fecha > hasta) continue
      r.push({ clave: `e-${e.id}`, fecha: e.fecha, fechaFin: e.fechaFin || e.fecha, titulo: e.titulo, tipo: 'evento',
        detalle: [e.lugar, `${e.inscritos ?? 0} inscritos`].filter(Boolean).join(' · '), enlace: '/eventos' })
    }
    for (const f of festivosColombia(año)) {
      r.push({ clave: `f-${f.fecha}-${f.festivo ? 'festivo' : f.nombre}`, fecha: f.fecha, fechaFin: f.fecha, titulo: f.festivo ? 'Festivo' : f.nombre, tipo: f.festivo ? 'festivo' : 'cristiana', detalle: '' })
    }
    if (conCumpleanos) {
      // Cumpleaños de todo el año: se calculan desde el 1 de enero.
      const gente = directorio.filter((d) => d.cumpleanos && d.estado !== 'inactivo').map((d) => ({ item: d, md: d.cumpleanos! }))
      for (const c of cumpleanosEnRango(gente, desde, hasta)) {
        r.push({ clave: `c-${c.item.id}`, fecha: c.fecha, fechaFin: c.fecha, titulo: c.item.nombre, tipo: 'cumpleanos', detalle: '' })
      }
    }
    return r.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.titulo.localeCompare(b.titulo))
  }, [plan, eventos, directorio, año, conCumpleanos])
}

export default function PlanAnual() {
  const { usuario } = useSesion()
  const puedeEditar = tieneRol(usuario, 'secretaria')
  const puedeVerCumpleanos = tieneRol(usuario, 'secretaria', 'bienvenida', 'tesoreria', 'sonido')
  const hoy = fechaLocal()
  const [año, setAño] = useState(Number(hoy.slice(0, 4)) + (hoy.slice(5, 7) === '12' ? 1 : 0))
  const [mesAbierto, setMesAbierto] = useState<number | null>(null)
  const [cumpleanos, setCumpleanos] = useState(false)
  const [editando, setEditando] = useState<Borrador | null>(null)
  const entradas = usarEntradasDelAño(año, cumpleanos && puedeVerCumpleanos)

  if (editando) return <EditarFecha borrador={editando} cerrar={() => setEditando(null)} puedeBorrar={puedeEditar} />

  const nueva = (mes: number): Borrador => {
    const fecha = `${año}-${String(mes + 1).padStart(2, '0')}-01`
    return { titulo: '', fecha, fechaFin: fecha, categoria: 'culto', responsable: '', notas: '', creadoPor: usuario?.nombre ?? '', actualizadoEn: Date.now() }
  }
  const delMes = (m: number) => entradas.filter((e) => e.fecha.slice(5, 7) === String(m + 1).padStart(2, '0'))
  const fila = (e: Entrada) => (
    <li key={e.clave} className={`plan-${e.tipo}`} onClick={() => e.plan && puedeEditar && setEditando(e.plan)}>
      <span className="dia">{Number(e.fecha.slice(8, 10))}{e.fechaFin !== e.fecha ? `–${e.fechaFin.slice(5, 7) === e.fecha.slice(5, 7) ? Number(e.fechaFin.slice(8, 10)) : e.fechaFin.slice(5).replace('-', '/')}` : ''}</span>
      <span className="que">
        {e.enlace ? <Link to={e.enlace}>{e.titulo}</Link> : e.titulo}
        {mesAbierto !== null && <small> · {NOMBRE_TIPO[e.tipo]}{e.detalle ? ` · ${e.detalle}` : ''}</small>}
      </span>
    </li>
  )

  if (mesAbierto !== null) {
    const lista = delMes(mesAbierto)
    return (
      <>
        <div className="fila">
          <button className="secundario" onClick={() => setMesAbierto(null)}>← {año}</button>
          <h1>{MESES[mesAbierto]} de {año}</h1>
          <span className="espacio" />
          <button className="secundario" disabled={mesAbierto === 0} onClick={() => setMesAbierto(mesAbierto - 1)}>‹</button>
          <button className="secundario" disabled={mesAbierto === 11} onClick={() => setMesAbierto(mesAbierto + 1)}>›</button>
          {puedeEditar && <button onClick={() => setEditando(nueva(mesAbierto))}>Agregar fecha</button>}
        </div>
        <ul className="plan-lista grande">{lista.map(fila)}</ul>
        {lista.length === 0 && <p className="nota">No hay nada en {MESES[mesAbierto].toLowerCase()}.</p>}
      </>
    )
  }

  return (
    <>
      <div className="fila no-imprimir">
        <h1>Plan del año</h1>
        <span className="espacio" />
        <button className="secundario" onClick={() => setAño(año - 1)}>‹ {año - 1}</button>
        <strong>{año}</strong>
        <button className="secundario" onClick={() => setAño(año + 1)}>{año + 1} ›</button>
        {puedeVerCumpleanos && <label className="casilla"><input type="checkbox" checked={cumpleanos} onChange={(e) => setCumpleanos(e.target.checked)} /> Cumpleaños</label>}
        <Link className="boton secundario" to="/grupo/calendario">Ver el mes</Link>
        <Link className="boton secundario" to={`/imprimir/plan/${año}`}>Imprimir</Link>
        {puedeEditar && <button onClick={() => setEditando(nueva(Number(hoy.slice(0, 4)) === año ? Number(hoy.slice(5, 7)) - 1 : 0))}>Agregar fecha</button>}
      </div>
      <div className="plan-año">
        {MESES.map((nombre, m) => (
          <div key={m} className="tarjeta plan-mes" onClick={() => setMesAbierto(m)}>
            <h2>{nombre}</h2>
            <ul className="plan-lista">{delMes(m).map(fila)}</ul>
          </div>
        ))}
      </div>
      <p className="nota no-imprimir">
        Salen las fechas del plan, los eventos con inscripción y los festivos de Colombia. Toque un mes para verlo completo{puedeEditar ? ' y agregar fechas' : ''}.
      </p>
    </>
  )
}

function EditarFecha({ borrador, cerrar, puedeBorrar }: { borrador: Borrador; cerrar: () => void; puedeBorrar: boolean }) {
  const [b, setB] = useState(borrador)
  const ministerios = useGrupos().filter((g) => g.tipo !== 'equipo')
  async function enviar(e: FormEvent) {
    e.preventDefault()
    await guardar('plan', { ...b, fechaFin: b.fechaFin && b.fechaFin >= b.fecha ? b.fechaFin : b.fecha, actualizadoEn: Date.now() })
    cerrar()
  }
  return (
    <form className="formulario" onSubmit={enviar}>
      <h1>{b.id ? 'Editar fecha' : 'Nueva fecha del plan'}</h1>
      <label>Qué<input value={b.titulo} onChange={(e) => setB({ ...b, titulo: e.target.value })} required maxLength={120} placeholder="Santa Cena, aniversario de la iglesia, reunión de líderes…" /></label>
      <div className="fila">
        <label>Desde<input type="date" value={b.fecha} onChange={(e) => setB({ ...b, fecha: e.target.value })} required /></label>
        <label>Hasta<input type="date" value={b.fechaFin} onChange={(e) => setB({ ...b, fechaFin: e.target.value })} /></label>
        <label>Tipo
          <select value={b.categoria} onChange={(e) => setB({ ...b, categoria: e.target.value as CategoriaPlan })}>
            {CATEGORIAS_PLAN.map((c) => <option key={c} value={c}>{NOMBRE_CATEGORIA_PLAN[c]}</option>)}
          </select>
        </label>
      </div>
      <label>Ministerio o grupo (opcional)
        <select value={b.grupoId ?? ''} onChange={(e) => setB({ ...b, grupoId: e.target.value || null })}>
          <option value="">De toda la iglesia</option>
          {ministerios.map((g) => <option key={g.id} value={g.id}>{g.nombre}</option>)}
        </select>
      </label>
      <label>A cargo de<input value={b.responsable} onChange={(e) => setB({ ...b, responsable: e.target.value })} maxLength={120} /></label>
      <label>Notas<textarea rows={3} value={b.notas} onChange={(e) => setB({ ...b, notas: e.target.value })} maxLength={1000} /></label>
      <p className="nota">Para un evento con inscripción (retiro, conferencia) use Eventos: sale aquí solo.</p>
      <div className="fila">
        <button type="submit">Guardar</button>
        <button type="button" className="secundario" onClick={cerrar}>Cancelar</button>
        <span className="espacio" />
        {b.id && puedeBorrar && <button type="button" className="secundario peligro" onClick={() => { if (confirm('¿Quitar esta fecha del plan?')) { void borrar('plan', b.id!); cerrar() } }}>Quitar</button>}
      </div>
    </form>
  )
}
