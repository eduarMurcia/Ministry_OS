import { fechaConDia, sumarDias, useActividades } from '../lib/actividades'
import { fechaLocal } from '../lib/plantillas'

const diaCorto = (iso: string, hoy: string): string => {
  if (iso === hoy) return 'Hoy'
  if (iso === sumarDias(hoy, 1)) return 'Mañana'
  const t = new Date(`${iso}T12:00:00`).toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric' }).replace('.', '')
  return t.charAt(0).toUpperCase() + t.slice(1)
}

/** Lo de hoy y de los próximos 7 días. Para la baldosa de Calendario del Inicio. */
export default function ResumenCalendario({ maximo }: { maximo: number }) {
  const hoy = fechaLocal()
  const actividades = useActividades(hoy, sumarDias(hoy, 6)).map((a) => ({ ...a, fecha: a.fecha < hoy ? hoy : a.fecha }))
  const deHoy = actividades.filter((a) => a.fecha === hoy && a.tipo !== 'festivo').length

  return (
    <div className="resumen-calendario">
      <div className="resumen-hoy">
        <span className="resumen-fecha">{fechaConDia(hoy)}</span>
        <small>{deHoy === 0 ? 'Nada programado para hoy' : deHoy === 1 ? '1 actividad hoy' : `${deHoy} actividades hoy`}</small>
      </div>
      {actividades.length > 0 && (
        <ul className="resumen-semana">
          {actividades.slice(0, maximo).map((a) => (
            <li key={a.clave} className={`actividad-${a.tipo}`}>
              <b>{diaCorto(a.fecha, hoy)}</b> {a.titulo}
            </li>
          ))}
          {actividades.length > maximo && <li className="resumen-mas">y {actividades.length - maximo} más esta semana</li>}
        </ul>
      )}
    </div>
  )
}
