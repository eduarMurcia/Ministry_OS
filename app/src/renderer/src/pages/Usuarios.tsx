import { actualizarUsuario, useUsuarios } from '../lib/datos'
import { useSesion } from '../lib/sesion'
import { NOMBRE_ROL, ROLES, type Rol } from '../lib/tipos'

export default function Usuarios() {
  const { usuario } = useSesion()
  const usuarios = useUsuarios()

  if (!usuario?.roles.includes('pastor')) return <p>Solo el pastor administra los usuarios.</p>

  function alternarRol(uid: string, roles: Rol[], rol: Rol) {
    if (uid === usuario!.uid && rol === 'pastor') return // nadie se quita su propio rol de pastor
    const nuevos = roles.includes(rol) ? roles.filter((r) => r !== rol) : [...roles, rol]
    void actualizarUsuario(uid, { roles: nuevos })
  }

  return (
    <>
      <h1>Usuarios y roles</h1>
      <p className="nota">Quien crea su cuenta aparece aquí sin acceso. Active la cuenta y marque sus roles.</p>
      <table className="tabla">
        <thead>
          <tr><th>Nombre</th><th>Acceso</th>{ROLES.map((r) => <th key={r}>{NOMBRE_ROL[r]}</th>)}</tr>
        </thead>
        <tbody>
          {usuarios.map((u) => (
            <tr key={u.uid}>
              <td>{u.nombre}</td>
              <td>
                <input type="checkbox" checked={u.activo} disabled={u.uid === usuario.uid}
                  onChange={(e) => void actualizarUsuario(u.uid, { activo: e.target.checked })} />
              </td>
              {ROLES.map((r) => (
                <td key={r}>
                  <input type="checkbox" checked={u.roles.includes(r)} onChange={() => alternarRol(u.uid, u.roles, r)} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}
