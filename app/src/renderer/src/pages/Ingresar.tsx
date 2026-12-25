import { useState, type FormEvent } from 'react'
import logoVino from '../assets/marca/logo-vino.png'
import { createUserWithEmailAndPassword, sendPasswordResetEmail, signInWithEmailAndPassword, updateProfile } from 'firebase/auth'
import { registro } from '../lib/sesion'
import { auth, configFirebase } from '../lib/firebase'

/** Explica en palabras el código de error de Firebase Auth. Siempre deja ver el código, para saber la causa real. */
export function textoErrorAuth(codigo: string, creando = false): string {
  switch (codigo) {
    case 'auth/invalid-credential':
    case 'auth/invalid-login-credentials':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'El correo o la contraseña no coinciden.'
    case 'auth/invalid-email':
      return 'El correo no está bien escrito. Revise que no tenga espacios.'
    case 'auth/user-disabled':
      return 'Esta cuenta está desactivada en Firebase.'
    case 'auth/too-many-requests':
      return 'Firebase bloqueó los intentos por un rato porque hubo muchos seguidos. Espere unos minutos o restablezca la contraseña.'
    case 'auth/network-request-failed':
      return 'No hay conexión con Firebase. Revise el internet; si tiene una VPN o un bloqueador activo, apáguelo y pruebe otra vez.'
    case 'auth/api-key-not-valid':
    case 'auth/api-key-not-valid.-please-pass-a-valid-api-key.':
    case 'auth/invalid-api-key':
      return 'La configuración de Firebase de esta versión está mal (la clave de la API no es válida). Hay que revisar app/.env y volver a publicar.'
    case 'auth/operation-not-allowed':
      return 'El ingreso con correo y contraseña no está activado en Firebase Authentication.'
    case 'auth/unauthorized-domain':
      return 'Este dominio no está autorizado en Firebase Authentication.'
    case 'auth/email-already-in-use':
      return 'Ya existe una cuenta con ese correo. Use "Ya tengo cuenta".'
    case 'auth/weak-password':
      return 'La contraseña debe tener al menos 6 caracteres.'
    case 'auth/missing-email':
      return 'Escriba el correo.'
    default:
      return creando ? 'No se pudo crear la cuenta.' : 'No se pudo entrar.'
  }
}

const codigoDe = (e: unknown) => (e as { code?: string })?.code ?? 'desconocido'

export default function Ingresar() {
  const [correo, setCorreo] = useState('')
  const [clave, setClave] = useState('')
  const [error, setError] = useState<{ texto: string; codigo: string } | null>(null)
  const [aviso, setAviso] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [nueva, setNueva] = useState(false)
  const [nombre, setNombre] = useState('')

  async function entrar(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setAviso('')
    setEnviando(true)
    try {
      if (nueva) {
        // La ficha en usuarios/{uid} la crea la sesión al detectar la cuenta nueva.
        registro.nombre = nombre.trim()
        const { user } = await createUserWithEmailAndPassword(auth, correo.trim(), clave)
        await updateProfile(user, { displayName: nombre.trim() }).catch(() => undefined)
      } else {
        await signInWithEmailAndPassword(auth, correo.trim(), clave)
      }
    } catch (err) {
      const codigo = codigoDe(err)
      setError({ texto: textoErrorAuth(codigo, nueva), codigo })
    } finally {
      setEnviando(false)
    }
  }

  async function olvide() {
    setError(null)
    setAviso('')
    if (!correo.trim()) {
      setError({ texto: 'Escriba primero su correo arriba.', codigo: 'auth/missing-email' })
      return
    }
    try {
      await sendPasswordResetEmail(auth, correo.trim())
      setAviso(`Si ${correo.trim()} tiene cuenta, le llegará un correo para poner una contraseña nueva. Revise también la carpeta de spam.`)
    } catch (err) {
      const codigo = codigoDe(err)
      setError({ texto: textoErrorAuth(codigo), codigo })
    }
  }

  return (
    <form className="centro tarjeta-form" onSubmit={entrar}>
      <img className="logo-ingreso" src={logoVino} alt="Primera Iglesia Bíblica Bautista de Montenegro" />
      <h1>PIBB Central</h1>
      {nueva && <label>Nombre completo<input value={nombre} onChange={(e) => setNombre(e.target.value)} required /></label>}
      <label>Correo<input type="email" value={correo} autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="username" onChange={(e) => setCorreo(e.target.value)} required autoFocus /></label>
      <label>Contraseña<input type="password" value={clave} autoComplete={nueva ? 'new-password' : 'current-password'} onChange={(e) => setClave(e.target.value)} required /></label>
      {error && <p className="error">{error.texto}<br /><small>Código: {error.codigo}</small></p>}
      {aviso && <p className="nota">{aviso}</p>}
      <button type="submit" disabled={enviando}>{enviando ? 'Un momento…' : nueva ? 'Crear cuenta' : 'Entrar'}</button>
      {!nueva && <button type="button" className="secundario" onClick={() => void olvide()}>Olvidé mi contraseña</button>}
      <button type="button" className="secundario" onClick={() => { setNueva(!nueva); setError(null); setAviso('') }}>
        {nueva ? 'Ya tengo cuenta' : 'Crear una cuenta nueva'}
      </button>
      <p className="nota diagnostico">Proyecto {configFirebase.projectId || '(vacío)'} · clave …{configFirebase.finClave}</p>
    </form>
  )
}
