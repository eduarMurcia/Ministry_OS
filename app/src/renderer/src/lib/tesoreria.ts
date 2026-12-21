// Cálculos de tesorería que comparten Tesorería, Cierre de mes, Informes e Impresión.
import type { ConfigTesoreria, Movimiento } from './tipos'

export const finDeMes = (mes: string): string => {
  const [a, m] = mes.split('-').map(Number)
  return `${mes}-${String(new Date(a, m, 0).getDate()).padStart(2, '0')}`
}

export const mesAnterior = (mes: string): string => {
  const [a, m] = mes.split('-').map(Number)
  return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, '0')}`
}

/**
 * Saldo de cada fondo hasta una fecha: saldo inicial + ingresos − egresos posteriores a la
 * fecha del saldo inicial (el saldo inicial es al final de ese día).
 */
export function saldosPorFondo(config: ConfigTesoreria, movimientos: Movimiento[], hasta?: string): Record<string, number> {
  const saldos: Record<string, number> = {}
  const fondos = new Set([...config.fondos, ...movimientos.map((m) => m.fondo)])
  for (const f of fondos) {
    const ini = config.saldosIniciales[f]
    saldos[f] = (ini?.monto ?? 0) + movimientos
      .filter((m) => m.fondo === f && (!ini || m.fecha > ini.fecha) && (!hasta || m.fecha <= hasta))
      .reduce((s, m) => s + (m.tipo === 'ingreso' ? m.monto : -m.monto), 0)
  }
  return saldos
}

export function sumarPor(movimientos: Movimiento[], clave: (m: Movimiento) => string): Record<string, number> {
  const r: Record<string, number> = {}
  for (const m of movimientos) r[clave(m)] = (r[clave(m)] ?? 0) + (m.tipo === 'ingreso' ? m.monto : -m.monto)
  return r
}

export const totalDe = (movimientos: Movimiento[], tipo: 'ingreso' | 'egreso'): number =>
  movimientos.filter((m) => m.tipo === tipo).reduce((s, m) => s + m.monto, 0)

/** Una línea del extracto del banco o de Nequi, ya leída. Valor positivo = entró plata. */
export interface LineaExtracto {
  fecha: string
  valor: number
  descripcion: string
}

const dias = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 86400000

/**
 * Empareja cada línea del extracto con un movimiento del mismo medio, mismo valor y fecha a
 * dos días o menos. Cada movimiento se usa una sola vez; se prefiere el de fecha más cercana.
 */
export function emparejar(lineas: LineaExtracto[], movimientos: Movimiento[]): { pares: [LineaExtracto, Movimiento][]; sueltas: LineaExtracto[] } {
  const usados = new Set<string>()
  const pares: [LineaExtracto, Movimiento][] = []
  const sueltas: LineaExtracto[] = []
  for (const l of lineas) {
    const tipo = l.valor >= 0 ? 'ingreso' : 'egreso'
    const candidato = movimientos
      .filter((m) => !usados.has(m.id) && m.tipo === tipo && m.monto === Math.abs(l.valor) && dias(m.fecha, l.fecha) <= 2)
      .sort((a, b) => dias(a.fecha, l.fecha) - dias(b.fecha, l.fecha))[0]
    if (candidato) { usados.add(candidato.id); pares.push([l, candidato]) }
    else sueltas.push(l)
  }
  return { pares, sueltas }
}

/** Convierte fechas como 05/12/2026, 2026-12-05 o 5-12-26 a AAAA-MM-DD (día primero, como en Colombia). */
export function leerFecha(texto: string): string | null {
  const t = texto.trim().slice(0, 10)
  let m = t.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/)
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`
  m = t.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})/)
  if (m) {
    const año = m[3].length === 2 ? `20${m[3]}` : m[3]
    return `${año}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`
  }
  return null
}
