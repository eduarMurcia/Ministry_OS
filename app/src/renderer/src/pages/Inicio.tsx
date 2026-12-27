import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { useAvisos } from '../lib/datos'
import { gruposVisibles } from '../lib/modulos'
import { avisosVigentes } from './Avisos'
import { useSesion } from '../lib/sesion'
import type { Modo } from '../lib/tipos'
import { tieneRol } from '../lib/roles'
import FechasDeLaSemana from '../components/FechasDeLaSemana'
import IconoGrupo from '../components/IconoGrupo'
import ResumenCalendario from '../components/ResumenCalendario'
import IndicadorPersonas from '../components/IndicadorPersonas'
import ResumenCulto from '../components/ResumenCulto'

type Tamano = 'grande' | 'ancha' | 'normal'

/**
 * Orden y tamaño de las baldosas del Inicio (cuadrícula bento).
 * Oficina y celular: Calendario grande, Cuidado ancha, el resto normal y Culto al final, a lo ancho.
 * Salón: Culto grande y el resto normal, para que todo quepa en una pantalla sin bajar.
 */
function disponer(ids: string[], modo: Modo): { id: string; tamano: Tamano }[] {
  const salon = modo === 'salon'
  const orden = salon
    ? ['culto', 'calendario', 'cuidado', 'tesoreria', 'oficina', 'admin']
    : ['calendario', 'cuidado', 'tesoreria', 'oficina', 'admin', 'culto']
  const ordenados = [...ids].sort((a, b) => (orden.indexOf(a) + 1 || 99) - (orden.indexOf(b) + 1 || 99))
  return ordenados.map((id, i) => ({ id, tamano: i === 0 ? 'grande' : i === 1 && !salon ? 'ancha' : 'normal' }))
}

/**
 * Cuántas columnas ocupa cada baldosa con `columnas` columnas. La última ocupa lo que falte de su fila,
 * para que no queden huecos. Si `ultimaAncha`, la última nunca queda de una sola columna.
 */
function columnasPorBaldosa(tamanos: Tamano[], columnas: number, ultimaAncha: boolean): number[] {
  const r = tamanos.map((t) => (t === 'normal' ? 1 : Math.min(2, columnas)))
  if (r.length < 2) return r
  const celdas = tamanos.map((t, i) => (t === 'grande' ? r[i] * 2 : r[i]))
  const usadas = celdas.slice(0, -1).reduce((s, n) => s + n, 0)
  const sobra = usadas % columnas
  let ultima = sobra === 0 ? columnas : columnas - sobra
  if (ultimaAncha && ultima === 1 && tamanos[r.length - 2] === 'normal') {
    r[r.length - 2] += 1
    ultima = columnas
  }
  if (tamanos[r.length - 1] !== 'grande') r[r.length - 1] = Math.max(r[r.length - 1], ultima)
  return r
}

/** Inicio: un ícono por grupo en cuadrícula bento. Cada ícono abre la pantalla del grupo con sus opciones. */
export default function Inicio({ modo }: { modo: Modo }) {
  const { usuario } = useSesion()
  const grupos = gruposVisibles(modo, usuario?.roles ?? [])
  const avisos = avisosVigentes(useAvisos())
  const puedeVerPersonas = tieneRol(usuario, 'secretaria', 'bienvenida')

  const disposicion = disponer(grupos.map((g) => g.id), modo)
  const tamanos = disposicion.map((d) => d.tamano)
  const ultimaAncha = modo !== 'salon' && disposicion[disposicion.length - 1]?.id === 'culto'
  const enPC = columnasPorBaldosa(tamanos, 4, ultimaAncha)
  const enCelular = columnasPorBaldosa(tamanos, 2, ultimaAncha)

  return (
    <>
      <h1>Hola, {usuario?.nombre.split(' ')[0]}</h1>
      {avisos.length > 0 && (
        <div className="tarjeta avisos-hoy">
          {avisos.map((a) => <p key={a.id}><strong>{a.titulo}</strong> {a.texto}</p>)}
        </div>
      )}
      <nav className={`mosaico grupos modo-${modo}`} aria-label="Secciones">
        {disposicion.map(({ id, tamano }, i) => {
          const g = grupos.find((x) => x.id === id)!
          const estilo = { '--col': enPC[i], '--col-celular': enCelular[i] } as CSSProperties
          // El calendario abre siempre la vista del mes, aunque la cuenta solo tenga el Plan del año.
          const destino = g.modulos.length === 1 && g.id !== 'calendario' ? g.modulos[0].ruta! : `/grupo/${g.id}`
          const clase = `baldosa grupo ${tamano} grupo-${g.id}`
          if (id === 'culto') {
            // Con accesos directos la baldosa no puede ser un solo enlace: un enlace cubre la baldosa y los accesos van encima.
            const accesos =
              tamano === 'grande'
                ? [
                    { id: 'checklist', texto: 'Abrir checklist' },
                    { id: 'videos', texto: 'Videos de himnos' },
                    { id: 'proyeccion', texto: 'Proyección y FreeShow' }
                  ]
                    .map((a) => ({ ruta: g.modulos.find((m) => m.id === a.id)?.ruta, texto: a.texto }))
                    .filter((a): a is { ruta: string; texto: string } => !!a.ruta)
                : []
            return (
              <div key={g.id} className={`${clase} con-accesos`} style={estilo}>
                <Link to={destino} className="baldosa-enlace" aria-label={g.nombre} />
                <IconoGrupo id={g.id} />
                <strong>{g.nombre}</strong>
                <ResumenCulto accesos={accesos} />
              </div>
            )
          }
          const conResumen = id === 'calendario' && tamano !== 'normal'
          return (
            <Link key={g.id} to={destino} className={clase} style={estilo}>
              <IconoGrupo id={g.id} />
              <strong>{g.nombre}</strong>
              {conResumen ? (
                <ResumenCalendario maximo={tamano === 'grande' ? 4 : 2} />
              ) : id === 'cuidado' && puedeVerPersonas ? (
                <IndicadorPersonas />
              ) : (
                <span>{g.modulos.length === 1 ? g.modulos[0].nombre : `${g.modulos.length} opciones`}</span>
              )}
            </Link>
          )
        })}
      </nav>
      {tieneRol(usuario, 'secretaria', 'bienvenida') && <FechasDeLaSemana />}
    </>
  )
}
