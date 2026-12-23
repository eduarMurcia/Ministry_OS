import { useEffect, useState } from 'react'
import { usePersonas } from '../lib/datos'

/** Indicador que alterna entre cuántos miembros y cuántos visitantes hay. Para la baldosa de Cuidado del Inicio. */
export default function IndicadorPersonas() {
  const personas = usePersonas()
  const [cual, setCual] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setCual((c) => (c + 1) % 2), 4000)
    return () => clearInterval(t)
  }, [])
  const miembros = personas.filter((p) => p.estado === 'miembro').length
  const visitantes = personas.filter((p) => p.estado === 'visitante').length
  const datos = [
    { n: miembros, texto: miembros === 1 ? 'miembro' : 'miembros' },
    { n: visitantes, texto: visitantes === 1 ? 'visitante' : 'visitantes' }
  ]
  return (
    <span className="indicador-personas" aria-live="off">
      <span key={cual} className="indicador-cifra">
        <b>{datos[cual].n}</b> {datos[cual].texto}
      </span>
      <span className="indicador-puntos" aria-hidden="true">
        <i className={cual === 0 ? 'activo' : ''} />
        <i className={cual === 1 ? 'activo' : ''} />
      </span>
    </span>
  )
}
