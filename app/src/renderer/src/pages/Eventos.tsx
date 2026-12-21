import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import CodigoQR from '../components/CodigoQR'
import { descargarCSV } from '../lib/csv'
import {
  actualizarDoc, borrar, borrarInscripcion, enlaceWhatsApp, guardar, guardarPersona, marcarInscripcion, useEventos, useInscripciones, usePersonas
} from '../lib/datos'
import { leerPesos, pesos } from '../lib/dinero'
import { urlInscripcion } from '../lib/enlaces'
import { fechaLocal } from '../lib/plantillas'
import { tieneRol } from '../lib/roles'
import { useSesion } from '../lib/sesion'
import type { Evento, Inscripcion } from '../lib/tipos'

type Borrador = Omit<Evento, 'id' | 'costo' | 'cupo'> & { id?: string; costo: string; cupo: string }

export default function Eventos() {
  const eventos = useEventos()
  const [abierto, setAbierto] = useState<string | null>(null)
  const [editando, setEditando] = useState<Borrador | null>(null)
  const hoy = fechaLocal()

  if (editando) return <EditarEvento borrador={editando} cerrar={() => setEditando(null)} />
  const evento = eventos.find((e) => e.id === abierto)
  if (evento) return <DetalleEvento evento={evento} volver={() => setAbierto(null)} editar={() => setEditando({ ...evento, costo: String(evento.costo), cupo: String(evento.cupo) })} />

  const proximos = eventos.filter((e) => (e.fechaFin || e.fecha) >= hoy)
  const pasados = eventos.filter((e) => (e.fechaFin || e.fecha) < hoy).reverse()
  const fila = (e: Evento) => (
    <tr key={e.id} onClick={() => setAbierto(e.id)}>
      <td>{e.fecha}{e.fechaFin && e.fechaFin !== e.fecha ? ` a ${e.fechaFin}` : ''}</td>
      <td>{e.titulo}</td>
      <td>{e.inscritos ?? 0}{e.cupo ? ` de ${e.cupo}` : ''}</td>
      <td>{e.abierto ? 'Abiertas' : 'Cerradas'}</td>
    </tr>
  )

  return (
    <>
      <div className="fila">
        <h1>Eventos</h1>
        <span className="espacio" />
        <button onClick={() => setEditando({
          titulo: '', descripcion: '', fecha: hoy, fechaFin: hoy, hora: '', lugar: '', cupo: '0', costo: '0', abierto: true,
          inscritos: 0, ultimaInscripcion: '', creadoEn: Date.now()
        })}>Nuevo evento</button>
      </div>
      <table className="tabla">
        <thead><tr><th>Fecha</th><th>Evento</th><th>Personas</th><th>Inscripciones</th></tr></thead>
        <tbody>{proximos.map(fila)}</tbody>
      </table>
      {proximos.length === 0 && <p className="nota">No hay eventos próximos.</p>}
      {pasados.length > 0 && (
        <>
          <h2>Pasados</h2>
          <table className="tabla"><tbody>{pasados.map(fila)}</tbody></table>
        </>
      )}
    </>
  )
}

function EditarEvento({ borrador, cerrar }: { borrador: Borrador; cerrar: () => void }) {
  const [b, setB] = useState(borrador)
  const { usuario } = useSesion()

  async function enviar(e: FormEvent) {
    e.preventDefault()
    const fechaFin = b.fechaFin && b.fechaFin >= b.fecha ? b.fechaFin : b.fecha
    const datos = { ...b, fechaFin, costo: leerPesos(b.costo), cupo: Math.max(0, Math.floor(Number(b.cupo) || 0)) }
    if (datos.id) {
      // inscritos y ultimaInscripcion los lleva el contador: no se tocan al editar.
      const { id, inscritos: _i, ultimaInscripcion: _u, ...cambios } = datos
      await actualizarDoc('eventos', id, cambios)
    } else {
      await guardar('eventos', datos)
    }
    cerrar()
  }

  return (
    <form className="formulario" onSubmit={enviar}>
      <h1>{b.id ? 'Editar evento' : 'Nuevo evento'}</h1>
      <label>Nombre del evento<input value={b.titulo} onChange={(e) => setB({ ...b, titulo: e.target.value })} required maxLength={120} placeholder="Retiro de jóvenes" /></label>
      <div className="fila">
        <label>Desde<input type="date" value={b.fecha} onChange={(e) => setB({ ...b, fecha: e.target.value })} required /></label>
        <label>Hasta<input type="date" value={b.fechaFin} onChange={(e) => setB({ ...b, fechaFin: e.target.value })} /></label>
        <label>Hora<input value={b.hora} onChange={(e) => setB({ ...b, hora: e.target.value })} placeholder="7:00 p. m." /></label>
      </div>
      <label>Lugar<input value={b.lugar} onChange={(e) => setB({ ...b, lugar: e.target.value })} /></label>
      <label>Descripción (se ve en el formulario de inscripción)<textarea rows={4} value={b.descripcion} onChange={(e) => setB({ ...b, descripcion: e.target.value })} maxLength={1500} /></label>
      <div className="fila">
        <label>Cupo (personas, 0 = sin límite)<input inputMode="numeric" value={b.cupo} onChange={(e) => setB({ ...b, cupo: e.target.value.replace(/\D/g, '') })} /></label>
        <label>Valor por persona (0 = gratis)<input inputMode="numeric" value={b.costo} onChange={(e) => setB({ ...b, costo: e.target.value })} /></label>
      </div>
      <label className="casilla"><input type="checkbox" checked={b.abierto} onChange={(e) => setB({ ...b, abierto: e.target.checked })} /> Recibir inscripciones</label>
      <div className="fila">
        <button type="submit">Guardar</button>
        <button type="button" className="secundario" onClick={cerrar}>Cancelar</button>
        <span className="espacio" />
        {b.id && tieneRol(usuario, 'pastor') && (
          <button type="button" className="secundario peligro" onClick={() => {
            if (confirm('¿Borrar este evento? Las inscripciones quedan guardadas pero sin evento.')) { void borrar('eventos', b.id!); cerrar() }
          }}>Borrar</button>
        )}
      </div>
    </form>
  )
}

