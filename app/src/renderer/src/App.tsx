import { useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { firebaseConfigurado } from './lib/firebase'
import { esEscritorio, leerConfigPC, type ConfigPC } from './lib/plataforma'
import { useSesion } from './lib/sesion'
import type { Modo } from './lib/tipos'
import Ingresar from './pages/Ingresar'
import ElegirModo from './pages/ElegirModo'
import Inicio from './pages/Inicio'
import Personas from './pages/Personas'
import Familias from './pages/Familias'
import Usuarios from './pages/Usuarios'
import Configuracion from './pages/Configuracion'
import Cultos, { IrAChecklist } from './pages/Cultos'
import Culto from './pages/Culto'
import Himnario from './pages/Himnario'
import Sermones from './pages/Sermones'
import Avisos from './pages/Avisos'
import Archivos from './pages/Archivos'
import ModoCulto from './pages/ModoCulto'
import Bandeja from './pages/Bandeja'
import Senales, { SenalesAtras } from './pages/Senales'
import Marco from './components/Marco'

export default function App() {
  const { cargando, cuenta, usuario, error, reintentar, salir } = useSesion()
  const [config, setConfig] = useState<ConfigPC | null | undefined>(undefined)

  useEffect(() => {
    void leerConfigPC().then(setConfig)
  }, [])

  if (!firebaseConfigurado) {
    return (
      <div className="centro">
        <h1>Falta configurar Firebase</h1>
        <p>Copie <code>.env.example</code> como <code>.env</code> y llene los datos del proyecto. El README explica los pasos.</p>
      </div>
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
      <Routes>
        <Route path="/" element={<Inicio modo={modo} />} />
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
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Marco>
  )
}
