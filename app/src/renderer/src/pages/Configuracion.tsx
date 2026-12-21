import { useEffect, useState } from 'react'
import { guardarConfigPC, leerConfigPC, type ConfigPC } from '../lib/plataforma'
import type { EstadoActualizacion } from '../../../main/actualizaciones'
import { textoActualizacion } from '../components/AvisoActualizacion'

export default function Configuracion({ alCambiar }: { alCambiar: (c: ConfigPC | null) => void }) {
  const [config, setConfig] = useState<ConfigPC | null>(null)

  useEffect(() => {
    void leerConfigPC().then(setConfig)
  }, [])

  async function cambiar(cambios: Partial<ConfigPC>) {
    const nueva = await guardarConfigPC(cambios)
    setConfig(nueva)
    alCambiar(nueva)
  }

  if (!config) return <p>Esta configuración solo existe en los PC.</p>

  return (
    <>
      <h1>Configuración de este PC</h1>
      <div className="formulario">
        <label>
          Este computador es
          <select value={config.modo ?? ''} onChange={(e) => void cambiar({ modo: e.target.value as 'oficina' | 'salon' })}>
            <option value="oficina">PC de oficina</option>
            <option value="salon">PC del salón</option>
          </select>
        </label>
        <label className="casilla">
          <input type="checkbox" checked={config.pantallaCompleta} onChange={(e) => void cambiar({ pantallaCompleta: e.target.checked })} />
          Pantalla completa
        </label>
        <label className="casilla">
          <input type="checkbox" checked={config.iniciarConWindows} onChange={(e) => void cambiar({ iniciarConWindows: e.target.checked })} />
          Abrir la app al iniciar Windows
        </label>
      </div>
      {config.modo === 'salon' && <ConfigProyeccion config={config} cambiar={cambiar} />}
      <Actualizaciones />
    </>
  )
}

function ConfigProyeccion({ config, cambiar }: { config: ConfigPC; cambiar: (c: Partial<ConfigPC>) => Promise<void> }) {
  const [puerto, setPuerto] = useState(String(config.freeshowPuerto))
  const [clave, setClave] = useState(config.freeshowClave)
  const [prueba, setPrueba] = useState('')
  return (
    <div className="formulario">
      <h2>Proyección</h2>
      <label>
        Proyectar con
        <select value={config.motorProyeccion} onChange={(e) => void cambiar({ motorProyeccion: e.target.value as ConfigPC['motorProyeccion'] })}>
          <option value="propia">La pantalla de PIBB Central (segundo monitor)</option>
          <option value="freeshow">FreeShow</option>
        </select>
      </label>
      {config.motorProyeccion === 'freeshow' && (
        <>
          <p className="nota">En FreeShow: Configuración &gt; Conexiones &gt; active "WebSocket/REST API". Si le pone una clave allí, escríbala aquí.</p>
          <div className="fila">
            <label>Puerto REST de FreeShow<input inputMode="numeric" value={puerto} onChange={(e) => setPuerto(e.target.value.replace(/\D/g, ''))} /></label>
            <label>Clave de la API (opcional)<input value={clave} onChange={(e) => setClave(e.target.value)} /></label>
          </div>
          <div className="fila">
            <button onClick={() => void cambiar({ freeshowPuerto: Number(puerto) || 5506, freeshowClave: clave.trim() })}>Guardar</button>
            <button className="secundario" onClick={() => void window.pibb?.freeshow.probar().then((r) => setPrueba(r.ok ? 'FreeShow responde.' : r.error ?? 'No responde.'))}>Probar conexión</button>
            {prueba && <span className="nota">{prueba}</span>}
          </div>
        </>
      )}
    </div>
  )
}

function Actualizaciones() {
  const [version, setVersion] = useState('')
  const [e, setE] = useState<EstadoActualizacion | null>(null)
  useEffect(() => {
    const puente = window.pibb
    if (!puente) return
    void puente.version().then(setVersion)
    void puente.actualizacion.estado().then(setE)
    return puente.actualizacion.alCambiar(setE)
  }, [])
  return (
    <div className="formulario">
      <h2>Versión</h2>
      <p>PIBB Central {version}. {textoActualizacion(e)}</p>
      <div className="fila">
        <button className="secundario" disabled={e?.fase === 'no-disponible' || e?.fase === 'buscando' || e?.fase === 'descargando'} onClick={() => void window.pibb?.actualizacion.buscar()}>Buscar actualización</button>
        {e?.fase === 'lista' && <button onClick={() => void window.pibb?.actualizacion.instalar()}>Reiniciar y actualizar</button>}
      </div>
    </div>
  )
}
