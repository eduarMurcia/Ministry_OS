import { actualizarUsuario, useUsuarios } from '../lib/datos'
import { useSesion } from '../lib/sesion'
import { NOMBRE_ROL, ROLES, type Rol } from '../lib/tipos'
import { PERFILES, perfilDe } from '../lib/roles'

export default function Usuarios() {
  const { usuario } = useSesion()
  const usuarios = useUsuarios()

  if (!usuario?.roles.includes('pastor')) return <p>Solo el pastor administra los usuarios.</p>

  function alternarRol(uid: string, roles: Rol[], rol: Rol) {
    if (uid === usuario!.uid && rol === 'pastor') return // nadie se quita su propio rol de pastor
    const nuevos = roles.includes(rol) ? roles.filter((r) => r !== rol) : [...roles, rol]
    void actualizarUsuario(uid, { roles: nuevos })
  }

  function ponerPerfil(uid: string, roles: Rol[], id: string) {
    const perfil = PERFILES.find((p) => p.id === id)
    if (!perfil) return
    // Nadie se quita su propio rol de pastor.
    const nuevos = uid === usuario!.uid && roles.includes('pastor') && !perfil.roles.includes('pastor') ? ['pastor' as Rol, ...perfil.roles] : perfil.roles
    void actualizarUsuario(uid, { roles: nuevos })
  }

  return (
    <>
      <h1>Usuarios y roles</h1>
      <p className="nota">Quien crea su cuenta aparece aquí sin acceso. Active la cuenta y elija su perfil; los roles se pueden ajustar uno por uno.</p>
      <ul className="lista-perfiles">
        {PERFILES.map((p) => <li key={p.id}><strong>{p.nombre}:</strong> {p.ve}</li>)}
      </ul>
      <table className="tabla">
        <thead>
          <tr><th>Nombre</th><th>Acceso</th><th>Perfil</th>{ROLES.map((r) => <th key={r}>{NOMBRE_ROL[r]}</th>)}</tr>
        </thead>
        <tbody>
          {usuarios.map((u) => (
            <tr key={u.uid}>
              <td>{u.nombre}</td>
              <td>
                <input type="checkbox" checked={u.activo} disabled={u.uid === usuario.uid}
                  onChange={(e) => void actualizarUsuario(u.uid, { activo: e.target.checked })} />
              </td>
              <td>
                <select value={perfilDe(u.roles)} onChange={(e) => ponerPerfil(u.uid, u.roles, e.target.value)}>
                  {PERFILES.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                  <option value="personalizado" disabled>Personalizado</option>
                </select>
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
