// Conexión a Firebase. La caché local deja seguir trabajando sin internet
// y sincroniza cuando vuelve la conexión.
import { initializeApp } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore'

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
}

export const firebaseConfigurado = Boolean(config.apiKey && config.projectId)

/**
 * Para revisar con qué configuración se armó esta versión (sale en la pantalla de ingreso).
 * La clave de la API web no es secreta (va dentro de la página publicada); se muestran solo sus últimos 4 caracteres
 * y si tiene caracteres raros (comillas, espacios), que es lo que pasa cuando .env quedó mal escrito.
 */
export const configFirebase = {
  projectId: String(config.projectId ?? ''),
  finClave: String(config.apiKey ?? '').slice(-4) + (/^AIza[0-9A-Za-z_-]{35}$/.test(String(config.apiKey ?? '')) ? '' : ' (formato raro)')
}

const app = initializeApp(firebaseConfigurado ? config : { apiKey: 'sin-configurar', projectId: 'sin-configurar' })

export const auth = getAuth(app)
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
})
