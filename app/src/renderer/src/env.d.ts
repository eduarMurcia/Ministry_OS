/// <reference types="vite/client" />
import type { PuentePibb } from '../../preload/index'

declare global {
  interface Window {
    /** Solo existe dentro de la app de escritorio. En el celular es undefined. */
    pibb?: PuentePibb
  }
}
