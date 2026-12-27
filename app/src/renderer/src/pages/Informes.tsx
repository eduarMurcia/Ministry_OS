import { useMemo, useState } from 'react'
import { useAsistencias, useMovimientos, usePersonas, useSeguimientos } from '../lib/datos'
import { mesDe, nombreMes, pesos } from '../lib/dinero'
import { fechaLocal } from '../lib/plantillas'
import { tieneRol } from '../lib/roles'
import { useSesion } from '../lib/sesion'
import { ESTADOS_PERSONA, FORMACIONES, NOMBRE_FORMACION } from '../lib/tipos'

/** Los últimos `n` meses (AAAA-MM), del más antiguo al actual. */
function ultimosMeses(n: number): string[] {
  const hoy = new Date()
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(hoy.getFullYear(), hoy.getMonth() - (n - 1 - i), 1)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  })
}
const corto = (mes: string) => `${nombreMes(mes).slice(0, 3)} ${mes.slice(2, 4)}`

function Barras({ filas, formato = (n: number) => String(n) }: { filas: [string, number][]; formato?: (n: number) => string }) {
  const max = Math.max(1, ...filas.map(([, v]) => v))
  return (
    <div className="barras">
      {filas.map(([etiqueta, v]) => (
        <div key={etiqueta} className="barra-fila">
          <span>{etiqueta}</span>
          <div className="barra-fondo"><div className="barra-valor" style={{ width: `${(v / max) * 100}%` }} /></div>
          <strong>{formato(v)}</strong>
        </div>
      ))}
    </div>
  )
}

function Cifra({ titulo, valor }: { titulo: string; valor: string | number }) {
  return <div className="tarjeta"><small className="nota">{titulo}</small><div className="cifra">{valor}</div></div>
}

