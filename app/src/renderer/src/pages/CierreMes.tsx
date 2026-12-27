import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { cerrarMes, marcarConciliados, reabrirMes, useCierres, useConfigTesoreria, useMovimientos, useMovimientosHasta, usePersonas } from '../lib/datos'
import { descargarCSV, leerCSV } from '../lib/csv'
import { leerPesos, mesDe, nombreMes, pesos } from '../lib/dinero'
import { fechaLocal } from '../lib/plantillas'
import { useSesion } from '../lib/sesion'
import { tieneRol } from '../lib/roles'
import { emparejar, finDeMes, leerFecha, mesAnterior, saldosPorFondo, sumarPor, totalDe, type LineaExtracto } from '../lib/tesoreria'
import { MEDIOS, NOMBRE_MEDIO, type Medio, type Movimiento } from '../lib/tipos'

interface Extracto {
  medio: Medio
  filas: string[][]
  colFecha: number
  colValor: number
  colSalida: number // -1 = no hay columna aparte para salidas
  colDescripcion: number
}

export default function CierreMes() {
  const { usuario } = useSesion()
  const esPastor = usuario?.roles.includes('pastor') ?? false
  const config = useConfigTesoreria()
  const cierres = useCierres()
  // Los aportes nuevos no llevan nombre; los viejos lo muestran solo a quien puede ver personas.
  const personas = usePersonas(tieneRol(usuario, 'secretaria', 'bienvenida'))
  const [mes, setMes] = useState(mesAnterior(mesDe(fechaLocal())))
  const movs = useMovimientos(`${mes}-01`, finDeMes(mes))
  const hastaFin = useMovimientosHasta(finDeMes(mes))
  const cierre = cierres.find((c) => c.id === mes)
  const [extracto, setExtracto] = useState<Extracto | null>(null)
  const [resultado, setResultado] = useState<{ pares: [LineaExtracto, Movimiento][]; sueltas: LineaExtracto[] } | null>(null)
  const [ocupado, setOcupado] = useState(false)

  const ingresos = totalDe(movs, 'ingreso')
  const egresos = totalDe(movs, 'egreso')
  const porCatIngreso = sumarPor(movs.filter((m) => m.tipo === 'ingreso'), (m) => m.categoria)
  const porCatEgreso = sumarPor(movs.filter((m) => m.tipo === 'egreso'), (m) => m.categoria)
  const porMedio = sumarPor(movs, (m) => NOMBRE_MEDIO[m.medio])
  const saldos = useMemo(() => saldosPorFondo(config, hastaFin, finDeMes(mes)), [config, hastaFin, mes])
  const sinConciliar = movs.filter((m) => m.medio !== 'efectivo' && !m.conciliado)
  const nombre = (id: string | null) => {
    const p = personas.find((x) => x.id === id)
    return p ? `${p.nombres} ${p.apellidos}`.trim() : ''
  }

  async function abrirExtracto(archivo: File, medio: Medio) {
    const filas = leerCSV(await archivo.text())
    if (filas.length < 2) return alert('El archivo no tiene filas.')
    const enc = filas[0].map((e) => e.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase())
    const buscar = (...p: string[]) => enc.findIndex((e) => p.some((x) => e.includes(x)))
    const colFecha = Math.max(0, buscar('fecha', 'date'))
    const colSalida = buscar('debito', 'retiro', 'salida', 'cargo')
    const credito = buscar('credito', 'abono', 'entrada', 'deposito')
    const colValor = credito >= 0 ? credito : Math.max(0, buscar('valor', 'monto', 'importe', 'amount'))
    const colDescripcion = Math.max(0, buscar('descripcion', 'concepto', 'detalle', 'referencia'))
    setExtracto({ medio, filas, colFecha, colValor, colSalida: credito >= 0 ? colSalida : -1, colDescripcion })
    setResultado(null)
  }

  function lineasDelExtracto(e: Extracto): LineaExtracto[] {
    return e.filas.slice(1).flatMap((f) => {
      const fecha = leerFecha(f[e.colFecha] ?? '')
      if (!fecha || mesDe(fecha) !== mes) return []
      const texto = (f[e.colValor] ?? '').trim()
      let valor = (texto.startsWith('-') ? -1 : 1) * leerPesos(texto)
      if (e.colSalida >= 0 && leerPesos(f[e.colSalida] ?? '') > 0) valor = -leerPesos(f[e.colSalida])
      return valor === 0 ? [] : [{ fecha, valor, descripcion: f[e.colDescripcion] ?? '' }]
    })
  }

  function comparar() {
    if (!extracto) return
    const lineas = lineasDelExtracto(extracto)
    setResultado(emparejar(lineas, movs.filter((m) => m.medio === extracto.medio)))
  }

  async function confirmarConciliacion() {
    if (!resultado) return
    setOcupado(true)
    await marcarConciliados(resultado.pares.map(([, m]) => m.id), true)
    setOcupado(false)
    setExtracto(null)
    setResultado(null)
  }

  async function cerrar() {
    if (sinConciliar.length && !confirm(`Hay ${sinConciliar.length} movimientos de banco o Nequi sin conciliar. ¿Cerrar ${nombreMes(mes)} de todos modos?`)) return
    if (!confirm(`Al cerrar ${nombreMes(mes)} sus movimientos ya no se pueden cambiar. Solo el pastor puede reabrirlo. ¿Cerrar?`)) return
    await cerrarMes({
      id: mes, ingresos, egresos,
      porCategoria: sumarPor(movs, (m) => m.categoria),
      porMedio, saldos, sinConciliar: sinConciliar.length,
      cerradoPor: usuario?.nombre ?? '', cerradoEn: Date.now()
    })
  }

  function exportar() {
    const filas: (string | number)[][] = [['Fecha', 'Tipo', 'Categoría', 'Fondo', 'Medio', 'Valor', 'Aportante o beneficiario', 'Descripción', 'Soporte', 'Conciliado']]
    for (const m of [...movs].sort((a, b) => a.fecha.localeCompare(b.fecha))) {
      filas.push([m.fecha, m.tipo, m.categoria, m.fondo, NOMBRE_MEDIO[m.medio], m.tipo === 'egreso' ? -m.monto : m.monto,
        m.tipo === 'ingreso' ? nombre(m.personaId) : m.tercero, m.descripcion, m.soporte, m.conciliado ? 'sí' : 'no'])
    }
    descargarCSV(`movimientos-${mes}.csv`, filas)
  }

  if (extracto) {
    const enc = extracto.filas[0]
    const col = (valor: number, cambiar: (n: number) => void, opcional = false) => (
      <select value={valor} onChange={(e) => { cambiar(Number(e.target.value)); setResultado(null) }}>
        {opcional && <option value={-1}>(no hay)</option>}
        {enc.map((e, i) => <option key={i} value={i}>{e || `Columna ${i + 1}`}</option>)}
      </select>
    )
    return (
      <div className="formulario">
        <h1>Conciliar {NOMBRE_MEDIO[extracto.medio]} · {nombreMes(mes)}</h1>
        <p className="nota">Revise qué columna del extracto es cada dato. Se usan solo las líneas de {nombreMes(mes)}.</p>
        <div className="fila">
          <label>Fecha{col(extracto.colFecha, (n) => setExtracto({ ...extracto, colFecha: n }))}</label>
          <label>Valor o entradas{col(extracto.colValor, (n) => setExtracto({ ...extracto, colValor: n }))}</label>
          <label>Salidas (si van aparte){col(extracto.colSalida, (n) => setExtracto({ ...extracto, colSalida: n }), true)}</label>
          <label>Descripción{col(extracto.colDescripcion, (n) => setExtracto({ ...extracto, colDescripcion: n }))}</label>
        </div>
        <div className="fila">
          <button onClick={comparar}>Comparar con lo registrado</button>
          <button className="secundario" onClick={() => setExtracto(null)}>Cancelar</button>
        </div>
        {resultado && (
          <>
            <h2>Coinciden ({resultado.pares.length})</h2>
            <table className="tabla">
              <thead><tr><th>Extracto</th><th>Registrado en la app</th><th className="derecha">Valor</th></tr></thead>
              <tbody>
                {resultado.pares.map(([l, m], i) => (
                  <tr key={i} className="sin-hover">
                    <td>{l.fecha} · {l.descripcion}</td>
                    <td>{m.fecha} · {m.categoria} {m.tipo === 'ingreso' ? nombre(m.personaId) : m.tercero}</td>
                    <td className="derecha">{pesos(l.valor)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <h2>En el extracto pero no en la app ({resultado.sueltas.length})</h2>
            {resultado.sueltas.length === 0 ? <p className="nota">Ninguna.</p> : (
              <>
                <p className="nota">Regístrelas en Tesorería (por ejemplo, comisiones del banco o consignaciones sin anotar) y vuelva a comparar.</p>
                <ul className="lista-simple">
                  {resultado.sueltas.map((l, i) => <li key={i}>{l.fecha} · {pesos(l.valor)} · {l.descripcion}</li>)}
                </ul>
              </>
            )}
            <div className="fila">
              <button disabled={ocupado || resultado.pares.length === 0} onClick={() => void confirmarConciliacion()}>Marcar {resultado.pares.length} como conciliados</button>
            </div>
          </>
        )}
      </div>
    )
  }

  const tablaSuma = (titulo: string, datos: Record<string, number>) => (
    <div className="tarjeta">
      <h2>{titulo}</h2>
      <table className="tabla compacta">
        <tbody>
          {Object.entries(datos).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).map(([k, v]) => (
            <tr key={k} className="sin-hover"><td>{k}</td><td className="derecha">{pesos(Math.abs(v))}</td></tr>
          ))}
        </tbody>
      </table>
      {Object.keys(datos).length === 0 && <p className="nota">Nada.</p>}
    </div>
  )

  return (
    <>
      <div className="fila">
        <h1>Cierre de mes</h1>
        <span className="espacio" />
        <Link className="boton secundario" to="/tesoreria">Volver a Tesorería</Link>
      </div>
      <div className="fila">
        <label className="corto-ancho">Mes<input type="month" value={mes} onChange={(e) => { if (e.target.value) { setMes(e.target.value); setExtracto(null) } }} /></label>
        <span className="espacio" />
        {cierre ? (
          <>
            <span className="etiqueta">Cerrado por {cierre.cerradoPor} el {new Date(cierre.cerradoEn).toLocaleDateString('es-CO')}</span>
            {esPastor && <button className="secundario" onClick={() => { if (confirm(`¿Reabrir ${nombreMes(mes)}? Se podrán cambiar sus movimientos otra vez.`)) void reabrirMes(mes) }}>Reabrir</button>}
          </>
        ) : (
          <button disabled={movs.length === 0} onClick={() => void cerrar()}>Cerrar {nombreMes(mes)}</button>
        )}
      </div>

      <div className="mosaico">
        <div className="tarjeta"><small className="nota">Ingresos</small><div className="cifra">{pesos(ingresos)}</div></div>
        <div className="tarjeta"><small className="nota">Egresos</small><div className="cifra">{pesos(egresos)}</div></div>
        <div className="tarjeta"><small className="nota">Resultado del mes</small><div className="cifra">{pesos(ingresos - egresos)}</div></div>
        <div className="tarjeta"><small className="nota">Banco y Nequi sin conciliar</small><div className="cifra">{sinConciliar.length}</div></div>
      </div>

      <div className="mosaico">
        {tablaSuma('Ingresos por categoría', porCatIngreso)}
        {tablaSuma('Egresos por categoría', porCatEgreso)}
        {tablaSuma(`Saldo de cada fondo al ${finDeMes(mes)}`, saldos)}
        {tablaSuma('Neto por medio', porMedio)}
      </div>

      <h2>Conciliación</h2>
      <p className="nota">Descargue el extracto del mes en CSV o Excel guardado como CSV desde el banco o Nequi y ábralo aquí. Si Nequi solo le da el extracto en PDF, marque cada movimiento a mano en la lista de abajo.</p>
      {!cierre && (
        <div className="fila">
          {MEDIOS.filter((m) => m !== 'efectivo').map((m) => (
            <label key={m} className="boton secundario">
              Abrir extracto de {NOMBRE_MEDIO[m]}
              <input type="file" accept=".csv,text/csv" className="oculto" onChange={(e) => { const f = e.target.files?.[0]; if (f) void abrirExtracto(f, m); e.target.value = '' }} />
            </label>
          ))}
        </div>
      )}
      {sinConciliar.length > 0 && (
        <table className="tabla">
          <thead><tr><th>Fecha</th><th>Medio</th><th>Categoría</th><th>Quién</th><th className="derecha">Valor</th><th /></tr></thead>
          <tbody>
            {sinConciliar.map((m) => (
              <tr key={m.id} className="sin-hover">
                <td>{m.fecha}</td><td>{NOMBRE_MEDIO[m.medio]}</td><td>{m.categoria}</td>
                <td>{m.tipo === 'ingreso' ? nombre(m.personaId) : m.tercero}</td>
                <td className="derecha">{m.tipo === 'egreso' ? '−' : ''}{pesos(m.monto)}</td>
                <td>{!cierre && <button className="secundario" onClick={() => void marcarConciliados([m.id], true)}>Conciliado</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h2>Para el contador</h2>
      <div className="fila">
        <button className="secundario" disabled={movs.length === 0} onClick={exportar}>Descargar movimientos (CSV)</button>
        <Link className="boton secundario" to={`/imprimir/informe/${mes}`}>Informe mensual para imprimir</Link>
      </div>
      <p className="nota">El informe sirve para la junta y el contador. No reemplaza la contabilidad formal ni los certificados tributarios.</p>
    </>
  )
}
