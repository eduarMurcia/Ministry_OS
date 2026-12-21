// Dirección pública donde se publica la versión web (Firebase Hosting).
const proyecto = import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined
export const URL_PUBLICA: string =
  (import.meta.env.VITE_URL_PUBLICA as string | undefined) || (proyecto ? `https://${proyecto}.web.app` : '')

export const urlFormulario = (cual: 'bienvenida' | 'oracion'): string => `${URL_PUBLICA}/#/formulario/${cual}`
export const urlInscripcion = (eventoId: string): string => `${URL_PUBLICA}/#/formulario/evento/${eventoId}`
