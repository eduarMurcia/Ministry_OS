import { Fragment, useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { actualizarCulto, borrar, marcarPaso, useAvisos, useCultosConEstado, useHimnos, useSermones } from '../lib/datos'
import { cultoADiapositivas } from '../lib/diapositivas'
import { avisosVigentes } from './Avisos'
import { nuevoId, ordenModelo } from '../lib/plantillas'
import { useSesion } from '../lib/sesion'
import {
  MOMENTOS, NOMBRE_MOMENTO, NOMBRE_ROL, NOMBRE_TIPO_ITEM, TIPOS_ITEM, type ItemChecklist, type ItemCulto, type TipoItem
} from '../lib/tipos'
import { fechaLarga } from './Cultos'

const nombreHimno = (h: { numero: number | null; titulo: string }) => `${h.numero ? `${h.numero}. ` : ''}${h.titulo}`

export default function Culto() {
  const { id } = useParams()
  const { items: cultos, cargado, error } = useCultosConEstado()
  const culto = cultos.find((c) => c.id === id)
  const [errorPaso, setErrorPaso] = useState('')
  const avisos = useAvisos()
  const [conTexto, setConTexto] = useState<Record<string, boolean>>({})
  const [mensaje, setMensaje] = useState('')
  const himnos = useHimnos()
  const sermones = useSermones()
  const { usuario } = useSesion()
  const [parametros] = useSearchParams()
  const [pestana, setPestana] = useState<'orden' | 'checklist'>(parametros.get('pestana') === 'checklist' ? 'checklist' : 'orden')
  const [items, setItems] = useState<ItemCulto[] | null>(null)
  const [predica, setPredica] = useState('')
  const [soloMios, setSoloMios] = useState(true)
  const roles = usuario?.roles ?? []
  const puedeEditar = roles.includes('pastor') || roles.includes('secretaria')

  useEffect(() => {
    if (culto && items === null) {
      setItems(culto.items)
      setPredica(culto.predica)
    }
  }, [culto, items])

  if (error) return <p className="error">No se pudo leer el culto: {error}</p>
  if (cargado && !culto) return <p>No encontré ese culto. <Link to="/cultos">Volver a Cultos</Link></p>
  if (!culto || !items) return <p>Cargando culto…</p>
  const c = culto

  const cambiarItem = (i: number, cambios: Partial<ItemCulto>) =>
    setItems(items.map((it, j) => (j === i ? { ...it, ...cambios } : it)))
  const mover = (i: number, d: -1 | 1) => {
    const j = i + d
    if (j < 0 || j >= items.length) return
    const copia = [...items]
    ;[copia[i], copia[j]] = [copia[j], copia[i]]
    setItems(copia)
  }
  const sinGuardar = JSON.stringify(items) !== JSON.stringify(c.items) || predica !== c.predica

  const hecho = (i: ItemChecklist) => c.hechos?.[i.id] ?? null
  const marcar = (i: ItemChecklist) => {
    setErrorPaso('')
    marcarPaso(c.id, i.id, hecho(i) ? null : usuario?.nombre ?? '?').catch((e: Error) =>
      setErrorPaso(`No se pudo marcar "${i.texto}": ${e.message}`)
    )
  }

  const visibles = c.checklist.filter(
    (i) => !soloMios || i.rol === null || roles.includes(i.rol) || roles.includes('pastor')
  )

  return (
    <>
      <h1>{c.tipo === 'domingo' ? 'Domingo' : 'Miércoles'}, {fechaLarga(c.fecha)}</h1>
      <div className="fila pestanas">
        <button className={pestana === 'orden' ? '' : 'secundario'} onClick={() => setPestana('orden')}>Orden del culto</button>
        <button className={pestana === 'checklist' ? '' : 'secundario'} onClick={() => setPestana('checklist')}>
          Checklist ({c.checklist.filter((i) => hecho(i)).length} de {c.checklist.length})
        </button>
      </div>

      {pestana === 'orden' && (
        <div className="formulario ancho">
          <label>Predica<input value={predica} disabled={!puedeEditar} onChange={(e) => setPredica(e.target.value)} /></label>
          <datalist id="lista-himnos">{himnos.map((h) => <option key={h.id} value={nombreHimno(h)} />)}</datalist>
          <table className="tabla">
            <thead><tr><th>#</th><th>Tipo</th><th>Qué</th><th>Enlace</th><th>Responsable</th><th>Pista</th>{puedeEditar && <th />}</tr></thead>
            <tbody>
              {items.map((it, i) => (
                <Fragment key={it.id}>
                {it.seccion && it.seccion !== items[i - 1]?.seccion && (
                  <tr className="sin-hover fila-seccion"><td colSpan={puedeEditar ? 7 : 6}>{it.seccion}</td></tr>
                )}
                <tr className="sin-hover">
                  <td>{i + 1}</td>
                  <td>
                    <select value={it.tipo} disabled={!puedeEditar} onChange={(e) => cambiarItem(i, { tipo: e.target.value as TipoItem, referenciaId: null })}>
                      {TIPOS_ITEM.map((t) => <option key={t} value={t}>{NOMBRE_TIPO_ITEM[t]}</option>)}
                    </select>
                  </td>
                  <td><input value={it.titulo} disabled={!puedeEditar} onChange={(e) => cambiarItem(i, { titulo: e.target.value })} /></td>
                  <td>
                    {it.tipo === 'himno' && (() => {
                      const elegido = himnos.find((x) => x.id === it.referenciaId)
                      return (
                        <>
                          <input list="lista-himnos" disabled={!puedeEditar} placeholder="Número o título"
                            defaultValue={elegido ? nombreHimno(elegido) : ''} key={it.referenciaId ?? 'nada'}
                            onChange={(e) => {
                              const h = himnos.find((x) => nombreHimno(x) === e.target.value)
                              if (h) cambiarItem(i, { referenciaId: h.id, titulo: nombreHimno(h) })
                            }} />
                          {elegido && !elegido.estrofas.some((x) => x.trim()) && !elegido.coro.trim() && <small className="error">Sin letra en el himnario</small>}
                          {!elegido && it.titulo && <small className="nota">No está en el himnario</small>}
                        </>
                      )
                    })()}
                    {it.tipo === 'predicacion' && (
                      <select value={it.referenciaId ?? ''} disabled={!puedeEditar} onChange={(e) => cambiarItem(i, { referenciaId: e.target.value || null })}>
                        <option value="">Elegir sermón</option>
                        {sermones.map((s) => <option key={s.id} value={s.id}>{s.titulo}</option>)}
                      </select>
                    )}
                  </td>
                  <td><input value={it.responsable} disabled={!puedeEditar} onChange={(e) => cambiarItem(i, { responsable: e.target.value })} /></td>
                  <td><input value={it.pista} disabled={!puedeEditar} placeholder="archivo.mp3" onChange={(e) => cambiarItem(i, { pista: e.target.value })} /></td>
                  {puedeEditar && (
                    <td className="acciones">
                      {it.tipo !== 'himno' && (
                        <button className={conTexto[it.id] || it.texto ? '' : 'secundario'} title="Texto para proyectar"
                          onClick={() => setConTexto({ ...conTexto, [it.id]: !conTexto[it.id] })}>Texto</button>
                      )}
                      <button className="secundario" title="Subir" onClick={() => mover(i, -1)}>↑</button>
                      <button className="secundario" title="Bajar" onClick={() => mover(i, 1)}>↓</button>
                      <button className="secundario" title="Quitar" onClick={() => setItems(items.filter((_, j) => j !== i))}>✕</button>
                    </td>
                  )}
                </tr>
                {it.tipo !== 'himno' && (conTexto[it.id] || (!puedeEditar && it.texto)) && (
                  <tr className="sin-hover fila-texto">
                    <td />
                    <td colSpan={puedeEditar ? 6 : 5}>
                      <textarea rows={4} value={it.texto ?? ''} disabled={!puedeEditar}
                        placeholder="Texto para proyectar en este paso (la lectura, los puntos…). Deje una línea en blanco entre diapositivas."
                        onChange={(e) => cambiarItem(i, { texto: e.target.value })} />
                    </td>
                  </tr>
                )}
                </Fragment>
              ))}
            </tbody>
          </table>
          {puedeEditar && (
            <div className="fila">
              <button className="secundario" onClick={() => setItems([...items, { id: nuevoId(), tipo: 'otro', titulo: '', referenciaId: null, responsable: '', pista: '' }])}>
                Agregar paso
              </button>
              <select value="" onChange={(e) => {
                const otro = cultos.find((x) => x.id === e.target.value)
                if (otro && confirm(`¿Reemplazar este orden por el del ${otro.fecha}? Se puede cambiar después antes de guardar.`)) {
                  setItems(otro.items.map((x) => ({ ...x, id: nuevoId() })))
                }
              }}>
                <option value="">Copiar el orden de…</option>
                {cultos.filter((x) => x.id !== c.id && x.tipo === c.tipo && x.items.length).slice(-8).reverse().map((x) => (
                  <option key={x.id} value={x.id}>{x.fecha}</option>
                ))}
              </select>
              <button className="secundario" onClick={() => {
                if (confirm('¿Cambiar este orden por el de la plantilla de la iglesia? Se puede ajustar después antes de guardar.')) setItems(ordenModelo(c.tipo))
              }}>Usar el orden de la plantilla</button>
              <span className="espacio" />
              {sinGuardar && <span className="nota">Hay cambios sin guardar</span>}
              <button disabled={!sinGuardar} onClick={() => void actualizarCulto(c.id, { items, predica })}>Guardar orden</button>
            </div>
          )}
          <div className="fila">
            {window.pibb ? (
              <button className="secundario" onClick={() => {
                const diapositivas = cultoADiapositivas({ ...c, items }, himnos, avisosVigentes(avisos, c.fecha))
                void window.pibb!.proyeccion.cargar({ titulo: `Culto del ${c.fecha}`, diapositivas })
                setMensaje(`Se cargaron ${diapositivas.length} diapositivas en Proyección.`)
              }}>Llevar el culto a Proyección</button>
            ) : <span className="nota">En el PC del salón, "Llevar el culto a Proyección" carga todo este orden en la pantalla.</span>}
            {mensaje && <span className="nota">{mensaje}</span>}
            <span className="espacio" />
            <Link className="boton secundario" to={`/imprimir/orden/${c.id}`}>Imprimir el orden</Link>
          </div>
          {roles.includes('pastor') && (
            <p><button className="secundario peligro" onClick={() => { if (confirm('¿Borrar este culto?')) void borrar('cultos', c.id) }}>Borrar culto</button></p>
          )}
        </div>
      )}

      {pestana === 'checklist' && (
        <>
          <label className="casilla">
            <input type="checkbox" checked={soloMios} onChange={(e) => setSoloMios(e.target.checked)} />
            Mostrar solo lo de mis roles
          </label>
          {errorPaso && <p className="error">{errorPaso}</p>}
          {visibles.length === 0 && (
            <p className="nota">No hay pasos para sus roles. Quite "Mostrar solo lo de mis roles" para ver todos.</p>
          )}
          {MOMENTOS.map((m) => {
            const delMomento = visibles.filter((i) => i.momento === m)
            if (delMomento.length === 0) return null
            return (
              <section key={m}>
                <h2>{NOMBRE_MOMENTO[m]}</h2>
                <ul className="checklist">
                  {delMomento.map((i) => (
                    <li key={i.id} className={hecho(i) ? 'hecho' : ''}>
                      <label className="casilla">
                        <input type="checkbox" checked={Boolean(hecho(i))} onChange={() => marcar(i)} />
                        <span>{i.texto}</span>
                      </label>
                      <small>{i.rol ? NOMBRE_ROL[i.rol] : 'Todos'}{hecho(i) ? ` · ${hecho(i)!.por}` : ''}</small>
                    </li>
                  ))}
                </ul>
              </section>
            )
          })}
        </>
      )}
    </>
  )
}
