import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import type { EstadoSenales, NombresCanales } from '../../../main/senales'

/** Configuración de las señales de sonido en el PC del salón: QR y nombres de canales. */
export default function Senales() {
  const puente = window.pibb
  const [estado, setEstado] = useState<EstadoSenales | null>(null)
  const [canales, setCanales] = useState<NombresCanales | null>(null)
  const [qrAtras, setQrAtras] = useState('')
  const [qrFrente, setQrFrente] = useState('')

  useEffect(() => {
    if (!puente) return
    void puente.senales.estado().then(setEstado)
    void puente.leerConfig().then((c) => setCanales(c.canales))
    return puente.senales.alCambiarEstado(setEstado)
  }, [puente])

  useEffect(() => {
    if (!estado?.direccion) return
    void QRCode.toDataURL(estado.direccion, { width: 260, margin: 1 }).then(setQrAtras)
    void QRCode.toDataURL(estado.direccion.replace('/senales?', '/frente?'), { width: 200, margin: 1 }).then(setQrFrente)
  }, [estado?.direccion])

  if (!puente) return <p>Las señales de sonido funcionan desde el PC del salón.</p>

  async function guardarCanales() {
    if (canales) await puente!.guardarConfig({ canales })
  }

  return (
    <>
      <h1>Señales de sonido</h1>
      {!estado?.activo && (
        <p className="error">
          {estado?.error ? `No se pudo abrir el servicio: ${estado.error}` : 'El servicio está apagado. Solo funciona en el modo Salón.'}
        </p>
      )}
      {estado?.activo && !estado.direccion && <p className="error">Este PC no está conectado a ninguna red. Conéctelo al wifi del templo.</p>}
      {estado?.activo && estado.direccion && (
        <div className="fila arriba">
          <div className="tarjeta qr">
            <h2>Para la persona de atrás</h2>
            <img src={qrAtras} alt="Código QR de las señales para la persona de atrás" />
            <p className="nota">Imprima este código y péguelo en la pared del fondo. El celular debe estar en el mismo wifi.</p>
            <button className="secundario" onClick={() => window.print()}>Imprimir</button>
          </div>
          <div className="tarjeta qr">
            <h2>Celular del frente (opcional)</h2>
            <img src={qrFrente} alt="Código QR de las señales para el celular del frente" />
            <p className="nota">Muestra las señales y vibra, para quien maneja el sonido sin mirar este PC.</p>
          </div>
        </div>
      )}
      <p className="nota">Celulares conectados ahora: {estado?.clientes ?? 0}</p>

      {canales && (
        <div className="formulario no-imprimir">
          <h2>Nombres de los canales</h2>
          <p className="nota">Escriba el nombre y el canal de la Peavey, para que el aviso diga exactamente qué perilla mover.</p>
          <label>Micrófono 1<input value={canales.mic1} onChange={(e) => setCanales({ ...canales, mic1: e.target.value })} placeholder="Micrófono del pastor (canal 1)" /></label>
          <label>Micrófono 2<input value={canales.mic2} onChange={(e) => setCanales({ ...canales, mic2: e.target.value })} placeholder="Micrófono 2 (canal 2)" /></label>
          <label>Pistas<input value={canales.pistas} onChange={(e) => setCanales({ ...canales, pistas: e.target.value })} placeholder="Pistas del PC (canal 4)" /></label>
          <div className="fila"><button onClick={() => void guardarCanales()}>Guardar nombres</button></div>
        </div>
      )}
    </>
  )
}

/** En el celular: explica cómo abrir los botones de señales, que viven en la red local del templo. */
export function SenalesAtras() {
  return (
    <>
      <h1>Señales desde atrás</h1>
      <ol>
        <li>Conecte el celular al wifi del templo.</li>
        <li>Escanee el código QR pegado en la pared del fondo del salón.</li>
        <li>Se abren los botones para pedir más o menos volumen, avisar un acople o decir que todo suena bien.</li>
      </ol>
      <p className="nota">Los botones funcionan sin internet, solo con el wifi del templo, mientras el PC del salón tenga la app abierta.</p>
    </>
  )
}
