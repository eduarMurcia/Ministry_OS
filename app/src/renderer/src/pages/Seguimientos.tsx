import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { actualizarDoc, crearSeguimientos, enlaceWhatsApp, planSeguimiento, usePersonas, useSeguimientos, useUsuarios } from '../lib/datos'
import { fechaLocal } from '../lib/plantillas'
import { useSesion } from '../lib/sesion'
import { TIPOS_CONTACTO, type Seguimiento, type TipoContacto } from '../lib/tipos'

const NOMBRE_TIPO: Record<TipoContacto, string> = { llamada: 'Llamada', whatsapp: 'WhatsApp', visita: 'Visita' }

export default function Seguimientos() {
  const { usuario } = useSesion()
  const roles = usuario?.roles ?? []
  const verTodos = roles.includes('pastor') || roles.includes('bienvenida')
  const seguimientos = useSeguimientos(usuario?.uid, verTodos)
  const personas = usePersonas()
  const usuarios = useUsuarios().filter((u) => u.activo)
  const [soloMios, setSoloMios] = useState(!roles.includes('pastor'))
  const [verHechos, setVerHechos] = useState(false)
  const [nuevo, setNuevo] = useState<{ personaId: string; tipo: TipoContacto; plan: boolean; responsableUid: string } | null>(null)
  const hoy = fechaLocal()

  const visibles = seguimientos
    .filter((s) => !soloMios || s.responsableUid === usuario?.uid)
    .filter((s) => (verHechos ? s.estado === 'hecho' : s.estado === 'pendiente'))
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
  const vencidos = visibles.filter((s) => s.estado === 'pendiente' && s.fecha <= hoy)
  const proximos = visibles.filter((s) => s.estado === 'pendiente' && s.fecha > hoy)

  function marcarHecho(s: Seguimiento) {
    const notas = prompt('¿Cómo le fue? (opcional)', s.notas) ?? s.notas
    void actualizarDoc('seguimientos', s.id, { estado: 'hecho', notas })
  }

  function crear(e: FormEvent) {
    e.preventDefault()
    if (!nuevo) return
    const p = personas.find((x) => x.id === nuevo.personaId)
    const r = usuarios.find((u) => u.uid === nuevo.responsableUid)
    if (!p || !r) return
    const persona = { id: p.id, nombre: `${p.nombres} ${p.apellidos}`.trim(), celular: p.celular }
    const plan = planSeguimiento(persona, { uid: r.uid, nombre: r.nombre }, nuevo.tipo)
    void crearSeguimientos(nuevo.plan ? plan : [{ ...plan[0], fecha: hoy, motivo: 'Contacto' }])
    setNuevo(null)
  }

  const tarjeta = (seg: Seguimiento) => {
    // Los seguimientos que crea la lista de asistencia van sin celular: se toma de la ficha de la persona.
    const s = { ...seg, celular: seg.celular || personas.find((p) => p.id === seg.personaId)?.celular || '' }
    const wa = enlaceWhatsApp(s.celular, `Hola ${s.personaNombre.split(' ')[0]}, le saluda ${usuario?.nombre.split(' ')[0]} de la Primera Iglesia Bíblica Bautista de Montenegro.`)
    return (
      <div key={s.id} className={`tarjeta solicitud ${s.estado === 'pendiente' && s.fecha < hoy ? 'atrasado' : ''}`}>
        <div className="fila">
          <strong>{s.personaNombre}</strong>
          <span className="nota">{NOMBRE_TIPO[s.tipo]} · {s.fecha} · {s.motivo}</span>
          <span className="espacio" />
          {!soloMios && <span className="nota">{s.responsableNombre}</span>}
        </div>
        {s.notas && <p className="nota">{s.notas}</p>}
        {s.estado === 'pendiente' && (
          <div className="fila">
            {wa && <a className="boton secundario" href={wa} target="_blank" rel="noreferrer">Abrir WhatsApp</a>}
            {s.celular && <a className="boton secundario" href={`tel:${s.celular.replace(/\s/g, '')}`}>Llamar</a>}
            <button onClick={() => marcarHecho(s)}>Hecho</button>
          </div>
        )}
      </div>
    )
  }

  return (
    <>
      <div className="fila">
        <h1>Seguimientos</h1>
        <span className="espacio" />
        {(roles.includes('pastor') || roles.includes('oracion')) && <Link to="/peticiones">Peticiones de oración</Link>}
        <button onClick={() => setNuevo({ personaId: '', tipo: 'whatsapp', plan: true, responsableUid: usuario?.uid ?? '' })}>Nuevo seguimiento</button>
      </div>

      {nuevo && (
        <form className="formulario tarjeta" onSubmit={crear}>
          <label>Persona
            <select value={nuevo.personaId} onChange={(e) => setNuevo({ ...nuevo, personaId: e.target.value })} required>
              <option value="">Elegir</option>
              {personas.map((p) => <option key={p.id} value={p.id}>{p.nombres} {p.apellidos}</option>)}
            </select>
          </label>
          <div className="fila">
            <label>Tipo
              <select value={nuevo.tipo} onChange={(e) => setNuevo({ ...nuevo, tipo: e.target.value as TipoContacto })}>
                {TIPOS_CONTACTO.map((t) => <option key={t} value={t}>{NOMBRE_TIPO[t]}</option>)}
              </select>
            </label>
            <label>Responsable
              <select value={nuevo.responsableUid} onChange={(e) => setNuevo({ ...nuevo, responsableUid: e.target.value })}>
                {usuarios.map((u) => <option key={u.uid} value={u.uid}>{u.nombre}</option>)}
              </select>
            </label>
          </div>
          <label className="casilla">
            <input type="checkbox" checked={nuevo.plan} onChange={(e) => setNuevo({ ...nuevo, plan: e.target.checked })} />
            Plan completo: contacto en 48 horas y luego uno semanal por cuatro semanas
          </label>
          <div className="fila">
            <button type="submit">Crear</button>
            <button type="button" className="secundario" onClick={() => setNuevo(null)}>Cancelar</button>
          </div>
        </form>
      )}

      <div className="fila">
        {verTodos && (
          <label className="casilla"><input type="checkbox" checked={soloMios} onChange={(e) => setSoloMios(e.target.checked)} />Solo los míos</label>
        )}
        <label className="casilla"><input type="checkbox" checked={verHechos} onChange={(e) => setVerHechos(e.target.checked)} />Ver los hechos</label>
      </div>

      {verHechos ? (
        visibles.length ? visibles.map(tarjeta) : <p className="nota">No hay seguimientos hechos.</p>
      ) : (
        <>
          <h2>Para hoy o atrasados ({vencidos.length})</h2>
          {vencidos.length ? vencidos.map(tarjeta) : <p className="nota">Nada pendiente para hoy.</p>}
          <h2>Próximos ({proximos.length})</h2>
          {proximos.map(tarjeta)}
        </>
      )}
    </>
  )
}
