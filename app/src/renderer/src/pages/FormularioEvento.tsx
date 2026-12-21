// Inscripción pública a un evento (enlace o QR), sin cuenta.
import { useEffect, useState, type FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import { inscribir, leerEventoPublico } from '../lib/datos'
import { pesos } from '../lib/dinero'
import type { Evento } from '../lib/tipos'
import { TEXTO_AUTORIZACION } from './Formularios'
import { fechaLarga } from './Imprimir'

export default function FormularioEvento() {
  const { id } = useParams()
  const [evento, setEvento] = useState<Evento | null | undefined>(undefined)
  const [d, setD] = useState({ nombres: '', apellidos: '', celular: '', correo: '', acompanantes: 0, notas: '', autorizaDatos: false })
  const [trampa, setTrampa] = useState('')
  const [estado, setEstado] = useState<'llenando' | 'enviando' | 'listo'>('llenando')
  const [error, setError] = useState('')

  useEffect(() => {
    if (id) leerEventoPublico(id).then(setEvento).catch(() => setEvento(null))
  }, [id])

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!id) return
    if (trampa) return setEstado('listo')
    setEstado('enviando')
    setError('')
    try {
      await inscribir(id, {
        nombres: d.nombres.trim().slice(0, 80), apellidos: d.apellidos.trim().slice(0, 80),
        celular: d.celular.trim().slice(0, 20), correo: d.correo.trim().slice(0, 120),
        acompanantes: Math.min(10, Math.max(0, Math.floor(d.acompanantes))), notas: d.notas.trim().slice(0, 500), autorizaDatos: d.autorizaDatos
      })
      setEstado('listo')
    } catch (err) {
      setError((err as Error).message.startsWith('No quedan') || (err as Error).message.startsWith('Las inscripciones')
        ? (err as Error).message : 'No se pudo enviar. Revise la conexión e intente otra vez.')
      setEstado('llenando')
      if (id) void leerEventoPublico(id).then(setEvento).catch(() => undefined)
    }
  }

  if (evento === undefined) return <div className="centro publico">Cargando…</div>
  if (!evento) return <div className="centro publico"><h1>Evento no encontrado</h1><p>Revise el enlace o pregunte en la iglesia.</p></div>

  const quedan = evento.cupo > 0 ? Math.max(0, evento.cupo - (evento.inscritos ?? 0)) : null
  const fechas = evento.fechaFin && evento.fechaFin !== evento.fecha ? `Del ${fechaLarga(evento.fecha)} al ${fechaLarga(evento.fechaFin)}` : fechaLarga(evento.fecha)

  if (estado === 'listo') {
    return (
      <div className="centro publico">
        <h1>¡Quedó inscrito!</h1>
        <p>{evento.titulo}. {fechas}{evento.hora ? `, ${evento.hora}` : ''}{evento.lugar ? `, en ${evento.lugar}` : ''}.</p>
        {evento.costo > 0 && <p>El valor es {pesos(evento.costo)} por persona. Pregunte en la iglesia cómo pagar.</p>}
      </div>
    )
  }

  return (
    <form className="formulario publico" onSubmit={enviar}>
      <h1>{evento.titulo}</h1>
      <p><strong>{fechas}{evento.hora ? ` · ${evento.hora}` : ''}</strong>{evento.lugar ? ` · ${evento.lugar}` : ''}</p>
      {evento.descripcion && <p className="cuerpo">{evento.descripcion}</p>}
      <p className="nota">
        {evento.costo > 0 ? `Valor: ${pesos(evento.costo)} por persona.` : 'Sin costo.'}
        {quedan !== null ? ` Quedan ${quedan} cupos.` : ''}
      </p>
      {!evento.abierto || quedan === 0 ? (
        <p className="error">{quedan === 0 ? 'Ya no quedan cupos.' : 'Las inscripciones de este evento están cerradas.'}</p>
      ) : (
        <>
          <div className="fila">
            <label>Nombres<input value={d.nombres} onChange={(e) => setD({ ...d, nombres: e.target.value })} required maxLength={80} /></label>
            <label>Apellidos<input value={d.apellidos} onChange={(e) => setD({ ...d, apellidos: e.target.value })} maxLength={80} /></label>
          </div>
          <label>Celular<input type="tel" value={d.celular} onChange={(e) => setD({ ...d, celular: e.target.value })} required maxLength={20} /></label>
          <label>Correo (opcional)<input type="email" value={d.correo} onChange={(e) => setD({ ...d, correo: e.target.value })} maxLength={120} /></label>
          <label>¿Cuántas personas vienen con usted? (sin contarse)
            <input type="number" min={0} max={10} value={d.acompanantes} onChange={(e) => setD({ ...d, acompanantes: Number(e.target.value) || 0 })} />
          </label>
          <label>Algo que debamos saber (alimentación, salud, edades de los niños…)<textarea rows={3} value={d.notas} onChange={(e) => setD({ ...d, notas: e.target.value })} maxLength={500} /></label>
          <input className="oculto" tabIndex={-1} autoComplete="off" value={trampa} onChange={(e) => setTrampa(e.target.value)} aria-hidden="true" />
          <label className="casilla">
            <input type="checkbox" checked={d.autorizaDatos} onChange={(e) => setD({ ...d, autorizaDatos: e.target.checked })} required />
            <span>{TEXTO_AUTORIZACION}</span>
          </label>
          {error && <p className="error">{error}</p>}
          <button type="submit" disabled={estado === 'enviando'}>{estado === 'enviando' ? 'Enviando…' : 'Inscribirme'}</button>
        </>
      )}
    </form>
  )
}
