import { useState, type FormEvent } from 'react'
import { borrar, guardar, useArchivos } from '../lib/datos'
import { useSesion } from '../lib/sesion'

/** Enlaces a documentos de la iglesia (por ejemplo, en Google Drive). Los archivos no se suben a Firebase. */
export default function Archivos() {
  const archivos = useArchivos()
  const { usuario } = useSesion()
  const puedeEditar = usuario?.roles.some((r) => r === 'pastor' || r === 'secretaria') ?? false
  const [nombre, setNombre] = useState('')
  const [categoria, setCategoria] = useState('')
  const [enlace, setEnlace] = useState('')
  const [error, setError] = useState('')

  function agregar(e: FormEvent) {
    e.preventDefault()
    if (!enlace.startsWith('https://')) {
      setError('El enlace debe empezar con https://')
      return
    }
    setError('')
    void guardar('archivos', { nombre: nombre.trim(), categoria: categoria.trim(), enlace: enlace.trim(), creadoEn: Date.now() })
    setNombre('')
    setEnlace('')
  }

  const categorias = [...new Set(archivos.map((a) => a.categoria || 'Sin categoría'))].sort()

  return (
    <>
      <h1>Archivos</h1>
      <p className="nota">Cada archivo es un enlace a donde está guardado, por ejemplo una carpeta de Google Drive de la iglesia.</p>
      {puedeEditar && (
        <form className="fila" onSubmit={agregar}>
          <input placeholder="Nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} required />
          <input placeholder="Categoría" value={categoria} list="categorias" onChange={(e) => setCategoria(e.target.value)} />
          <datalist id="categorias">{categorias.map((c) => <option key={c} value={c} />)}</datalist>
          <input placeholder="https://drive.google.com/…" value={enlace} onChange={(e) => setEnlace(e.target.value)} required />
          <button type="submit">Agregar</button>
        </form>
      )}
      {error && <p className="error">{error}</p>}
      {categorias.map((c) => (
        <section key={c}>
          <h2>{c}</h2>
          <ul className="lista-simple">
            {archivos.filter((a) => (a.categoria || 'Sin categoría') === c).map((a) => (
              <li key={a.id}>
                <a href={a.enlace} target="_blank" rel="noreferrer">{a.nombre}</a>
                {puedeEditar && <button className="secundario mini" onClick={() => void borrar('archivos', a.id)}>Quitar</button>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}
