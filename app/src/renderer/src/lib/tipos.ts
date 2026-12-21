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

// ---------- Fase 1: culto ----------

export type TipoCulto = 'domingo' | 'miercoles'

export const TIPOS_ITEM = ['himno', 'lectura', 'oracion', 'ensenanza', 'ofrenda', 'avisos', 'predicacion', 'otro'] as const
export type TipoItem = (typeof TIPOS_ITEM)[number]

export const NOMBRE_TIPO_ITEM: Record<TipoItem, string> = {
  himno: 'Himno',
  lectura: 'Lectura',
  oracion: 'Oración',
  ensenanza: 'Enseñanza',
  ofrenda: 'Diezmos y ofrendas',
  avisos: 'Avisos',
  predicacion: 'Predicación',
  otro: 'Otro'
}

/** Un paso del orden del culto. */
export interface ItemCulto {
  id: string
  tipo: TipoItem
  titulo: string
  /** Himno o sermón enlazado, si aplica. */
  referenciaId: string | null
  responsable: string
  /** Nombre del archivo de pista en el PC del salón, si aplica. */
  pista: string
}

export const MOMENTOS = ['dia-antes', 'hora-antes', 'durante', 'despues'] as const
export type Momento = (typeof MOMENTOS)[number]

export const NOMBRE_MOMENTO: Record<Momento, string> = {
  'dia-antes': 'El día anterior',
  'hora-antes': 'Una hora antes',
  durante: 'Durante el culto',
  despues: 'Después del culto'
}

export interface ItemChecklist {
  id: string
  momento: Momento
  texto: string
  /** Rol a cargo; null = cualquiera. */
  rol: Rol | null
}

/** Quién marcó un paso de la checklist y cuándo. */
export interface Hecho {
  por: string
  en: number
}

/** cultos/{id} */
export interface Culto {
  id: string
  fecha: string // AAAA-MM-DD
  tipo: TipoCulto
  predica: string
  items: ItemCulto[]
  checklist: ItemChecklist[]
  /** Pasos marcados, por id. Va aparte para que dos personas puedan marcar a la vez sin pisarse. */
  hechos: Record<string, Hecho | null>
  /** Índice del paso que va en vivo en el modo culto. */
  actual: number
  notas: string
}

/** himnos/{id} */
export interface Himno {
  id: string
  numero: number | null
  titulo: string
  tono: string
  /** Estrofas en orden; el coro va aparte y se repite entre estrofas al proyectar. */
  estrofas: string[]
  coro: string
  notas: string
}

/** sermones/{id} */
export interface Sermon {
  id: string
  titulo: string
  serie: string
  textoBiblico: string
  fecha: string | null
  bosquejo: string
  video: string
}

/** avisos/{id} */
export interface Aviso {
  id: string
  titulo: string
  texto: string
  desde: string // AAAA-MM-DD
  hasta: string // AAAA-MM-DD
}

/** archivos/{id}: enlaces a documentos (Google Drive u otro lugar). */
export interface Archivo {
  id: string
  nombre: string
  categoria: string
  enlace: string
  creadoEn: number
}
