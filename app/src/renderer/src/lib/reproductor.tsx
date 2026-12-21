// Reproductor de pistas del PC del salón. Vive en el marco de la app (no en una pantalla),
// para que la pista siga sonando al cambiar de pantalla y el celular de control pueda manejarla.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'

interface EstadoReproductor {
  nombre: string | null
  sonando: boolean
  posicion: number
  duracion: number
  volumen: number
  error: string | null
}

interface Reproductor extends EstadoReproductor {
  tocar: (nombre: string) => void
  pausar: () => void
  reanudar: () => void
  detener: () => void
  /** Baja el volumen hasta cero en unos segundos y detiene. */
  desvanecer: (segundos?: number) => void
  ponerVolumen: (v: number) => void
  saltar: (segundos: number) => void
}

const Contexto = createContext<Reproductor | null>(null)
export const urlPista = (nombre: string) => `pista://archivo/${encodeURIComponent(nombre)}`

export function ProveedorReproductor({ children }: { children: ReactNode }) {
  const audio = useRef<HTMLAudioElement | null>(null)
  const temporizador = useRef<number | null>(null)
  const volumenElegido = useRef(1)
  const [estado, setEstado] = useState<EstadoReproductor>({ nombre: null, sonando: false, posicion: 0, duracion: 0, volumen: 1, error: null })

  if (!audio.current && typeof Audio !== 'undefined') audio.current = new Audio()

  useEffect(() => {
    const a = audio.current
    if (!a) return
    const leer = () => setEstado((e) => ({ ...e, sonando: !a.paused && !a.ended, posicion: a.currentTime, duracion: Number.isFinite(a.duration) ? a.duration : 0 }))
    const fallo = () => setEstado((e) => ({ ...e, sonando: false, error: 'No se pudo reproducir el archivo.' }))
    for (const ev of ['play', 'pause', 'ended', 'loadedmetadata', 'timeupdate']) a.addEventListener(ev, leer)
    a.addEventListener('error', fallo)
    return () => {
      for (const ev of ['play', 'pause', 'ended', 'loadedmetadata', 'timeupdate']) a.removeEventListener(ev, leer)
      a.removeEventListener('error', fallo)
      a.pause()
    }
  }, [])

  // Le cuenta al proceso principal qué suena, para el celular de control (como mucho una vez por segundo).
  const ultimoInforme = useRef(0)
  useEffect(() => {
    const ahora = Date.now()
    if (ahora - ultimoInforme.current < 900 && estado.sonando) return
    ultimoInforme.current = ahora
    void window.pibb?.pistas.informar({ nombre: estado.nombre, sonando: estado.sonando, posicion: estado.posicion, duracion: estado.duracion, volumen: estado.volumen })
  }, [estado])

  const pararFundido = () => {
    if (temporizador.current) window.clearInterval(temporizador.current)
    temporizador.current = null
  }

  const r: Reproductor = {
    ...estado,
    tocar: (nombre) => {
      const a = audio.current
      if (!a) return
      pararFundido()
      a.src = urlPista(nombre)
      a.volume = volumenElegido.current
      setEstado((e) => ({ ...e, nombre, error: null, posicion: 0, volumen: volumenElegido.current }))
      void a.play().catch(() => setEstado((e) => ({ ...e, error: 'No se pudo reproducir el archivo.' })))
    },
    pausar: () => audio.current?.pause(),
    reanudar: () => { if (audio.current?.src) void audio.current.play() },
    detener: () => {
      const a = audio.current
      if (!a) return
      pararFundido()
      a.pause()
      a.currentTime = 0
      a.volume = volumenElegido.current
      setEstado((e) => ({ ...e, volumen: volumenElegido.current }))
    },
    desvanecer: (segundos = 4) => {
      const a = audio.current
      if (!a || a.paused) return
      pararFundido()
      const paso = a.volume / (segundos * 10)
      temporizador.current = window.setInterval(() => {
        if (a.volume - paso <= 0.001) {
          pararFundido()
          a.pause()
          a.currentTime = 0
          a.volume = volumenElegido.current
          setEstado((e) => ({ ...e, volumen: volumenElegido.current }))
        } else {
          a.volume = a.volume - paso
          setEstado((e) => ({ ...e, volumen: a.volume }))
        }
      }, 100)
    },
    ponerVolumen: (v) => {
      const valor = Math.min(1, Math.max(0, v))
      volumenElegido.current = valor
      if (audio.current) audio.current.volume = valor
      setEstado((e) => ({ ...e, volumen: valor }))
    },
    saltar: (s) => { if (audio.current && Number.isFinite(s)) audio.current.currentTime = Math.max(0, s) }
  }

  return <Contexto.Provider value={r}>{children}</Contexto.Provider>
}

export function useReproductor(): Reproductor | null {
  return useContext(Contexto)
}

export const minutos = (s: number) => {
  const t = Math.max(0, Math.floor(s || 0))
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`
}
