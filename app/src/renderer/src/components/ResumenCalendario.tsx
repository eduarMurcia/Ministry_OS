import { useMemo } from 'react'
import { useCultos, useEventos, usePlan } from '../lib/datos'
import { festivosColombia } from '../lib/festivos'
import { fechaLocal } from '../lib/plantillas'

interface Linea { clave: string; fecha: string; titulo: string }

const sumarDias = (iso: string, n: number): string => {
  const d = new Date(`${iso}T12:00:00`)
  d.setDate(d.getDate() + n)
  return fechaLocal(d)
}
const diaCorto = (iso: string, hoy: string): string =>
  iso === hoy ? 'Hoy' : iso === sumarDias(hoy, 1) ? 'Mañana' : new Date(`${iso}T12:00:00`).toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric' })

/** Lo de hoy y de los próximos 7 días: cultos, fechas del plan, eventos y festivos. Para la baldosa de Calendario del Inicio. */
export default function ResumenCalendario({ maximo }: { maximo: number }) {
  const plan = usePlan()
  const eventos = useEventos()
  const cultos = useCultos()
  const hoy = fechaLocal()
  const fin = sumarDias(hoy, 6)

  const lineas = useMemo(() => {
    const r: Linea[] = []
    const entra = (desde: string, hasta: string) => hasta >= hoy && desde <= fin
    for (const c of cultos) if (entra(c.fecha, c.fecha)) r.push({ clave: `c-${c.id}`, fecha: c.fecha, titulo: c.tipo === 'domingo' ? 'Culto del domingo' : 'Culto del miércoles' })
    for (const p of plan) if (entra(p.fecha, p.fechaFin || p.fecha)) r.push({ clave: `p-${p.id}`, fecha: p.fecha < hoy ? hoy : p.fecha, titulo: p.titulo })
    for (const e of eventos) if (entra(e.fecha, e.fechaFin || e.fecha)) r.push({ clave: `e-${e.id}`, fecha: e.fecha < hoy ? hoy : e.fecha, titulo: e.titulo })
    const años = new Set([hoy.slice(0, 4), fin.slice(0, 4)])
    for (const a of años) for (const f of festivosColombia(Number(a))) if (entra(f.fecha, f.fecha)) r.push({ clave: `f-${f.fecha}-${f.nombre}`, fecha: f.fecha, titulo: f.nombre })
    return r.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.titulo.localeCompare(b.titulo))
  }, [plan, eventos, cultos, hoy, fin])

  const fechaHoy = new Date(`${hoy}T12:00:00`).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })
  const deHoy = lineas.filter((l) => l.fecha === hoy).length

  return (
    <div className="resumen-calendario">
      <div className="resumen-hoy">
        <span className="resumen-fecha">{fechaHoy}</span>
        <small>{deHoy === 0 ? 'Nada programado para hoy' : deHoy === 1 ? '1 cosa para hoy' : `${deHoy} cosas para hoy`}</small>
      </div>
      {lineas.length > 0 && (
        <ul className="resumen-semana">
          {lineas.slice(0, maximo).map((l) => (
            <li key={l.clave}>
              <b>{diaCorto(l.fecha, hoy)}</b> {l.titulo}
            </li>
          ))}
          {lineas.length > maximo && <li className="resumen-mas">y {lineas.length - maximo} más esta semana</li>}
        </ul>
      )}
    </div>
  )
}
