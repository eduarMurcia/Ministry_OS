// Sesión: usuario de Firebase Auth + su ficha en usuarios/{uid} con los roles.
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { onAuthStateChanged, signOut, type User } from 'firebase/auth'
import { doc, onSnapshot } from 'firebase/firestore'
import { auth, db } from './firebase'
import type { Usuario } from './tipos'

interface Sesion {
  cargando: boolean
  cuenta: User | null
  usuario: Usuario | null
  salir: () => Promise<void>
}

const ContextoSesion = createContext<Sesion | null>(null)

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [cuenta, setCuenta] = useState<User | null>(null)
  const [usuario, setUsuario] = useState<Usuario | null>(null)
  const [cargando, setCargando] = useState(true)

  useEffect(() => onAuthStateChanged(auth, (c) => {
    setCuenta(c)
    if (!c) {
      setUsuario(null)
      setCargando(false)
    }
  }), [])

  useEffect(() => {
    if (!cuenta) return
    setCargando(true)
    return onSnapshot(
      doc(db, 'usuarios', cuenta.uid),
      (d) => {
        setUsuario(d.exists() ? ({ uid: d.id, ...d.data() } as Usuario) : null)
        setCargando(false)
      },
      () => {
        setUsuario(null)
        setCargando(false)
      }
    )
  }, [cuenta])

  return (
    <ContextoSesion.Provider value={{ cargando, cuenta, usuario, salir: () => signOut(auth) }}>
      {children}
    </ContextoSesion.Provider>
  )
}

export function useSesion(): Sesion {
  const s = useContext(ContextoSesion)
  if (!s) throw new Error('useSesion fuera de ProveedorSesion')
  return s
}
