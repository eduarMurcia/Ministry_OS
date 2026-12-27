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
  { id: 'iglesia', nombre: 'Iglesia (cuenta del templo)', roles: ['proyeccion', 'sonido'], ve: 'Cultos, proyección, pistas, señales, himnario, avisos y calendario. No ve personas ni dinero.' },
  { id: 'tesorera', nombre: 'Tesorera', roles: ['tesoreria'], ve: 'Tesorería, cierre de mes, informes y calendario' },
  { id: 'secretaria', nombre: 'Secretaria', roles: ['secretaria', 'bienvenida'], ve: 'Personas, familias, cultos, secretaría, plantillas, impresión, bienvenida por QR y calendario' }
]

export function perfilDe(roles: Rol[]): string {
  const clave = [...roles].sort().join(',')
  return PERFILES.find((p) => [...p.roles].sort().join(',') === clave)?.id ?? 'personalizado'
}
