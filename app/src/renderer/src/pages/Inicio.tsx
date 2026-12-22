import { Link } from 'react-router-dom'
import { useAvisos } from '../lib/datos'
import { gruposVisibles } from '../lib/modulos'
import { avisosVigentes } from './Avisos'
import { useSesion } from '../lib/sesion'
import type { Modo } from '../lib/tipos'
import { tieneRol } from '../lib/roles'
import FechasDeLaSemana from '../components/FechasDeLaSemana'
import IconoGrupo from '../components/IconoGrupo'

/** Inicio: solo un ícono por grupo. Cada ícono abre la pantalla del grupo con sus opciones. */
export default function Inicio({ modo }: { modo: Modo }) {
  const { usuario } = useSesion()
  const grupos = gruposVisibles(modo, usuario?.roles ?? [])
  const avisos = avisosVigentes(useAvisos())

  return (
    <>
      <h1>Hola, {usuario?.nombre.split(' ')[0]}</h1>
      {avisos.length > 0 && (
        <div className="tarjeta avisos-hoy">
          {avisos.map((a) => <p key={a.id}><strong>{a.titulo}</strong> {a.texto}</p>)}
        </div>
      )}
      <nav className="mosaico grupos" aria-label="Secciones">
        {grupos.map((g) => (
          <Link key={g.id} to={g.modulos.length === 1 ? g.modulos[0].ruta! : `/grupo/${g.id}`} className="baldosa grupo">
            <IconoGrupo id={g.id} />
            <strong>{g.nombre}</strong>
            <span>{g.modulos.length === 1 ? g.modulos[0].nombre : `${g.modulos.length} opciones`}</span>
          </Link>
        ))}
      </nav>
      {tieneRol(usuario, 'secretaria', 'bienvenida', 'oracion') && <FechasDeLaSemana />}
    </>
  )
}
