import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import type { EstadoSenales } from '../../../main/senales'

/** En el PC del salón: QR del control remoto. En el celular: cómo abrirlo. */
export default function ControlRemoto() {
  const puente = window.pibb
  const [estado, setEstado] = useState<EstadoSenales | null>(null)
  const [qr, setQr] = useState('')

  useEffect(() => {
    if (!puente) return
    void puente.senales.estado().then(setEstado)
    return puente.senales.alCambiarEstado(setEstado)
  }, [puente])

  useEffect(() => {
    if (estado?.control) void QRCode.toDataURL(estado.control, { width: 260, margin: 1 }).then(setQr)
  }, [estado?.control])

  if (!puente) {
    return (
      <>
        <h1>Control remoto</h1>
        <ol>
          <li>Conecte el celular al wifi del templo.</li>
          <li>En el PC del salón abra Control remoto y escanee el código QR que aparece en la pantalla.</li>
          <li>Desde el celular puede pasar diapositivas, poner la pantalla en negro, mover el orden del culto y manejar las pistas.</li>
        </ol>
        <p className="nota">Funciona sin internet, solo con el wifi del templo, mientras el PC del salón tenga la app abierta en modo Salón.</p>
      </>
    )
  }

  return (
    <>
      <h1>Control remoto</h1>
      {!estado?.activo && <p className="error">{estado?.error ? `No se pudo abrir el servicio: ${estado.error}` : 'El servicio está apagado. Solo funciona en el modo Salón.'}</p>}
      {estado?.activo && !estado.control && <p className="error">Este PC no está conectado a ninguna red. Conéctelo al wifi del templo.</p>}
      {estado?.control && (
        <div className="tarjeta qr">
          <img src={qr} alt="Código QR del control remoto" />
          <p className="nota">Escanéelo con el celular de quien maneja la proyección y las pistas, conectado al mismo wifi. No lo pegue en la pared: este código mueve la pantalla.</p>
          <p className="enlace-qr">{estado.control}</p>
        </div>
      )}
    </>
  )
}
