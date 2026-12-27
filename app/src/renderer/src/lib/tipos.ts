// Modelo de datos de la Fase 0. Cada tipo corresponde a una colección de Firestore.

export type Modo = 'oficina' | 'salon' | 'celular'

export const ROLES = [
  'pastor',
  'tesoreria',
  'secretaria',
  'proyeccion',
  'sonido',
  'bienvenida',
  'oracion',
  'lider'
] as const
export type Rol = (typeof ROLES)[number]

export const NOMBRE_ROL: Record<Rol, string> = {
  pastor: 'Pastor',
  tesoreria: 'Tesorería',
  secretaria: 'Secretaría',
  proyeccion: 'Proyección',
  sonido: 'Sonido',
  bienvenida: 'Bienvenida',
  oracion: 'Oración',
  lider: 'Líder de ministerio'
}

/** usuarios/{uid}: quién puede entrar a la app y con qué roles. */
export interface Usuario {
  uid: string
  nombre: string
  roles: Rol[]
  activo: boolean
}

/** Etapas de formación de una persona en la iglesia. */
export const FORMACIONES = ['discipulado', 'fundamentacion', 'liderazgo'] as const
export type Formacion = (typeof FORMACIONES)[number]
export const NOMBRE_FORMACION: Record<Formacion, string> = {
  discipulado: 'Discipulado',
  fundamentacion: 'Fundamentación',
  liderazgo: 'Liderazgo'
}
export const ESTADOS_FORMACION = ['no', 'en-curso', 'completado'] as const
export type EstadoFormacion = (typeof ESTADOS_FORMACION)[number]
export const NOMBRE_ESTADO_FORMACION: Record<EstadoFormacion, string> = {
  no: 'No ha empezado',
  'en-curso': 'En curso',
  completado: 'Completado'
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
  /** Cumpleaños sin año, MM-DD. Opcional: si falta, se toma de la fecha de nacimiento. */
  cumpleanos?: string | null
  fechaBautismo: string | null
  /** Para el aniversario de bodas. Opcional: las fichas viejas no lo tienen. */
  fechaMatrimonio?: string | null
  /** Cargo o servicio en la iglesia (diácono, maestra de escuela dominical…). Opcional: las fichas viejas no lo tienen. */
  cargo?: string
  /** Avance en cada etapa de formación. Opcional: lo que falte cuenta como "No ha empezado". */
  formacion?: Partial<Record<Formacion, EstadoFormacion>>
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
  /** Texto para proyectar en este paso (la lectura, los puntos del sermón…). Un párrafo por diapositiva. */
  texto?: string
  /** Parte del culto a la que pertenece, como en la plantilla impresa: "Primer tiempo", "Segundo tiempo"… */
  seccion?: string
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
  /** Voluntario asignado por equipo de servicio: id del grupo → id de la persona. */
  turnos?: Record<string, string>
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

// ---------- Fase 2: personas y cuidado ----------

/** solicitudes/{id}: lo que llena una persona nueva en el formulario de bienvenida (QR). */
export interface Solicitud {
  id: string
  nombres: string
  apellidos: string
  celular: string
  correo: string
  comoSeEntero: string
  quiereContacto: 'llamada' | 'whatsapp' | 'visita' | 'ninguno'
  peticion: string
  autorizaDatos: boolean
  /** Fecha del servidor (Timestamp de Firestore). */
  creadoEn: { toMillis: () => number } | null
  estado: 'nueva' | 'registrada' | 'descartada'
  personaId: string | null
}

/** peticiones/{id}: petición de oración desde el QR o registrada a mano. */
export interface Peticion {
  id: string
  nombre: string
  texto: string
  /** true = la ve el equipo de oración; false = solo el pastor. */
  compartir: boolean
  quiereLlamada: boolean
  celular: string
  creadoEn: { toMillis: () => number } | null
  estado: 'nueva' | 'orando' | 'respondida' | 'archivada'
}

export const TIPOS_CONTACTO = ['llamada', 'whatsapp', 'visita'] as const
export type TipoContacto = (typeof TIPOS_CONTACTO)[number]

/** seguimientos/{id}: un contacto pendiente con una persona, asignado a un usuario. */
export interface Seguimiento {
  id: string
  personaId: string
  personaNombre: string
  celular: string
  responsableUid: string
  responsableNombre: string
  tipo: TipoContacto
  fecha: string // AAAA-MM-DD
  motivo: string
  estado: 'pendiente' | 'hecho'
  notas: string
  creadoEn: number
}

export const TIPOS_GRUPO = ['celula', 'ministerio', 'escuela', 'equipo'] as const
export type TipoGrupo = (typeof TIPOS_GRUPO)[number]
export const NOMBRE_TIPO_GRUPO: Record<TipoGrupo, string> = {
  celula: 'Grupo pequeño',
  ministerio: 'Ministerio',
  escuela: 'Escuela dominical',
  equipo: 'Equipo de servicio'
}

/** grupos/{id}. Los equipos de servicio (sonido, proyección, aseo…) son grupos de tipo "equipo". */
export interface Grupo {
  id: string
  nombre: string
  tipo: TipoGrupo
  lider: string
  reunion: string
  miembros: string[] // ids de personas
  /** Cuenta del líder en la app (rol Líder de ministerio): ve y lleva solo este grupo. */
  liderUid?: string | null
}

/** asistencias/{id}: conteo de un culto o una reunión de grupo. */
export interface Asistencia {
  id: string
  fecha: string
  tipo: 'culto' | 'grupo'
  refId: string
  refNombre: string
  adultos: number
  ninos: number
  visitantes: number
  presentes: string[] // ids de personas (grupos)
  notas: string
}

/**
 * directorio/{personaId}: solo el nombre y el estado de cada persona, para la lista de asistencia.
 * Lo pueden leer tesorería y sonido, que no ven la ficha completa de las personas.
 */
export interface EntradaDirectorio {
  id: string
  nombre: string
  estado: EstadoPersona
  /** Cumpleaños MM-DD (sin año), para el calendario. */
  cumpleanos?: string
}

/** listas/{cultoId}: quiénes de la iglesia fueron a un culto (lista de chequeo de miembros). */
export interface ListaCulto {
  id: string
  cultoId: string
  fecha: string
  tipo: TipoCulto
  presentes: string[]
  /** Se cerró la lista y se revisaron las ausencias. */
  cerrada: boolean
  cerradaPor: string
  /** Personas que esta lista pasó a seguimiento por faltar dos domingos seguidos. */
  alSeguimiento: string[]
  actualizadoEn: number
}

// ---------- Fase 3: oficina ----------

export const MEDIOS = ['efectivo', 'nequi', 'banco'] as const
export type Medio = (typeof MEDIOS)[number]
export const NOMBRE_MEDIO: Record<Medio, string> = { efectivo: 'Efectivo', nequi: 'Nequi', banco: 'Banco' }

/** movimientos/{id}: un ingreso o un egreso de tesorería, en pesos colombianos (enteros). */
export interface Movimiento {
  id: string
  fecha: string // AAAA-MM-DD
  tipo: 'ingreso' | 'egreso'
  categoria: string
  fondo: string
  medio: Medio
  monto: number
  /** Aportante (diezmos y ofrendas con nombre) o beneficiario. */
  personaId: string | null
  tercero: string
  descripcion: string
  /** Enlace al soporte (factura o comprobante) en Google Drive. */
  soporte: string
  conciliado: boolean
  cultoId: string | null
  creadoPor: string
  creadoEn: number
}

/** config/tesoreria: fondos, categorías y saldos iniciales. */
export interface ConfigTesoreria {
  fondos: string[]
  categoriasIngreso: string[]
  categoriasEgreso: string[]
  /** Saldo con el que arranca cada fondo en la app, y la fecha de ese saldo. */
  saldosIniciales: Record<string, { monto: number; fecha: string }>
}

/** cierres/{AAAA-MM}: mes cerrado; sus movimientos ya no se pueden cambiar. */
export interface Cierre {
  id: string // AAAA-MM
  ingresos: number
  egresos: number
  porCategoria: Record<string, number>
  porMedio: Record<string, number>
  saldos: Record<string, number>
  sinConciliar: number
  cerradoPor: string
  cerradoEn: number
}

/** config/iglesia: membrete de los documentos. */
export interface DatosIglesia {
  nombre: string
  nit: string
  direccion: string
  ciudad: string
  telefono: string
  correo: string
  pastor: string
}

/** actas/{id} */
export interface Acta {
  id: string
  fecha: string
  tipo: 'asamblea' | 'junta' | 'otra'
  titulo: string
  asistentes: string
  temas: string
  decisiones: string
  redacto: string
}

/** documentos/{id}: cartas y constancias con número consecutivo. */
export interface DocumentoSecretaria {
  id: string
  tipo: 'carta' | 'constancia'
  consecutivo: number
  fecha: string
  destinatario: string
  asunto: string
  cuerpo: string
  firma: string
  creadoEn: number
}

// ---------- Fase 5 ----------

/** eventos/{id}: retiro, conferencia, campamento… con inscripción por enlace o QR. */
export interface Evento {
  id: string
  titulo: string
  descripcion: string
  fecha: string // AAAA-MM-DD
  fechaFin: string // AAAA-MM-DD, igual a fecha si es de un día
  hora: string
  lugar: string
  /** Personas en total (inscritos más acompañantes). 0 = sin límite. */
  cupo: number
  /** Valor por persona en pesos. 0 = gratis. */
  costo: number
  /** Si el formulario público acepta inscripciones. */
  abierto: boolean
  /** Personas inscritas hasta ahora (lo sube cada inscripción). */
  inscritos: number
  /** Id de la última inscripción; las reglas lo usan para que el contador suba junto con ella. */
  ultimaInscripcion: string
  creadoEn: number
}

/** eventos/{id}/inscripciones/{id} */
export interface Inscripcion {
  id: string
  nombres: string
  apellidos: string
  celular: string
  correo: string
  /** Personas que vienen con quien se inscribe (hijos, esposa…). */
  acompanantes: number
  notas: string
  autorizaDatos: boolean
  creadoEn: { toMillis: () => number } | null
  pagado: boolean
  asistio: boolean
}

export const CATEGORIAS_BIEN = ['Sonido', 'Proyección', 'Instrumentos', 'Muebles', 'Cocina', 'Oficina', 'Herramientas', 'Otro'] as const
export const ESTADOS_BIEN = ['bueno', 'regular', 'danado', 'baja'] as const
export type EstadoBien = (typeof ESTADOS_BIEN)[number]
export const NOMBRE_ESTADO_BIEN: Record<EstadoBien, string> = { bueno: 'Bueno', regular: 'Regular', danado: 'Dañado', baja: 'Dado de baja' }

/** bienes/{id}: inventario de equipos y muebles. */
export interface Bien {
  id: string
  nombre: string
  categoria: string
  ubicacion: string
  cantidad: number
  estado: EstadoBien
  marca: string
  serial: string
  fechaCompra: string | null
  /** Valor de compra en pesos, por unidad. */
  valor: number
  responsable: string
  /** Enlace a una foto o la factura en Drive. */
  enlace: string
  notas: string
  ultimaRevision: string | null
  actualizadoEn: number
}

// ---------- Planeador del año ----------

export const CATEGORIAS_PLAN = ['culto', 'reunion', 'campana', 'celebracion', 'ministerio', 'otro'] as const
export type CategoriaPlan = (typeof CATEGORIAS_PLAN)[number]
export const NOMBRE_CATEGORIA_PLAN: Record<CategoriaPlan, string> = {
  culto: 'Culto especial', reunion: 'Reunión del equipo', campana: 'Campaña o evangelismo', celebracion: 'Celebración',
  ministerio: 'Ministerio o grupo', otro: 'Otro'
}

/** plan/{id}: fecha importante del año para el equipo de trabajo (Santa Cena, aniversario, reuniones, campañas…). */
export interface FechaPlan {
  id: string
  titulo: string
  fecha: string // AAAA-MM-DD
  fechaFin: string // igual a fecha si es de un día
  categoria: CategoriaPlan
  responsable: string
  notas: string
  creadoPor: string
  actualizadoEn: number
  /** Ministerio o grupo al que pertenece la fecha, si es de uno. */
  grupoId?: string | null
}
