// Bandeja de impresión: lee el correo de impresión de la iglesia por IMAP (Gmail con
// contraseña de aplicación), baja los adjuntos permitidos y los deja listos para imprimir.
import { app, safeStorage, shell } from 'electron'
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { basename, dirname, extname, join } from 'node:path'
import { promisify } from 'node:util'
import { ImapFlow } from 'imapflow'
import { simpleParser } from 'mailparser'

const ejecutar = promisify(execFile)

export const EXTENSIONES = ['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.jpg', '.jpeg', '.png']
const OFIMATICA = ['.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx']
const TAMANO_MAXIMO = 25 * 1024 * 1024
const COPIAS_MAXIMAS = 50

export type EstadoArchivo = 'imprimir' | 'revisar' | 'impreso' | 'descartado'

export interface ArchivoBandeja {
  id: string
  ruta: string
  archivo: string
  remitente: string
  asunto: string
  copias: number
  estado: EstadoArchivo
  recibido: number
  impresoEn: number | null
}

interface ConfigBandeja {
  correo: string
  /** Solo se toman los correos enviados a correo+etiqueta@… (por ejemplo +imprimir). Vacío = todos. */
  etiqueta: string
  claveCifrada: string | null
  servidor: string
  carpeta: string
  ultimoUid: number
  uidValidity: string | null
}

const CARPETAS: Record<EstadoArchivo, string> = {
  imprimir: 'Para imprimir',
  revisar: 'Revisar',
  impreso: 'Impresos',
  descartado: 'Descartados'
}

const rutaConfig = () => join(app.getPath('userData'), 'bandeja.json')

function leerConfig(): ConfigBandeja {
  const base: ConfigBandeja = {
    correo: '',
    etiqueta: 'imprimir',
    claveCifrada: null,
    servidor: 'imap.gmail.com',
    carpeta: join(app.getPath('documents'), 'PIBB', 'Impresión'),
    ultimoUid: 0,
    uidValidity: null
  }
  try {
    return { ...base, ...JSON.parse(readFileSync(rutaConfig(), 'utf8')) }
  } catch {
    return base
  }
}

function guardarConfig(c: ConfigBandeja): void {
  mkdirSync(dirname(rutaConfig()), { recursive: true })
  writeFileSync(rutaConfig(), JSON.stringify(c, null, 2))
}

/** Dirección que la gente usa para mandar a imprimir: correo+etiqueta@dominio. */
export function direccionImpresion(c: Pick<ConfigBandeja, 'correo' | 'etiqueta'>): string {
  if (!c.correo || !c.etiqueta || !c.correo.includes('@')) return c.correo
  const [usuario, dominio] = c.correo.split('@')
  return `${usuario}+${c.etiqueta}@${dominio}`
}

/** Lo que la interfaz puede ver de la configuración: nunca la contraseña. */
export function configPublica() {
  const c = leerConfig()
  return {
    correo: c.correo,
    etiqueta: c.etiqueta,
    direccion: direccionImpresion(c),
    servidor: c.servidor,
    carpeta: c.carpeta,
    tieneClave: Boolean(c.claveCifrada)
  }
}

export function configurar(datos: { correo: string; etiqueta?: string; clave?: string; carpeta?: string }): ReturnType<typeof configPublica> {
  const c = leerConfig()
  if (datos.etiqueta !== undefined) {
    const etiqueta = datos.etiqueta.trim().toLowerCase()
    if (etiqueta && !/^[a-z0-9._-]{1,30}$/.test(etiqueta)) throw new Error('La etiqueta solo puede tener letras, números, punto, guion o guion bajo.')
    c.etiqueta = etiqueta
  }
  if (datos.correo !== c.correo) {
    c.ultimoUid = 0
    c.uidValidity = null
  }
  c.correo = datos.correo.trim()
  if (datos.carpeta) c.carpeta = datos.carpeta
  if (datos.clave) {
    if (!safeStorage.isEncryptionAvailable()) throw new Error('Este PC no permite guardar la contraseña cifrada.')
    c.claveCifrada = safeStorage.encryptString(datos.clave.replace(/\s/g, '')).toString('base64')
  }
  guardarConfig(c)
  return configPublica()
}

// ---------- Índice de archivos ----------

const rutaIndice = () => join(leerConfig().carpeta, 'indice.json')

function leerIndice(): ArchivoBandeja[] {
  try {
    return JSON.parse(readFileSync(rutaIndice(), 'utf8'))
  } catch {
    return []
  }
}

function guardarIndice(lista: ArchivoBandeja[]): void {
  mkdirSync(dirname(rutaIndice()), { recursive: true })
  writeFileSync(rutaIndice(), JSON.stringify(lista, null, 2))
}

