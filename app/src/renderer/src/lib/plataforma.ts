// Saber si corre en un PC (Electron) o en el celular (navegador).
import type { Modo } from './tipos'

export const esEscritorio = (): boolean => window.pibb?.esEscritorio === true

export interface ConfigPC {
  modo: Exclude<Modo, 'celular'> | null
  pantallaCompleta: boolean
  iniciarConWindows: boolean
  motorProyeccion: 'propia' | 'freeshow'
  freeshowPuerto: number
  freeshowClave: string
}

export async function leerConfigPC(): Promise<ConfigPC | null> {
  return window.pibb ? window.pibb.leerConfig() : null
}

export async function guardarConfigPC(cambios: Partial<ConfigPC>): Promise<ConfigPC | null> {
  return window.pibb ? window.pibb.guardarConfig(cambios) : null
}
