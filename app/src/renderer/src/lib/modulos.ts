// Catálogo de módulos de la propuesta. La pantalla de Inicio muestra los del modo
// de este equipo y los roles del usuario; los de fases futuras aparecen como "próximamente".
import type { Modo, Rol } from './tipos'

export interface Modulo {
  id: string
  nombre: string
  descripcion: string
  fase: 0 | 1 | 2 | 3 | 4 | 5
  modos: Modo[]
  /** Roles que lo ven. El pastor ve todo. Lista vacía = todos los usuarios. */
  roles: Rol[]
  /** Ruta dentro de la app; solo los módulos ya construidos la tienen. */
  ruta?: string
}

/** Grupos del Inicio, en el orden en que se muestran. */
export const GRUPOS = [
  { id: 'cuidado', nombre: 'Cuidado de personas', modulos: ['personas', 'familias', 'seguimiento', 'peticiones', 'mi-ministerio', 'qr', 'cumpleanos', 'grupos', 'asistencia', 'voluntarios'] },
  { id: 'culto', nombre: 'Culto', modulos: ['cultos', 'checklist', 'modo-culto', 'videos', 'proyeccion', 'pistas', 'senales', 'control', 'senales-atras', 'himnario', 'sermones', 'avisos'] },
  { id: 'calendario', nombre: 'Calendario', modulos: ['plan', 'eventos'] },
  { id: 'tesoreria', nombre: 'Tesorería', modulos: ['tesoreria', 'cierre'] },
  { id: 'oficina', nombre: 'Secretaría y oficina', modulos: ['secretaria', 'plantillas', 'impresion', 'bandeja', 'archivos', 'inventario', 'informes'] },
  { id: 'admin', nombre: 'Administración', modulos: ['usuarios', 'respaldo'] }
] as const

/** Los módulos visibles, repartidos en sus grupos (en el PC del salón, Culto va primero). */
export function gruposVisibles(modo: Modo, roles: Rol[]): { id: string; nombre: string; modulos: Modulo[] }[] {
  const visibles = modulosVisibles(modo, roles).filter((m) => m.ruta)
  const orden = modo === 'salon' ? [...GRUPOS].sort((a, b) => (a.id === 'culto' ? -1 : b.id === 'culto' ? 1 : 0)) : GRUPOS
  const usados = new Set<string>()
  const r = orden.map((g) => {
    const modulos = g.modulos.map((id) => visibles.find((m) => m.id === id)).filter((m): m is Modulo => !!m)
    modulos.forEach((m) => usados.add(m.id))
    return { id: g.id as string, nombre: g.nombre as string, modulos }
  })
  const sueltos = visibles.filter((m) => !usados.has(m.id))
  if (sueltos.length) r.push({ id: 'otros', nombre: 'Otros', modulos: sueltos })
  return r.filter((g) => g.modulos.length)
}

/**
 * A dónde lleva el enlace de volver desde la pantalla abierta: desde una opción, a su grupo;
 * desde una pantalla interna de una opción (por ejemplo un culto), a esa opción.
 */
export function destinoVolver(ruta: string, modo: Modo, roles: Rol[]): { a: string; texto: string } | null {
  for (const g of gruposVisibles(modo, roles)) {
    for (const m of g.modulos) {
      if (!m.ruta) continue
      if (ruta === m.ruta) return g.modulos.length === 1 ? { a: '/', texto: 'Inicio' } : { a: `/grupo/${g.id}`, texto: g.nombre }
      if (ruta.startsWith(`${m.ruta}/`)) return { a: m.ruta, texto: m.nombre }
    }
  }
  return null
}

const PC: Modo[] = ['oficina', 'salon']
const TODOS: Modo[] = ['oficina', 'salon', 'celular']

/** Quienes sirven en el culto: ven Cultos y el Checklist. */
const EQUIPO_CULTO: Rol[] = ['proyeccion', 'sonido', 'secretaria', 'bienvenida']

