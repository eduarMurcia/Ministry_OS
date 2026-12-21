import { Link } from 'react-router-dom'
import { modulosVisibles } from '../lib/modulos'
import { useSesion } from '../lib/sesion'
import type { Modo } from '../lib/tipos'

export default function Inicio({ modo }: { modo: Modo }) {
  const { usuario } = useSesion()
  const modulos = modulosVisibles(modo, usuario?.roles ?? [])
  const listos = modulos.filter((m) => m.ruta)
  const proximos = modulos.filter((m) => !m.ruta).sort((a, b) => a.fase - b.fase)

  return (
    <>
      <h1>Hola, {usuario?.nombre.split(' ')[0]}</h1>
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
