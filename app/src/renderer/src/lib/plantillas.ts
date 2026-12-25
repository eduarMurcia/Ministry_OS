// Orden y checklist modelo para crear cultos nuevos. Se pueden editar en cada culto.
import type { ItemChecklist, ItemCulto, Momento, Rol, TipoCulto, TipoItem } from './tipos'

const id = (): string => Math.random().toString(36).slice(2, 10)

const item = (tipo: TipoItem, titulo: string, seccion?: string): ItemCulto => ({
  id: id(), tipo, titulo, referenciaId: null, responsable: '', pista: '', ...(seccion ? { seccion } : {})
})
const himnos = (n: number, seccion: string): ItemCulto[] => Array.from({ length: n }, () => item('himno', 'Himno', seccion))

/**
 * El mismo orden de la plantilla impresa de la iglesia (Plantillas PIBB, "Orden del culto"):
 * domingo en dos tiempos (5 himnos, enseñanza, diezmos y escuela dominical; luego 3 himnos,
 * predicación y anuncios) y miércoles (4 himnos, enseñanza, anuncios y peticiones de oración).
 */
export function ordenModelo(tipo: TipoCulto): ItemCulto[] {
  if (tipo === 'miercoles') {
    const s = 'Servicio'
    return [
      ...himnos(4, s),
      item('ensenanza', 'Enseñanza', s),
      item('avisos', 'Anuncios', s),
      item('oracion', 'Peticiones de oración', s)
    ]
  }
  const t1 = 'Primer tiempo', t2 = 'Segundo tiempo'
  return [
    ...himnos(5, t1),
    item('ensenanza', 'Enseñanza', t1),
    item('ofrenda', 'Diezmos', t1),
    item('ensenanza', 'Escuela dominical · Grandes', t1),
    item('ensenanza', 'Escuela dominical · Pequeños', t1),
    ...himnos(3, t2),
    item('predicacion', 'Predicación', t2),
    item('avisos', 'Anuncios', t2)
  ]
}

const paso = (momento: Momento, texto: string, rol: Rol | null, soloDomingo = false) => ({ momento, texto, rol, soloDomingo })

/** Checklist modelo del plan de montaje. */
const CHECKLIST = [
  paso('dia-antes', 'Orden del culto completo: himnos, lecturas, predicación y anuncios', 'pastor'),
  paso('dia-antes', 'Proyecto del culto armado en FreeShow con todo en orden', 'proyeccion'),
  paso('dia-antes', 'Pistas del culto cargadas en el PC del salón', 'sonido'),
  paso('dia-antes', 'Anuncios de la semana en una diapositiva', 'proyeccion', true),
  paso('hora-antes', 'PC y proyector o televisor encendidos; salida de FreeShow en la pantalla correcta', 'proyeccion'),
  paso('hora-antes', 'FreeShow Remote conectado en el celular de proyección', 'proyeccion'),
  paso('hora-antes', 'Consola Peavey encendida y ecualizador revisado', 'sonido'),
  paso('hora-antes', 'Los dos micrófonos probados con voz', 'sonido'),
  paso('hora-antes', 'Nivel de las pistas probado con un himno', 'sonido'),
  paso('hora-antes', 'Celular de grabación con batería y espacio; micrófono de solapa puesto', 'sonido'),
  paso('hora-antes', 'Celular de señales de sonido conectado atrás', 'sonido'),
  paso('hora-antes', 'QR de bienvenida y de oración en la entrada; QR de Nequi a la vista', 'bienvenida'),
  paso('durante', 'Proyección sigue el orden del culto', 'proyeccion'),
  paso('durante', 'Invitar a quien llega por primera vez a dejar sus datos', 'bienvenida'),
  paso('durante', 'Diapositiva del QR de Nequi en el momento de la ofrenda', 'proyeccion'),
  paso('despues', 'Registrar a las personas nuevas y asignar su seguimiento', 'bienvenida'),
  paso('despues', 'Pasar las peticiones compartidas al equipo de oración', 'oracion'),
  paso('despues', 'Guardar la grabación del culto', 'sonido'),
  paso('despues', 'Apagar equipos y guardar micrófonos', 'sonido'),
  paso('despues', 'Anotar qué mejorar para el próximo culto', 'pastor')
]

export function checklistModelo(tipo: TipoCulto): ItemChecklist[] {
  return CHECKLIST.filter((p) => tipo === 'domingo' || !p.soloDomingo).map((p) => ({
    id: id(), momento: p.momento, texto: p.texto, rol: p.rol
  }))
}

/** Fechas (AAAA-MM-DD) de los domingos y miércoles de las próximas `semanas` semanas. */
export function proximasFechas(semanas: number, desde = new Date()): { fecha: string; tipo: TipoCulto }[] {
  const res: { fecha: string; tipo: TipoCulto }[] = []
  const d = new Date(desde.getFullYear(), desde.getMonth(), desde.getDate())
  for (let i = 0; i < semanas * 7; i++) {
    const dia = d.getDay()
    if (dia === 0 || dia === 3) res.push({ fecha: fechaLocal(d), tipo: dia === 0 ? 'domingo' : 'miercoles' })
    d.setDate(d.getDate() + 1)
  }
  return res
}

export function fechaLocal(d = new Date()): string {
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${dd}`
}

export const nuevoId = id
