import { useState } from 'react'
import { Link } from 'react-router-dom'
import { enlaceWhatsApp, usePersonas } from '../lib/datos'
import { fechasProximas, marcarSaludado, mensajeFecha, NOMBRE_FECHA, yaSaludado, type FechaEspecial } from '../lib/fechasEspeciales'
import { fechaLarga } from '../pages/Imprimir'

const cuando = (f: FechaEspecial) => (f.dias === 0 ? 'Hoy' : f.dias === 1 ? 'Mañana' : fechaLarga(f.fecha).replace(/ de \d{4}$/, ''))

/** Lista de cumpleaños y aniversarios, con el mensaje de WhatsApp listo. */
export function ListaFechas({ fechas }: { fechas: FechaEspecial[] }) {
  const [, refrescar] = useState(0)
  return (
    <ul className="lista-fechas">
      {fechas.map((f) => {
        const wa = enlaceWhatsApp(f.persona.celular, mensajeFecha(f))
        const hecho = yaSaludado(f)
        return (
          <li key={`${f.persona.id}-${f.tipo}`} className={hecho ? 'hecho' : ''}>
            <span className="cuando">{cuando(f)}</span>
            <span><strong>{f.persona.nombres} {f.persona.apellidos}</strong> · {NOMBRE_FECHA[f.tipo]}{f.anos ? ` (${f.anos})` : ''}</span>
            <span className="espacio" />
            {wa ? (
              <a className="boton mini" href={wa} target="_blank" rel="noreferrer" onClick={() => { marcarSaludado(f, true); refrescar((n) => n + 1) }}>
                {hecho ? 'Saludado ✓' : 'Mensaje por WhatsApp'}
              </a>
            ) : <span className="nota">Sin celular</span>}
            {hecho && <button className="enlace" onClick={() => { marcarSaludado(f, false); refrescar((n) => n + 1) }}>Desmarcar</button>}
          </li>
        )
      })}
    </ul>
  )
}

/** Tarjeta del Inicio con los de los próximos 7 días. */
export default function FechasDeLaSemana() {
  const fechas = fechasProximas(usePersonas(), 7)
  if (fechas.length === 0) return null
  return (
    <div className="tarjeta fechas-semana">
      <div className="fila"><h2>Esta semana</h2><span className="espacio" /><Link to="/cumpleanos">Ver el mes</Link></div>
      <ListaFechas fechas={fechas} />
      <p className="nota">El botón abre WhatsApp con el mensaje escrito; usted lo revisa y lo envía.</p>
    </div>
  )
}
