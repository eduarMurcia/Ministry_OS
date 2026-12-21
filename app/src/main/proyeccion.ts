// Estado de lo que se proyecta. Vive en el proceso principal para que la ventana del PC,
// la pantalla del proyector y el celular de control remoto vean y muevan lo mismo.

export interface Diapositiva {
  texto: string
  /** Estrofa 1, Coro, Aviso… */
  etiqueta: string
}

export type ModoPantalla = 'diapositiva' | 'negro' | 'logo'

export interface EstadoProyeccion {
  titulo: string
  diapositivas: Diapositiva[]
  indice: number
  modo: ModoPantalla
  /** Texto grande para la pantalla de espera (nombre de la iglesia). */
  logo: string
  /** Dónde está la pantalla propia: en el proyector, en una ventana, o cerrada. */
  pantalla: 'proyector' | 'ventana' | 'cerrada'
}

let estado: EstadoProyeccion = { titulo: '', diapositivas: [], indice: 0, modo: 'logo', logo: '', pantalla: 'cerrada' }
let alCambiar: (e: EstadoProyeccion) => void = () => {}

export const estadoProyeccion = (): EstadoProyeccion => estado
export function alCambiarProyeccion(fn: (e: EstadoProyeccion) => void): void {
  alCambiar = fn
}
function cambiar(c: Partial<EstadoProyeccion>): EstadoProyeccion {
  estado = { ...estado, ...c }
  alCambiar(estado)
  return estado
}

const texto = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '')

/** Carga una serie de diapositivas (un himno, un texto, los avisos) y muestra la primera o la indicada. */
export function cargar(datos: { titulo?: unknown; diapositivas?: unknown; indice?: unknown }): EstadoProyeccion {
  const lista = Array.isArray(datos.diapositivas) ? datos.diapositivas.slice(0, 300) : []
  const diapositivas = lista.map((d) => ({ texto: texto(d?.texto, 3000), etiqueta: texto(d?.etiqueta, 60) }))
  const indice = Number.isInteger(datos.indice) ? Math.min(Math.max(datos.indice as number, 0), Math.max(diapositivas.length - 1, 0)) : 0
  return cambiar({ titulo: texto(datos.titulo, 200), diapositivas, indice, modo: diapositivas.length ? 'diapositiva' : 'logo' })
}

export function ir(indice: number): EstadoProyeccion {
  if (!Number.isInteger(indice) || indice < 0 || indice >= estado.diapositivas.length) return estado
  return cambiar({ indice, modo: 'diapositiva' })
}
export const siguiente = (): EstadoProyeccion => (estado.modo !== 'diapositiva' && estado.diapositivas.length ? cambiar({ modo: 'diapositiva' }) : ir(estado.indice + 1))
export const anterior = (): EstadoProyeccion => ir(estado.indice - 1)
export function modo(m: unknown): EstadoProyeccion {
  if (m !== 'diapositiva' && m !== 'negro' && m !== 'logo') return estado
  if (m === 'diapositiva' && !estado.diapositivas.length) return estado
  return cambiar({ modo: m })
}
export const ponerLogo = (logo: unknown): EstadoProyeccion => cambiar({ logo: texto(logo, 120) })
export const ponerPantalla = (p: EstadoProyeccion['pantalla']): EstadoProyeccion => cambiar({ pantalla: p })
