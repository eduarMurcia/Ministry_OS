import { lazy, Suspense, useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { firebaseConfigurado } from './lib/firebase'
import { esEscritorio, leerConfigPC, type ConfigPC } from './lib/plataforma'
import { useSesion } from './lib/sesion'
import type { Modo } from './lib/tipos'
import Ingresar from './pages/Ingresar'
import ElegirModo from './pages/ElegirModo'
import Inicio from './pages/Inicio'
import Marco from './components/Marco'

// Cada pantalla se baja cuando se abre, para que la app (y los formularios del QR en el celular) carguen rápido.
const FormularioBienvenida = lazy(() => import('./pages/Formularios').then((m) => ({ default: m.FormularioBienvenida })))
const FormularioOracion = lazy(() => import('./pages/Formularios').then((m) => ({ default: m.FormularioOracion })))
const Personas = lazy(() => import('./pages/Personas'))
const Familias = lazy(() => import('./pages/Familias'))
const Usuarios = lazy(() => import('./pages/Usuarios'))
const Configuracion = lazy(() => import('./pages/Configuracion'))
const Cultos = lazy(() => import('./pages/Cultos'))
const IrAChecklist = lazy(() => import('./pages/Cultos').then((m) => ({ default: m.IrAChecklist })))
const Culto = lazy(() => import('./pages/Culto'))
const Himnario = lazy(() => import('./pages/Himnario'))
const Sermones = lazy(() => import('./pages/Sermones'))
const Avisos = lazy(() => import('./pages/Avisos'))
const Archivos = lazy(() => import('./pages/Archivos'))
const ModoCulto = lazy(() => import('./pages/ModoCulto'))
const Bandeja = lazy(() => import('./pages/Bandeja'))
const Senales = lazy(() => import('./pages/Senales'))
const SenalesAtras = lazy(() => import('./pages/Senales').then((m) => ({ default: m.SenalesAtras })))
const Bienvenida = lazy(() => import('./pages/Bienvenida'))
const Seguimientos = lazy(() => import('./pages/Seguimientos'))
const Peticiones = lazy(() => import('./pages/Peticiones'))
const Grupos = lazy(() => import('./pages/Grupos'))
const Asistencia = lazy(() => import('./pages/Asistencia'))
const Turnos = lazy(() => import('./pages/Turnos'))
const Tesoreria = lazy(() => import('./pages/Tesoreria'))
const CierreMes = lazy(() => import('./pages/CierreMes'))
const Informes = lazy(() => import('./pages/Informes'))
const Impresion = lazy(() => import('./pages/Impresion'))
const Imprimir = lazy(() => import('./pages/Imprimir'))
const Secretaria = lazy(() => import('./pages/Secretaria'))
const Proyeccion = lazy(() => import('./pages/Proyeccion'))
const Videos = lazy(() => import('./pages/Videos'))
const MiMinisterio = lazy(() => import('./pages/MiMinisterio'))
const Pantalla = lazy(() => import('./pages/Pantalla'))
const Pistas = lazy(() => import('./pages/Pistas'))
const ControlRemoto = lazy(() => import('./pages/ControlRemoto'))
const Eventos = lazy(() => import('./pages/Eventos'))
const FormularioEvento = lazy(() => import('./pages/FormularioEvento'))
const Inventario = lazy(() => import('./pages/Inventario'))
const Respaldo = lazy(() => import('./pages/Respaldo'))
const Cumpleanos = lazy(() => import('./pages/Cumpleanos'))
const PlanAnual = lazy(() => import('./pages/PlanAnual'))
const Grupo = lazy(() => import('./pages/Grupo'))
const Plantillas = lazy(() => import('./pages/Plantillas'))

export default function App() {
  const ubicacion = useLocation()
  const { cargando, cuenta, usuario, error, reintentar, salir } = useSesion()
  const [config, setConfig] = useState<ConfigPC | null | undefined>(undefined)

  useEffect(() => {
    void leerConfigPC().then(setConfig)
  }, [])

  // La pantalla del proyector no necesita sesión: muestra lo que manda el PC del salón.
  if (ubicacion.pathname === '/pantalla') return <Suspense fallback={null}><Pantalla /></Suspense>
  if (!firebaseConfigurado) {
    return (
      <div className="centro">
        <h1>Falta configurar Firebase</h1>
        <p>Copie <code>.env.example</code> como <code>.env</code> y llene los datos del proyecto. El README explica los pasos.</p>
      </div>
    )
  }
  // Los formularios del QR se abren sin cuenta.
  if (ubicacion.pathname.startsWith('/formulario/')) {
    return (
      <Suspense fallback={<div className="centro">Cargando…</div>}>
      <Routes>
        <Route path="/formulario/bienvenida" element={<FormularioBienvenida />} />
        <Route path="/formulario/oracion" element={<FormularioOracion />} />
        <Route path="/formulario/evento/:id" element={<FormularioEvento />} />
        <Route path="*" element={<div className="centro">Formulario no encontrado</div>} />
      </Routes>
      </Suspense>
    )
  }
  if (cuenta && error) {
    return (
      <div className="centro">
        <h1>No se pudo leer su cuenta en la base de datos</h1>
        <p>
          {error.codigo === 'permission-denied'
            ? 'Firestore rechazó la operación. Revise en la consola de Firebase que las reglas estén publicadas.'
            : error.codigo === 'unavailable'
              ? 'No hay conexión con Firebase. Revise el internet de este PC.'
              : 'Ocurrió un error al leer o crear su ficha.'}
        </p>
        <p className="nota">Detalle: {error.codigo} · {error.mensaje}</p>
        <button onClick={reintentar}>Reintentar</button>
        <button className="secundario" onClick={() => void salir()}>Salir</button>
      </div>
    )
  }
  if (cargando || config === undefined) return <div className="centro">Cargando…</div>
  if (!cuenta) return <Ingresar />
  if (!usuario || !usuario.activo) {
    return (
      <div className="centro">
        <h1>Su cuenta todavía no tiene acceso</h1>
        <p>Pídale al pastor que le asigne un rol en Usuarios y roles.</p>
        <button onClick={() => void salir()}>Salir</button>
      </div>
    )
  }
  if (esEscritorio() && config && config.modo === null) {
    return <ElegirModo alElegir={setConfig} />
  }

  const modo: Modo = esEscritorio() && config?.modo ? config.modo : 'celular'

  return (
    <Marco modo={modo}>
      <Suspense fallback={<p className="nota">Cargando…</p>}>
      <Routes>
        <Route path="/" element={<Inicio modo={modo} />} />
        <Route path="/grupo/:id" element={<Grupo modo={modo} />} />
        <Route path="/personas" element={<Personas />} />
        <Route path="/familias" element={<Familias />} />
        <Route path="/usuarios" element={<Usuarios />} />
        <Route path="/configuracion" element={<Configuracion alCambiar={setConfig} />} />
        <Route path="/cultos" element={<Cultos />} />
        <Route path="/cultos/:id" element={<Culto />} />
        <Route path="/checklist" element={<IrAChecklist />} />
        <Route path="/senales-atras" element={<SenalesAtras />} />
        <Route path="/himnario" element={<Himnario />} />
        <Route path="/sermones" element={<Sermones />} />
        <Route path="/avisos" element={<Avisos />} />
        <Route path="/archivos" element={<Archivos />} />
        <Route path="/modo-culto" element={<ModoCulto />} />
        <Route path="/bandeja" element={<Bandeja />} />
        <Route path="/senales" element={<Senales />} />
        <Route path="/bienvenida" element={<Bienvenida />} />
        <Route path="/seguimientos" element={<Seguimientos />} />
        <Route path="/peticiones" element={<Peticiones />} />
        <Route path="/grupos" element={<Grupos />} />
        <Route path="/asistencia" element={<Asistencia />} />
        <Route path="/turnos" element={<Turnos />} />
        <Route path="/tesoreria" element={<Tesoreria />} />
        <Route path="/cierre" element={<CierreMes />} />
        <Route path="/informes" element={<Informes />} />
        <Route path="/impresion" element={<Impresion />} />
        <Route path="/imprimir/:tipo/:id/:extra?" element={<Imprimir />} />
        <Route path="/secretaria" element={<Secretaria />} />
        <Route path="/proyeccion" element={<Proyeccion />} />
        <Route path="/videos" element={<Videos />} />
        <Route path="/mi-ministerio" element={<MiMinisterio />} />
        <Route path="/pistas" element={<Pistas />} />
        <Route path="/control-remoto" element={<ControlRemoto />} />
        <Route path="/eventos" element={<Eventos />} />
        <Route path="/inventario" element={<Inventario />} />
        <Route path="/respaldo" element={<Respaldo />} />
        <Route path="/cumpleanos" element={<Cumpleanos />} />
        <Route path="/plan" element={<PlanAnual />} />
        <Route path="/plantillas" element={<Plantillas />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
    </Marco>
  )
}
