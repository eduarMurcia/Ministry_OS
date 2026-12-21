// Formularios públicos que se abren con el QR, sin cuenta. Solo pueden crear; nunca leen datos.
import { useState, type FormEvent } from 'react'
import { enviarPeticion, enviarSolicitud } from '../lib/datos'

const IGLESIA = 'Primera Iglesia Bíblica Bautista de Montenegro'

export const TEXTO_AUTORIZACION =
  `Autorizo a la ${IGLESIA} a guardar mis datos y usarlos para contactarme y acompañarme, ` +
  'según la Ley 1581 de 2012. Puedo pedir en cualquier momento que los corrijan o los borren.'

function Gracias({ texto }: { texto: string }) {
  return (
    <div className="centro publico">
      <h1>¡Gracias!</h1>
      <p>{texto}</p>
    </div>
  )
}

export function FormularioBienvenida() {
  const [d, setD] = useState({
    nombres: '', apellidos: '', celular: '', correo: '', comoSeEntero: '',
    quiereContacto: 'whatsapp' as 'llamada' | 'whatsapp' | 'visita' | 'ninguno', peticion: '', autorizaDatos: false
  })
  const [trampa, setTrampa] = useState('')
  const [estado, setEstado] = useState<'llenando' | 'enviando' | 'listo' | 'error'>('llenando')

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (trampa) return setEstado('listo') // relleno automático de robots
    setEstado('enviando')
    try {
      await enviarSolicitud({
        ...d,
        nombres: d.nombres.trim().slice(0, 80), apellidos: d.apellidos.trim().slice(0, 80),
        celular: d.celular.trim().slice(0, 20), correo: d.correo.trim().slice(0, 120),
        comoSeEntero: d.comoSeEntero.trim().slice(0, 200), peticion: d.peticion.trim().slice(0, 1000)
      })
      setEstado('listo')
    } catch {
      setEstado('error')
    }
  }

  if (estado === 'listo') return <Gracias texto="Nos alegra tenerle aquí. Alguien de la iglesia se pondrá en contacto pronto." />

  return (
    <form className="formulario publico" onSubmit={enviar}>
      <h1>Bienvenido</h1>
      <p className="nota">{IGLESIA}. Déjenos sus datos para conocerle y acompañarle.</p>
      <div className="fila">
        <label>Nombres<input value={d.nombres} onChange={(e) => setD({ ...d, nombres: e.target.value })} required maxLength={80} /></label>
        <label>Apellidos<input value={d.apellidos} onChange={(e) => setD({ ...d, apellidos: e.target.value })} maxLength={80} /></label>
      </div>
      <label>Celular<input type="tel" value={d.celular} onChange={(e) => setD({ ...d, celular: e.target.value })} required maxLength={20} /></label>
      <label>Correo (opcional)<input type="email" value={d.correo} onChange={(e) => setD({ ...d, correo: e.target.value })} maxLength={120} /></label>
      <label>¿Cómo conoció la iglesia?<input value={d.comoSeEntero} onChange={(e) => setD({ ...d, comoSeEntero: e.target.value })} maxLength={200} /></label>
      <label>
        ¿Le gustaría que le contactemos?
        <select value={d.quiereContacto} onChange={(e) => setD({ ...d, quiereContacto: e.target.value as typeof d.quiereContacto })}>
          <option value="whatsapp">Sí, por WhatsApp</option>
          <option value="llamada">Sí, con una llamada</option>
          <option value="visita">Sí, con una visita</option>
          <option value="ninguno">Por ahora no</option>
        </select>
      </label>
      <label>¿Tiene alguna petición de oración? (opcional)<textarea rows={3} value={d.peticion} onChange={(e) => setD({ ...d, peticion: e.target.value })} maxLength={1000} /></label>
      <input className="oculto" tabIndex={-1} autoComplete="off" value={trampa} onChange={(e) => setTrampa(e.target.value)} aria-hidden="true" />
      <label className="casilla">
        <input type="checkbox" checked={d.autorizaDatos} onChange={(e) => setD({ ...d, autorizaDatos: e.target.checked })} required />
        <span>{TEXTO_AUTORIZACION}</span>
      </label>
      {estado === 'error' && <p className="error">No se pudo enviar. Revise la conexión e intente otra vez.</p>}
      <button type="submit" disabled={estado === 'enviando'}>{estado === 'enviando' ? 'Enviando…' : 'Enviar'}</button>
    </form>
  )
}

export function FormularioOracion() {
  const [d, setD] = useState({ nombre: '', texto: '', compartir: false, quiereLlamada: false, celular: '' })
  const [trampa, setTrampa] = useState('')
  const [estado, setEstado] = useState<'llenando' | 'enviando' | 'listo' | 'error'>('llenando')

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (trampa) return setEstado('listo')
    setEstado('enviando')
    try {
      await enviarPeticion({
        nombre: d.nombre.trim().slice(0, 80), texto: d.texto.trim().slice(0, 2000), compartir: d.compartir,
        quiereLlamada: d.quiereLlamada && Boolean(d.celular.trim()), celular: d.quiereLlamada ? d.celular.trim().slice(0, 20) : ''
      })
      setEstado('listo')
    } catch {
      setEstado('error')
    }
  }

  if (estado === 'listo') return <Gracias texto="Su petición llegó. Estaremos orando." />

  return (
    <form className="formulario publico" onSubmit={enviar}>
      <h1>Petición de oración</h1>
      <p className="nota">{IGLESIA}</p>
      <label>Su nombre (opcional)<input value={d.nombre} onChange={(e) => setD({ ...d, nombre: e.target.value })} maxLength={80} /></label>
      <label>Petición<textarea rows={5} value={d.texto} onChange={(e) => setD({ ...d, texto: e.target.value })} required maxLength={2000} /></label>
      <label className="casilla">
        <input type="checkbox" checked={d.compartir} onChange={(e) => setD({ ...d, compartir: e.target.checked })} />
        <span>Se puede compartir con el equipo de oración. Si no lo marca, solo la ve el pastor.</span>
      </label>
      <label className="casilla">
        <input type="checkbox" checked={d.quiereLlamada} onChange={(e) => setD({ ...d, quiereLlamada: e.target.checked })} />
        <span>Quiero que me llamen</span>
      </label>
      {d.quiereLlamada && (
        <>
          <label>Celular<input type="tel" value={d.celular} onChange={(e) => setD({ ...d, celular: e.target.value })} required maxLength={20} /></label>
          <p className="nota">{TEXTO_AUTORIZACION}</p>
        </>
      )}
      <input className="oculto" tabIndex={-1} autoComplete="off" value={trampa} onChange={(e) => setTrampa(e.target.value)} aria-hidden="true" />
      {estado === 'error' && <p className="error">No se pudo enviar. Revise la conexión e intente otra vez.</p>}
      <button type="submit" disabled={estado === 'enviando'}>{estado === 'enviando' ? 'Enviando…' : 'Enviar'}</button>
    </form>
  )
}
