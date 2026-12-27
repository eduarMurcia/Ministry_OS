// Cumpleaños y aniversarios (de bodas y de bautismo) que vienen en los próximos días.
import type { Persona } from './tipos'
import { fechaLocal } from './plantillas'

export type TipoFecha = 'cumpleanos' | 'bodas' | 'bautismo'
export const NOMBRE_FECHA: Record<TipoFecha, string> = { cumpleanos: 'Cumpleaños', bodas: 'Aniversario de bodas', bautismo: 'Aniversario de bautismo' }

export interface FechaEspecial {
  persona: Persona
  tipo: TipoFecha
  /** Fecha de este año (o del próximo, si ya pasó), AAAA-MM-DD. */
  fecha: string
  /** Años que cumple; null si la fecha original no tiene un año creíble. */
  anos: number | null
  dias: number
}

/** Cumpleaños MM-DD de una persona: el guardado sin año, o el de la fecha de nacimiento. */
export function cumpleDe(p: Pick<Persona, 'cumpleanos' | 'fechaNacimiento'>): string | null {
  if (p.cumpleanos && /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(p.cumpleanos)) return p.cumpleanos
  return p.fechaNacimiento && /^\d{4}-\d{2}-\d{2}$/.test(p.fechaNacimiento) ? p.fechaNacimiento.slice(5, 10) : null
}

/** Fechas de cumpleaños de una lista de (nombre, MM-DD) dentro de un rango, AAAA-MM-DD (el 29 de febrero cae el 28 si no es bisiesto). */
export function cumpleanosEnRango<T>(gente: { item: T; md: string }[], desde: string, hasta: string): { item: T; fecha: string }[] {
  const r: { item: T; fecha: string }[] = []
  for (let a = Number(desde.slice(0, 4)); a <= Number(hasta.slice(0, 4)); a++) {
    for (const g of gente) {
      const fecha = `${a}-${g.md === '02-29' && !bisiesto(a) ? '02-28' : g.md}`
      if (fecha >= desde && fecha <= hasta) r.push({ item: g.item, fecha })
    }
  }
  return r
}

const IGLESIA = 'la Primera Iglesia Bíblica Bautista de Montenegro'

const bisiesto = (a: number) => (a % 4 === 0 && a % 100 !== 0) || a % 400 === 0

/** Próxima vez que cae el día y mes de `original` a partir de `hoy` (el 29 de febrero cae el 28 en años no bisiestos). */
export function proximaFecha(original: string, hoy: string): string {
  const año = Number(hoy.slice(0, 4))
  const md = original.slice(5, 10)
  const en = (a: number) => `${a}-${md === '02-29' && !bisiesto(a) ? '02-28' : md}`
  return en(año) >= hoy ? en(año) : en(año + 1)
}

const diasEntre = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00`) - Date.parse(`${a}T12:00`)) / 86400000)

export function fechasProximas(personas: Persona[], dias = 7, hoy = fechaLocal()): FechaEspecial[] {
  const r: FechaEspecial[] = []
  for (const p of personas) {
    if (p.estado === 'inactivo') continue
    // Sin año de nacimiento, el cumpleaños va con año 0000: sale igual, sin decir cuántos años cumple.
    const nacimiento = p.fechaNacimiento && /^\d{4}-\d{2}-\d{2}$/.test(p.fechaNacimiento) ? p.fechaNacimiento : null
    const md = cumpleDe(p)
    const cumple = md ? (nacimiento && nacimiento.slice(5) === md ? nacimiento : `0000-${md}`) : null
    const fuentes: [TipoFecha, string | null | undefined][] = [['cumpleanos', cumple], ['bodas', p.fechaMatrimonio], ['bautismo', p.fechaBautismo]]
    for (const [tipo, original] of fuentes) {
      if (!original || !/^\d{4}-\d{2}-\d{2}$/.test(original)) continue
      const fecha = proximaFecha(original, hoy)
      const faltan = diasEntre(hoy, fecha)
      if (faltan > dias) continue
      const anos = Number(fecha.slice(0, 4)) - Number(original.slice(0, 4))
      // Sin aniversario todavía (la fecha es de este año o futura).
      if (anos < 1) continue
      r.push({ persona: p, tipo, fecha, anos: anos < 120 ? anos : null, dias: faltan })
    }
  }
  return r.sort((a, b) => a.dias - b.dias || a.persona.nombres.localeCompare(b.persona.nombres))
}

/** Mensaje listo para WhatsApp. El pastor lo revisa y lo envía él mismo. */
export function mensajeFecha(f: FechaEspecial): string {
  const nombre = f.persona.nombres.split(' ')[0]
  switch (f.tipo) {
    case 'cumpleanos':
      return `¡Feliz cumpleaños, ${nombre}! Damos gracias a Dios por su vida. Que el Señor le bendiga y le guarde en este nuevo año. Con cariño, su familia de ${IGLESIA}.`
    case 'bodas':
      return `¡Feliz aniversario, ${nombre}! Damos gracias a Dios por ${f.anos ? `estos ${f.anos} años de matrimonio` : 'su matrimonio'}. Oramos para que el Señor siga guardando su hogar. Con cariño, ${IGLESIA}.`
    case 'bautismo':
      return `${nombre}, ${f.anos ? `hoy hace ${f.anos} ${f.anos === 1 ? 'año' : 'años'}` : 'por estos días'} usted fue bautizado(a). Damos gracias a Dios por su fidelidad y oramos para que siga creciendo en Cristo. Con cariño, ${IGLESIA}.`
  }
}

/** Marca local (en este equipo) de que ya se saludó a la persona este año por esa fecha. */
const claveSaludo = (f: FechaEspecial) => `pibb-saludo-${f.persona.id}-${f.tipo}-${f.fecha.slice(0, 4)}`
export const yaSaludado = (f: FechaEspecial) => localStorage.getItem(claveSaludo(f)) !== null
export const marcarSaludado = (f: FechaEspecial, si: boolean) =>
  si ? localStorage.setItem(claveSaludo(f), fechaLocal()) : localStorage.removeItem(claveSaludo(f))
