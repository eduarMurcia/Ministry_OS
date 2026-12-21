import { Link } from 'react-router-dom'
import { useAvisos } from '../lib/datos'
import { modulosVisibles } from '../lib/modulos'
import { avisosVigentes } from './Avisos'
import { useSesion } from '../lib/sesion'
import type { Modo } from '../lib/tipos'
import { tieneRol } from '../lib/roles'
import FechasDeLaSemana from '../components/FechasDeLaSemana'

export default function Inicio({ modo }: { modo: Modo }) {
  const { usuario } = useSesion()
  const modulos = modulosVisibles(modo, usuario?.roles ?? [])
  const listos = modulos.filter((m) => m.ruta)
  const proximos = modulos.filter((m) => !m.ruta).sort((a, b) => a.fase - b.fase)
  const avisos = avisosVigentes(useAvisos())

  return (
    <>
      <h1>Hola, {usuario?.nombre.split(' ')[0]}</h1>
      {avisos.length > 0 && (
        <div className="tarjeta avisos-hoy">
          {avisos.map((a) => <p key={a.id}><strong>{a.titulo}</strong> {a.texto}</p>)}
        </div>
      )}
      {tieneRol(usuario, 'secretaria', 'bienvenida', 'oracion') && <FechasDeLaSemana />}
      <div className="mosaico">
        {listos.map((m) => (
          <Link key={m.id} to={m.ruta!} className="baldosa">
            <strong>{m.nombre}</strong>
            <span>{m.descripcion}</span>
          </Link>
        ))}
      </div>
      {proximos.length > 0 && (
        <>
          <h2>Próximamente</h2>
          <div className="mosaico">
            {proximos.map((m) => (
              <div key={m.id} className="baldosa apagada">
                <strong>{m.nombre}</strong>
                <span>{m.descripcion}</span>
                <small>Fase {m.fase}</small>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  )
}
