// Convierte himnos, textos y avisos en diapositivas para proyectar.
import type { Diapositiva } from '../../../main/proyeccion'
import type { Aviso, Culto, Himno } from './tipos'
import { NOMBRE_TIPO_ITEM } from './tipos'

export type { Diapositiva }

/** Estrofa 1, coro, estrofa 2, coro… (el coro se repite después de cada estrofa). */
export function himnoADiapositivas(h: Himno): Diapositiva[] {
  const r: Diapositiva[] = []
  const coro = h.coro.trim()
  h.estrofas.map((e) => e.trim()).filter(Boolean).forEach((e, i) => {
    r.push({ texto: e, etiqueta: `Estrofa ${i + 1}` })
    if (coro) r.push({ texto: coro, etiqueta: 'Coro' })
  })
  if (!r.length && coro) r.push({ texto: coro, etiqueta: 'Coro' })
  return r
}

/** Texto libre: cada párrafo (separado por una línea en blanco) es una diapositiva. */
export function textoADiapositivas(texto: string, etiqueta = ''): Diapositiva[] {
  return texto.split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean).map((t, i, todas) => ({
    texto: t, etiqueta: etiqueta ? (todas.length > 1 ? `${etiqueta} ${i + 1}` : etiqueta) : ''
  }))
}

export const avisosADiapositivas = (avisos: Aviso[]): Diapositiva[] =>
  avisos.map((a) => ({ texto: `${a.titulo}\n\n${a.texto}`.trim(), etiqueta: 'Aviso' }))

/**
 * Todo el culto como una sola presentación: cada himno con su letra, cada lectura o texto con sus párrafos,
 * los avisos vigentes, y una diapositiva de título para los pasos que no tienen texto.
 * La etiqueta dice a qué paso pertenece cada diapositiva.
 */
export function cultoADiapositivas(culto: Culto, himnos: Himno[], avisosDelDia: Aviso[]): Diapositiva[] {
  const r: Diapositiva[] = []
  culto.items.forEach((it, i) => {
    const paso = `${i + 1}. ${NOMBRE_TIPO_ITEM[it.tipo]}`
    const h = it.tipo === 'himno' ? himnos.find((x) => x.id === it.referenciaId) : undefined
    if (h) {
      r.push({ texto: `${h.numero ? `${h.numero}. ` : ''}${h.titulo}`, etiqueta: `${paso}: título` })
      for (const d of himnoADiapositivas(h)) r.push({ ...d, etiqueta: `${paso}: ${d.etiqueta}` })
      return
    }
    if (it.tipo === 'avisos' && avisosDelDia.length) {
      for (const d of avisosADiapositivas(avisosDelDia)) r.push({ ...d, etiqueta: `${paso}` })
      return
    }
    const titulo = it.titulo.trim() || NOMBRE_TIPO_ITEM[it.tipo]
    r.push({ texto: titulo, etiqueta: paso })
    for (const d of textoADiapositivas(it.texto ?? '')) r.push({ ...d, etiqueta: `${paso}: ${titulo}` })
  })
  return r
}