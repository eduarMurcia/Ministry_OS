import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { EstadoProyeccion } from '../../../main/proyeccion'

/** Lo que se ve en el proyector. La abre el PC del salón en el segundo monitor; no necesita sesión. */
export default function Pantalla() {
  const [e, setE] = useState<EstadoProyeccion | null>(null)
  const caja = useRef<HTMLDivElement>(null)
  const texto = useRef<HTMLDivElement>(null)

  useEffect(() => {
    document.body.classList.add('en-pantalla')
    const puente = window.pibb?.proyeccion
    if (!puente) return
    void puente.estado().then(setE)
    return puente.alCambiar(setE)
  }, [])

  const d = e?.modo === 'diapositiva' ? e.diapositivas[e.indice] : undefined

  // Ajusta el tamaño de la letra para que el texto quepa entero en la pantalla.
  useLayoutEffect(() => {
    const c = caja.current
    const t = texto.current
    if (!c || !t) return
    let tamano = 9
    t.style.fontSize = `${tamano}vh`
    while (tamano > 2.5 && (t.scrollHeight > c.clientHeight * 0.9 || t.scrollWidth > c.clientWidth * 0.92)) {
      tamano -= 0.25
      t.style.fontSize = `${tamano}vh`
    }
  }, [d?.texto, e?.modo])

  return (
    <div className={`pantalla modo-${e?.modo ?? 'logo'}`} ref={caja}>
      {e?.modo === 'logo' && <div className="pantalla-logo">{e.logo || 'PIBB'}</div>}
      {d && <div className="pantalla-texto" ref={texto}>{d.texto}</div>}
      {!window.pibb && <p>Esta pantalla solo funciona en el PC del salón.</p>}
    </div>
  )
}
