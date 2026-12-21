const formato = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 })

/** $ 1.250.000 */
export const pesos = (n: number): string => formato.format(Math.round(n))

/** Lee "1.250.000", "1250000" o "$ 1.250.000,00" como número entero de pesos. */
export function leerPesos(texto: string): number {
  const limpio = texto.replace(/[^\d,.-]/g, '')
  // En Colombia el punto separa miles y la coma los decimales.
  const sinMiles = limpio.replace(/\.(?=\d{3}(\D|$))/g, '')
  const n = Number(sinMiles.replace(',', '.'))
  return Number.isFinite(n) ? Math.round(n) : 0
}

export const mesDe = (fecha: string): string => fecha.slice(0, 7)

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
export const nombreMes = (mes: string): string => `${MESES[Number(mes.slice(5, 7)) - 1]} de ${mes.slice(0, 4)}`
