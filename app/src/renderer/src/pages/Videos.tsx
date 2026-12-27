import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { EstadoProyeccion } from '../../../main/proyeccion'
import type { EstadoVideo, VideoHimno } from '../../../main/videos'
import { useCultos, useHimnos } from '../lib/datos'
import { himnoADiapositivas } from '../lib/diapositivas'
import { fechaLocal } from '../lib/plantillas'
import type { Himno } from '../lib/tipos'

/** Un renglón de la lista del culto: un video de la carpeta, o un himno sin video (se proyecta la letra). */
interface Renglon {
  clave: string
  titulo: string
  numero: number | null
  archivo: string | null
  himnoId: string | null
}

const normal = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()
const minutos = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
const nombreVideo = (v: VideoHimno) => `${v.numero !== null ? `${v.numero}. ` : ''}${v.titulo}`
const CLAVE_LISTA = 'pibb-lista-videos'

/** Busca el video de un himno: primero por número, luego por título. */
function videoDe(videos: VideoHimno[], numero: number | null, titulo: string): VideoHimno | undefined {
  if (numero !== null) {
    const porNumero = videos.find((v) => v.numero === numero)
    if (porNumero) return porNumero
  }
  const t = normal(titulo)
  return t ? videos.find((v) => normal(v.titulo) === t) : undefined
}

