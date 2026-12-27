import { useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { caeEn, fechaConDia, useActividades, type TipoActividad } from '../lib/actividades'
import { fechaLocal } from '../lib/plantillas'

const DIAS = ['L', 'M', 'M', 'J', 'V', 'S', 'D']
const NOMBRE_TIPO: Record<TipoActividad, string> = { culto: 'Culto', plan: 'Plan del año', evento: 'Evento', festivo: 'Festivo' }

/**
 * Calendario del mes con los días que tienen actividades marcados. Al tocar un día se ve qué hay.
 * A la derecha van el detalle del día y lo que se pase en `lateral` (las opciones del grupo).
 */
export default function MesCalendario({ lateral }: { lateral?: ReactNode }) {
  const hoy = fechaLocal()
  const [mes, setMes] = useState(hoy.slice(0, 7)) // AAAA-MM
  const [dia, setDia] = useState(hoy)
  const [a, m] = mes.split('-').map(Number)
  const primero = new Date(a, m - 1, 1)
  const diasDelMes = new Date(a, m, 0).getDate()
  const desde = `${mes}-01`
  const hasta = `${mes}-${String(diasDelMes).padStart(2, '0')}`
  const actividades = useActividades(desde, hasta)

  // Lunes primero: cuántas casillas vacías antes del día 1.
  const vacias = (primero.getDay() + 6) % 7
  const casillas: (string | null)[] = [
    ...Array.from({ length: vacias }, () => null),
    ...Array.from({ length: diasDelMes }, (_, i) => `${mes}-${String(i + 1).padStart(2, '0')}`)
  ]
  const mover = (n: number) => {
    const d = new Date(a, m - 1 + n, 1)
    const nuevo = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    setMes(nuevo)
    setDia(nuevo === hoy.slice(0, 7) ? hoy : `${nuevo}-01`)
  }
  const tituloMes = primero.toLocaleDateString('es-CO', { month: 'long', year: 'numeric' })
  const delDia = actividades.filter((x) => caeEn(x, dia))

  return (
    <div className="calendario-pantalla">
      <section className="tarjeta mes-calendario">
        <div className="mes-cabecera">
          <button className="secundario icono" onClick={() => mover(-1)} aria-label="Mes anterior"><ChevronLeft size={18} /></button>
          <h2>{tituloMes.charAt(0).toUpperCase() + tituloMes.slice(1)}</h2>
          <button className="secundario icono" onClick={() => mover(1)} aria-label="Mes siguiente"><ChevronRight size={18} /></button>
          <span className="espacio" />
          {mes !== hoy.slice(0, 7) && <button className="secundario mini" onClick={() => { setMes(hoy.slice(0, 7)); setDia(hoy) }}>Hoy</button>}
        </div>
        <div className="mes-rejilla">
          {DIAS.map((d, i) => <span key={i} className="mes-dia-semana">{d}</span>)}
          {casillas.map((f, i) => {
            if (!f) return <span key={`v${i}`} />
            const lista = actividades.filter((x) => caeEn(x, f))
            const tipos = [...new Set(lista.map((x) => x.tipo))]
            const clases = ['mes-dia', f === hoy && 'hoy', f === dia && 'elegido', tipos.includes('festivo') && 'festivo', lista.some((x) => x.tipo !== 'festivo') && 'con-actividad']
              .filter(Boolean).join(' ')
            return (
              <button key={f} className={clases} onClick={() => setDia(f)} aria-label={`${fechaConDia(f)}${lista.length ? `, ${lista.length} actividades` : ''}`}>
                <span className="mes-numero">{Number(f.slice(8))}</span>
                <span className="mes-marcas">
                  {tipos.filter((t) => t !== 'festivo').map((t) => <i key={t} className={`marca-${t}`} />)}
                </span>
              </button>
            )
          })}
        </div>
        <div className="mes-leyenda">
          <span><i className="marca-culto" /> Culto</span>
          <span><i className="marca-plan" /> Plan del año</span>
          <span><i className="marca-evento" /> Evento</span>
          <span><b className="festivo-muestra">Número en rojo</b> = festivo</span>
        </div>
      </section>
      <aside className="calendario-lateral">
        <section className="tarjeta mes-detalle">
          <h3>{fechaConDia(dia)}</h3>
          {delDia.length === 0 ? (
            <p className="nota">No hay actividades este día.</p>
          ) : (
            <ul>
              {delDia.map((x) => <li key={x.clave}><i className={`marca-${x.tipo}`} /> {x.titulo} <small>{x.tipo !== 'festivo' ? NOMBRE_TIPO[x.tipo] : ''}</small></li>)}
            </ul>
          )}
        </section>
        {lateral}
      </aside>
    </div>
  )
}
