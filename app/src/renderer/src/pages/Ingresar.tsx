import { useState, type FormEvent } from 'react'
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile } from 'firebase/auth'
import { registro } from '../lib/sesion'
import { auth } from '../lib/firebase'

export default function Ingresar() {
  const [correo, setCorreo] = useState('')
  const [clave, setClave] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [nueva, setNueva] = useState(false)
  const [nombre, setNombre] = useState('')

  async function entrar(e: FormEvent) {
    e.preventDefault()
    setError('')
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
    } catch {
      setError(nueva
        ? 'No se pudo crear la cuenta. Revise el correo y use una contraseña de al menos 6 caracteres.'
        : 'El correo o la contraseña no coinciden.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <form className="centro tarjeta-form" onSubmit={entrar}>
      <h1>PIBB Central</h1>
      {nueva && <label>Nombre completo<input value={nombre} onChange={(e) => setNombre(e.target.value)} required /></label>}
      <label>Correo<input type="email" value={correo} onChange={(e) => setCorreo(e.target.value)} required autoFocus /></label>
      <label>Contraseña<input type="password" value={clave} onChange={(e) => setClave(e.target.value)} required /></label>
      {error && <p className="error">{error}</p>}
      <button type="submit" disabled={enviando}>{enviando ? 'Un momento…' : nueva ? 'Crear cuenta' : 'Entrar'}</button>
      <button type="button" className="secundario" onClick={() => setNueva(!nueva)}>
        {nueva ? 'Ya tengo cuenta' : 'Crear una cuenta nueva'}
      </button>
    </form>
  )
}
