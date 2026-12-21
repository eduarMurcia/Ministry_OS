import { useMemo } from 'react'
import { actualizarCulto, enlaceWhatsApp, useCultos, useGrupos, usePersonas } from '../lib/datos'
import { fechaLocal } from '../lib/plantillas'
import { useSesion } from '../lib/sesion'
import { fechaLarga } from './Cultos'

/** Quién sirve en cada equipo (grupos de tipo "equipo") en los próximos cultos. */
export default function Turnos() {
  const cultos = useCultos()
  const grupos = useGrupos()
  const personas = usePersonas()
  const { usuario } = useSesion()
  const puedeEditar = usuario?.roles.some((r) => r === 'pastor' || r === 'secretaria') ?? false
  const hoy = fechaLocal()
  const equipos = grupos.filter((g) => g.tipo === 'equipo')
  const proximos = useMemo(() => cultos.filter((c) => c.fecha >= hoy).slice(0, 8), [cultos, hoy])

  const persona = (id: string | undefined) => personas.find((p) => p.id === id)

  if (equipos.length === 0) {
    return (
      <>
        <h1>Voluntarios y turnos</h1>
        <p>Primero cree los equipos de servicio en Grupos y ministerios, con el tipo "Equipo de servicio" (por ejemplo: Sonido, Proyección, Bienvenida, Aseo) y sus integrantes.</p>
      </>
    )
  }

  return (
    <>
      <h1>Voluntarios y turnos</h1>
      <p className="nota">Elija quién sirve en cada culto. El botón de WhatsApp abre el mensaje listo para que usted lo envíe.</p>
      <table className="tabla">
        <thead><tr><th>Culto</th>{equipos.map((e) => <th key={e.id}>{e.nombre}</th>)}</tr></thead>
        <tbody>
          {proximos.map((c) => (
            <tr key={c.id} className="sin-hover">
              <td>{c.tipo === 'domingo' ? 'Domingo' : 'Miércoles'}<br /><span className="nota">{fechaLarga(c.fecha)}</span></td>
              {equipos.map((e) => {
                const elegido = persona(c.turnos?.[e.id])
                const wa = elegido && enlaceWhatsApp(
                  elegido.celular,
                  `Hola ${elegido.nombres}, le recordamos que el ${fechaLarga(c.fecha)} le toca servir en ${e.nombre}. ¡Gracias!`
                )
                return (
                  <td key={e.id}>
                    <select value={c.turnos?.[e.id] ?? ''} disabled={!puedeEditar}
                      onChange={(ev) => void actualizarCulto(c.id, { turnos: { ...(c.turnos ?? {}), [e.id]: ev.target.value } })}>
                      <option value="">Sin asignar</option>
                      {e.miembros.map((id) => {
                        const p = persona(id)
                        return p ? <option key={id} value={id}>{p.nombres} {p.apellidos}</option> : null
                      })}
                    </select>
                    {wa && <a className="boton secundario mini" href={wa} target="_blank" rel="noreferrer">WhatsApp</a>}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {proximos.length === 0 && <p className="nota">No hay cultos próximos. Créelos en Cultos.</p>}
    </>
  )
}
