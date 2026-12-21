import { useMemo } from 'react'
import { useAsistencias, useMovimientos, usePersonas, useSeguimientos } from '../lib/datos'
import { mesDe, nombreMes, pesos } from '../lib/dinero'
import { fechaLocal } from '../lib/plantillas'
import { tieneRol } from '../lib/roles'
import { useSesion } from '../lib/sesion'
import { ESTADOS_PERSONA } from '../lib/tipos'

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

export default function Informes() {
  const { usuario } = useSesion()
  const verPersonas = tieneRol(usuario, 'secretaria', 'bienvenida', 'tesoreria', 'oracion')
  const verTesoreria = tieneRol(usuario, 'tesoreria')
  const verSeguimientos = tieneRol(usuario, 'bienvenida')
  const meses = useMemo(() => ultimosMeses(12), [])
  const hoy = fechaLocal()

  const personas = usePersonas(verPersonas)
  const asistencias = useAsistencias()
  const seguimientos = useSeguimientos(verSeguimientos ? usuario?.uid : undefined, true)
  const movs = useMovimientos(`${meses[0]}-01`, hoy, verTesoreria)

  const porEstado = ESTADOS_PERSONA.map((e) => [e[0].toUpperCase() + e.slice(1), personas.filter((p) => p.estado === e).length] as [string, number])
  const nuevas = meses.map((m) => [corto(m), personas.filter((p) => mesDe(fechaLocal(new Date(p.creadoEn))) === m).length] as [string, number])
  const año = hoy.slice(0, 4)
  const bautizados = personas.filter((p) => p.fechaBautismo?.startsWith(año)).length

  const promedio = (dia: number) => meses.slice(-6).map((m) => {
    const lista = asistencias.filter((a) => a.tipo === 'culto' && mesDe(a.fecha) === m && new Date(`${a.fecha}T12:00`).getDay() === dia)
    const total = lista.reduce((s, a) => s + a.adultos + a.ninos + a.visitantes, 0)
    return [corto(m), lista.length ? Math.round(total / lista.length) : 0] as [string, number]
  })
  const visitantesMes = meses.slice(-6).map((m) => [corto(m), asistencias.filter((a) => a.tipo === 'culto' && mesDe(a.fecha) === m).reduce((s, a) => s + a.visitantes, 0)] as [string, number])

  const pendientes = seguimientos.filter((s) => s.estado === 'pendiente')
  const porResponsable = Object.entries(
    pendientes.reduce<Record<string, { total: number; vencidos: number }>>((r, s) => {
      const x = (r[s.responsableNombre || 'Sin responsable'] ??= { total: 0, vencidos: 0 })
      x.total++
      if (s.fecha < hoy) x.vencidos++
      return r
    }, {})
  ).sort((a, b) => b[1].vencidos - a[1].vencidos)

  const ingresosMes = meses.map((m) => [corto(m), movs.filter((x) => x.tipo === 'ingreso' && mesDe(x.fecha) === m).reduce((s, x) => s + x.monto, 0)] as [string, number])
  const egresosMes = meses.map((m) => [corto(m), movs.filter((x) => x.tipo === 'egreso' && mesDe(x.fecha) === m).reduce((s, x) => s + x.monto, 0)] as [string, number])
  const diezmantes = meses.slice(-3).map((m) => [corto(m), new Set(movs.filter((x) => x.categoria === 'Diezmo' && x.personaId && mesDe(x.fecha) === m).map((x) => x.personaId)).size] as [string, number])

  return (
    <>
      <h1>Informes</h1>
      {verPersonas && (
        <section>
          <h2>Personas</h2>
          <div className="mosaico">
            <div className="tarjeta"><small className="nota">Personas registradas</small><div className="cifra">{personas.length}</div></div>
            <div className="tarjeta"><small className="nota">Bautizados en {año}</small><div className="cifra">{bautizados}</div></div>
            <div className="tarjeta"><small className="nota">Con autorización de datos</small><div className="cifra">{personas.filter((p) => p.autorizaDatos).length}</div></div>
          </div>
          <div className="mosaico">
            <div className="tarjeta"><h3>Por estado</h3><Barras filas={porEstado} /></div>
            <div className="tarjeta"><h3>Registradas cada mes</h3><Barras filas={nuevas} /></div>
          </div>
        </section>
      )}

      <section>
        <h2>Asistencia</h2>
        <div className="mosaico">
          <div className="tarjeta"><h3>Promedio los domingos</h3><Barras filas={promedio(0)} /></div>
          <div className="tarjeta"><h3>Promedio los miércoles</h3><Barras filas={promedio(3)} /></div>
          <div className="tarjeta"><h3>Visitantes en el mes</h3><Barras filas={visitantesMes} /></div>
        </div>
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
          <div className="mosaico">
            <div className="tarjeta"><h3>Ingresos por mes</h3><Barras filas={ingresosMes} formato={pesos} /></div>
            <div className="tarjeta"><h3>Egresos por mes</h3><Barras filas={egresosMes} formato={pesos} /></div>
            <div className="tarjeta"><h3>Personas que diezmaron con nombre</h3><Barras filas={diezmantes} /></div>
          </div>
        </section>
      )}
    </>
  )
}
