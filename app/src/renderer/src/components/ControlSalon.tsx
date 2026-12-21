import { useEffect, useMemo, useRef } from 'react'
import { actualizarCulto, useCultos } from '../lib/datos'
import { fechaLocal } from '../lib/plantillas'
import { minutos, useReproductor } from '../lib/reproductor'
import { NOMBRE_TIPO_ITEM } from '../lib/tipos'

/**
 * En el PC del salón: atiende las órdenes del celular de control que tocan Firestore o el reproductor
 * (pasos del culto y pistas), y muestra una barra pequeña con la pista que suena.
 */
export default function ControlSalon() {
  const r = useReproductor()
  const cultos = useCultos()
  const hoy = fechaLocal()
  const culto = useMemo(() => cultos.find((c) => c.fecha >= hoy), [cultos, hoy])
  const actual = culto ? Math.min(culto.actual ?? 0, Math.max(culto.items.length - 1, 0)) : 0
  const item = culto?.items[actual]
  // Las órdenes llegan por un escuchador fijo; esta referencia le da siempre los datos del momento.
  const datos = useRef({ r, culto, actual })
  datos.current = { r, culto, actual }

  useEffect(() => {
    void window.pibb?.control.paso(item ? `${actual + 1}. ${NOMBRE_TIPO_ITEM[item.tipo]}${item.titulo ? `: ${item.titulo}` : ''}` : '')
  }, [item, actual])

  useEffect(() => {
    const puente = window.pibb?.control
    if (!puente) return
    return puente.alOrden((orden) => {
      const { r, culto, actual } = datos.current
      const ir = (i: number) => { if (culto && i >= 0 && i < culto.items.length) void actualizarCulto(culto.id, { actual: i }) }
      if (orden === 'paso-siguiente') ir(actual + 1)
      if (orden === 'paso-anterior') ir(actual - 1)
      if (!r) return
      if (orden === 'pista-tocar') r.reanudar()
      if (orden === 'pista-pausa') r.pausar()
      if (orden === 'pista-detener') r.detener()
      if (orden === 'pista-desvanecer') r.desvanecer(4)
      if (orden === 'pista-paso') {
        const pista = culto?.items[actual]?.pista
        if (pista) r.tocar(pista)
      }
    })
  }, [])

  if (!r?.nombre) return null
  return (
    <div className="barra-pista no-imprimir">
      <span>{r.sonando ? '▶' : '❚❚'} {r.nombre}</span>
      <span className="nota">{minutos(r.posicion)} / {minutos(r.duracion)}</span>
      {r.sonando ? <button className="secundario" onClick={r.pausar}>Pausa</button> : <button className="secundario" onClick={r.reanudar}>Seguir</button>}
      <button className="secundario" onClick={() => r.desvanecer(4)} disabled={!r.sonando}>Bajar despacio</button>
      <button className="secundario" onClick={r.detener}>Detener</button>
    </div>
  )
}
