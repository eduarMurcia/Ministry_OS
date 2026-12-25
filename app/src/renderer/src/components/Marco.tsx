import type { ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { destinoVolver } from '../lib/modulos'
import { useSesion } from '../lib/sesion'
import { esEscritorio } from '../lib/plataforma'
import type { Modo } from '../lib/tipos'
import AvisoSenales from './AvisoSenales'
import RevisorBandeja from './RevisorBandeja'
import AvisoActualizacion from './AvisoActualizacion'
import ControlSalon from './ControlSalon'
import { ProveedorReproductor } from '../lib/reproductor'
import bibliaClara from '../assets/marca/biblia-clara.png'

const NOMBRE_MODO: Record<Modo, string> = { oficina: 'Oficina', salon: 'Salón', celular: 'Celular' }

export default function Marco({ modo, children }: { modo: Modo; children: ReactNode }) {
  const { usuario, salir } = useSesion()
  const { pathname } = useLocation()
  const navegar = useNavigate()
  // Enlace para volver: desde un grupo, al Inicio; desde una opción, a su grupo; si no, atrás.
  const volver =
    pathname === '/'
      ? null
      : pathname.startsWith('/grupo/')
        ? { a: '/', texto: 'Inicio' }
        : destinoVolver(pathname, modo, usuario?.roles ?? [])
  return (
    <ProveedorReproductor>
    <div className="marco">
      <header className="barra">
        <Link to="/" className="marca"><img src={bibliaClara} alt="" />PIBB Central</Link>
        <span className="etiqueta">{NOMBRE_MODO[modo]}</span>
        <span className="espacio" />
        <span>{usuario?.nombre}</span>
        {esEscritorio() && <Link to="/configuracion">Configuración</Link>}
        <button className="secundario" onClick={() => void salir()}>Salir</button>
      </header>
      <AvisoActualizacion />
      <main className="contenido">
        {pathname !== '/' &&
          (volver ? (
            <Link to={volver.a} className="volver">
              <ArrowLeft size={16} aria-hidden="true" /> {volver.texto}
            </Link>
          ) : (
            <button type="button" className="volver" onClick={() => navegar(-1)}>
              <ArrowLeft size={16} aria-hidden="true" /> Volver
            </button>
          ))}
        {children}
      </main>
      {modo === 'salon' && <AvisoSenales />}
      {modo === 'oficina' && usuario?.activo && <RevisorBandeja />}
      {modo === 'salon' && esEscritorio() && <ControlSalon />}
    </div>
    </ProveedorReproductor>
  )
}
