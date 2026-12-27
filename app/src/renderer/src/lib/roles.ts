import type { Rol, Usuario } from './tipos'

/** true si el usuario tiene alguno de los roles; el pastor los tiene todos (igual que en las reglas). */
export const tieneRol = (u: Usuario | null, ...roles: Rol[]): boolean =>
  !!u && u.activo && (u.roles.includes('pastor') || roles.some((r) => u.roles.includes(r)))

/**
 * Perfiles: combinaciones de roles listas para asignar en Usuarios y roles.
 * Los roles se pueden seguir ajustando uno por uno; si no coinciden con un perfil, sale "Personalizado".
 */
export const PERFILES: { id: string; nombre: string; roles: Rol[]; ve: string }[] = [
  { id: 'pastor', nombre: 'Pastor', roles: ['pastor'], ve: 'Todo' },
  { id: 'iglesia', nombre: 'Iglesia (cuenta del templo)', roles: ['proyeccion', 'sonido'], ve: 'Cultos, checklist, proyección, videos de himnos, pistas, señales, himnario, avisos y calendario. No ve personas ni dinero.' },
  { id: 'tesorera', nombre: 'Tesorera', roles: ['tesoreria'], ve: 'Tesorería, cierre de mes, informes de dinero y calendario. No ve personas.' },
  { id: 'lider', nombre: 'Líder de ministerio', roles: ['lider'], ve: 'Mi ministerio: sus integrantes, quién viene a los cultos, cumpleaños y fechas del grupo. Calendario.' },
  { id: 'secretaria', nombre: 'Secretaria', roles: ['secretaria', 'bienvenida'], ve: 'Personas, familias, cultos, secretaría, plantillas, impresión, bienvenida por QR, seguimientos, grupos y calendario' }
]

/** ¿La cuenta tiene todos los roles de ese perfil? Una cuenta puede tener varios perfiles a la vez. */
export const tienePerfil = (roles: Rol[], id: string): boolean => {
  const p = PERFILES.find((x) => x.id === id)
  return !!p && p.roles.every((r) => roles.includes(r))
}

/** Suma o quita un perfil sin tocar los roles que dan los otros perfiles que la cuenta conserva. */
export function alternarPerfil(roles: Rol[], id: string): Rol[] {
  const p = PERFILES.find((x) => x.id === id)
  if (!p) return roles
  if (!tienePerfil(roles, id)) return [...new Set([...roles, ...p.roles])]
  const deOtros = new Set(PERFILES.filter((x) => x.id !== id && tienePerfil(roles, x.id)).flatMap((x) => x.roles))
  return roles.filter((r) => !p.roles.includes(r) || deOtros.has(r))
}
