import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useSesion } from '../lib/sesion'
import { esEscritorio } from '../lib/plataforma'
import type { Modo } from '../lib/tipos'
import AvisoSenales from './AvisoSenales'
import RevisorBandeja from './RevisorBandeja'
import AvisoActualizacion from './AvisoActualizacion'
import ControlSalon from './ControlSalon'
import { ProveedorReproductor } from '../lib/reproductor'

const NOMBRE_MODO: Record<Modo, string> = { oficina: 'Oficina', salon: 'Salón', celular: 'Celular' }

export default function Marco({ modo, children }: { modo: Modo; children: ReactNode }) {
  const { usuario, salir } = useSesion()
  return (
    <ProveedorReproductor>
    <div className="marco">
      <header className="barra">
        <Link to="/" className="marca">PIBB Central</Link>
        <span className="etiqueta">{NOMBRE_MODO[modo]}</span>
        <span className="espacio" />
        <span>{usuario?.nombre}</span>
        {esEscritorio() && <Link to="/configuracion">Configuración</Link>}
        <button className="secundario" onClick={() => void salir()}>Salir</button>
      </header>
      <AvisoActualizacion />
      <main className="contenido">{children}</main>
      {modo === 'salon' && <AvisoSenales />}
      {modo === 'oficina' && usuario?.activo && <RevisorBandeja />}
      {modo === 'salon' && esEscritorio() && <ControlSalon />}
    </div>
    </ProveedorReproductor>
  )
}
