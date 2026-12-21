// Modelo de datos de la Fase 0. Cada tipo corresponde a una colección de Firestore.

export type Modo = 'oficina' | 'salon' | 'celular'

export const ROLES = [
  'pastor',
  'tesoreria',
  'secretaria',
  'proyeccion',
  'sonido',
  'bienvenida',
  'oracion'
] as const
export type Rol = (typeof ROLES)[number]

export const NOMBRE_ROL: Record<Rol, string> = {
  pastor: 'Pastor',
  tesoreria: 'Tesorería',
  secretaria: 'Secretaría',
  proyeccion: 'Proyección',
  sonido: 'Sonido',
  bienvenida: 'Bienvenida',
  oracion: 'Oración'
}

/** usuarios/{uid}: quién puede entrar a la app y con qué roles. */
export interface Usuario {
  uid: string
  nombre: string
  roles: Rol[]
  activo: boolean
}

export const ESTADOS_PERSONA = ['visitante', 'asistente', 'miembro', 'inactivo'] as const
export type EstadoPersona = (typeof ESTADOS_PERSONA)[number]

/** personas/{id} */
export interface Persona {
  id: string
  nombres: string
  apellidos: string
  celular: string
  correo: string
  estado: EstadoPersona
  familiaId: string | null
  parentesco: string
  fechaNacimiento: string | null
  fechaBautismo: string | null
  notas: string
  /** Autorización de tratamiento de datos (Ley 1581 de 2012). */
  autorizaDatos: boolean
  fechaAutorizacion: string | null
  creadoEn: number
  actualizadoEn: number
}

/** familias/{id} */
export interface Familia {
  id: string
  nombre: string
  direccion: string
  creadoEn: number
}