export default function Informes() {
  const { usuario } = useSesion()
  const verPersonas = tieneRol(usuario, 'secretaria', 'bienvenida', 'tesoreria', 'oracion')
  const verTesoreria = tieneRol(usuario, 'tesoreria')
  const verSeguimientos = tieneRol(usuario, 'bienvenida')
  const meses = useMemo(() => ultimosMeses(12), [])
  const hoy = fechaLocal()
  // A simple vista solo el mes elegido (el actual al abrir); "Ver todos los meses" muestra los últimos 12.
  const [mes, setMes] = useState(mesDe(hoy))
  const [verTodos, setVerTodos] = useState(false)

  const personas = usePersonas(verPersonas)
  const asistencias = useAsistencias()
  const seguimientos = useSeguimientos(verSeguimientos ? usuario?.uid : undefined, true)
  const desde = mes < meses[0] ? mes : meses[0]
  const movs = useMovimientos(`${desde}-01`, hoy, verTesoreria)

  const porEstado = ESTADOS_PERSONA.map((e) => [e[0].toUpperCase() + e.slice(1), personas.filter((p) => p.estado === e).length] as [string, number])
  const nuevas = meses.map((m) => [corto(m), personas.filter((p) => mesDe(fechaLocal(new Date(p.creadoEn))) === m).length] as [string, number])
  const año = hoy.slice(0, 4)
  const bautizados = personas.filter((p) => p.fechaBautismo?.startsWith(año)).length

  const promedioDe = (m: string, dia: number) => {
    const lista = asistencias.filter((a) => a.tipo === 'culto' && mesDe(a.fecha) === m && new Date(`${a.fecha}T12:00`).getDay() === dia)
    const total = lista.reduce((s, a) => s + a.adultos + a.ninos + a.visitantes, 0)
    return lista.length ? Math.round(total / lista.length) : 0
  }
  const promedio = (dia: number) => meses.slice(-6).map((m) => [corto(m), promedioDe(m, dia)] as [string, number])
  const visitantesDe = (m: string) => asistencias.filter((a) => a.tipo === 'culto' && mesDe(a.fecha) === m).reduce((s, a) => s + a.visitantes, 0)
  const visitantesMes = meses.slice(-6).map((m) => [corto(m), visitantesDe(m)] as [string, number])

  const pendientes = seguimientos.filter((s) => s.estado === 'pendiente')
  const porResponsable = Object.entries(
    pendientes.reduce<Record<string, { total: number; vencidos: number }>>((r, s) => {
      const x = (r[s.responsableNombre || 'Sin responsable'] ??= { total: 0, vencidos: 0 })
      x.total++
      if (s.fecha < hoy) x.vencidos++
      return r
    }, {})
  ).sort((a, b) => b[1].vencidos - a[1].vencidos)

  const sumaDe = (m: string, tipo: 'ingreso' | 'egreso') => movs.filter((x) => x.tipo === tipo && mesDe(x.fecha) === m).reduce((s, x) => s + x.monto, 0)
  const ingresosMes = meses.map((m) => [corto(m), sumaDe(m, 'ingreso')] as [string, number])
  const egresosMes = meses.map((m) => [corto(m), sumaDe(m, 'egreso')] as [string, number])
  const porCategoria = Object.entries(
    movs.filter((x) => x.tipo === 'ingreso' && mesDe(x.fecha) === mes).reduce<Record<string, number>>((r, x) => {
      r[x.categoria] = (r[x.categoria] ?? 0) + x.monto
      return r
    }, {})
  ).sort((a, b) => b[1] - a[1]) as [string, number][]

  const nombreDelMes = `${nombreMes(mes)} ${mes.slice(0, 4)}`

  return (
    <>
      <div className="fila">
        <h1>Informes</h1>
        <span className="espacio" />
        {!verTodos && (
          <label className="corto-ancho">Mes
            <input type="month" value={mes} max={mesDe(hoy)} onChange={(e) => e.target.value && setMes(e.target.value)} />
          </label>
        )}
        <button className="secundario" onClick={() => setVerTodos(!verTodos)}>{verTodos ? 'Ver solo un mes' : 'Ver todos los meses'}</button>
      </div>
      <p className="nota">{verTodos ? 'Los últimos 12 meses.' : `Mostrando ${nombreDelMes}.`}</p>

      {verPersonas && (
        <section>
          <h2>Personas</h2>
          {verTodos ? (
            <div className="mosaico">
              <div className="tarjeta"><h3>Por estado</h3><Barras filas={porEstado} /></div>
              <div className="tarjeta"><h3>Registradas cada mes</h3><Barras filas={nuevas} /></div>
            </div>
          ) : (
            <div className="mosaico">
              <Cifra titulo="Personas registradas" valor={personas.length} />
              <Cifra titulo={`Nuevas en ${nombreMes(mes)}`} valor={personas.filter((p) => mesDe(fechaLocal(new Date(p.creadoEn))) === mes).length} />
              <Cifra titulo={`Bautizados en ${año}`} valor={bautizados} />
            </div>
          )}
        </section>
      )}

      {verPersonas && personas.some((p) => p.formacion) && (
        <section>
          <h2>Formación</h2>
          <table className="tabla">
            <thead><tr><th>Etapa</th><th className="derecha">Completado</th><th className="derecha">En curso</th></tr></thead>
            <tbody>
              {FORMACIONES.map((f) => (
                <tr key={f} className="sin-hover">
                  <td>{NOMBRE_FORMACION[f]}</td>
                  <td className="derecha">{personas.filter((p) => p.formacion?.[f] === 'completado').length}</td>
                  <td className="derecha">{personas.filter((p) => p.formacion?.[f] === 'en-curso').length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <section>
        <h2>Asistencia</h2>
        {verTodos ? (
          <div className="mosaico">
            <div className="tarjeta"><h3>Promedio los domingos</h3><Barras filas={promedio(0)} /></div>
            <div className="tarjeta"><h3>Promedio los miércoles</h3><Barras filas={promedio(3)} /></div>
            <div className="tarjeta"><h3>Visitantes en el mes</h3><Barras filas={visitantesMes} /></div>
          </div>
        ) : (
          <div className="mosaico">
            <Cifra titulo="Promedio los domingos" valor={promedioDe(mes, 0)} />
            <Cifra titulo="Promedio los miércoles" valor={promedioDe(mes, 3)} />
            <Cifra titulo="Visitantes en el mes" valor={visitantesDe(mes)} />
          </div>
        )}
        {asistencias.length === 0 && <p className="nota">Todavía no hay conteos de asistencia. Se registran en Asistencia.</p>}
      </section>

      {verSeguimientos && (
        <section>
          <h2>Seguimientos pendientes</h2>
          {porResponsable.length === 0 ? <p className="nota">No hay seguimientos pendientes.</p> : (
            <table className="tabla">
              <thead><tr><th>Responsable</th><th className="derecha">Pendientes</th><th className="derecha">Vencidos</th></tr></thead>
              <tbody>
                {porResponsable.map(([nombre, x]) => (
                  <tr key={nombre} className="sin-hover"><td>{nombre}</td><td className="derecha">{x.total}</td><td className={`derecha ${x.vencidos ? 'egreso' : ''}`}>{x.vencidos}</td></tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}

      {verTesoreria && (
        <section>
          <h2>Tesorería</h2>
          {verTodos ? (
            <div className="mosaico">
              <div className="tarjeta"><h3>Ingresos por mes</h3><Barras filas={ingresosMes} formato={pesos} /></div>
              <div className="tarjeta"><h3>Egresos por mes</h3><Barras filas={egresosMes} formato={pesos} /></div>
            </div>
          ) : (
            <>
              <div className="mosaico">
                <Cifra titulo="Ingresos del mes" valor={pesos(sumaDe(mes, 'ingreso'))} />
                <Cifra titulo="Egresos del mes" valor={pesos(sumaDe(mes, 'egreso'))} />
                <Cifra titulo="Diferencia" valor={pesos(sumaDe(mes, 'ingreso') - sumaDe(mes, 'egreso'))} />
              </div>
              {porCategoria.length > 0 && (
                <div className="tarjeta"><h3>Ingresos por categoría</h3><Barras filas={porCategoria} formato={pesos} /></div>
              )}
            </>
          )}
        </section>
      )}
    </>
  )
}
