import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { EstadoProyeccion } from '../../../main/proyeccion'
import { useAvisos, useCultos, useDatosIglesia, useHimnos } from '../lib/datos'
import { avisosADiapositivas, cultoADiapositivas, himnoADiapositivas, textoADiapositivas, type Diapositiva } from '../lib/diapositivas'
import { fechaLocal } from '../lib/plantillas'
import { NOMBRE_TIPO_ITEM, type Himno } from '../lib/tipos'
import { avisosVigentes } from './Avisos'

/** Mesa de proyección del PC del salón: qué se proyecta y en qué diapositiva va. */
export default function Proyeccion() {
  const puente = window.pibb
  const [e, setE] = useState<EstadoProyeccion | null>(null)
  const [motor, setMotor] = useState<'propia' | 'freeshow'>('propia')
  const [buscar, setBuscar] = useState('')
  const [libre, setLibre] = useState('')
  const [tituloLibre, setTituloLibre] = useState('')
  const [mensajeFS, setMensajeFS] = useState('')
  const cultos = useCultos()
  const himnos = useHimnos()
  const avisos = useAvisos()
  const iglesia = useDatosIglesia()
  const hoy = fechaLocal()
  const culto = useMemo(() => cultos.find((c) => c.fecha >= hoy), [cultos, hoy])

  useEffect(() => {
    if (!puente) return
    void puente.proyeccion.estado().then(setE)
    void puente.leerConfig().then((c) => setMotor(c.motorProyeccion))
    return puente.proyeccion.alCambiar(setE)
  }, [puente])

  useEffect(() => {
    if (puente && iglesia.nombre && e && e.logo !== iglesia.nombre) void puente.proyeccion.logo(iglesia.nombre)
  }, [puente, iglesia.nombre, e])

  useEffect(() => {
    if (!puente) return
    const tecla = (ev: KeyboardEvent) => {
      const etiqueta = (ev.target as HTMLElement).tagName
      if (etiqueta === 'INPUT' || etiqueta === 'TEXTAREA' || etiqueta === 'SELECT') return
      if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(ev.key)) { ev.preventDefault(); void puente.proyeccion.siguiente() }
      if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(ev.key)) { ev.preventDefault(); void puente.proyeccion.anterior() }
      if (ev.key === 'b' || ev.key === 'B') void puente.proyeccion.modo('negro')
      if (ev.key === 'l' || ev.key === 'L') void puente.proyeccion.modo('logo')
      if (ev.key === 'Enter') void puente.proyeccion.modo('diapositiva')
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [puente])

  if (!puente) return <p>La proyección se maneja desde el PC del salón.</p>

  const cargar = (titulo: string, diapositivas: Diapositiva[]) => {
    setMensajeFS('')
    void puente.proyeccion.cargar({ titulo, diapositivas })
  }
  const cargarHimno = (h: Himno) => cargar(`${h.numero ? `${h.numero}. ` : ''}${h.titulo}`, himnoADiapositivas(h))

  async function freeshow(accion: string, datos: Record<string, unknown> = {}) {
    const r = await puente!.freeshow.enviar(accion, datos)
    setMensajeFS(r.ok ? 'FreeShow recibió la orden.' : r.error ?? 'No se pudo.')
  }

  const encontrados = buscar.trim()
    ? himnos.filter((h) => `${h.numero ?? ''} ${h.titulo}`.toLowerCase().includes(buscar.toLowerCase())).slice(0, 8)
    : []
  const actual = e?.diapositivas[e.indice]
  const vigentes = culto ? avisosVigentes(avisos, culto.fecha) : []

  return (
    <div className="proyeccion">
      <div className="fila">
        <h1>Proyección</h1>
        <span className="espacio" />
        {motor === 'freeshow' && <span className="etiqueta">Con FreeShow</span>}
        {e?.pantalla === 'cerrada' || !e ? (
          <button onClick={() => void puente.proyeccion.abrir()}>Abrir pantalla</button>
        ) : (
          <>
            <span className="etiqueta">{e.pantalla === 'proyector' ? 'Pantalla en el proyector' : 'Pantalla en una ventana (no hay segundo monitor)'}</span>
            <button className="secundario" onClick={() => void puente.proyeccion.cerrar()}>Cerrar pantalla</button>
          </>
        )}
      </div>

      <div className="mesa">
        <aside className="fuentes">
          {culto && (
            <>
              <h2>Culto del {culto.fecha}</h2>
              <button onClick={() => cargar(`Culto del ${culto.fecha}`, cultoADiapositivas(culto, himnos, vigentes))}>Cargar el culto completo</button>
              <ol className="pasos">
                {culto.items.map((it, i) => {
                  const h = it.tipo === 'himno' ? himnos.find((x) => x.id === it.referenciaId) : undefined
                  return (
                    <li key={it.id} className={i === culto.actual ? 'activo' : ''}
                      onClick={() => {
                        if (h) cargarHimno(h)
                        else if (it.tipo === 'avisos' && vigentes.length) cargar('Avisos', avisosADiapositivas(vigentes))
                        else if (it.texto?.trim()) cargar(it.titulo || NOMBRE_TIPO_ITEM[it.tipo], textoADiapositivas(it.texto))
                        else { setTituloLibre(it.titulo || NOMBRE_TIPO_ITEM[it.tipo]); setLibre(it.titulo || '') }
                      }}>
                      <span>{NOMBRE_TIPO_ITEM[it.tipo]}</span> {it.titulo}
                    </li>
                  )
                })}
              </ol>
            </>
          )}
          <h2>Himnario</h2>
          <input placeholder="Buscar himno por número o título" value={buscar} onChange={(ev) => setBuscar(ev.target.value)} />
          <ul className="lista-simple">
            {encontrados.map((h) => <li key={h.id}><button className="enlace" onClick={() => cargarHimno(h)}>{h.numero ? `${h.numero}. ` : ''}{h.titulo}</button></li>)}
          </ul>
          {vigentes.length > 0 && <p><button className="secundario" onClick={() => cargar('Avisos', avisosADiapositivas(vigentes))}>Proyectar los {vigentes.length} avisos</button></p>}
          <h2>Texto libre</h2>
          <input placeholder="Título (por ejemplo, Juan 3:16-18)" value={tituloLibre} onChange={(ev) => setTituloLibre(ev.target.value)} />
          <textarea rows={7} placeholder={'Pegue el texto. Deje una línea en blanco entre diapositivas.'} value={libre} onChange={(ev) => setLibre(ev.target.value)} />
          <button disabled={!libre.trim()} onClick={() => cargar(tituloLibre || 'Texto', textoADiapositivas(libre))}>Proyectar texto</button>
        </aside>

        <section className="escenario">
          <div className={`vista-previa modo-${e?.modo ?? 'logo'}`}>
            {e?.modo === 'negro' && <span className="nota">Pantalla en negro</span>}
            {e?.modo === 'logo' && <strong>{e.logo || 'Logo'}</strong>}
            {e?.modo === 'diapositiva' && actual && <div>{actual.texto}</div>}
            {e?.modo === 'video' && <span className="nota">Video: {e.video?.titulo}</span>}
          </div>
          <div className="fila controles">
            <button className="secundario grande" onClick={() => void puente.proyeccion.anterior()}>← Anterior</button>
            <button className="secundario" onClick={() => void puente.proyeccion.modo('negro')}>Negro (B)</button>
            <button className="secundario" onClick={() => void puente.proyeccion.modo('logo')}>Logo (L)</button>
            <button className="secundario" disabled={!e?.diapositivas.length} onClick={() => void puente.proyeccion.modo('diapositiva')}>Mostrar (Enter)</button>
            <span className="espacio" />
            <button className="grande" onClick={() => void puente.proyeccion.siguiente()}>Siguiente →</button>
          </div>
          {e?.titulo && <h2>{e.titulo}</h2>}
          <div className="diapositivas">
            {e?.diapositivas.map((d, i) => (
              <button key={i} className={`diapositiva ${i === e.indice && e.modo === 'diapositiva' ? 'activa' : ''}`} onClick={() => void puente.proyeccion.ir(i)}>
                <small>{d.etiqueta || `${i + 1}`}</small>
                <span>{d.texto}</span>
              </button>
            ))}
          </div>
          {!e?.diapositivas.length && <p className="nota">Elija un himno, los avisos o un texto a la izquierda. Con el teclado: flechas para avanzar, B para negro, L para logo.</p>}

          {motor === 'freeshow' && (
            <div className="tarjeta">
              <h2>FreeShow</h2>
              <p className="nota">Siguiente, Anterior y Negro también mueven FreeShow. Si el himno ya existe en FreeShow con el mismo nombre, ábralo por nombre; si no, mande la letra y FreeShow crea el show.</p>
              <div className="fila">
                <button className="secundario" disabled={!e?.titulo} onClick={() => void freeshow('name_select_show', { value: e!.titulo.replace(/^\d+\.\s*/, '') })}>Abrir en FreeShow por nombre</button>
                <button className="secundario" disabled={!e?.diapositivas.length} onClick={() => void freeshow('create_show', {
                  name: e!.titulo, category: 'PIBB Central', text: e!.diapositivas.map((d) => d.texto).join('\n\n')
                })}>Mandar la letra a FreeShow</button>
                <button className="secundario" onClick={() => void freeshow('clear_all')}>Limpiar FreeShow</button>
              </div>
              {mensajeFS && <p className="nota">{mensajeFS}</p>}
            </div>
          )}
          <p className="nota"><Link to="/configuracion">Configuración</Link> cambia entre la pantalla propia y FreeShow. <Link to="/control-remoto">Control remoto desde el celular</Link>. <Link to="/videos">Videos de himnos</Link>.</p>
        </section>
      </div>
    </div>
  )
}
