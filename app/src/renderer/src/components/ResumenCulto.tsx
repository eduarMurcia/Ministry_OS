import { Link } from 'react-router-dom'
import { useCultos } from '../lib/datos'
import { fechaConDia } from '../lib/actividades'
import { fechaLocal } from '../lib/plantillas'

/** El próximo culto, con el avance de la checklist y, si se piden, accesos directos. */
export default function ResumenCulto({ accesos }: { accesos: { ruta: string; texto: string }[] }) {
  const cultos = useCultos()
  const hoy = fechaLocal()
  const proximo = cultos.find((c) => c.fecha >= hoy)
  const hechos = proximo ? proximo.checklist.filter((i) => proximo.hechos?.[i.id]).length : 0
  return (
    <div className="resumen-culto">
      {proximo ? (
        <>
          <span className="resumen-fecha">{proximo.fecha === hoy ? 'Hoy' : fechaConDia(proximo.fecha)}{proximo.tipo === 'domingo' ? ', culto del domingo' : ', culto del miércoles'}</span>
          <small>
            Checklist {hechos} de {proximo.checklist.length}
            {proximo.predica ? ` · Predica: ${proximo.predica}` : ''}
          </small>
        </>
      ) : (
        <small>No hay cultos próximos creados</small>
      )}
      {accesos.length > 0 && (
        <div className="accesos">
          {accesos.map((x) => <Link key={x.ruta} to={x.ruta} className="boton acceso">{x.texto}</Link>)}
        </div>
      )}
    </div>
  )
}
