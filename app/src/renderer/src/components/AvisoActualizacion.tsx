import { useEffect, useState } from 'react'
import type { EstadoActualizacion } from '../../../main/actualizaciones'

/** Franja que aparece cuando ya se bajó una versión nueva: se instala al reiniciar. */
export default function AvisoActualizacion() {
  const [e, setE] = useState<EstadoActualizacion | null>(null)
  useEffect(() => {
    const puente = window.pibb?.actualizacion
    if (!puente) return
    void puente.estado().then(setE)
    return puente.alCambiar(setE)
  }, [])
  if (e?.fase !== 'lista') return null
  return (
    <div className="aviso-actualizacion no-imprimir">
      <span>Ya se descargó la versión {e.version} de PIBB Central.</span>
      <button onClick={() => void window.pibb!.actualizacion.instalar()}>Reiniciar y actualizar</button>
      <span className="nota">Si no, se instala sola la próxima vez que cierre la app.</span>
    </div>
  )
}

export function textoActualizacion(e: EstadoActualizacion | null): string {
  if (!e) return ''
  switch (e.fase) {
    case 'no-disponible': return e.motivo
    case 'buscando': return 'Buscando versión nueva…'
    case 'al-dia': return 'La app está al día.'
    case 'descargando': return `Descargando la versión ${e.version}: ${e.porcentaje} %`
    case 'lista': return `La versión ${e.version} está lista. Se instala al reiniciar la app.`
    case 'error': return `No se pudo revisar: ${e.mensaje}`
  }
}
