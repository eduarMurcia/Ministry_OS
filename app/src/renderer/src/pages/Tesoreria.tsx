import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  CONFIG_TESORERIA_INICIAL, borrar, guardarConfig, guardarMovimientos, useCierres, useConfigTesoreria, useCultos,
  useMovimientos, useMovimientosHasta
} from '../lib/datos'
import { leerPesos, mesDe, nombreMes, pesos } from '../lib/dinero'
import { fechaLocal } from '../lib/plantillas'
import { useSesion } from '../lib/sesion'
import { finDeMes, saldosPorFondo } from '../lib/tesoreria'
import { MEDIOS, NOMBRE_MEDIO, type ConfigTesoreria, type Medio, type Movimiento } from '../lib/tipos'

type Borrador = Omit<Movimiento, 'id' | 'monto'> & { id?: string; monto: string }



export default function Tesoreria() {
  const { usuario } = useSesion()
  const config = useConfigTesoreria()
  const cierres = useCierres()
  const hoy = fechaLocal()
  const [mes, setMes] = useState(mesDe(hoy))
  const delMes = useMovimientos(`${mes}-01`, finDeMes(mes))
  const todos = useMovimientosHasta(hoy)
  const [editando, setEditando] = useState<Borrador | null>(null)
  const [vista, setVista] = useState<'lista' | 'culto' | 'config'>('lista')
  const [filtro, setFiltro] = useState<'todos' | 'ingreso' | 'egreso'>('todos')
  const cerrado = cierres.some((c) => c.id === mes)
  const saldos = useMemo(() => saldosPorFondo(config, todos), [config, todos])


  const nuevo = (tipo: 'ingreso' | 'egreso'): Borrador => ({
    fecha: hoy, tipo, categoria: tipo === 'ingreso' ? config.categoriasIngreso[0] : config.categoriasEgreso[0],
    fondo: config.fondos[0], medio: 'efectivo', monto: '', personaId: null, tercero: '', descripcion: '', soporte: '',
    conciliado: false, cultoId: null, creadoPor: usuario?.nombre ?? '', creadoEn: Date.now()
  })

  async function guardar(e: FormEvent) {
    e.preventDefault()
    if (!editando) return
    const monto = leerPesos(editando.monto)
    if (monto <= 0) return alert('Escriba un valor mayor que cero.')
    if (cierres.some((c) => c.id === mesDe(editando.fecha))) return alert('Ese mes ya está cerrado. El pastor puede reabrirlo en Cierre de mes.')
    if (editando.soporte && !editando.soporte.startsWith('https://')) return alert('El enlace del soporte debe empezar con https://')
    await guardarMovimientos([{ ...editando, monto }])
    setEditando(null)
  }

  if (vista === 'culto') return <OfrendasCulto volver={() => setVista('lista')} />
  if (vista === 'config') return <ConfigurarTesoreria volver={() => setVista('lista')} />

  if (editando) {
    const lista = editando.tipo === 'ingreso' ? config.categoriasIngreso : config.categoriasEgreso
    // Una categoría que no está en la lista (como Protemplo, que pone Ofrendas del culto) se conserva al editar.
    const categorias = lista.includes(editando.categoria) ? lista : [editando.categoria, ...lista]
    return (
      <form className="formulario" onSubmit={guardar}>
        <h1>{editando.id ? 'Editar' : 'Nuevo'} {editando.tipo}</h1>
        <div className="fila">
          <label>Fecha<input type="date" value={editando.fecha} onChange={(e) => setEditando({ ...editando, fecha: e.target.value })} required /></label>
          <label>Valor (pesos)<input inputMode="numeric" value={editando.monto} placeholder="150.000" onChange={(e) => setEditando({ ...editando, monto: e.target.value })} required /></label>
          <label>Medio
            <select value={editando.medio} onChange={(e) => setEditando({ ...editando, medio: e.target.value as Medio })}>
              {MEDIOS.map((m) => <option key={m} value={m}>{NOMBRE_MEDIO[m]}</option>)}
            </select>
          </label>
        </div>
        <div className="fila">
          <label>Categoría
            <select value={editando.categoria} onChange={(e) => setEditando({ ...editando, categoria: e.target.value })}>
              {categorias.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label>Fondo
            <select value={editando.fondo} onChange={(e) => setEditando({ ...editando, fondo: e.target.value })}>
              {config.fondos.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </label>
        </div>
        {editando.tipo === 'egreso' && (
          <label>Pagado a<input value={editando.tercero} placeholder="Empresa o persona" onChange={(e) => setEditando({ ...editando, tercero: e.target.value })} /></label>
        )}
        <label>Descripción<input value={editando.descripcion} onChange={(e) => setEditando({ ...editando, descripcion: e.target.value })} /></label>
        <label>Soporte (enlace a la factura o comprobante en Drive)<input value={editando.soporte} placeholder="https://drive.google.com/…" onChange={(e) => setEditando({ ...editando, soporte: e.target.value })} /></label>
        <div className="fila">
          <button type="submit">Guardar</button>
          <button type="button" className="secundario" onClick={() => setEditando(null)}>Cancelar</button>
          <span className="espacio" />
          {editando.id && !cerrado && (
            <button type="button" className="secundario peligro" onClick={() => {
              if (confirm('¿Borrar este movimiento?')) { void borrar('movimientos', editando.id!); setEditando(null) }
            }}>Borrar</button>
          )}
        </div>
      </form>
    )
  }

  const lista = delMes.filter((m) => filtro === 'todos' || m.tipo === filtro).sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creadoEn - a.creadoEn)
  const ingresos = delMes.filter((m) => m.tipo === 'ingreso').reduce((s, m) => s + m.monto, 0)
  const egresos = delMes.filter((m) => m.tipo === 'egreso').reduce((s, m) => s + m.monto, 0)

  return (
    <>
      <div className="fila">
        <h1>Tesorería</h1>
        <span className="espacio" />
        <button className="secundario" onClick={() => setVista('config')}>Fondos y categorías</button>
        <Link className="boton secundario" to="/cierre">Cierre de mes</Link>
      </div>

      <div className="mosaico">
        {config.fondos.map((f) => (
          <div key={f} className="tarjeta">
            <small className="nota">Saldo hoy</small>
            <div className="cifra">{pesos(saldos[f] ?? 0)}</div>
            <strong>{f}</strong>
            {!config.saldosIniciales[f] && <p className="nota">Falta el saldo inicial</p>}
          </div>
        ))}
      </div>

      <div className="fila">
        <label className="corto-ancho">Mes<input type="month" value={mes} onChange={(e) => e.target.value && setMes(e.target.value)} /></label>
        <span className="espacio" />
        {cerrado ? <span className="etiqueta">Mes cerrado</span> : (
          <>
            <button onClick={() => setVista('culto')}>Ofrendas del culto</button>
            <button className="secundario" onClick={() => setEditando(nuevo('ingreso'))}>Nuevo ingreso</button>
            <button className="secundario" onClick={() => setEditando(nuevo('egreso'))}>Nuevo egreso</button>
          </>
        )}
      </div>

      <div className="fila">
        <p>Ingresos de {nombreMes(mes)}: <strong>{pesos(ingresos)}</strong> · Egresos: <strong>{pesos(egresos)}</strong> · Diferencia: <strong>{pesos(ingresos - egresos)}</strong></p>
      </div>
      <div className="fila pestanas">
        {(['todos', 'ingreso', 'egreso'] as const).map((f) => (
          <button key={f} className={filtro === f ? '' : 'secundario'} onClick={() => setFiltro(f)}>{f === 'todos' ? 'Todos' : f === 'ingreso' ? 'Ingresos' : 'Egresos'}</button>
        ))}
      </div>
      <table className="tabla">
        <thead><tr><th>Fecha</th><th>Categoría</th><th>Pagado a</th><th>Medio</th><th>Fondo</th><th className="derecha">Valor</th><th /></tr></thead>
        <tbody>
          {lista.map((m) => (
            <tr key={m.id} onClick={() => !cerrado && setEditando({ ...m, monto: String(m.monto) })} className={cerrado ? 'sin-hover' : ''}>
              <td>{m.fecha}</td>
              <td>{m.categoria}{m.descripcion ? <><br /><span className="nota">{m.descripcion}</span></> : null}</td>
              <td>{m.tipo === 'egreso' ? m.tercero : ''}</td>
              <td>{NOMBRE_MEDIO[m.medio]}{m.conciliado ? ' ✓' : ''}</td>
              <td>{m.fondo}</td>
              <td className={`derecha ${m.tipo === 'egreso' ? 'egreso' : ''}`}>{m.tipo === 'egreso' ? '−' : ''}{pesos(m.monto)}</td>
              <td onClick={(e) => e.stopPropagation()}>
                {m.tipo === 'ingreso' && <Link to={`/imprimir/recibo/${m.id}`}>Recibo</Link>}
                {m.soporte && <> <a href={m.soporte} target="_blank" rel="noreferrer">Soporte</a></>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {lista.length === 0 && <p className="nota">No hay movimientos en {nombreMes(mes)}.</p>}
    </>
  )
}

/** Fondo de la lista que coincide con el nombre (sin tildes ni mayúsculas), o el primero. */
function fondoParecido(fondos: string[], ...pistas: RegExp[]): string {
  for (const p of pistas) {
    const f = fondos.find((x) => p.test(x.normalize('NFD').replace(/[\u0300-\u036f]/g, '')))
    if (f) return f
  }
  return fondos[0] ?? 'General'
}

interface Gasto { valor: string; responsable: string; concepto: string; fondo: string }

/**
 * Registro rápido de un culto: ofrenda, diezmo y protemplo, en efectivo y por Nequi, cada uno a su fondo,
 * y hasta cuatro gastos con su valor, responsable y fondo. Solo valores, sin nombres de quien aporta.
 */
function OfrendasCulto({ volver }: { volver: () => void }) {
  const { usuario } = useSesion()
  const config = useConfigTesoreria()
  const cultos = useCultos()
  const cierres = useCierres()
  const hoy = fechaLocal()
  const recientes = cultos.filter((c) => c.fecha <= hoy).slice(-4).reverse()
  const [cultoId, setCultoId] = useState(recientes[0]?.id ?? '')
  const general = fondoParecido(config.fondos, /general/i)
  const templo = fondoParecido(config.fondos, /protemplo/i, /templo/i, /construcci/i)
  const [valores, setValores] = useState<Record<string, string>>({})
  const [fondos, setFondos] = useState<{ ofrenda?: string; diezmo?: string; protemplo?: string }>({})
  const [gastos, setGastos] = useState<Gasto[]>(() => Array.from({ length: 4 }, () => ({ valor: '', responsable: '', concepto: '', fondo: '' })))
  const [error, setError] = useState('')
  const culto = cultos.find((c) => c.id === cultoId)

  const RENGLONES = [
    { clave: 'ofrenda', nombre: 'Ofrenda', categoria: 'Ofrenda', fondo: fondos.ofrenda ?? general },
    { clave: 'diezmo', nombre: 'Diezmo', categoria: 'Diezmo', fondo: fondos.diezmo ?? general },
    { clave: 'protemplo', nombre: 'Protemplo', categoria: 'Protemplo', fondo: fondos.protemplo ?? templo }
  ] as const

  const lineas = (): Omit<Movimiento, 'id'>[] => {
    if (!culto) return []
    const base = {
      fecha: culto.fecha, personaId: null, tercero: '', soporte: '', conciliado: false, cultoId: culto.id,
      creadoPor: usuario?.nombre ?? '', creadoEn: Date.now()
    }
    const etiqueta = `Culto ${culto.tipo === 'domingo' ? 'del domingo' : 'del miércoles'}`
    const r: Omit<Movimiento, 'id'>[] = []
    for (const g of RENGLONES) {
      for (const medio of ['efectivo', 'nequi'] as const) {
        const monto = leerPesos(valores[`${g.clave}-${medio}`] ?? '')
        if (monto > 0) r.push({ ...base, tipo: 'ingreso', categoria: g.categoria, fondo: g.fondo, medio, monto, descripcion: `${etiqueta}, ${g.nombre.toLowerCase()}, ${medio === 'nequi' ? 'Nequi' : 'efectivo'}` })
      }
    }
    const categoriaGasto = config.categoriasEgreso.find((c) => /otro/i.test(c)) ?? config.categoriasEgreso[0] ?? 'Otro egreso'
    for (const g of gastos) {
      const monto = leerPesos(g.valor)
      if (monto <= 0) continue
      const responsable = g.responsable.trim().slice(0, 120)
      r.push({
        ...base, tipo: 'egreso', categoria: categoriaGasto, fondo: g.fondo || general, medio: 'efectivo', monto, tercero: responsable,
        descripcion: [`Gasto del ${etiqueta.toLowerCase()}`, g.concepto.trim(), responsable && `responsable: ${responsable}`].filter(Boolean).join(' · ').slice(0, 500)
      })
    }
    return r
  }
  const todas = lineas()
  const ingresos = todas.filter((m) => m.tipo === 'ingreso').reduce((s, m) => s + m.monto, 0)
  const egresos = todas.filter((m) => m.tipo === 'egreso').reduce((s, m) => s + m.monto, 0)
  const gastoSinResponsable = gastos.some((g) => leerPesos(g.valor) > 0 && !g.responsable.trim())

  async function guardar() {
    if (!culto) return
    if (cierres.some((c) => c.id === mesDe(culto.fecha))) return alert('Ese mes ya está cerrado.')
    if (gastoSinResponsable) return setError('Cada gasto necesita su responsable.')
    setError('')
    await guardarMovimientos(todas)
    volver()
  }

  const campo = (clave: string) => (
    <input inputMode="numeric" value={valores[clave] ?? ''} placeholder="0" onChange={(e) => setValores({ ...valores, [clave]: e.target.value })} />
  )
  const selectorFondo = (valor: string, cambiar: (f: string) => void) => (
    <select value={valor} onChange={(e) => cambiar(e.target.value)}>
      {config.fondos.map((f) => <option key={f} value={f}>{f}</option>)}
    </select>
  )

  return (
    <div className="formulario ofrendas-culto">
      <h1>Ofrendas del culto</h1>
      <label>Culto
        <select value={cultoId} onChange={(e) => setCultoId(e.target.value)}>
          {recientes.map((c) => <option key={c.id} value={c.id}>{c.tipo === 'domingo' ? 'Domingo' : 'Miércoles'} {c.fecha}</option>)}
        </select>
      </label>

      <table className="tabla tabla-ofrendas">
        <thead><tr><th /><th>Efectivo</th><th>Nequi</th><th>Fondo</th></tr></thead>
        <tbody>
          {RENGLONES.map((g) => (
            <tr key={g.clave} className="sin-hover">
              <th scope="row">{g.nombre}</th>
              <td>{campo(`${g.clave}-efectivo`)}</td>
              <td>{campo(`${g.clave}-nequi`)}</td>
              <td>{selectorFondo(g.fondo, (f) => setFondos({ ...fondos, [g.clave]: f }))}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Gastos</h2>
      <table className="tabla tabla-ofrendas">
        <thead><tr><th>Valor</th><th>Responsable</th><th>En qué (opcional)</th><th>Fondo</th></tr></thead>
        <tbody>
          {gastos.map((g, i) => {
            const cambiar = (c: Partial<Gasto>) => setGastos(gastos.map((x, k) => (k === i ? { ...x, ...c } : x)))
            return (
              <tr key={i} className="sin-hover">
                <td><input inputMode="numeric" value={g.valor} placeholder="0" onChange={(e) => cambiar({ valor: e.target.value })} /></td>
                <td><input value={g.responsable} maxLength={120} placeholder="Quién gastó" onChange={(e) => cambiar({ responsable: e.target.value })} /></td>
                <td><input value={g.concepto} maxLength={200} placeholder="Aseo, refrigerio…" onChange={(e) => cambiar({ concepto: e.target.value })} /></td>
                <td>{selectorFondo(g.fondo || general, (f) => cambiar({ fondo: f }))}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="nota">Los gastos salen del efectivo del culto.</p>

      <p>Ingresos: <strong>{pesos(ingresos)}</strong> · Gastos: <strong>{pesos(egresos)}</strong> · Queda: <strong>{pesos(ingresos - egresos)}</strong> · {todas.length} movimientos</p>
      {recientes.length === 0 && <p className="error">No hay cultos pasados. Créelos en Cultos.</p>}
      {error && <p className="error">{error}</p>}
      <div className="fila">
        <button disabled={!culto || todas.length === 0} onClick={() => void guardar()}>Guardar</button>
        <button className="secundario" onClick={volver}>Cancelar</button>
      </div>
    </div>
  )
}

function ConfigurarTesoreria({ volver }: { volver: () => void }) {
  const actual = useConfigTesoreria()
  const { usuario } = useSesion()
  const esPastor = usuario?.roles.includes('pastor') ?? false
  const [texto, setTexto] = useState<{ fondos: string; ingreso: string; egreso: string } | null>(null)
  const [saldos, setSaldos] = useState<Record<string, { monto: string; fecha: string }> | null>(null)
  const t = texto ?? { fondos: actual.fondos.join('\n'), ingreso: actual.categoriasIngreso.join('\n'), egreso: actual.categoriasEgreso.join('\n') }
  const lineas = (x: string) => [...new Set(x.split('\n').map((l) => l.trim()).filter(Boolean))]
  const fondos = lineas(t.fondos)
  const s = saldos ?? Object.fromEntries(Object.entries(actual.saldosIniciales).map(([k, v]) => [k, { monto: String(v.monto), fecha: v.fecha }]))

  async function guardar() {
    const nueva: ConfigTesoreria = {
      fondos: fondos.length ? fondos : CONFIG_TESORERIA_INICIAL.fondos,
      categoriasIngreso: lineas(t.ingreso),
      categoriasEgreso: lineas(t.egreso),
      saldosIniciales: Object.fromEntries(fondos.filter((f) => s[f]?.fecha).map((f) => [f, { monto: leerPesos(s[f].monto), fecha: s[f].fecha }]))
    }
    await guardarConfig('config/tesoreria', nueva)
    volver()
  }

  return (
    <div className="formulario">
      <h1>Fondos y categorías</h1>
      {!esPastor && <p className="nota">Solo el pastor puede cambiar esta configuración.</p>}
      <div className="fila arriba">
        <label>Fondos (uno por línea)<textarea rows={5} value={t.fondos} disabled={!esPastor} onChange={(e) => setTexto({ ...t, fondos: e.target.value })} /></label>
        <label>Categorías de ingreso<textarea rows={8} value={t.ingreso} disabled={!esPastor} onChange={(e) => setTexto({ ...t, ingreso: e.target.value })} /></label>
        <label>Categorías de egreso<textarea rows={8} value={t.egreso} disabled={!esPastor} onChange={(e) => setTexto({ ...t, egreso: e.target.value })} /></label>
      </div>
      <h2>Saldo inicial de cada fondo</h2>
      <p className="nota">Lo que había en cada fondo al terminar el día indicado. La app suma y resta los movimientos de los días siguientes.</p>
      {fondos.map((f) => (
        <div key={f} className="fila">
          <strong className="corto-ancho">{f}</strong>
          <label>Saldo<input inputMode="numeric" disabled={!esPastor} value={s[f]?.monto ?? ''} onChange={(e) => setSaldos({ ...s, [f]: { fecha: s[f]?.fecha ?? fechaLocal(), monto: e.target.value } })} /></label>
          <label>Al día<input type="date" disabled={!esPastor} value={s[f]?.fecha ?? ''} onChange={(e) => setSaldos({ ...s, [f]: { monto: s[f]?.monto ?? '0', fecha: e.target.value } })} /></label>
        </div>
      ))}
      <div className="fila">
        {esPastor && <button onClick={() => void guardar()}>Guardar</button>}
        <button className="secundario" onClick={volver}>Volver</button>
      </div>
    </div>
  )
}
