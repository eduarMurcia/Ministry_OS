import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { actualizarCulto, borrar, marcarPaso, useCultos, useHimnos, useSermones } from '../lib/datos'
import { nuevoId } from '../lib/plantillas'
import { useSesion } from '../lib/sesion'
import {
  MOMENTOS, NOMBRE_MOMENTO, NOMBRE_ROL, NOMBRE_TIPO_ITEM, TIPOS_ITEM, type ItemChecklist, type ItemCulto, type TipoItem
} from '../lib/tipos'
import { fechaLarga } from './Cultos'

export default function Culto() {
  const { id } = useParams()
  const culto = useCultos().find((c) => c.id === id)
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
  const marcar = (i: ItemChecklist) => void marcarPaso(c.id, i.id, hecho(i) ? null : usuario?.nombre ?? '?')

  const visibles = c.checklist.filter(
    (i) => !soloMios || i.rol === null || roles.includes(i.rol) || roles.includes('pastor')
  )

  return (
    <>
      <p><Link to="/cultos">← Cultos</Link></p>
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
          <table className="tabla">
            <thead><tr><th>#</th><th>Tipo</th><th>Qué</th><th>Enlace</th><th>Responsable</th><th>Pista</th>{puedeEditar && <th />}</tr></thead>
            <tbody>
              {items.map((it, i) => (
                <tr key={it.id} className="sin-hover">
                  <td>{i + 1}</td>
                  <td>
                    <select value={it.tipo} disabled={!puedeEditar} onChange={(e) => cambiarItem(i, { tipo: e.target.value as TipoItem, referenciaId: null })}>
                      {TIPOS_ITEM.map((t) => <option key={t} value={t}>{NOMBRE_TIPO_ITEM[t]}</option>)}
                    </select>
                  </td>
                  <td><input value={it.titulo} disabled={!puedeEditar} onChange={(e) => cambiarItem(i, { titulo: e.target.value })} /></td>
                  <td>
                    {it.tipo === 'himno' && (
                      <select value={it.referenciaId ?? ''} disabled={!puedeEditar} onChange={(e) => {
                        const h = himnos.find((x) => x.id === e.target.value)
                        cambiarItem(i, { referenciaId: h?.id ?? null, titulo: h ? `${h.numero ? `${h.numero}. ` : ''}${h.titulo}` : it.titulo })
                      }}>
                        <option value="">Elegir himno</option>
                        {himnos.map((h) => <option key={h.id} value={h.id}>{h.numero ? `${h.numero}. ` : ''}{h.titulo}</option>)}
                      </select>
                    )}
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
                      <button className="secundario" title="Subir" onClick={() => mover(i, -1)}>↑</button>
                      <button className="secundario" title="Bajar" onClick={() => mover(i, 1)}>↓</button>
                      <button className="secundario" title="Quitar" onClick={() => setItems(items.filter((_, j) => j !== i))}>✕</button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {puedeEditar && (
            <div className="fila">
              <button className="secundario" onClick={() => setItems([...items, { id: nuevoId(), tipo: 'otro', titulo: '', referenciaId: null, responsable: '', pista: '' }])}>
                Agregar paso
              </button>
              <span className="espacio" />
              {sinGuardar && <span className="nota">Hay cambios sin guardar</span>}
              <button disabled={!sinGuardar} onClick={() => void actualizarCulto(c.id, { items, predica })}>Guardar orden</button>
            </div>
          )}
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
