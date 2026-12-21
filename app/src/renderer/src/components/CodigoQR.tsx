import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

export default function CodigoQR({ texto, titulo, ancho = 240 }: { texto: string; titulo: string; ancho?: number }) {
  const [img, setImg] = useState('')
  useEffect(() => {
    void QRCode.toDataURL(texto, { width: ancho, margin: 1 }).then(setImg)
  }, [texto, ancho])
  return (
    <div className="tarjeta qr">
      <h2>{titulo}</h2>
      {img && <img src={img} alt={`Código QR: ${titulo}`} />}
      <p className="nota enlace-qr">{texto}</p>
    </div>
  )
}
