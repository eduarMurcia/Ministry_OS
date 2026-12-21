import { useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { actualizarCulto, useAvisos, useCultos, useHimnos } from '../lib/datos'
import { fechaLocal } from '../lib/plantillas'
import { NOMBRE_TIPO_ITEM } from '../lib/tipos'
import { avisosADiapositivas, himnoADiapositivas, textoADiapositivas } from '../lib/diapositivas'
import { useReproductor } from '../lib/reproductor'
import { avisosVigentes } from './Avisos'
import { fechaLarga } from './Cultos'

/** Pantalla del PC del salón durante el culto: qué va ahora, qué sigue y quién. */
export default function ModoCulto() {
  const cultos = useCultos()
  const himnos = useHimnos()
  const avisos = useAvisos()
  const reproductor = useReproductor()
  const hoy = fechaLocal()
  // El culto de hoy o, si no hay, el próximo.
  const culto = useMemo(() => cultos.find((c) => c.fecha >= hoy), [cultos, hoy])

  const actual = culto ? Math.min(culto.actual ?? 0, Math.max(culto.items.length - 1, 0)) : 0
  const ir = (i: number) => {
    if (!culto || i < 0 || i >= culto.items.length) return
    void actualizarCulto(culto.id, { actual: i })
  }

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'INPUT') return
      if (e.key === 'ArrowRight' || e.key === 'PageDown') ir(actual + 1)
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') ir(actual - 1)
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  })

  if (!culto) {
    return (
      <div className="centro">
        <h1>No hay cultos programados</h1>
        <p><Link to="/cultos">Crear los cultos</Link></p>
      </div>
    )
  }

  const item = culto.items[actual]
  const siguiente = culto.items[actual + 1]
  const himno = item?.tipo === 'himno' ? himnos.find((h) => h.id === item.referenciaId) : undefined

  return (
    <div className="modo-culto">
      <div className="fila">
        <h1>{culto.tipo === 'domingo' ? 'Domingo' : 'Miércoles'}, {fechaLarga(culto.fecha)}</h1>
        <span className="espacio" />
        <Link to={`/cultos/${culto.id}`}>Orden y checklist</Link>
      </div>

      <div className="en-vivo">
        <div className="ahora">
          <small>Ahora · paso {actual + 1} de {culto.items.length}</small>
          {item ? (
            <>
              <div className="tipo">{NOMBRE_TIPO_ITEM[item.tipo]}</div>
              <div className="titulo">{item.titulo || '—'}</div>
              {item.responsable && <div>Dirige: <strong>{item.responsable}</strong></div>}
              {item.pista && <div>Pista: <strong>{item.pista}</strong></div>}
              {himno && <div className="nota">{himno.estrofas.length} estrofas{himno.coro ? ' y coro' : ''}{himno.tono ? ` · tono ${himno.tono}` : ''}</div>}
              {item.tipo === 'predicacion' && culto.predica && <div>Predica: <strong>{culto.predica}</strong></div>}
              {window.pibb && (
                <div className="fila">
                  {himno && <button className="secundario" onClick={() => void window.pibb!.proyeccion.cargar({ titulo: himno.titulo, diapositivas: himnoADiapositivas(himno) })}>Proyectar el himno</button>}
                  {item.tipo === 'avisos' && avisosVigentes(avisos, culto.fecha).length > 0 && (
                    <button className="secundario" onClick={() => void window.pibb!.proyeccion.cargar({ titulo: 'Avisos', diapositivas: avisosADiapositivas(avisosVigentes(avisos, culto.fecha)) })}>Proyectar avisos</button>
                  )}
                  {!himno && item.texto?.trim() && <button className="secundario" onClick={() => void window.pibb!.proyeccion.cargar({ titulo: item.titulo || NOMBRE_TIPO_ITEM[item.tipo], diapositivas: textoADiapositivas(item.texto!) })}>Proyectar el texto</button>}
                  {item.pista && reproductor && <button className="secundario" onClick={() => reproductor.tocar(item.pista)}>▶ Tocar pista</button>}
                </div>
              )}
            </>
          ) : <div className="titulo">El orden está vacío</div>}
        </div>
        <div className="siguiente">
          <small>Sigue</small>
          {siguiente ? (
            <>
              <div className="tipo">{NOMBRE_TIPO_ITEM[siguiente.tipo]}</div>
              <div>{siguiente.titulo}</div>
              {siguiente.responsable && <div className="nota">{siguiente.responsable}</div>}
            </>
          ) : <div>Fin del culto</div>}
        </div>
      </div>

      <div className="fila controles">
        <button className="secundario grande" onClick={() => ir(actual - 1)} disabled={actual === 0}>← Anterior</button>
        <span className="espacio" />
        <button className="grande" onClick={() => ir(actual + 1)} disabled={actual >= culto.items.length - 1}>Siguiente →</button>
      </div>

      <ol className="pasos">
        {culto.items.map((it, i) => (
          <li key={it.id} className={i === actual ? 'activo' : i < actual ? 'pasado' : ''} onClick={() => ir(i)}>
            <span>{NOMBRE_TIPO_ITEM[it.tipo]}</span> {it.titulo}
          </li>
        ))}
      </ol>

      {avisosVigentes(avisos, culto.fecha).length > 0 && (
        <>
          <h2>Avisos de este culto</h2>
          <ul className="lista-simple">
            {avisosVigentes(avisos, culto.fecha).map((a) => <li key={a.id}><strong>{a.titulo}</strong> {a.texto}</li>)}
          </ul>
        </>
      )}
    </div>
  )
}
