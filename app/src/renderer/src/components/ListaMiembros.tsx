import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ausentesDosDomingos, cerrarLista, marcarPresente, sincronizarDirectorio, useCultos, useDirectorio, useLista, usePersonas, useUsuarios
} from '../lib/datos'
import { fechaLocal } from '../lib/plantillas'
import { tieneRol } from '../lib/roles'
import { useSesion } from '../lib/sesion'
import type { EntradaDirectorio } from '../lib/tipos'

const normal = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

/**
 * Lista de chequeo de miembros por culto. La pueden llevar tesorería, secretaría, bienvenida y sonido:
 * solo ven nombres (el directorio), no la ficha de cada persona.
 */
export default function ListaMiembros() {
  const { usuario } = useSesion()
  const veFichas = tieneRol(usuario, 'secretaria', 'bienvenida')
  const cultos = useCultos()
  const directorio = useDirectorio()
  const personas = usePersonas(veFichas)
  const usuarios = useUsuarios()
  const hoy = fechaLocal()
  const recientes = useMemo(() => cultos.filter((c) => c.fecha <= hoy).slice(-8).reverse(), [cultos, hoy])
  const [cultoId, setCultoId] = useState('')
  const culto = recientes.find((c) => c.id === cultoId) ?? recientes[0]
  const lista = useLista(culto?.id ?? null)
  const [buscar, setBuscar] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [revisando, setRevisando] = useState(false)

  // Quien ve las fichas mantiene al día el directorio de nombres que usan los demás.
  useEffect(() => {
    if (veFichas && personas.length) void sincronizarDirectorio(personas, directorio).catch(() => {})
  }, [veFichas, personas, directorio])

  const presentes = new Set(lista?.presentes ?? [])
  const quienes = directorio.filter((p) => p.estado === 'miembro' || p.estado === 'asistente')
  const t = normal(buscar.trim())
  const visibles = t ? quienes.filter((p) => normal(p.nombre).includes(t)) : quienes

  if (!recientes.length) return <section className="tarjeta"><h2>Lista de miembros</h2><p className="nota">Todavía no hay cultos pasados ni de hoy.</p></section>
  if (!culto) return null
  const nombreCulto = `${culto.tipo === 'domingo' ? 'Domingo' : 'Miércoles'} ${culto.fecha}`

  // El responsable de las llamadas: quien tenga Bienvenida; si nadie, el pastor.
  const activos = usuarios.filter((u) => u.activo)
  const responsable = activos.find((u) => u.roles.includes('bienvenida') && !u.roles.includes('pastor')) ?? activos.find((u) => u.roles.includes('pastor')) ?? null

  async function cerrar() {
    if (!culto || !usuario) return
    setRevisando(true)
    setMensaje('')
    try {
      const { ausentes, motivo } = await ausentesDosDomingos(culto, cultos, directorio)
      if (ausentes.length && !responsable) throw new Error('No hay nadie con Bienvenida ni pastor activo para hacer las llamadas.')
      const nombres = ausentes.map((a: EntradaDirectorio) => a.nombre).join(', ')
      if (ausentes.length && !confirm(`Faltaron dos domingos seguidos: ${nombres}. Se crea una llamada de seguimiento para ${responsable!.nombre}. ¿Cerrar la lista?`)) return
      await cerrarLista(culto, usuario.nombre, ausentes, ausentes.length ? { uid: responsable!.uid, nombre: responsable!.nombre } : null)
      setMensaje(ausentes.length ? `Lista cerrada. ${ausentes.length} pasaron a seguimiento con ${responsable!.nombre}.` : `Lista cerrada. ${motivo || 'Nadie faltó dos domingos seguidos.'}`)
    } catch (e) {
      setMensaje(`No se pudo cerrar: ${(e as Error).message}`)
    } finally {
      setRevisando(false)
    }
  }

  return (
    <section className="tarjeta lista-miembros">
      <div className="fila">
        <h2>Lista de miembros</h2>
        <span className="espacio" />
        <select value={culto.id} onChange={(e) => { setCultoId(e.target.value); setMensaje('') }}>
          {recientes.map((c) => <option key={c.id} value={c.id}>{c.tipo === 'domingo' ? 'Domingo' : 'Miércoles'} {c.fecha}{c.fecha === hoy ? ' (hoy)' : ''}</option>)}
        </select>
      </div>
      <p className="nota">
        Marque a quienes vinieron al culto del {nombreCulto}. Cada marca se guarda al instante. Al cerrar la lista del domingo,
        quien no vino ni este domingo ni el anterior (ni el miércoles entre los dos) pasa a seguimiento para que lo llamen.
      </p>
      <div className="fila">
        <input className="buscador" placeholder="Buscar por nombre" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
        <strong>{presentes.size} de {quienes.length}</strong>
      </div>
      {!quienes.length && <p className="nota">{veFichas ? 'Todavía no hay miembros ni asistentes en Personas.' : 'La lista se llena cuando secretaría abre esta pantalla una vez con las personas ya creadas.'}</p>}
      <div className="lista-marcar">
        {visibles.map((p) => (
          <label key={p.id} className="casilla">
            <input type="checkbox" checked={presentes.has(p.id)} onChange={(e) => void marcarPresente(culto, p.id, e.target.checked)} />
            {p.nombre}
          </label>
        ))}
      </div>
      <div className="fila">
        {lista?.cerrada ? (
          <span className="nota">Lista cerrada por {lista.cerradaPor}{lista.alSeguimiento?.length ? `; ${lista.alSeguimiento.length} pasaron a seguimiento` : ''}. Se puede seguir marcando.</span>
        ) : (
          <button disabled={revisando || !presentes.size} onClick={() => void cerrar()}>{revisando ? 'Revisando…' : culto.tipo === 'domingo' ? 'Cerrar la lista y revisar ausencias' : 'Cerrar la lista'}</button>
        )}
        {veFichas && <Link to="/seguimientos">Ver seguimientos</Link>}
      </div>
      {mensaje && <p className={mensaje.startsWith('No se pudo') ? 'error' : 'nota'}>{mensaje}</p>}
    </section>
  )
}