function DetalleEvento({ evento, volver, editar }: { evento: Evento; volver: () => void; editar: () => void }) {
  const inscripciones = useInscripciones(evento.id)
  const personas = usePersonas()
  const [aviso, setAviso] = useState('')
  const lista = [...inscripciones].sort((a, b) => (a.creadoEn?.toMillis() ?? 0) - (b.creadoEn?.toMillis() ?? 0))
  const total = lista.reduce((s, i) => s + 1 + (i.acompanantes ?? 0), 0)
  const porCobrar = evento.costo * lista.filter((i) => !i.pagado).reduce((s, i) => s + 1 + (i.acompanantes ?? 0), 0)
  const soloNumeros = (c: string) => c.replace(/\D/g, '').slice(-10)
  const yaEsta = (i: Inscripcion) => personas.some((p) => p.celular && soloNumeros(p.celular) === soloNumeros(i.celular))

  function exportar() {
    descargarCSV(`inscritos-${evento.fecha}.csv`, [
      ['Nombres', 'Apellidos', 'Celular', 'Correo', 'Acompañantes', 'Notas', 'Pagado', 'Asistió', 'Fecha de inscripción'],
      ...lista.map((i) => [i.nombres, i.apellidos, i.celular, i.correo, i.acompanantes, i.notas, i.pagado ? 'sí' : 'no', i.asistio ? 'sí' : 'no',
        i.creadoEn ? new Date(i.creadoEn.toMillis()).toLocaleString('es-CO') : ''])
    ])
  }

  async function pasarAPersonas(i: Inscripcion) {
    await guardarPersona({
      nombres: i.nombres, apellidos: i.apellidos, celular: i.celular, correo: i.correo, estado: 'visitante', familiaId: null, parentesco: '',
      fechaNacimiento: null, fechaBautismo: null, notas: `Se inscribió en: ${evento.titulo} (${evento.fecha})`,
      autorizaDatos: true, fechaAutorizacion: i.creadoEn ? fechaLocal(new Date(i.creadoEn.toMillis())) : fechaLocal()
    })
    setAviso(`${i.nombres} quedó en Personas como visitante.`)
  }

  return (
    <>
      <div className="fila">
        <button className="secundario" onClick={volver}>← Eventos</button>
        <h1>{evento.titulo}</h1>
        <span className="espacio" />
        <button className="secundario" onClick={editar}>Editar</button>
        <button className="secundario" onClick={() => void actualizarDoc('eventos', evento.id, { abierto: !evento.abierto })}>
          {evento.abierto ? 'Cerrar inscripciones' : 'Abrir inscripciones'}
        </button>
      </div>
      <div className="fila arriba">
        <div className="mosaico crece">
          <div className="tarjeta"><small className="nota">Personas inscritas</small><div className="cifra">{evento.inscritos ?? 0}{evento.cupo ? ` de ${evento.cupo}` : ''}</div>
            {total !== (evento.inscritos ?? 0) && <p className="nota">La lista suma {total}.</p>}</div>
          <div className="tarjeta"><small className="nota">Inscripciones</small><div className="cifra">{lista.length}</div></div>
          {evento.costo > 0 && <div className="tarjeta"><small className="nota">Por cobrar</small><div className="cifra">{pesos(porCobrar)}</div></div>}
        </div>
        <CodigoQR texto={urlInscripcion(evento.id)} titulo="Inscripción" ancho={200} />
      </div>
      <div className="fila">
        <button className="secundario" disabled={!lista.length} onClick={exportar}>Descargar lista (CSV)</button>
        <Link className="boton secundario" to={`/imprimir/evento/${evento.id}`}>Lista para imprimir</Link>
        {aviso && <span className="nota">{aviso}</span>}
      </div>
      <table className="tabla">
        <thead><tr><th>Nombre</th><th>Celular</th><th>Con él</th><th>Notas</th><th>Pagó</th><th>Asistió</th><th /></tr></thead>
        <tbody>
          {lista.map((i) => {
            const wa = enlaceWhatsApp(i.celular, `Hola ${i.nombres}, le escribimos de la iglesia sobre ${evento.titulo}.`)
            return (
              <tr key={i.id} className="sin-hover">
                <td>{i.nombres} {i.apellidos}</td>
                <td>{wa ? <a href={wa} target="_blank" rel="noreferrer">{i.celular}</a> : i.celular}</td>
                <td>{i.acompanantes || ''}</td>
                <td className="nota">{i.notas}</td>
                <td><input type="checkbox" checked={i.pagado} onChange={(e) => void marcarInscripcion(evento.id, i.id, { pagado: e.target.checked })} /></td>
                <td><input type="checkbox" checked={i.asistio} onChange={(e) => void marcarInscripcion(evento.id, i.id, { asistio: e.target.checked })} /></td>
                <td>
                  {!yaEsta(i) && <button className="secundario" onClick={() => void pasarAPersonas(i)}>Pasar a Personas</button>}
                  <button className="secundario peligro" onClick={() => { if (confirm(`¿Quitar a ${i.nombres} de la lista?`)) void borrarInscripcion(evento.id, i) }}>Quitar</button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {lista.length === 0 && <p className="nota">Todavía no hay inscritos. Comparta el enlace o imprima el QR.</p>}
    </>
  )
}
