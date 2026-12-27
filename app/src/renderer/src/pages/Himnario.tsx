import { useMemo, useState, type FormEvent } from 'react'
import { borrar, guardar, importarHimnos, leerHimnosJSON, useHimnos } from '../lib/datos'
import { useSesion } from '../lib/sesion'
import type { Himno } from '../lib/tipos'

type Borrador = Omit<Himno, 'id' | 'estrofas'> & { id?: string; texto: string }

const VACIO: Borrador = { numero: null, titulo: '', tono: '', texto: '', coro: '', notas: '' }

/** Las estrofas se escriben separadas por una línea en blanco. */
const aEstrofas = (texto: string): string[] =>
  texto.split(/\n\s*\n/).map((e) => e.trim()).filter(Boolean)

export default function Himnario() {
  const himnos = useHimnos()
  const { usuario } = useSesion()
  const roles = usuario?.roles ?? []
  const puedeEditar = roles.some((r) => r === 'pastor' || r === 'proyeccion' || r === 'secretaria')
  const [buscar, setBuscar] = useState('')
  const [viendo, setViendo] = useState<Himno | null>(null)
  const [editando, setEditando] = useState<Borrador | null>(null)
  const [aviso, setAviso] = useState('')
  const [importando, setImportando] = useState(false)

  async function importar(archivo: File | undefined) {
    if (!archivo) return
    setAviso('')
    try {
      const nuevos = leerHimnosJSON(await archivo.text())
      const conNumero = nuevos.filter((h) => h.numero !== null && himnos.some((x) => x.numero === h.numero)).length
      if (!confirm(`El archivo trae ${nuevos.length} himnos. ${conNumero} reemplazan a himnos con el mismo número y ${nuevos.length - conNumero} se agregan. ¿Importar?`)) return
      setImportando(true)
      const r = await importarHimnos(nuevos, himnos)
      setAviso(`Listo: ${r.actualizados} himnos actualizados y ${r.agregados} agregados.`)
    } catch (e) {
      setAviso(`No se pudo importar: ${(e as Error).message}`)
    } finally {
      setImportando(false)
    }
  }

  const lista = useMemo(() => {
    const t = buscar.trim().toLowerCase()
    const orden = [...himnos].sort((a, b) => (a.numero ?? 9999) - (b.numero ?? 9999) || a.titulo.localeCompare(b.titulo))
    if (!t) return orden
    return orden.filter((h) => `${h.numero ?? ''} ${h.titulo} ${h.estrofas.join(' ')} ${h.coro}`.toLowerCase().includes(t))
  }, [himnos, buscar])

  function guardarHimno(e: FormEvent) {
    e.preventDefault()
    if (!editando) return
    const { texto, ...resto } = editando
    void guardar('himnos', { ...resto, titulo: resto.titulo.trim(), estrofas: aEstrofas(texto) })
    setEditando(null)
    setViendo(null)
  }

  if (editando) {
    return (
      <form className="formulario" onSubmit={guardarHimno}>
        <h1>{editando.id ? 'Editar himno' : 'Nuevo himno'}</h1>
        <div className="fila">
          <label className="corto">Número<input type="number" value={editando.numero ?? ''} onChange={(e) => setEditando({ ...editando, numero: e.target.value ? Number(e.target.value) : null })} /></label>
          <label>Título<input value={editando.titulo} onChange={(e) => setEditando({ ...editando, titulo: e.target.value })} required /></label>
          <label className="corto">Tono<input value={editando.tono} placeholder="Sol" onChange={(e) => setEditando({ ...editando, tono: e.target.value })} /></label>
        </div>
        <label>
          Estrofas (una línea en blanco entre estrofas)
          <textarea rows={14} value={editando.texto} onChange={(e) => setEditando({ ...editando, texto: e.target.value })} />
        </label>
        <label>Coro<textarea rows={4} value={editando.coro} onChange={(e) => setEditando({ ...editando, coro: e.target.value })} /></label>
        <label>Notas<input value={editando.notas} onChange={(e) => setEditando({ ...editando, notas: e.target.value })} /></label>
        <div className="fila">
          <button type="submit">Guardar</button>
          <button type="button" className="secundario" onClick={() => setEditando(null)}>Cancelar</button>
        </div>
      </form>
    )
  }

  if (viendo) {
    const h = himnos.find((x) => x.id === viendo.id) ?? viendo
    return (
      <div className="himno">
        <div className="fila no-imprimir">
          <button className="secundario" onClick={() => setViendo(null)}>← Himnario</button>
          <span className="espacio" />
          <button className="secundario" onClick={() => window.print()}>Imprimir</button>
          {puedeEditar && (
            <button onClick={() => setEditando({ ...h, texto: h.estrofas.join('\n\n') })}>Editar</button>
          )}
        </div>
        <h1>{h.numero ? `${h.numero}. ` : ''}{h.titulo}</h1>
        {h.tono && <p className="nota">Tono: {h.tono}</p>}
        {h.estrofas.map((e, i) => (
          <div key={i}>
            <p className="estrofa"><strong>{i + 1}.</strong> {e}</p>
            {h.coro && i === 0 && <p className="estrofa coro">Coro: {h.coro}</p>}
          </div>
        ))}
        {h.notas && <p className="nota">{h.notas}</p>}
        {roles.includes('pastor') && (
          <p className="no-imprimir">
            <button className="secundario peligro" onClick={() => {
              if (confirm('¿Borrar este himno?')) { void borrar('himnos', h.id); setViendo(null) }
            }}>Borrar himno</button>
          </p>
        )}
      </div>
    )
  }

  return (
    <>
      <div className="fila">
        <h1>Himnario</h1>
        <span className="espacio" />
        {puedeEditar && (
          <label className={`boton secundario ${importando ? 'deshabilitado' : ''}`}>
            {importando ? 'Importando…' : 'Importar himnario'}
            <input type="file" accept=".json,application/json" hidden disabled={importando}
              onChange={(e) => { void importar(e.target.files?.[0]); e.target.value = '' }} />
          </label>
        )}
        {puedeEditar && <button onClick={() => setEditando({ ...VACIO })}>Nuevo himno</button>}
      </div>
      {aviso && <p className={aviso.startsWith('Listo') ? 'nota' : 'error'}>{aviso}</p>}
      <input className="buscador" placeholder="Buscar por número, título o letra" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
      <p className="nota">{lista.length} de {himnos.length} himnos</p>
      <table className="tabla">
        <thead><tr><th>N.º</th><th>Título</th><th>Tono</th><th>Estrofas</th></tr></thead>
        <tbody>
          {lista.map((h) => (
            <tr key={h.id} onClick={() => setViendo(h)}>
              <td>{h.numero ?? ''}</td><td>{h.titulo}</td><td>{h.tono}</td><td>{h.estrofas.length}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}
