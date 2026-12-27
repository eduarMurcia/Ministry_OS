import { Link, Navigate, useParams } from 'react-router-dom'
import { gruposVisibles } from '../lib/modulos'
import { useSesion } from '../lib/sesion'
import type { Modo } from '../lib/tipos'
import IconoGrupo from '../components/IconoGrupo'
import MesCalendario from '../components/MesCalendario'

/** Pantalla de un grupo del Inicio, con las opciones de ese grupo. */
export default function Grupo({ modo }: { modo: Modo }) {
  const { id } = useParams()
  const { usuario } = useSesion()
  const grupo = gruposVisibles(modo, usuario?.roles ?? []).find((g) => g.id === id)
  if (!grupo) return <Navigate to="/" replace />
  if (grupo.modulos.length === 1 && grupo.id !== 'calendario') return <Navigate to={grupo.modulos[0].ruta!} replace />

  const baldosas = grupo.modulos.map((m) => (
    <Link key={m.id} to={m.ruta!} className="baldosa">
      <strong>{grupo.id === 'calendario' && m.id === 'plan' ? 'Ver el año por meses' : m.nombre}</strong>
      <span>{m.descripcion}</span>
    </Link>
  ))

  return (
    <>
      <div className="titulo-grupo">
        <IconoGrupo id={grupo.id} tamano={32} />
        <h1>{grupo.nombre}</h1>
      </div>
      {grupo.id === 'calendario' ? (
        <MesCalendario lateral={<div className="mosaico modulos lateral">{baldosas}</div>} />
      ) : (
        <div className="mosaico modulos">{baldosas}</div>
      )}
    </>
  )
}
