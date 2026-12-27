import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { EstadoProyeccion } from '../../../main/proyeccion'
import type { OrdenVideo } from '../../../main/videos'

/** Lo que se ve en el proyector. La abre el PC del salón en el segundo monitor; no necesita sesión. */
export default function Pantalla() {
  const [e, setE] = useState<EstadoProyeccion | null>(null)
  const caja = useRef<HTMLDivElement>(null)
  const texto = useRef<HTMLDivElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const volumen = useRef(1)

  useEffect(() => {
    document.body.classList.add('en-pantalla')
    const puente = window.pibb?.proyeccion
    if (!puente) return
    void puente.estado().then(setE)
    return puente.alCambiar(setE)
  }, [])

  const d = e?.modo === 'diapositiva' ? e.diapositivas[e.indice] : undefined
  const archivo = e?.modo === 'video' ? e.video?.archivo ?? null : null

  // Órdenes del PC (pausar, seguir, reiniciar, adelantar, volumen) para el video que suena aquí.
  useEffect(() => {
    const puente = window.pibb?.videos
    if (!puente) return
    return puente.alOrden((o: OrdenVideo) => {
      const v = video.current
      if (o.accion === 'volumen') volumen.current = o.valor
      if (!v) return
      if (o.accion === 'seguir') void v.play()
      if (o.accion === 'pausar') v.pause()
      if (o.accion === 'reiniciar') { v.currentTime = 0; void v.play() }
      if (o.accion === 'ir') v.currentTime = Math.min(o.segundos, v.duration || o.segundos)
      if (o.accion === 'volumen') v.volume = o.valor
    })
  }, [])

  // Le cuenta al PC cómo va el video; al salir del modo video, que ya no suena nada.
  const informar = (terminado = false) => {
    const v = video.current
    void window.pibb?.videos.informar({
      archivo, sonando: !!v && !v.paused && !v.ended, posicion: v?.currentTime ?? 0,
      duracion: Number.isFinite(v?.duration) ? v!.duration : 0, volumen: v?.volume ?? volumen.current, terminado
    })
  }
  useEffect(() => {
    if (!archivo) void window.pibb?.videos.informar({ archivo: null, sonando: false, posicion: 0, duracion: 0, volumen: volumen.current, terminado: false })
  }, [archivo])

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
      {archivo && (
        <video
          key={archivo}
          ref={video}
          className="pantalla-video"
          src={`video://archivo/${encodeURIComponent(archivo)}`}
          autoPlay
          onLoadedMetadata={(ev) => { ev.currentTarget.volume = volumen.current; informar() }}
          onPlay={() => informar()}
          onPause={() => informar()}
          onTimeUpdate={() => informar()}
          onVolumeChange={() => informar()}
          onEnded={() => informar(true)}
          onError={() => informar(true)}
        />
      )}
      {!window.pibb && <p>Esta pantalla solo funciona en el PC del salón.</p>}
    </div>
  )
}
