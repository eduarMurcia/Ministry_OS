import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { descargarCSV } from '../lib/csv'
import { borrar, guardar, useBienes } from '../lib/datos'
import { leerPesos, pesos } from '../lib/dinero'
import { fechaLocal } from '../lib/plantillas'
import { tieneRol } from '../lib/roles'
import { useSesion } from '../lib/sesion'
import { CATEGORIAS_BIEN, ESTADOS_BIEN, NOMBRE_ESTADO_BIEN, type Bien, type EstadoBien } from '../lib/tipos'

type Borrador = Omit<Bien, 'id' | 'valor' | 'cantidad'> & { id?: string; valor: string; cantidad: string }
const UBICACIONES = ['Salón', 'Oficina', 'Bodega', 'Cocina', 'Escuela dominical']

export default function Inventario() {
  const bienes = useBienes()
  const { usuario } = useSesion()
  const puedeEditar = tieneRol(usuario, 'secretaria')
  const [editando, setEditando] = useState<Borrador | null>(null)
  const [buscar, setBuscar] = useState('')
  const [categoria, setCategoria] = useState('')
  const [ubicacion, setUbicacion] = useState('')
  const [verBajas, setVerBajas] = useState(false)

  if (editando) return <EditarBien borrador={editando} cerrar={() => setEditando(null)} puedeBorrar={tieneRol(usuario, 'pastor')} />

  const ubicaciones = [...new Set([...UBICACIONES, ...bienes.map((b) => b.ubicacion).filter(Boolean)])]
  const lista = bienes.filter((b) =>
    (verBajas || b.estado !== 'baja') && (!categoria || b.categoria === categoria) && (!ubicacion || b.ubicacion === ubicacion) &&
    `${b.nombre} ${b.marca} ${b.serial} ${b.responsable}`.toLowerCase().includes(buscar.toLowerCase()))
  const valorTotal = lista.filter((b) => b.estado !== 'baja').reduce((s, b) => s + b.valor * b.cantidad, 0)
  const danados = bienes.filter((b) => b.estado === 'danado').length
  const sinRevisar = bienes.filter((b) => b.estado !== 'baja' && (!b.ultimaRevision || b.ultimaRevision < fechaLocal(new Date(Date.now() - 365 * 86400000)))).length

  function exportar() {
    descargarCSV(`inventario-${fechaLocal()}.csv`, [
      ['Nombre', 'Categoría', 'Ubicación', 'Cantidad', 'Estado', 'Marca', 'Serial', 'Fecha de compra', 'Valor unitario', 'Responsable', 'Última revisión', 'Notas'],
      ...lista.map((b) => [b.nombre, b.categoria, b.ubicacion, b.cantidad, NOMBRE_ESTADO_BIEN[b.estado], b.marca, b.serial, b.fechaCompra ?? '', b.valor,
        b.responsable, b.ultimaRevision ?? '', b.notas])
    ])
  }

  return (
    <>
      <div className="fila">
        <h1>Inventario de bienes</h1>
        <span className="espacio" />
        <button className="secundario" disabled={!lista.length} onClick={exportar}>Descargar (CSV)</button>
        <Link className="boton secundario" to="/imprimir/inventario/todos">Imprimir</Link>
        {puedeEditar && <button onClick={() => setEditando({
          nombre: '', categoria: 'Sonido', ubicacion: 'Salón', cantidad: '1', estado: 'bueno', marca: '', serial: '', fechaCompra: null, valor: '0',
          responsable: '', enlace: '', notas: '', ultimaRevision: fechaLocal(), actualizadoEn: Date.now()
        })}>Nuevo bien</button>}
      </div>
      <div className="mosaico">
        <div className="tarjeta"><small className="nota">Bienes en la lista</small><div className="cifra">{lista.length}</div></div>
        <div className="tarjeta"><small className="nota">Valor de compra</small><div className="cifra">{pesos(valorTotal)}</div></div>
        <div className="tarjeta"><small className="nota">Dañados</small><div className="cifra">{danados}</div></div>
        <div className="tarjeta"><small className="nota">Sin revisar hace un año</small><div className="cifra">{sinRevisar}</div></div>
      </div>
      <div className="fila">
        <input placeholder="Buscar por nombre, marca, serial o responsable" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
        <select value={categoria} onChange={(e) => setCategoria(e.target.value)}>
          <option value="">Todas las categorías</option>
          {CATEGORIAS_BIEN.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select value={ubicacion} onChange={(e) => setUbicacion(e.target.value)}>
          <option value="">Todas las ubicaciones</option>
          {ubicaciones.map((u) => <option key={u}>{u}</option>)}
        </select>
        <label className="casilla"><input type="checkbox" checked={verBajas} onChange={(e) => setVerBajas(e.target.checked)} /> Ver dados de baja</label>
      </div>
      <table className="tabla">
        <thead><tr><th>Bien</th><th>Categoría</th><th>Ubicación</th><th className="derecha">Cant.</th><th>Estado</th><th className="derecha">Valor</th></tr></thead>
        <tbody>
          {lista.map((b) => (
            <tr key={b.id} onClick={() => puedeEditar && setEditando({ ...b, valor: String(b.valor), cantidad: String(b.cantidad) })} className={puedeEditar ? '' : 'sin-hover'}>
              <td>{b.nombre}{b.marca ? <span className="nota"> · {b.marca}</span> : null}</td>
              <td>{b.categoria}</td><td>{b.ubicacion}</td><td className="derecha">{b.cantidad}</td>
              <td className={b.estado === 'danado' ? 'egreso' : ''}>{NOMBRE_ESTADO_BIEN[b.estado]}</td>
              <td className="derecha">{b.valor ? pesos(b.valor * b.cantidad) : ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {bienes.length === 0 && <p className="nota">Todavía no hay bienes. Empiece por los equipos de sonido y proyección.</p>}
    </>
  )
}

function EditarBien({ borrador, cerrar, puedeBorrar }: { borrador: Borrador; cerrar: () => void; puedeBorrar: boolean }) {
  const [b, setB] = useState(borrador)
  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (b.enlace && !b.enlace.startsWith('https://')) return alert('El enlace debe empezar con https://')
    await guardar('bienes', { ...b, valor: leerPesos(b.valor), cantidad: Math.max(1, Math.floor(Number(b.cantidad) || 1)), actualizadoEn: Date.now() })
    cerrar()
  }
  const campo = (k: 'nombre' | 'marca' | 'serial' | 'responsable' | 'ubicacion', etiqueta: string, extra: object = {}) => (
    <label>{etiqueta}<input value={b[k]} onChange={(e) => setB({ ...b, [k]: e.target.value })} maxLength={120} {...extra} /></label>
  )
  return (
    <form className="formulario" onSubmit={enviar}>
      <h1>{b.id ? 'Editar bien' : 'Nuevo bien'}</h1>
      {campo('nombre', 'Nombre', { required: true, placeholder: 'Consola Peavey' })}
      <div className="fila">
        <label>Categoría<select value={b.categoria} onChange={(e) => setB({ ...b, categoria: e.target.value })}>{CATEGORIAS_BIEN.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label>Ubicación<input list="ubicaciones" value={b.ubicacion} onChange={(e) => setB({ ...b, ubicacion: e.target.value })} maxLength={80} /></label>
        <datalist id="ubicaciones">{UBICACIONES.map((u) => <option key={u} value={u} />)}</datalist>
      </div>
      <div className="fila">
        <label>Cantidad<input inputMode="numeric" value={b.cantidad} onChange={(e) => setB({ ...b, cantidad: e.target.value.replace(/\D/g, '') })} /></label>
        <label>Estado<select value={b.estado} onChange={(e) => setB({ ...b, estado: e.target.value as EstadoBien })}>{ESTADOS_BIEN.map((s) => <option key={s} value={s}>{NOMBRE_ESTADO_BIEN[s]}</option>)}</select></label>
      </div>
      <div className="fila">{campo('marca', 'Marca y modelo')}{campo('serial', 'Serial')}</div>
      <div className="fila">
        <label>Fecha de compra<input type="date" value={b.fechaCompra ?? ''} onChange={(e) => setB({ ...b, fechaCompra: e.target.value || null })} /></label>
        <label>Valor de compra por unidad<input inputMode="numeric" value={b.valor} onChange={(e) => setB({ ...b, valor: e.target.value })} /></label>
      </div>
      <div className="fila">
        {campo('responsable', 'Responsable')}
        <label>Última revisión<input type="date" value={b.ultimaRevision ?? ''} onChange={(e) => setB({ ...b, ultimaRevision: e.target.value || null })} /></label>
      </div>
      <label>Enlace a foto o factura en Drive<input value={b.enlace} onChange={(e) => setB({ ...b, enlace: e.target.value })} placeholder="https://drive.google.com/…" maxLength={500} /></label>
      <label>Notas<textarea rows={3} value={b.notas} onChange={(e) => setB({ ...b, notas: e.target.value })} maxLength={1000} /></label>
      <div className="fila">
        <button type="submit">Guardar</button>
        <button type="button" className="secundario" onClick={cerrar}>Cancelar</button>
        {b.enlace && <a href={b.enlace} target="_blank" rel="noreferrer">Ver foto o factura</a>}
        <span className="espacio" />
        {b.id && puedeBorrar && (
          <button type="button" className="secundario peligro" onClick={() => { if (confirm('¿Borrar este bien? Si ya no está, mejor márquelo como dado de baja.')) { void borrar('bienes', b.id!); cerrar() } }}>Borrar</button>
        )}
      </div>
    </form>
  )
}