export const MODULOS: Modulo[] = [
  // Compartidos
  { id: 'personas', nombre: 'Personas', descripcion: 'Miembros, visitantes y su autorización de datos', fase: 0, modos: TODOS, roles: ['secretaria', 'bienvenida'], ruta: '/personas' },
  { id: 'familias', nombre: 'Familias', descripcion: 'Personas agrupadas por hogar', fase: 0, modos: TODOS, roles: ['secretaria'], ruta: '/familias' },
  { id: 'respaldo', nombre: 'Copia de seguridad', descripcion: 'Todos los datos en un archivo, una vez al mes', fase: 5, modos: PC, roles: ['pastor'], ruta: '/respaldo' },
  { id: 'usuarios', nombre: 'Usuarios y roles', descripcion: 'Quién entra a la app y qué ve', fase: 0, modos: TODOS, roles: [], ruta: '/usuarios' },
  { id: 'plan', nombre: 'Plan del año', descripcion: 'Fechas y eventos importantes, mes a mes, para el equipo', fase: 5, modos: TODOS, roles: [], ruta: '/plan' },
  { id: 'cultos', nombre: 'Cultos', descripcion: 'Calendario y orden del culto', fase: 1, modos: TODOS, roles: EQUIPO_CULTO, ruta: '/cultos' },
  { id: 'checklist', nombre: 'Checklist del culto', descripcion: 'Antes, durante y después, por rol', fase: 1, modos: TODOS, roles: EQUIPO_CULTO, ruta: '/checklist' },
  { id: 'himnario', nombre: 'Himnario', descripcion: 'Letras, tonos y acordes', fase: 1, modos: TODOS, roles: ['proyeccion'], ruta: '/himnario' },
  { id: 'sermones', nombre: 'Sermones', descripcion: 'Biblioteca de sermones', fase: 1, modos: PC, roles: ['secretaria', 'proyeccion'], ruta: '/sermones' },
  { id: 'avisos', nombre: 'Avisos', descripcion: 'Anuncios para pantalla y boletín', fase: 1, modos: TODOS, roles: ['secretaria', 'proyeccion'], ruta: '/avisos' },
  { id: 'archivos', nombre: 'Archivos', descripcion: 'Documentos de la iglesia', fase: 1, modos: PC, roles: ['secretaria'], ruta: '/archivos' },
  { id: 'cumpleanos', nombre: 'Cumpleaños y aniversarios', descripcion: 'Los de la semana, con el saludo por WhatsApp listo', fase: 2, modos: TODOS, roles: ['secretaria', 'bienvenida'], ruta: '/cumpleanos' },
  { id: 'grupos', nombre: 'Grupos y ministerios', descripcion: 'Células, jóvenes, damas, alabanza', fase: 2, modos: TODOS, roles: ['secretaria', 'bienvenida'], ruta: '/grupos' },
  { id: 'voluntarios', nombre: 'Voluntarios y turnos', descripcion: 'Equipos de servicio y turnos', fase: 2, modos: TODOS, roles: ['secretaria', 'bienvenida'], ruta: '/turnos' },
  { id: 'informes', nombre: 'Informes', descripcion: 'Crecimiento, asistencia y ofrendas', fase: 3, modos: TODOS, roles: ['secretaria', 'tesoreria'], ruta: '/informes' },
  { id: 'eventos', nombre: 'Eventos e inscripciones', descripcion: 'Retiros y conferencias con inscripción por enlace o QR', fase: 5, modos: TODOS, roles: ['secretaria', 'bienvenida'], ruta: '/eventos' },
  // Oficina
  { id: 'bandeja', nombre: 'Bandeja de impresión', descripcion: 'Archivos que llegaron al correo, listos para imprimir', fase: 1, modos: ['oficina'], roles: ['secretaria'], ruta: '/bandeja' },
  { id: 'tesoreria', nombre: 'Tesorería', descripcion: 'Ingresos, egresos y fondos', fase: 3, modos: ['oficina', 'celular'], roles: ['tesoreria'], ruta: '/tesoreria' },
  { id: 'cierre', nombre: 'Cierre de mes', descripcion: 'Conciliación e informe para el contador', fase: 3, modos: ['oficina'], roles: ['tesoreria'], ruta: '/cierre' },
  { id: 'impresion', nombre: 'Impresión de documentos', descripcion: 'Boletín, certificados, recibos, carnés', fase: 3, modos: ['oficina'], roles: ['secretaria'], ruta: '/impresion' },
  { id: 'plantillas', nombre: 'Cartas y plantillas', descripcion: 'Cartas de oración, hoja con membrete y bosquejo del sermón, con el formato de la iglesia', fase: 5, modos: PC, roles: ['secretaria'], ruta: '/plantillas' },
  { id: 'secretaria', nombre: 'Secretaría', descripcion: 'Actas, cartas y constancias', fase: 3, modos: ['oficina'], roles: ['secretaria'], ruta: '/secretaria' },
  { id: 'inventario', nombre: 'Inventario de bienes', descripcion: 'Equipos y muebles', fase: 5, modos: PC, roles: ['secretaria', 'sonido', 'proyeccion'], ruta: '/inventario' },
  // Salón
  { id: 'modo-culto', nombre: 'Modo culto', descripcion: 'El culto paso a paso', fase: 1, modos: ['salon'], roles: ['proyeccion', 'sonido'], ruta: '/modo-culto' },
  { id: 'senales', nombre: 'Señales de sonido', descripcion: 'Lo que pide la persona de atrás', fase: 1, modos: ['salon'], roles: ['sonido'], ruta: '/senales' },
  { id: 'asistencia', nombre: 'Asistencia', descripcion: 'Lista de miembros por culto, conteo y lista por grupo', fase: 2, modos: TODOS, roles: ['bienvenida', 'secretaria', 'tesoreria', 'sonido'], ruta: '/asistencia' },
  { id: 'videos', nombre: 'Videos de himnos', descripcion: 'Los himnos en video, con su audio, en el proyector', fase: 4, modos: ['salon'], roles: ['proyeccion'], ruta: '/videos' },
  { id: 'proyeccion', nombre: 'Proyección', descripcion: 'Himnos, textos y avisos en el proyector, o con FreeShow', fase: 4, modos: ['salon'], roles: ['proyeccion'], ruta: '/proyeccion' },
  { id: 'pistas', nombre: 'Pistas', descripcion: 'Reproductor de pistas del culto', fase: 4, modos: ['salon'], roles: ['sonido', 'proyeccion'], ruta: '/pistas' },
  // Celular
  { id: 'senales-atras', nombre: 'Señales desde atrás', descripcion: 'Se abre con el QR pegado atrás, en el wifi del templo', fase: 1, modos: ['celular'], roles: ['sonido'], ruta: '/senales-atras' },
  { id: 'qr', nombre: 'Bienvenida y oración por QR', descripcion: 'Personas nuevas del formulario y códigos QR', fase: 2, modos: ['celular', 'oficina'], roles: ['bienvenida'], ruta: '/bienvenida' },
  { id: 'seguimiento', nombre: 'Seguimiento y cuidado', descripcion: 'Seguimientos a visitantes y personas', fase: 2, modos: TODOS, roles: ['bienvenida'], ruta: '/seguimientos' },
  { id: 'mi-ministerio', nombre: 'Mi ministerio', descripcion: 'Integrantes, asistencia, cumpleaños y fechas de su grupo', fase: 5, modos: TODOS, roles: ['lider'], ruta: '/mi-ministerio' },
  { id: 'peticiones', nombre: 'Peticiones de oración', descripcion: 'Los motivos de oración compartidos con el equipo', fase: 2, modos: TODOS, roles: ['oracion'], ruta: '/peticiones' },
  { id: 'control', nombre: 'Control remoto', descripcion: 'Pasar diapositivas y pistas desde el celular', fase: 4, modos: ['celular', 'salon'], roles: ['proyeccion', 'sonido'], ruta: '/control-remoto' }
]

export function modulosVisibles(modo: Modo, roles: Rol[]): Modulo[] {
  const esPastor = roles.includes('pastor')
  return MODULOS.filter(
    (m) => m.modos.includes(modo) && (esPastor || m.roles.length === 0 || m.roles.some((r) => roles.includes(r)))
  ).filter((m) => m.id !== 'usuarios' || esPastor)
}
