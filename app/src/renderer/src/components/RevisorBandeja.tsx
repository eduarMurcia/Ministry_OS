import { useEffect, useRef } from 'react'
import { usePersonas } from '../lib/datos'

const CADA = 10 * 60 * 1000

/** Revisa el correo de impresión y devuelve un resumen para mostrar. */
export async function revisarBandeja(correosPermitidos: string[]): Promise<string> {
  const puente = window.pibb?.bandeja
  if (!puente) return ''
  try {
    const r = await puente.revisar(correosPermitidos.filter(Boolean))
    if (r.nuevos + r.aRevisar === 0) return 'No llegaron archivos nuevos.'
    const partes = []
    if (r.nuevos) partes.push(`${r.nuevos} listos para imprimir`)
    if (r.aRevisar) partes.push(`${r.aRevisar} para revisar`)
    return `Llegaron ${partes.join(' y ')}.`
  } catch (e) {
    return `No se pudo revisar el correo: ${(e as Error).message}`
  }
}

/** En el PC de oficina: revisa al abrir la app y luego cada 10 minutos. No muestra nada. */
export default function RevisorBandeja() {
  const personas = usePersonas()
  const correos = useRef<string[]>([])
  correos.current = personas.map((p) => p.correo)

  useEffect(() => {
    let vivo = true
    const revisar = async () => {
      const c = await window.pibb?.bandeja.config()
      if (vivo && c?.tieneClave) await revisarBandeja(correos.current)
    }
    // Espera unos segundos para que carguen las personas antes de la primera revisión.
    const inicio = setTimeout(() => void revisar(), 8000)
    const ciclo = setInterval(() => void revisar(), CADA)
    return () => {
      vivo = false
      clearTimeout(inicio)
      clearInterval(ciclo)
    }
  }, [])

  return null
}
