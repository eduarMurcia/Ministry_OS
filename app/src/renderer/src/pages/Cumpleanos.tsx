import { useState } from 'react'
import { ListaFechas } from '../components/FechasDeLaSemana'
import { usePersonas } from '../lib/datos'
import { cumpleDe, fechasProximas } from '../lib/fechasEspeciales'

export default function Cumpleanos() {
  const personas = usePersonas()
  const [dias, setDias] = useState(30)
  const fechas = fechasProximas(personas, dias)
  const sinFecha = personas.filter((p) => p.estado !== 'inactivo' && !cumpleDe(p)).length
  return (
    <>
      <div className="fila">
        <h1>Cumpleaños y aniversarios</h1>
        <span className="espacio" />
        <select value={dias} onChange={(e) => setDias(Number(e.target.value))}>
          <option value={7}>Próximos 7 días</option>
          <option value={30}>Próximos 30 días</option>
          <option value={90}>Próximos 3 meses</option>
        </select>
      </div>
      {fechas.length ? <ListaFechas fechas={fechas} /> : <p className="nota">No hay fechas en ese tiempo.</p>}
      <p className="nota">
        Salen los cumpleaños, los aniversarios de bodas y de bautismo de las fichas de Personas.
        {sinFecha > 0 ? ` A ${sinFecha} personas les falta la fecha de nacimiento.` : ''} La marca "Saludado" queda solo en este equipo.
      </p>
    </>
  )
}
