// Revisa app/.env antes de armar la app o la web, para no publicar una versión que no puede conectarse a Firebase.
// Pasó el 21 de diciembre de 2026: la clave quedó como "????" y la web decía que la contraseña no coincidía.
import { loadEnv, type Plugin } from 'vite'

const REVISIONES: [string, RegExp, string][] = [
  ['VITE_FIREBASE_API_KEY', /^AIza[0-9A-Za-z_-]{35}$/, 'empieza con AIza y tiene 39 caracteres, sin comillas ni espacios'],
  ['VITE_FIREBASE_AUTH_DOMAIN', /^[a-z0-9.-]+\.[a-z]{2,}$/, 'es un dominio como ibbm-1610e.firebaseapp.com'],
  ['VITE_FIREBASE_PROJECT_ID', /^[a-z0-9-]{4,40}$/, 'es el id del proyecto, como ibbm-1610e'],
  ['VITE_FIREBASE_APP_ID', /^1:\d+:web:[0-9a-f]+$/, 'tiene la forma 1:NÚMERO:web:LETRAS']
]

export function problemasEnv(env: Record<string, string>): string[] {
  return REVISIONES.flatMap(([nombre, forma, como]) => {
    const v = env[nombre]
    if (!v) return [`Falta ${nombre}.`]
    if (!forma.test(v)) return [`${nombre} no tiene la forma esperada: ${como}. Ahora dice "${v.slice(0, 6)}…" (${v.length} caracteres).`]
    return []
  })
}

/**
 * Detiene el armado (vite build) si app/.env falta o está mal escrito. Al desarrollar solo avisa.
 * PIBB_PERMITIR_SIN_ENV=1 lo deja pasar con un aviso (lo usa el instalador de prueba de los PR en GitHub).
 */
export function validarEnv(dirEnv: string): Plugin {
  return {
    name: 'pibb-validar-env',
    configResolved(c) {
      const problemas = problemasEnv(loadEnv(c.mode, dirEnv, 'VITE_'))
      if (!problemas.length) return
      const texto = [
        'La configuración de Firebase en app/.env no está bien:',
        ...problemas.map((p) => `  - ${p}`),
        'Copie los valores desde la consola de Firebase (Configuración del proyecto > Tus apps > App web),',
        'no desde un chat: los chats ocultan la clave con puntos. Guarde .env con el Bloc de notas en UTF-8.'
      ].join('\n')
      if (c.command === 'build' && process.env.PIBB_PERMITIR_SIN_ENV !== '1') throw new Error(texto)
      c.logger.warn(texto)
    }
  }
}
