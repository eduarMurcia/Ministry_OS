import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { borrar, guardar, guardarConfig, guardarDocumento, useActas, useDatosIglesia, useDocumentos } from '../lib/datos'
import { fechaLocal } from '../lib/plantillas'
import { tieneRol } from '../lib/roles'
import { useSesion } from '../lib/sesion'
import type { Acta, DatosIglesia, DocumentoSecretaria } from '../lib/tipos'

const NOMBRE_TIPO_ACTA: Record<Acta['tipo'], string> = { asamblea: 'Asamblea', junta: 'Junta', otra: 'Otra reunión' }
export const numeroDocumento = (d: Pick<DocumentoSecretaria, 'tipo' | 'consecutivo' | 'fecha'>) =>
  `${d.tipo === 'carta' ? 'C' : 'K'}-${d.fecha.slice(0, 4)}-${String(d.consecutivo).padStart(3, '0')}`

export default function Secretaria() {
  const [vista, setVista] = useState<'actas' | 'documentos' | 'iglesia'>('actas')
  const { usuario } = useSesion()
  return (
    <>
      <h1>Secretaría</h1>
      <div className="fila pestanas">
        <button className={vista === 'actas' ? '' : 'secundario'} onClick={() => setVista('actas')}>Actas</button>
        <button className={vista === 'documentos' ? '' : 'secundario'} onClick={() => setVista('documentos')}>Cartas y constancias</button>
        {tieneRol(usuario, 'pastor') && <button className={vista === 'iglesia' ? '' : 'secundario'} onClick={() => setVista('iglesia')}>Datos de la iglesia</button>}
      </div>
      {vista === 'actas' && <Actas />}
      {vista === 'documentos' && <Documentos />}
      {vista === 'iglesia' && <DatosDeLaIglesia />}
    </>
  )
}

