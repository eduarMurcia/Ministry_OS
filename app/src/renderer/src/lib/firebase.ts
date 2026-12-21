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

const app = initializeApp(firebaseConfigurado ? config : { apiKey: 'sin-configurar', projectId: 'sin-configurar' })

export const auth = getAuth(app)
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
})
