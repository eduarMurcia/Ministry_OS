import type { Rol, Usuario } from './tipos'

/** true si el usuario tiene alguno de los roles; el pastor los tiene todos (igual que en las reglas). */
export const tieneRol = (u: Usuario | null, ...roles: Rol[]): boolean =>
  !!u && u.activo && (u.roles.includes('pastor') || roles.some((r) => u.roles.includes(r)))
