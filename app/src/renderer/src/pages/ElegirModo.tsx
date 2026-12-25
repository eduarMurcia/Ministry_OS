import { guardarConfigPC, type ConfigPC } from '../lib/plataforma'
import logoVino from '../assets/marca/logo-vino.png'

export default function ElegirModo({ alElegir }: { alElegir: (c: ConfigPC | null) => void }) {
  async function elegir(modo: 'oficina' | 'salon') {
    alElegir(await guardarConfigPC({ modo }))
  }
  return (
    <div className="centro">
      <img className="logo-ingreso" src={logoVino} alt="" />
      <h1>¿Qué computador es este?</h1>
      <p>Se elige una sola vez; se puede cambiar en Configuración.</p>
      <div className="mosaico">
        <button className="baldosa" onClick={() => void elegir('oficina')}>
          <strong>PC de oficina</strong>
          <span>Personas, impresión, tesorería y secretaría</span>
        </button>
        <button className="baldosa" onClick={() => void elegir('salon')}>
          <strong>PC del salón</strong>
          <span>Culto, proyección y sonido</span>
        </button>
      </div>
    </div>
  )
}