export const listar = (): ArchivoBandeja[] => leerIndice().sort((a, b) => b.recibido - a.recibido)

/** Nombre de archivo seguro para Windows, sin rutas ni caracteres prohibidos. */
function limpiar(texto: string, largo = 60): string {
  return texto.replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\.\.+/g, '.').replace(/\s+/g, ' ').trim().slice(0, largo) || 'sin nombre'
}

function rutaLibre(carpeta: string, nombre: string): string {
  const ext = extname(nombre)
  const raiz = nombre.slice(0, nombre.length - ext.length)
  let ruta = join(carpeta, nombre)
  for (let i = 2; existsSync(ruta); i++) ruta = join(carpeta, `${raiz} (${i})${ext}`)
  return ruta
}

function mover(item: ArchivoBandeja, estado: EstadoArchivo): ArchivoBandeja {
  const dia = new Date(item.recibido).toISOString().slice(0, 10)
  const destino = join(leerConfig().carpeta, CARPETAS[estado], dia)
  mkdirSync(destino, { recursive: true })
  const nueva = rutaLibre(destino, basename(item.ruta))
  if (existsSync(item.ruta)) renameSync(item.ruta, nueva)
  return { ...item, ruta: nueva, estado }
}

// ---------- Revisar el correo ----------

let revisando = false

export interface ResultadoRevision {
  nuevos: number
  aRevisar: number
  ignorados: number
}

/**
 * Baja los adjuntos de los correos nuevos. `permitidos` son los correos de las personas
 * registradas en la app: sus archivos van directo a "Para imprimir"; los demás, a "Revisar".
 */
export async function revisar(permitidos: string[]): Promise<ResultadoRevision> {
  if (revisando) return { nuevos: 0, aRevisar: 0, ignorados: 0 }
  const c = leerConfig()
  if (!c.correo || !c.claveCifrada) throw new Error('Falta configurar el correo de impresión.')
  const clave = safeStorage.decryptString(Buffer.from(c.claveCifrada, 'base64'))
  const lista = new Set(permitidos.map((p) => p.trim().toLowerCase()).filter(Boolean))
  const resultado: ResultadoRevision = { nuevos: 0, aRevisar: 0, ignorados: 0 }
  const indice = leerIndice()

  revisando = true
  const cliente = new ImapFlow({ host: c.servidor, port: 993, secure: true, auth: { user: c.correo, pass: clave }, logger: false })
  try {
    await cliente.connect()
    const candado = await cliente.getMailboxLock('INBOX')
    try {
      const buzon = cliente.mailbox
      const validez = buzon ? String(buzon.uidValidity) : null
      if (validez !== c.uidValidity) {
        c.uidValidity = validez
        c.ultimoUid = 0
      }
      // La primera vez solo se miran los correos de los últimos 7 días.
      const rango: Record<string, unknown> = c.ultimoUid > 0
        ? { uid: `${c.ultimoUid + 1}:*` }
        : { since: new Date(Date.now() - 7 * 24 * 3600 * 1000) }
      // Si la cuenta recibe otros correos, solo se toman los enviados a la dirección +etiqueta.
      // En Gmail "deliveredto:" cubre Para, CC y CCO; en otros servidores se busca en Para.
      if (c.etiqueta) {
        const direccion = direccionImpresion(c)
        if (/gmail\.com$/i.test(c.servidor)) rango.gmraw = `deliveredto:${direccion}`
        else rango.to = direccion
      }
      const uids = (await cliente.search(rango, { uid: true })) || []
      for (const uid of uids.filter((u) => u > c.ultimoUid).sort((a, b) => a - b)) {
        const msg = await cliente.fetchOne(String(uid), { source: true }, { uid: true })
        if (!msg || !msg.source) continue
        const correo = await simpleParser(msg.source)
        const remitente = (correo.from?.value[0]?.address ?? '').toLowerCase()
        const asunto = correo.subject ?? ''
        const copias = Math.min(Math.max(Number(/copias?\s*:\s*(\d+)/i.exec(asunto)?.[1] ?? 1), 1), COPIAS_MAXIMAS)
        const estado: EstadoArchivo = lista.has(remitente) ? 'imprimir' : 'revisar'
        const recibido = (correo.date ?? new Date()).getTime()
        const destino = join(c.carpeta, CARPETAS[estado], new Date(recibido).toISOString().slice(0, 10))

        for (const adj of correo.attachments) {
          const original = limpiar(adj.filename ?? 'archivo', 80)
          const ext = extname(original).toLowerCase()
          if (!EXTENSIONES.includes(ext) || adj.size > TAMANO_MAXIMO || adj.related) {
            resultado.ignorados++
            continue
          }
          mkdirSync(destino, { recursive: true })
          const nombre = `${limpiar(remitente.split('@')[0], 30)} - ${limpiar(asunto, 40)} - ${original}`
          const ruta = rutaLibre(destino, nombre.endsWith(ext) ? nombre : `${nombre}${ext}`)
          writeFileSync(ruta, adj.content)
          indice.push({
            id: `${uid}-${indice.length}-${Date.now().toString(36)}`,
            ruta, archivo: original, remitente, asunto, copias, estado, recibido, impresoEn: null
          })
          if (estado === 'imprimir') resultado.nuevos++
          else resultado.aRevisar++
        }
        await cliente.messageFlagsAdd(String(uid), ['\\Seen'], { uid: true })
        c.ultimoUid = Math.max(c.ultimoUid, uid)
        guardarIndice(indice)
        guardarConfig(c)
      }
    } finally {
      candado.release()
    }
    await cliente.logout()
  } finally {
    revisando = false
  }
  return resultado
}

