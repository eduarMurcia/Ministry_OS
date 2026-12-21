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
    const fuentes: [TipoFecha, string | null | undefined][] = [['cumpleanos', p.fechaNacimiento], ['bodas', p.fechaMatrimonio], ['bautismo', p.fechaBautismo]]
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