function Actas() {
  const actas = useActas()
  const { usuario } = useSesion()
  const [editando, setEditando] = useState<(Omit<Acta, 'id'> & { id?: string }) | null>(null)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!editando) return
    await guardar('actas', editando)
    setEditando(null)
  }

  if (editando) {
    return (
      <form className="formulario" onSubmit={enviar}>
        <div className="fila">
          <label>Fecha<input type="date" value={editando.fecha} onChange={(e) => setEditando({ ...editando, fecha: e.target.value })} required /></label>
          <label>Tipo
            <select value={editando.tipo} onChange={(e) => setEditando({ ...editando, tipo: e.target.value as Acta['tipo'] })}>
              {Object.entries(NOMBRE_TIPO_ACTA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
        </div>
        <label>Título<input value={editando.titulo} placeholder="Asamblea ordinaria de miembros" onChange={(e) => setEditando({ ...editando, titulo: e.target.value })} required /></label>
        <label>Asistentes<textarea rows={3} value={editando.asistentes} onChange={(e) => setEditando({ ...editando, asistentes: e.target.value })} /></label>
        <label>Temas tratados<textarea rows={8} value={editando.temas} onChange={(e) => setEditando({ ...editando, temas: e.target.value })} /></label>
        <label>Decisiones<textarea rows={6} value={editando.decisiones} onChange={(e) => setEditando({ ...editando, decisiones: e.target.value })} /></label>
        <label>Redactó<input value={editando.redacto} onChange={(e) => setEditando({ ...editando, redacto: e.target.value })} /></label>
        <div className="fila">
          <button type="submit">Guardar</button>
          <button type="button" className="secundario" onClick={() => setEditando(null)}>Cancelar</button>
          <span className="espacio" />
          {editando.id && <Link className="boton secundario" to={`/imprimir/acta/${editando.id}`}>Imprimir</Link>}
          {editando.id && tieneRol(usuario, 'pastor') && (
            <button type="button" className="secundario peligro" onClick={() => { if (confirm('¿Borrar esta acta?')) { void borrar('actas', editando.id!); setEditando(null) } }}>Borrar</button>
          )}
        </div>
      </form>
    )
  }

  return (
    <>
      <div className="fila">
        <span className="espacio" />
        <button onClick={() => setEditando({ fecha: fechaLocal(), tipo: 'junta', titulo: '', asistentes: '', temas: '', decisiones: '', redacto: usuario?.nombre ?? '' })}>Nueva acta</button>
      </div>
      <table className="tabla">
        <thead><tr><th>Fecha</th><th>Tipo</th><th>Título</th></tr></thead>
        <tbody>
          {[...actas].reverse().map((a) => (
            <tr key={a.id} onClick={() => setEditando(a)}><td>{a.fecha}</td><td>{NOMBRE_TIPO_ACTA[a.tipo]}</td><td>{a.titulo}</td></tr>
          ))}
        </tbody>
      </table>
      {actas.length === 0 && <p className="nota">Todavía no hay actas.</p>}
    </>
  )
}

const PLANTILLAS: Record<DocumentoSecretaria['tipo'], { asunto: string; cuerpo: string }> = {
  carta: { asunto: '', cuerpo: 'Reciba un cordial saludo en el nombre de nuestro Señor Jesucristo.\n\n\n\nAgradecemos de antemano su atención.' },
  constancia: {
    asunto: 'Constancia',
    cuerpo: 'La Primera Iglesia Bíblica Bautista de Montenegro hace constar que [nombre completo], identificado(a) con cédula de ciudadanía número [número], [motivo de la constancia].\n\nSe expide a solicitud del interesado(a).'
  }
}

function Documentos() {
  const documentos = useDocumentos()
  const iglesia = useDatosIglesia()
  const navegar = useNavigate()
  const [nuevo, setNuevo] = useState<Omit<DocumentoSecretaria, 'id' | 'consecutivo' | 'creadoEn'> | null>(null)
  const [ocupado, setOcupado] = useState(false)

  const empezar = (tipo: DocumentoSecretaria['tipo']) =>
    setNuevo({ tipo, fecha: fechaLocal(), destinatario: '', firma: iglesia.pastor, ...PLANTILLAS[tipo] })

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!nuevo) return
    setOcupado(true)
    try {
      const d = await guardarDocumento(nuevo)
      navegar(`/imprimir/documento/${d.id}`)
    } catch (err) {
      alert(`No se pudo guardar: ${(err as Error).message}`)
      setOcupado(false)
    }
  }

  if (nuevo) {
    return (
      <form className="formulario" onSubmit={enviar}>
        <h2>Nueva {nuevo.tipo === 'carta' ? 'carta' : 'constancia'}</h2>
        <p className="nota">El número consecutivo se asigna al guardar. Después de guardar ya no se puede cambiar el texto, para que el número quede ligado a lo que se entregó.</p>
        <div className="fila">
          <label>Fecha<input type="date" value={nuevo.fecha} onChange={(e) => setNuevo({ ...nuevo, fecha: e.target.value })} required /></label>
          <label>Firma<input value={nuevo.firma} onChange={(e) => setNuevo({ ...nuevo, firma: e.target.value })} /></label>
        </div>
        <label>{nuevo.tipo === 'carta' ? 'Destinatario (nombre, cargo, entidad, ciudad)' : 'A quien interese (opcional)'}<textarea rows={3} value={nuevo.destinatario} onChange={(e) => setNuevo({ ...nuevo, destinatario: e.target.value })} /></label>
        <label>Asunto<input value={nuevo.asunto} onChange={(e) => setNuevo({ ...nuevo, asunto: e.target.value })} /></label>
        <label>Texto<textarea rows={12} value={nuevo.cuerpo} onChange={(e) => setNuevo({ ...nuevo, cuerpo: e.target.value })} required /></label>
        <div className="fila">
          <button type="submit" disabled={ocupado}>Guardar y ver para imprimir</button>
          <button type="button" className="secundario" onClick={() => setNuevo(null)}>Cancelar</button>
        </div>
      </form>
    )
  }

  return (
    <>
      <div className="fila">
        <span className="espacio" />
        <button onClick={() => empezar('carta')}>Nueva carta</button>
        <button className="secundario" onClick={() => empezar('constancia')}>Nueva constancia</button>
      </div>
      <table className="tabla">
        <thead><tr><th>Número</th><th>Fecha</th><th>Asunto</th><th>Destinatario</th></tr></thead>
        <tbody>
          {[...documentos].reverse().map((d) => (
            <tr key={d.id} onClick={() => navegar(`/imprimir/documento/${d.id}`)}>
              <td>{numeroDocumento(d)}</td><td>{d.fecha}</td><td>{d.asunto}</td><td>{d.destinatario.split('\n')[0]}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {documentos.length === 0 && <p className="nota">Todavía no hay cartas ni constancias.</p>}
    </>
  )
}

function DatosDeLaIglesia() {
  const actual = useDatosIglesia()
  const [datos, setDatos] = useState<DatosIglesia | null>(null)
  const [guardado, setGuardado] = useState(false)
  const d = datos ?? actual
  const campo = (k: keyof DatosIglesia, etiqueta: string) => (
    <label>{etiqueta}<input value={d[k]} onChange={(e) => { setDatos({ ...d, [k]: e.target.value }); setGuardado(false) }} /></label>
  )
  return (
    <div className="formulario">
      <p className="nota">Estos datos salen en el membrete de cartas, constancias, certificados y recibos.</p>
      {campo('nombre', 'Nombre de la iglesia')}
      <div className="fila">{campo('nit', 'NIT')}{campo('telefono', 'Teléfono')}</div>
      <div className="fila">{campo('direccion', 'Dirección')}{campo('ciudad', 'Ciudad')}</div>
      <div className="fila">{campo('correo', 'Correo')}{campo('pastor', 'Pastor')}</div>
      <div className="fila">
        <button onClick={() => void guardarConfig('config/iglesia', d).then(() => setGuardado(true))}>Guardar</button>
        {guardado && <span className="nota">Guardado</span>}
      </div>
    </div>
  )
}
