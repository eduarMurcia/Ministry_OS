import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useCultos, useGrupos, usePersonas } from '../lib/datos'
import { fechaLocal } from '../lib/plantillas'
import { tieneRol } from '../lib/roles'
import { useSesion } from '../lib/sesion'

/** Menú de documentos para imprimir. Cada documento se abre en su propia pantalla con el botón Imprimir. */
export default function Impresion() {
  const { usuario } = useSesion()
  const verPersonas = tieneRol(usuario, 'secretaria', 'bienvenida', 'tesoreria')
  const cultos = useCultos()
  const personas = usePersonas(verPersonas)
  const grupos = useGrupos()
  const hoy = fechaLocal()
  const proximos = cultos.filter((c) => c.fecha >= hoy).slice(0, 4)
  const [cultoId, setCultoId] = useState('')
  const [personaId, setPersonaId] = useState('')
  const [grupoId, setGrupoId] = useState('')
  const [año, setAño] = useState(String(Number(hoy.slice(0, 4)) - (hoy.slice(5, 7) === '12' ? 0 : 1)))
  const [carnes, setCarnes] = useState<string[]>([])
  const culto = cultoId || proximos[0]?.id || ''
  const miembros = personas.filter((p) => p.estado === 'miembro')
  const persona = personas.find((p) => p.id === personaId)

  return (
    <>
      <h1>Impresión de documentos</h1>
      <p className="nota">Cada documento se abre listo para imprimir. Los datos del membrete se cambian en Secretaría, Datos de la iglesia.</p>
      <div className="mosaico">
        <div className="tarjeta">
          <h2>Boletín del culto</h2>
          <p className="nota">Orden del culto y avisos vigentes ese día.</p>
          <select value={culto} onChange={(e) => setCultoId(e.target.value)}>
            {proximos.map((c) => <option key={c.id} value={c.id}>{c.tipo === 'domingo' ? 'Domingo' : 'Miércoles'} {c.fecha}</option>)}
          </select>
          {culto ? <Link className="boton" to={`/imprimir/boletin/${culto}`}>Abrir</Link> : <p className="nota">No hay cultos próximos.</p>}
        </div>

        {verPersonas && (
          <div className="tarjeta">
            <h2>Documentos de una persona</h2>
            <select value={personaId} onChange={(e) => setPersonaId(e.target.value)}>
              <option value="">Elija una persona</option>
              {personas.map((p) => <option key={p.id} value={p.id}>{p.nombres} {p.apellidos}</option>)}
            </select>
            {persona && (
              <div className="acciones">
                {persona.fechaBautismo ? <Link className="boton secundario" to={`/imprimir/bautismo/${persona.id}`}>Certificado de bautismo</Link>
                  : <span className="nota">No tiene fecha de bautismo en su ficha.</span>}
                {persona.estado === 'miembro' ? <Link className="boton secundario" to={`/imprimir/membresia/${persona.id}`}>Constancia de membresía</Link>
                  : <span className="nota">No está registrada como miembro.</span>}
                {tieneRol(usuario, 'tesoreria') && (
                  <>
                    <label className="corto-ancho">Año<input value={año} inputMode="numeric" onChange={(e) => setAño(e.target.value.replace(/\D/g, '').slice(0, 4))} /></label>
                    <Link className="boton secundario" to={`/imprimir/aportes/${persona.id}/${año}`}>Constancia de aportes {año}</Link>
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {verPersonas && (
          <div className="tarjeta">
            <h2>Carnés de miembro</h2>
            <p className="nota">Ocho por hoja. Elija a quiénes.</p>
            <div className="lista-marcar alta">
              {miembros.map((p) => (
                <label key={p.id}>
                  <input type="checkbox" checked={carnes.includes(p.id)} onChange={(e) => setCarnes(e.target.checked ? [...carnes, p.id] : carnes.filter((x) => x !== p.id))} />
                  {p.nombres} {p.apellidos}
                </label>
              ))}
            </div>
            {miembros.length === 0 && <p className="nota">No hay personas con estado miembro.</p>}
            <div className="fila">
              <button className="secundario" onClick={() => setCarnes(carnes.length === miembros.length ? [] : miembros.map((p) => p.id))}>{carnes.length === miembros.length ? 'Ninguno' : 'Todos'}</button>
              {carnes.length > 0 && <Link className="boton" to={`/imprimir/carnes/${carnes.join(',')}`}>Abrir {carnes.length}</Link>}
            </div>
          </div>
        )}

        <div className="tarjeta">
          <h2>Lista de un grupo</h2>
          <p className="nota">Con celulares y columnas para marcar asistencia.</p>
          <select value={grupoId} onChange={(e) => setGrupoId(e.target.value)}>
            <option value="">Elija un grupo</option>
            {grupos.map((g) => <option key={g.id} value={g.id}>{g.nombre}</option>)}
          </select>
          {grupoId && <Link className="boton" to={`/imprimir/grupo/${grupoId}`}>Abrir</Link>}
        </div>

        {tieneRol(usuario, 'tesoreria') && (
          <div className="tarjeta">
            <h2>Tesorería</h2>
            <p className="nota">El recibo de cada aporte se abre desde la lista de Tesorería. El informe mensual, desde Cierre de mes.</p>
            <Link className="boton secundario" to="/cierre">Ir a Cierre de mes</Link>
          </div>
        )}
        {tieneRol(usuario, 'secretaria') && (
          <div className="tarjeta">
            <h2>Cartas, constancias y actas</h2>
            <p className="nota">Se escriben e imprimen desde Secretaría.</p>
            <Link className="boton secundario" to="/secretaria">Ir a Secretaría</Link>
          </div>
        )}
      </div>
    </>
  )
}
