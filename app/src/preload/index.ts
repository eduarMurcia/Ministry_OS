// Puente seguro entre la interfaz y el proceso principal.
import { contextBridge, ipcRenderer } from 'electron'
import type { ConfigLocal } from '../main/index'

const pibb = {
  esEscritorio: true as const,
  leerConfig: (): Promise<ConfigLocal> => ipcRenderer.invoke('config:leer'),
  guardarConfig: (cambios: Partial<ConfigLocal>): Promise<ConfigLocal> =>
    ipcRenderer.invoke('config:guardar', cambios)
}

contextBridge.exposeInMainWorld('pibb', pibb)

export type PuentePibb = typeof pibb
