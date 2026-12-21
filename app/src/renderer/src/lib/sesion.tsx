// Sesión: usuario de Firebase Auth + su ficha en usuarios/{uid} con los roles.
// Si la cuenta existe pero no tiene ficha (por ejemplo, porque al crearla las reglas
// no estaban publicadas), la ficha se crea aquí al iniciar sesión.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { onAuthStateChanged, signOut, type User } from 'firebase/auth'
import { doc, onSnapshot } from 'firebase/firestore'
import { crearFichaUsuario } from './datos'
import { auth, db } from './firebase'
import type { Usuario } from './tipos'

export interface ErrorSesion {
  codigo: string
  mensaje: string
}

interface Sesion {
  cargando: boolean
  cuenta: User | null
  usuario: Usuario | null
  /** Error al leer o crear la ficha en Firestore; distinto de "no tiene acceso". */
  error: ErrorSesion | null
  reintentar: () => void
  salir: () => Promise<void>
}

/** Nombre escrito en "Crear cuenta", para la ficha que se crea justo después. */
export const registro: { nombre: string | null } = { nombre: null }

const ContextoSesion = createContext<Sesion | null>(null)

function aError(e: unknown): ErrorSesion {
  const codigo = (e as { code?: string })?.code ?? 'desconocido'
  const mensaje = (e as Error)?.message ?? String(e)
  return { codigo, mensaje }
}

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [cuenta, setCuenta] = useState<User | null>(null)
  const [usuario, setUsuario] = useState<Usuario | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<ErrorSesion | null>(null)
  const [intento, setIntento] = useState(0)
  const creando = useRef<string | null>(null)

  useEffect(() => onAuthStateChanged(auth, (c) => {
    setCuenta(c)
    setError(null)
    if (!c) {
      setUsuario(null)
      setCargando(false)
    }
  }), [])

  useEffect(() => {
    if (!cuenta) return
    setCargando(true)
    setError(null)
    return onSnapshot(
      doc(db, 'usuarios', cuenta.uid),
      { includeMetadataChanges: false },
      (d) => {
        if (d.exists()) {
          setUsuario({ uid: d.id, ...d.data() } as Usuario)
          setCargando(false)
          return
        }
        // Lo que viene de la caché local no prueba que la ficha falte en el servidor.
        if (d.metadata.fromCache) return
        setUsuario(null)
        if (creando.current === cuenta.uid) return
        creando.current = cuenta.uid
        const nombre = registro.nombre?.trim() || cuenta.displayName || cuenta.email?.split('@')[0] || 'Sin nombre'
        crearFichaUsuario(cuenta.uid, nombre)
          .then(() => {
            registro.nombre = null
          })
          .catch((e) => {
            creando.current = null
            setError(aError(e))
            setCargando(false)
          })
      },
      (e) => {
        setUsuario(null)
        setError(aError(e))
        setCargando(false)
      }
    )
  }, [cuenta, intento])

  return (
    <ContextoSesion.Provider
      value={{ cargando, cuenta, usuario, error, reintentar: () => setIntento((n) => n + 1), salir: () => signOut(auth) }}
    >
      {children}
    </ContextoSesion.Provider>
  )
}

export function useSesion(): Sesion {
  const s = useContext(ContextoSesion)
  if (!s) throw new Error('useSesion fuera de ProveedorSesion')
  return s
}
