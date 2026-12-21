// Enlace con FreeShow (programa de proyección gratuito) por su API REST.
// En FreeShow: Configuración > Conexiones > activar "WebSocket/REST API". Puerto REST por defecto: 5506.
// Documentación: https://freeshow.app/api

export interface ConfigFreeShow {
  puerto: number
  /** Clave de la API, si se puso una en FreeShow. Vacía = sin clave. */
  clave: string
}

export const ACCIONES_FREESHOW = ['next_slide', 'previous_slide', 'clear_all', 'name_select_show', 'create_show', 'index_select_slide'] as const
export type AccionFreeShow = (typeof ACCIONES_FREESHOW)[number]

export interface RespuestaFreeShow {
  ok: boolean
  error?: string
}

export async function enviarFreeShow(cfg: ConfigFreeShow, accion: AccionFreeShow, datos: Record<string, unknown> = {}): Promise<RespuestaFreeShow> {
  if (!ACCIONES_FREESHOW.includes(accion)) return { ok: false, error: 'Acción no permitida' }
  try {
    const r = await fetch(`http://127.0.0.1:${cfg.puerto}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(cfg.clave ? { Authorization: `Bearer ${cfg.clave}` } : {}) },
      body: JSON.stringify({ action: accion, ...datos }),
      signal: AbortSignal.timeout(2500)
    })
    if (r.status === 401) return { ok: false, error: 'FreeShow pide una clave distinta. Revise la clave de la API.' }
    if (!r.ok) return { ok: false, error: `FreeShow respondió ${r.status}` }
    return { ok: true }
  } catch (e) {
    const msg = (e as Error).name === 'TimeoutError' ? 'FreeShow no respondió' : 'No se encontró FreeShow. ¿Está abierto y con la API activada?'
    return { ok: false, error: msg }
  }
}

/** Prueba la conexión sin cambiar nada en pantalla: cualquier respuesta HTTP cuenta como "FreeShow está ahí". */
export async function probarFreeShow(cfg: ConfigFreeShow): Promise<RespuestaFreeShow> {
  try {
    const r = await fetch(`http://127.0.0.1:${cfg.puerto}`, {
      method: 'GET',
      headers: cfg.clave ? { Authorization: `Bearer ${cfg.clave}` } : {},
      signal: AbortSignal.timeout(2500)
    })
    if (r.status === 401) return { ok: false, error: 'FreeShow está abierto, pero la clave no coincide.' }
    return { ok: true }
  } catch {
    return { ok: false, error: 'No se encontró FreeShow. Ábralo y active la API en Configuración > Conexiones.' }
  }
}
