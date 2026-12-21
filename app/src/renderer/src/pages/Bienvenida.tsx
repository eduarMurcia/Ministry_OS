import { useState } from 'react'
import CodigoQR from '../components/CodigoQR'
import { registrarSolicitud, actualizarDoc, useSolicitudesNuevas, useUsuarios } from '../lib/datos'
import { urlFormulario } from '../lib/enlaces'
import { useSesion } from '../lib/sesion'
import type { Solicitud } from '../lib/tipos'

const CONTACTO: Record<Solicitud['quiereContacto'], string> = {
  whatsapp: 'por WhatsApp', llamada: 'con una llamada', visita: 'con una visita', ninguno: 'no por ahora'
}

/** Bandeja de personas nuevas que llenaron el formulario del QR. */
export default function Bienvenida() {
  const solicitudes = useSolicitudesNuevas()
  const usuarios = useUsuarios().filter((u) => u.activo)
  const { usuario } = useSesion()
  const [responsable, setResponsable] = useState<string>('')
  const [mensaje, setMensaje] = useState('')
  const [verQR, setVerQR] = useState(false)
  const lista = [...solicitudes].sort((a, b) => (b.creadoEn?.toMillis() ?? 0) - (a.creadoEn?.toMillis() ?? 0))
  const elegido = usuarios.find((u) => u.uid === (responsable || usuario?.uid))

  async function registrar(s: Solicitud) {
    try {
      await registrarSolicitud(s, elegido ? { uid: elegido.uid, nombre: elegido.nombre } : null)
      setMensaje(`${s.nombres} quedó registrado como visitante${s.quiereContacto !== 'ninguno' && elegido ? `, con 5 seguimientos para ${elegido.nombre}` : ''}.`)
    } catch (e) {
      setMensaje(`No se pudo registrar: ${(e as Error).message}`)
    }
  }

  return (
    <>
      <div className="fila no-imprimir">
        <h1>Bienvenida</h1>
        <span className="espacio" />
        <button className="secundario" onClick={() => setVerQR(!verQR)}>{verQR ? 'Ocultar códigos QR' : 'Códigos QR para imprimir'}</button>
      </div>

      {verQR && (
        <>
          <div className="fila arriba">
            <CodigoQR titulo="Bienvenida" texto={urlFormulario('bienvenida')} />
            <CodigoQR titulo="Petición de oración" texto={urlFormulario('oracion')} />
          </div>
          <p className="nota no-imprimir">Los formularios funcionan cuando la versión web está publicada en Firebase Hosting (ver el README).</p>
          <p className="no-imprimir"><button className="secundario" onClick={() => window.print()}>Imprimir</button></p>
        </>
      )}

      <div className="no-imprimir">
        <p className="nota">
          Al registrar a alguien se crea su ficha como visitante y, si pidió contacto, cinco seguimientos:
          uno en 48 horas y uno cada semana durante cuatro semanas.
        </p>
        <label className="corto-ancho">
          Responsable de los seguimientos
          <select value={responsable || usuario?.uid || ''} onChange={(e) => setResponsable(e.target.value)}>
            {usuarios.map((u) => <option key={u.uid} value={u.uid}>{u.nombre}</option>)}
          </select>
        </label>
        {mensaje && <p className="nota">{mensaje}</p>}

        <h2>Nuevos ({lista.length})</h2>
        {lista.length === 0 && <p className="nota">No hay formularios nuevos.</p>}
        {lista.map((s) => (
          <div key={s.id} className="tarjeta solicitud">
            <div className="fila">
              <strong>{s.nombres} {s.apellidos}</strong>
              <span className="nota">{s.creadoEn ? new Date(s.creadoEn.toMillis()).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' }) : ''}</span>
              <span className="espacio" />
              <button onClick={() => void registrar(s)}>Registrar</button>
              <button className="secundario" onClick={() => void actualizarDoc('solicitudes', s.id, { estado: 'descartada' })}>Descartar</button>
            </div>
            <p>Celular: {s.celular}{s.correo ? ` · ${s.correo}` : ''} · Quiere contacto {CONTACTO[s.quiereContacto]}</p>
            {s.comoSeEntero && <p className="nota">Cómo nos conoció: {s.comoSeEntero}</p>}
            {s.peticion && <p className="nota">Petición: {s.peticion}</p>}
          </div>
        ))}
      </div>
    </>
  )
}