// ---------- Acciones sobre un archivo ----------

function buscar(id: string): [ArchivoBandeja[], number] {
  const lista = leerIndice()
  const i = lista.findIndex((a) => a.id === id)
  if (i < 0) throw new Error('Ese archivo ya no está en la bandeja.')
  return [lista, i]
}

export function cambiarEstado(id: string, estado: 'imprimir' | 'descartado'): void {
  const [lista, i] = buscar(id)
  lista[i] = mover(lista[i], estado)
  guardarIndice(lista)
}

export function cambiarCopias(id: string, copias: number): void {
  const [lista, i] = buscar(id)
  lista[i].copias = Math.min(Math.max(Math.round(copias), 1), COPIAS_MAXIMAS)
  guardarIndice(lista)
}

export async function abrir(id: string): Promise<void> {
  const [lista, i] = buscar(id)
  const error = await shell.openPath(lista[i].ruta)
  if (error) throw new Error(error)
}

const SOFFICE = [
  'C:\\Program Files\\LibreOffice\\program\\soffice.exe',
  'C:\\Program Files (x86)\\LibreOffice\\program\\soffice.exe',
  '/usr/bin/soffice',
  '/Applications/LibreOffice.app/Contents/MacOS/soffice'
]
const SUMATRA = [
  join(process.env.LOCALAPPDATA ?? '', 'SumatraPDF', 'SumatraPDF.exe'),
  'C:\\Program Files\\SumatraPDF\\SumatraPDF.exe'
]

/** Word, Excel y PowerPoint se pasan a PDF con LibreOffice, si está instalado. */
async function aPdf(ruta: string): Promise<string> {
  if (!OFIMATICA.includes(extname(ruta).toLowerCase())) return ruta
  const soffice = SOFFICE.find(existsSync)
  if (!soffice) return ruta
  const salida = join(app.getPath('temp'), 'pibb-impresion')
  mkdirSync(salida, { recursive: true })
  await ejecutar(soffice, ['--headless', '--convert-to', 'pdf', '--outdir', salida, ruta], { timeout: 120_000 })
  const pdf = join(salida, `${basename(ruta, extname(ruta))}.pdf`)
  return existsSync(pdf) ? pdf : ruta
}

/** Imprime en la impresora predeterminada de Windows. */
async function imprimirArchivo(ruta: string, copias: number): Promise<void> {
  if (process.platform === 'win32') {
    const sumatra = SUMATRA.find(existsSync)
    if (sumatra && extname(ruta).toLowerCase() === '.pdf') {
      await ejecutar(sumatra, ['-print-to-default', '-print-settings', `${copias}x`, '-silent', ruta], { timeout: 120_000 })
      return
    }
    // Sin SumatraPDF: se usa el programa que Windows tenga para ese tipo de archivo.
    for (let n = 0; n < copias; n++) {
      await ejecutar('powershell.exe', [
        '-NoProfile', '-Command', 'Start-Process -FilePath $args[0] -Verb Print -Wait', ruta
      ], { timeout: 120_000 })
    }
    return
  }
  await ejecutar('lp', ['-n', String(copias), ruta], { timeout: 60_000 })
}

export async function imprimir(id: string): Promise<void> {
  const [lista, i] = buscar(id)
  const item = lista[i]
  if (item.estado !== 'imprimir') throw new Error('Este archivo no está aprobado para imprimir.')
  await imprimirArchivo(await aPdf(item.ruta), item.copias)
  lista[i] = { ...mover(item, 'impreso'), impresoEn: Date.now() }
  guardarIndice(lista)
}
