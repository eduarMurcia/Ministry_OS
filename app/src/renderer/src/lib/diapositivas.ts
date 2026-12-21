// Convierte himnos, textos y avisos en diapositivas para proyectar.
import type { Diapositiva } from '../../../main/proyeccion'
import type { Aviso, Himno } from './tipos'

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
