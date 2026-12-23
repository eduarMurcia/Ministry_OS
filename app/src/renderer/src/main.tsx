import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import { ProveedorSesion } from './lib/sesion'
import App from './App'
import './estilos.css'
import './tema.css'

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <HashRouter>
      <ProveedorSesion>
        <App />
      </ProveedorSesion>
    </HashRouter>
  </StrictMode>
)
