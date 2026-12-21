import { useEffect, useState } from 'react'
import type { NombresCanales, Senal } from '../../../main/senales'

/** En el PC del salón: muestra en grande la señal que manda la persona de atrás. */
export default function AvisoSenales() {
  const puente = window.pibb?.senales
  const [pendientes, setPendientes] = useState<Senal[]>([])
  const [canales, setCanales] = useState<NombresCanales | null>(null)

  useEffect(() => {
    if (!puente) return
    void window.pibb!.leerConfig().then((c) => setCanales(c.canales))
    const quitarSenal = puente.alRecibir((s) => {
      if (s.tipo === 'bien') {
        setPendientes((p) => [s, ...p.filter((x) => x.tipo !== 'bien')])
        setTimeout(() => setPendientes((p) => p.filter((x) => x.id !== s.id)), 4000)
      } else {
        setPendientes((p) => [s, ...p].slice(0, 3))
      }
    })
    const quitarConfirmada = puente.alConfirmar((id) => setPendientes((p) => p.filter((x) => x.id !== id)))
    return () => {
      quitarSenal()
      quitarConfirmada()
    }
  }, [puente])

  if (!puente || pendientes.length === 0 || !canales) return null
  const s = pendientes[0]

  let texto: string
  let clase: string
  if (s.tipo === 'acople') {
    texto = 'ACOPLE: baje el micrófono que pita o aléjelo del parlante'
    clase = 'acople'
  } else if (s.tipo === 'bien') {
    texto = 'Se escucha bien'
    clase = 'bien'
  } else {
    const flecha = s.direccion === 'subir' ? (s.cantidad === 'mucho' ? '▲▲' : '▲') : (s.cantidad === 'mucho' ? '▼▼' : '▼')
    texto = `${flecha} ${s.direccion === 'subir' ? 'Subir' : 'Bajar'} ${canales[s.canal]}${s.cantidad === 'mucho' ? ' bastante' : ' un poco'}`
    clase = s.direccion === 'subir' ? 'sube' : 'baja'
  }

  const entendido = () => {
    void puente.confirmar(s.id)
    setPendientes((p) => p.filter((x) => x.id !== s.id))
  }

  return (
    <div className={`aviso-senal ${clase}`} role="alert">
      <div className="texto">{texto}</div>
      {s.tipo !== 'bien' && <button className="grande" onClick={entendido}>Entendido</button>}
      {pendientes.length > 1 && <small>{pendientes.length - 1} señal(es) más esperando</small>}
    </div>
  )
}
