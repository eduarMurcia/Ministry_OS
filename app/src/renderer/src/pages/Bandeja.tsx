import { useCallback, useEffect, useState, type FormEvent } from 'react'
import type { ArchivoBandeja } from '../../../main/bandeja'
import { revisarBandeja } from '../components/RevisorBandeja'
import { usePersonas } from '../lib/datos'

type Vista = 'imprimir' | 'revisar' | 'impreso'

const NOMBRE_VISTA: Record<Vista, string> = { imprimir: 'Para imprimir', revisar: 'Revisar', impreso: 'Impresos' }

export default function Bandeja() {
  const puente = window.pibb?.bandeja
  const personas = usePersonas()
  const [archivos, setArchivos] = useState<ArchivoBandeja[]>([])
  const [vista, setVista] = useState<Vista>('imprimir')
  const [config, setConfig] = useState<{ correo: string; etiqueta: string; direccion: string; carpeta: string; tieneClave: boolean } | null>(null)
  const [correo, setCorreo] = useState('')
  const [etiqueta, setEtiqueta] = useState('imprimir')
  const [clave, setClave] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [ocupado, setOcupado] = useState<string | null>(null)

  const recargar = useCallback(async () => {
    if (puente) setArchivos(await puente.listar())
  }, [puente])

  useEffect(() => {
    if (!puente) return
    void puente.config().then((c) => {
      setConfig(c)
      setCorreo(c.correo)
      setEtiqueta(c.etiqueta)
    })
    void recargar()
    const t = setInterval(() => void recargar(), 30_000)
    return () => clearInterval(t)
  }, [puente, recargar])

  if (!puente) return <p>La bandeja de impresión solo funciona en el PC de oficina.</p>

  async function guardarCorreo(e: FormEvent) {
    e.preventDefault()
    try {
      setConfig(await puente!.configurar({ correo, etiqueta, clave: clave || undefined }))
      setClave('')
      setMensaje('Correo guardado.')
    } catch (err) {
      setMensaje((err as Error).message)
    }
  }

  async function revisarAhora() {
    setOcupado('revisar')
    setMensaje(await revisarBandeja(personas.map((p) => p.correo)))
    await recargar()
    setOcupado(null)
  }

  async function accion(id: string, fn: () => Promise<void>) {
    setOcupado(id)
    try {
      await fn()
      setMensaje('')
    } catch (err) {
      setMensaje((err as Error).message)
    }
    await recargar()
    setOcupado(null)
  }

  const lista = archivos.filter((a) => a.estado === vista)
  const cuenta = (v: Vista) => archivos.filter((a) => a.estado === v).length

  return (
    <>
      <div className="fila">
        <h1>Bandeja de impresión</h1>
        <span className="espacio" />
        <button disabled={!config?.tieneClave || ocupado === 'revisar'} onClick={() => void revisarAhora()}>
          {ocupado === 'revisar' ? 'Revisando…' : 'Revisar el correo ahora'}
        </button>
      </div>
      {mensaje && <p className="nota">{mensaje}</p>}
      {config?.tieneClave && (
        <p className="tarjeta">Para imprimir algo, la gente envía el archivo a <strong>{config.direccion}</strong>{config.etiqueta ? '. Los demás correos de la cuenta no se tocan.' : '.'}</p>
      )}

      {config && !config.tieneClave && (
        <form className="formulario tarjeta" onSubmit={guardarCorreo}>
          <h2>Configurar el correo de impresión</h2>
          <p className="nota">
            Use una cuenta de Gmail solo para impresión, con la verificación en dos pasos activada y una contraseña de aplicación.
          </p>
          <label>Correo<input type="email" value={correo} onChange={(e) => setCorreo(e.target.value)} required /></label>
          <label>
            Tomar solo los correos enviados a la dirección con
            <input value={etiqueta} onChange={(e) => setEtiqueta(e.target.value)} placeholder="imprimir" />
            <small className="nota">Con «imprimir», la gente envía a {correo ? correo.replace('@', `+${etiqueta || 'imprimir'}@`) : 'correo+imprimir@gmail.com'} y los demás correos de la cuenta no se tocan. Déjelo vacío solo si la cuenta es exclusiva para imprimir.</small>
          </label>
          <label>Contraseña de aplicación<input type="password" value={clave} onChange={(e) => setClave(e.target.value)} required autoComplete="off" /></label>
          <div className="fila"><button type="submit">Guardar</button></div>
        </form>
      )}

      <div className="fila pestanas">
        {(Object.keys(NOMBRE_VISTA) as Vista[]).map((v) => (
          <button key={v} className={vista === v ? '' : 'secundario'} onClick={() => setVista(v)}>
            {NOMBRE_VISTA[v]} ({cuenta(v)})
          </button>
        ))}
      </div>
      {vista === 'revisar' && (
        <p className="nota">Aquí llegan los archivos de remitentes que no están registrados en Personas. Revíselos antes de aprobarlos.</p>
      )}

      <table className="tabla">
        <thead><tr><th>Archivo</th><th>De</th><th>Llegó</th><th>Copias</th><th /></tr></thead>
        <tbody>
          {lista.map((a) => (
            <tr key={a.id} className="sin-hover">
              <td><strong>{a.archivo}</strong><br /><span className="nota">{a.asunto}</span></td>
              <td>{a.remitente}</td>
              <td>{new Date(a.recibido).toLocaleString('es-CO', { dateStyle: 'short', timeStyle: 'short' })}</td>
              <td>
                {vista === 'impreso' ? a.copias : (
                  <input className="corto" type="number" min={1} max={50} value={a.copias}
                    onChange={(e) => void accion(a.id, () => puente.copias(a.id, Number(e.target.value)))} />
                )}
              </td>
              <td className="acciones">
                <button className="secundario" onClick={() => void accion(a.id, () => puente.abrir(a.id))}>Ver</button>
                {vista === 'imprimir' && (
                  <button disabled={ocupado === a.id} onClick={() => void accion(a.id, () => puente.imprimir(a.id))}>
                    {ocupado === a.id ? 'Imprimiendo…' : 'Imprimir'}
                  </button>
                )}
                {vista === 'revisar' && (
                  <>
                    <button onClick={() => void accion(a.id, () => puente.aprobar(a.id))}>Aprobar</button>
                    <button className="secundario" onClick={() => void accion(a.id, () => puente.descartar(a.id))}>Descartar</button>
                  </>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {lista.length === 0 && <p className="nota">No hay archivos en {NOMBRE_VISTA[vista].toLowerCase()}.</p>}
      {config && <p className="nota">Carpeta en este PC: {config.carpeta}</p>}
      {config?.tieneClave && (
        <details>
          <summary>Cambiar el correo de impresión</summary>
          <form className="formulario" onSubmit={guardarCorreo}>
            <label>Correo<input type="email" value={correo} onChange={(e) => setCorreo(e.target.value)} required /></label>
            <label>
              Tomar solo los correos enviados a la dirección con
              <input value={etiqueta} onChange={(e) => setEtiqueta(e.target.value)} placeholder="imprimir" />
              <small className="nota">Con «imprimir», la gente envía a {correo ? correo.replace('@', `+${etiqueta || 'imprimir'}@`) : 'correo+imprimir@gmail.com'} y los demás correos de la cuenta no se tocan. Déjelo vacío solo si la cuenta es exclusiva para imprimir.</small>
            </label>
            <label>Nueva contraseña de aplicación<input type="password" value={clave} onChange={(e) => setClave(e.target.value)} autoComplete="off" /></label>
            <div className="fila"><button type="submit">Guardar</button></div>
          </form>
        </details>
      )}
    </>
  )
}
