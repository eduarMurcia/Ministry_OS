import { actualizarUsuario, useUsuarios } from '../lib/datos'
import { useSesion } from '../lib/sesion'
import { NOMBRE_ROL, ROLES, type Rol } from '../lib/tipos'
import { PERFILES, alternarPerfil, tienePerfil } from '../lib/roles'
import { esEscritorio } from '../lib/plataforma'

export default function Usuarios() {
  const { usuario } = useSesion()
  const todos = useUsuarios()
  // Las cuentas que esperan acceso van primero, para encontrarlas rápido.
  const usuarios = [...todos].sort((a, b) => Number(a.activo) - Number(b.activo))

  if (!usuario?.roles.includes('pastor')) return <p>Solo el pastor administra los usuarios.</p>

  function alternarRol(uid: string, roles: Rol[], rol: Rol) {
    if (uid === usuario!.uid && rol === 'pastor') return // nadie se quita su propio rol de pastor
    const nuevos = roles.includes(rol) ? roles.filter((r) => r !== rol) : [...roles, rol]
    void actualizarUsuario(uid, { roles: nuevos })
  }

  function cambiarPerfil(uid: string, roles: Rol[], id: string) {
    let nuevos = alternarPerfil(roles, id)
    if (uid === usuario!.uid && roles.includes('pastor') && !nuevos.includes('pastor')) nuevos = ['pastor', ...nuevos] // nadie se quita su propio rol de pastor
    void actualizarUsuario(uid, { roles: nuevos })
  }

  // En el celular, una tarjeta por cuenta: la tabla con todos los roles no cabe.
  if (!esEscritorio()) {
    return (
      <>
        <h1>Usuarios y roles</h1>
        <p className="nota">Quien crea su cuenta aparece aquí sin acceso. Active la cuenta y marque sus perfiles; una misma cuenta puede tener varios.</p>
        <div className="usuarios-tarjetas">
          {usuarios.map((u) => (
            <section key={u.uid} className={`tarjeta usuario-tarjeta ${u.activo ? '' : 'pendiente'}`}>
              <div className="fila">
                <strong>{u.nombre}</strong>
                <span className="espacio" />
                {!u.activo && <span className="etiqueta">Esperando acceso</span>}
              </div>
              <label className="casilla">
                <input type="checkbox" checked={u.activo} disabled={u.uid === usuario.uid}
                  onChange={(e) => void actualizarUsuario(u.uid, { activo: e.target.checked })} />
                Tiene acceso a la app
              </label>
              <div className="perfiles-celda">
                {PERFILES.map((p) => (
                  <label key={p.id} className="casilla">
                    <input type="checkbox" checked={tienePerfil(u.roles, p.id)} onChange={() => cambiarPerfil(u.uid, u.roles, p.id)} />
                    {p.nombre.replace(' (cuenta del templo)', '')}
                  </label>
                ))}
              </div>
              <details>
                <summary>Roles uno por uno</summary>
                <div className="perfiles-celda">
                  {ROLES.map((r) => (
                    <label key={r} className="casilla">
                      <input type="checkbox" checked={u.roles.includes(r)} onChange={() => alternarRol(u.uid, u.roles, r)} />
                      {NOMBRE_ROL[r]}
                    </label>
                  ))}
                </div>
              </details>
            </section>
          ))}
        </div>
      </>
    )
  }

  return (
    <>
      <h1>Usuarios y roles</h1>
      <p className="nota">Quien crea su cuenta aparece aquí sin acceso. Active la cuenta y marque sus perfiles. Una misma cuenta puede tener varios (por ejemplo Iglesia y Secretaria), y los roles se pueden ajustar uno por uno.</p>
      <ul className="lista-perfiles">
        {PERFILES.map((p) => <li key={p.id}><strong>{p.nombre}:</strong> {p.ve}</li>)}
        <li><strong>Rol Oración (se marca aparte):</strong> las peticiones de oración que la persona aceptó compartir.</li>
      </ul>
      <table className="tabla">
        <thead>
          <tr><th>Nombre</th><th>Acceso</th><th>Perfiles</th>{ROLES.map((r) => <th key={r}>{NOMBRE_ROL[r]}</th>)}</tr>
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
                <div className="perfiles-celda">
                  {PERFILES.map((p) => (
                    <label key={p.id} className="casilla">
                      <input type="checkbox" checked={tienePerfil(u.roles, p.id)} onChange={() => cambiarPerfil(u.uid, u.roles, p.id)} />
                      {p.nombre.replace(' (cuenta del templo)', '')}
                    </label>
                  ))}
                </div>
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
