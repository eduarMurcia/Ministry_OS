// Actividades de un rango de fechas para los calendarios del Inicio y de la pantalla Calendario:
// cultos, fechas del plan, eventos con inscripción y festivos de Colombia.
import { useMemo } from 'react'
import { useCultos, useDirectorio, useEventos, usePlan } from './datos'
import { cumpleanosEnRango } from './fechasEspeciales'
import { tieneRol } from './roles'
import { useSesion } from './sesion'
import { festivosColombia } from './festivos'
import { fechaLocal } from './plantillas'

export type TipoActividad = 'culto' | 'plan' | 'evento' | 'festivo' | 'cumpleanos'

export interface Actividad {
  clave: string
  fecha: string // AAAA-MM-DD
  fechaFin: string
  titulo: string
  tipo: TipoActividad
}

export const sumarDias = (iso: string, n: number): string => {
  const d = new Date(`${iso}T12:00:00`)
  d.setDate(d.getDate() + n)
  return fechaLocal(d)
}

/** "Martes, 22 de diciembre": solo la primera letra en mayúscula. */
export function fechaConDia(iso: string): string {
  const t = new Date(`${iso}T12:00:00`).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })
  return t.charAt(0).toUpperCase() + t.slice(1)
}

/** ¿La actividad cae en ese día? */
export const caeEn = (a: Actividad, dia: string): boolean => a.fecha <= dia && a.fechaFin >= dia

export function useActividades(desde: string, hasta: string): Actividad[] {
  const plan = usePlan()
  const eventos = useEventos()
  const cultos = useCultos()
  // Los cumpleaños salen solos para quien puede ver el directorio de nombres.
  const { usuario } = useSesion()
  const directorio = useDirectorio(tieneRol(usuario, 'secretaria', 'bienvenida', 'tesoreria', 'sonido'))
  return useMemo(() => {
    const r: Actividad[] = []
    const entra = (a: string, b: string) => b >= desde && a <= hasta
    for (const c of cultos) {
      if (entra(c.fecha, c.fecha)) r.push({ clave: `c-${c.id}`, fecha: c.fecha, fechaFin: c.fecha, titulo: c.tipo === 'domingo' ? 'Culto del domingo' : 'Culto del miércoles', tipo: 'culto' })
    }
    for (const p of plan) {
      const fin = p.fechaFin || p.fecha
      if (entra(p.fecha, fin)) r.push({ clave: `p-${p.id}`, fecha: p.fecha, fechaFin: fin, titulo: p.titulo, tipo: 'plan' })
    }
    for (const e of eventos) {
      const fin = e.fechaFin || e.fecha
      if (entra(e.fecha, fin)) r.push({ clave: `e-${e.id}`, fecha: e.fecha, fechaFin: fin, titulo: e.titulo, tipo: 'evento' })
    }
    // Solo los días de descanso, y sin nombre: la iglesia no celebra las fechas religiosas del calendario civil.
    const años = new Set<number>()
    for (let a = Number(desde.slice(0, 4)); a <= Number(hasta.slice(0, 4)); a++) años.add(a)
    const vistos = new Set<string>()
    for (const a of años) {
      for (const f of festivosColombia(a)) {
        if (!f.festivo || !entra(f.fecha, f.fecha) || vistos.has(f.fecha)) continue
        vistos.add(f.fecha)
        r.push({ clave: `f-${f.fecha}`, fecha: f.fecha, fechaFin: f.fecha, titulo: 'Festivo', tipo: 'festivo' })
      }
    }
    const gente = directorio.filter((d) => d.cumpleanos && d.estado !== 'inactivo').map((d) => ({ item: d, md: d.cumpleanos! }))
    for (const c of cumpleanosEnRango(gente, desde, hasta)) {
      r.push({ clave: `b-${c.item.id}-${c.fecha}`, fecha: c.fecha, fechaFin: c.fecha, titulo: `Cumpleaños de ${c.item.nombre}`, tipo: 'cumpleanos' })
    }
    return r.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.titulo.localeCompare(b.titulo))
  }, [plan, eventos, cultos, directorio, desde, hasta])
}
