import { useEffect, useState } from 'react'
import { guardarConfigPC, leerConfigPC, type ConfigPC } from '../lib/plataforma'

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
    </>
  )
}
