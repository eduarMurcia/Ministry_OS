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
import Marco from './components/Marco'

export default function App() {
  const { cargando, cuenta, usuario, salir } = useSesion()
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
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Marco>
  )
}