/** Reproductor de los himnos en video (MP4 con su audio) en el PC del salón. */
export default function Videos() {
  const puente = window.pibb
  const [videos, setVideos] = useState<VideoHimno[]>([])
  const [carpeta, setCarpeta] = useState('')
  const [buscar, setBuscar] = useState('')
  const [p, setP] = useState<EstadoProyeccion | null>(null)
  const [v, setV] = useState<EstadoVideo | null>(null)
  const [lista, setLista] = useState<Renglon[]>(() => {
    try { return JSON.parse(localStorage.getItem(CLAVE_LISTA) ?? '[]') as Renglon[] } catch { return [] }
  })
  const [mensaje, setMensaje] = useState('')
  const cultos = useCultos()
  const himnos = useHimnos()
  const hoy = fechaLocal()
  const culto = useMemo(() => cultos.find((c) => c.fecha >= hoy), [cultos, hoy])

  const recargar = async () => {
    if (!puente) return
    setCarpeta(await puente.videos.carpeta())
    setVideos(await puente.videos.listar())
  }

  useEffect(() => {
    if (!puente) return
    void recargar()
    void puente.proyeccion.estado().then(setP)
    void puente.videos.estado().then(setV)
    const a = puente.proyeccion.alCambiar(setP)
    const b = puente.videos.alCambiar(setV)
    return () => { a(); b() }
  }, [puente])

  useEffect(() => { localStorage.setItem(CLAVE_LISTA, JSON.stringify(lista)) }, [lista])

  const sonando = p?.modo === 'video' ? p.video : null
  const enLista = sonando ? lista.findIndex((r) => r.archivo === sonando.archivo) : -1

  function reproducir(r: { archivo: string | null; titulo: string; himnoId: string | null }) {
    if (!puente) return
    setMensaje('')
    if (r.archivo) { void puente.videos.reproducir(r.archivo, r.titulo); return }
    const h = himnos.find((x) => x.id === r.himnoId)
    if (h) void puente.proyeccion.cargar({ titulo: r.titulo, diapositivas: himnoADiapositivas(h) })
    else setMensaje(`"${r.titulo}" no tiene video en la carpeta ni letra en el Himnario.`)
  }

  const siguienteDeLista = () => {
    const i = enLista >= 0 ? enLista + 1 : 0
    if (lista[i]) reproducir(lista[i])
  }

  // Al terminar un video de la lista no se encadena el siguiente: en el culto hay oración o lectura entre himnos.
  // La pantalla vuelve al logo de la iglesia.
  useEffect(() => {
    if (puente && v?.terminado && p?.modo === 'video') void puente.proyeccion.modo('logo')
  }, [puente, v?.terminado, p?.modo])

  // Teclado: espacio pausa o sigue, N el siguiente de la lista, B negro, L logo.
  useEffect(() => {
    if (!puente) return
    const tecla = (ev: KeyboardEvent) => {
      const etiqueta = (ev.target as HTMLElement).tagName
      if (etiqueta === 'INPUT' || etiqueta === 'TEXTAREA' || etiqueta === 'SELECT') return
      if (ev.key === ' ') { ev.preventDefault(); void puente.videos.orden({ accion: v?.sonando ? 'pausar' : 'seguir' }) }
      if (ev.key === 'n' || ev.key === 'N') siguienteDeLista()
      if (ev.key === 'b' || ev.key === 'B') void puente.proyeccion.modo('negro')
      if (ev.key === 'l' || ev.key === 'L') void puente.proyeccion.modo('logo')
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  })

  if (!puente) return <p>Los videos de himnos se reproducen desde el PC del salón.</p>

  function usarCulto() {
    if (!culto) return
    const renglones: Renglon[] = culto.items.filter((it) => it.tipo === 'himno').map((it) => {
      const h: Himno | undefined = himnos.find((x) => x.id === it.referenciaId)
      const numero = h?.numero ?? (/^\s*(\d{1,4})\b/.exec(it.titulo)?.[1] ? Number(/^\s*(\d{1,4})\b/.exec(it.titulo)![1]) : null)
      const titulo = h?.titulo || it.titulo || 'Himno'
      const vid = videoDe(videos, numero, titulo)
      return { clave: it.id, titulo: `${numero !== null ? `${numero}. ` : ''}${titulo}`, numero, archivo: vid?.archivo ?? null, himnoId: h?.id ?? null }
    })
    setLista(renglones)
    setMensaje(renglones.length ? '' : 'El orden del próximo culto todavía no tiene himnos.')
  }

  const agregar = (vid: VideoHimno) =>
    setLista((l) => [...l, { clave: `${vid.archivo}-${Date.now()}`, titulo: nombreVideo(vid), numero: vid.numero, archivo: vid.archivo, himnoId: null }])
  const mover = (i: number, d: number) => setLista((l) => {
    const n = [...l]
    const j = i + d
    if (j < 0 || j >= n.length) return l
    ;[n[i], n[j]] = [n[j], n[i]]
    return n
  })

  const t = normal(buscar)
  const encontrados = t
    ? videos.filter((x) => (/^\d+$/.test(t) ? String(x.numero ?? '') === t : normal(`${x.numero ?? ''} ${x.titulo}`).includes(t))).slice(0, 30)
    : videos.slice(0, 30)
  const duracion = v?.duracion ?? 0
  const posicion = v?.posicion ?? 0

  return (
    <div className="videos-himnario">
      <div className="fila">
        <h1>Videos de himnos</h1>
        <span className="espacio" />
        {p?.pantalla === 'cerrada' || !p ? (
          <button className="secundario" onClick={() => void puente.proyeccion.abrir()}>Abrir pantalla</button>
        ) : (
          <span className="etiqueta">{p.pantalla === 'proyector' ? 'Pantalla en el proyector' : 'Pantalla en una ventana'}</span>
        )}
      </div>

      <section className="tarjeta ahora-video">
        <div className="fila">
          <div>
            <small className="nota">{sonando ? (v?.sonando ? 'Sonando' : 'En pausa') : p?.modo === 'negro' ? 'Pantalla en negro' : 'Nada sonando'}</small>
            <h2>{sonando?.titulo ?? 'Elija un himno'}</h2>
          </div>
          <span className="espacio" />
          {sonando && <span className="nota">{minutos(posicion)} / {minutos(duracion)}</span>}
        </div>
        <input type="range" className="barra-video" min={0} max={duracion || 1} step={0.5} value={Math.min(posicion, duracion || 1)} disabled={!sonando || !duracion}
          onChange={(ev) => void puente.videos.orden({ accion: 'ir', segundos: Number(ev.target.value) })} />
        <div className="fila controles">
          <button className="secundario" disabled={!sonando} onClick={() => void puente.videos.orden({ accion: 'reiniciar' })}>Desde el inicio</button>
          <button className="grande" disabled={!sonando} onClick={() => void puente.videos.orden({ accion: v?.sonando ? 'pausar' : 'seguir' })}>{v?.sonando ? 'Pausa' : 'Seguir'}</button>
          <button className="secundario" disabled={!lista.length || enLista === lista.length - 1} onClick={siguienteDeLista}>Siguiente de la lista (N)</button>
          <button className="secundario" onClick={() => void puente.proyeccion.modo('logo')}>Detener (L)</button>
          <button className="secundario" onClick={() => void puente.proyeccion.modo('negro')}>Negro (B)</button>
          <span className="espacio" />
          <label className="volumen">Volumen
            <input type="range" min={0} max={1} step={0.05} value={v?.volumen ?? 1}
              onChange={(ev) => void puente.videos.orden({ accion: 'volumen', valor: Number(ev.target.value) })} />
          </label>
        </div>
        <p className="nota">El sonido sale por la salida de audio del PC hacia la consola (entrada aux 3,5 mm). Al terminar un himno, la pantalla vuelve al logo.</p>
      </section>

      {mensaje && <p className="error">{mensaje}</p>}

      <div className="videos-columnas">
        <section className="tarjeta">
          <div className="fila">
            <h2>Lista del culto</h2>
            <span className="espacio" />
            {culto && <button className="secundario" onClick={usarCulto}>Usar los himnos del culto del {culto.fecha}</button>}
            {lista.length > 0 && <button className="secundario" onClick={() => setLista([])}>Vaciar</button>}
          </div>
          {!lista.length && <p className="nota">Use los himnos del orden del culto o agregue videos desde la derecha.</p>}
          <ol className="lista-videos">
            {lista.map((r, i) => (
              <li key={r.clave} className={i === enLista ? 'activo' : ''}>
                <button className="enlace" onClick={() => reproducir(r)}>{r.titulo}</button>
                {!r.archivo && <small className="nota"> {r.himnoId ? 'sin video: se proyecta la letra' : 'sin video'}</small>}
                <span className="espacio" />
                <button className="secundario chico" onClick={() => mover(i, -1)} aria-label="Subir">↑</button>
                <button className="secundario chico" onClick={() => mover(i, 1)} aria-label="Bajar">↓</button>
                <button className="secundario chico" onClick={() => setLista((l) => l.filter((_, k) => k !== i))} aria-label="Quitar">✕</button>
              </li>
            ))}
          </ol>
        </section>

        <section className="tarjeta">
          <h2>Todos los videos ({videos.length})</h2>
          <input className="buscador" placeholder="Buscar por número o título" value={buscar} onChange={(ev) => setBuscar(ev.target.value)} />
          <ul className="lista-videos">
            {encontrados.map((x) => (
              <li key={x.archivo}>
                <button className="enlace" onClick={() => reproducir({ archivo: x.archivo, titulo: nombreVideo(x), himnoId: null })}>{nombreVideo(x)}</button>
                <span className="espacio" />
                <button className="secundario chico" onClick={() => agregar(x)}>+ Lista</button>
              </li>
            ))}
          </ul>
          {!videos.length && <p className="nota">La carpeta no tiene videos todavía. Póngalos con el número al comienzo del nombre, por ejemplo "012 Santo, santo, santo.mp4".</p>}
          <p className="nota">Carpeta: {carpeta}</p>
          <div className="fila">
            <button className="secundario" onClick={async () => { if (await puente.videos.elegirCarpeta()) void recargar() }}>Cambiar carpeta</button>
            <button className="secundario" onClick={() => void puente.videos.abrirCarpeta()}>Abrir carpeta</button>
            <button className="secundario" onClick={() => void recargar()}>Volver a leer</button>
          </div>
        </section>
      </div>
      <p className="nota"><Link to="/proyeccion">Proyección</Link> sigue sirviendo para letras, textos y avisos.</p>
    </div>
  )
}
