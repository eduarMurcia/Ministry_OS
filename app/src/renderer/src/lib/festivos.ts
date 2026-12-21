// Festivos de Colombia (Ley 51 de 1983, "Ley Emiliani") y fechas de la Semana Santa.

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const sumar = (d: Date, dias: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + dias)

/** Domingo de Pascua (algoritmo de Meeus/Jones/Butcher, calendario gregoriano). */
export function pascua(año: number): Date {
  const a = año % 19, b = Math.floor(año / 100), c = año % 100, d = Math.floor(b / 4), e = b % 4
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451)
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1
  return new Date(año, mes - 1, dia)
}

/** Pasa la fecha al lunes siguiente si no cae en lunes. */
const alLunes = (d: Date) => sumar(d, (8 - d.getDay()) % 7)

export interface Festivo {
  fecha: string
  nombre: string
  /** true = día festivo (no laboral); false = fecha cristiana que no es festivo (Domingo de Ramos, Pascua). */
  festivo: boolean
}

export function festivosColombia(año: number): Festivo[] {
  const fijo = (mes: number, dia: number, nombre: string): Festivo => ({ fecha: iso(new Date(año, mes - 1, dia)), nombre, festivo: true })
  const lunes = (mes: number, dia: number, nombre: string): Festivo => ({ fecha: iso(alLunes(new Date(año, mes - 1, dia))), nombre, festivo: true })
  const p = pascua(año)
  const desdePascua = (dias: number, nombre: string, festivo = true, moverALunes = false): Festivo =>
    ({ fecha: iso(moverALunes ? alLunes(sumar(p, dias)) : sumar(p, dias)), nombre, festivo })
  return [
    fijo(1, 1, 'Año Nuevo'),
    lunes(1, 6, 'Reyes Magos'),
    lunes(3, 19, 'San José'),
    desdePascua(-7, 'Domingo de Ramos', false),
    desdePascua(-3, 'Jueves Santo'),
    desdePascua(-2, 'Viernes Santo'),
    desdePascua(0, 'Domingo de Resurrección', false),
    fijo(5, 1, 'Día del Trabajo'),
    desdePascua(39, 'Ascensión', true, true),
    desdePascua(60, 'Corpus Christi', true, true),
    desdePascua(68, 'Sagrado Corazón', true, true),
    lunes(6, 29, 'San Pedro y San Pablo'),
    fijo(7, 20, 'Independencia de Colombia'),
    fijo(8, 7, 'Batalla de Boyacá'),
    lunes(8, 15, 'Asunción'),
    lunes(10, 12, 'Día de la Raza'),
    lunes(11, 1, 'Todos los Santos'),
    lunes(11, 11, 'Independencia de Cartagena'),
    fijo(12, 8, 'Inmaculada Concepción'),
    fijo(12, 25, 'Navidad')
  ].sort((a, b) => a.fecha.localeCompare(b.fecha))
}
