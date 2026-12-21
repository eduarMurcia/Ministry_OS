import { useEffect, useState } from 'react'
import type { Pista } from '../../../main/pistas'
import { minutos, useReproductor } from '../lib/reproductor'

/** Pistas de alabanza guardadas en el PC del salón. */
export default function Pistas() {
  const puente = window.pibb
  const r = useReproductor()
  const [pistas, setPistas] = useState<Pista[]>([])
  const [carpeta, setCarpeta] = useState('')
  const [buscar, setBuscar] = useState('')

  const actualizar = () => { void puente?.pistas.listar().then(setPistas) }
  useEffect(() => {
    if (!puente) return
    actualizar()
    void puente.pistas.carpeta().then(setCarpeta)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puente])

  if (!puente || !r) return <p>Las pistas se reproducen desde el PC del salón.</p>
  const lista = pistas.filter((p) => p.nombre.toLowerCase().includes(buscar.toLowerCase()))

  return (
    <>
      <div className="fila">
        <h1>Pistas</h1>
        <span className="espacio" />
        <button className="secundario" onClick={() => void puente.pistas.abrirCarpeta()}>Abrir la carpeta</button>
        <button className="secundario" onClick={actualizar}>Actualizar lista</button>
      </div>
      <p className="nota">Copie los archivos de audio (MP3, WAV, M4A…) en <code>{carpeta}</code>. Para que el orden del culto encuentre una pista, escriba en el paso el nombre del archivo tal como aparece aquí.</p>

      <div className="tarjeta reproductor-grande">
        <strong>{r.nombre ?? 'Nada sonando'}</strong>
        <input type="range" min={0} max={r.duracion || 1} step={0.5} value={r.posicion} disabled={!r.nombre} onChange={(e) => r.saltar(Number(e.target.value))} />
        <span className="nota">{minutos(r.posicion)} / {minutos(r.duracion)}</span>
        <div className="fila">
          {r.sonando ? <button onClick={r.pausar}>❚❚ Pausa</button> : <button disabled={!r.nombre} onClick={r.reanudar}>▶ Seguir</button>}
          <button className="secundario" disabled={!r.sonando} onClick={() => r.desvanecer(4)}>Bajar despacio</button>
          <button className="secundario" disabled={!r.nombre} onClick={r.detener}>■ Detener</button>
          <span className="espacio" />
          <label className="corto-ancho">Volumen<input type="range" min={0} max={1} step={0.05} value={r.volumen} onChange={(e) => r.ponerVolumen(Number(e.target.value))} /></label>
        </div>
        {r.error && <p className="error">{r.error}</p>}
      </div>

      <input placeholder="Buscar pista" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
      <table className="tabla">
        <tbody>
          {lista.map((p) => (
            <tr key={p.nombre} onClick={() => r.tocar(p.nombre)} className={r.nombre === p.nombre ? 'fila-activa' : ''}>
              <td>{r.nombre === p.nombre && r.sonando ? '▶ ' : ''}{p.nombre}</td>
              <td className="derecha nota">{(p.tamano / 1048576).toFixed(1)} MB</td>
            </tr>
          ))}
        </tbody>
      </table>
      {pistas.length === 0 && <p className="nota">La carpeta está vacía.</p>}
    </>
  )
}
