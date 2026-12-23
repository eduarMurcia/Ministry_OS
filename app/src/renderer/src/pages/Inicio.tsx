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

type Tamano = 'grande' | 'ancha' | 'normal'

/**
 * Orden y tamaño de las baldosas del Inicio (cuadrícula bento).
 * Oficina y celular: Calendario grande, Cuidado ancha, el resto normal y Culto al final, ancha.
 * Salón: Culto grande, Calendario ancha, el resto normal.
 * La última baldosa ocupa lo que falte de su fila, para que no queden huecos.
 */
function disponer(ids: string[], modo: Modo): { id: string; tamano: Tamano }[] {
  const orden =
    modo === 'salon'
      ? ['culto', 'calendario', 'cuidado', 'tesoreria', 'oficina', 'admin']
      : ['calendario', 'cuidado', 'tesoreria', 'oficina', 'admin', 'culto']
  const ordenados = [...ids].sort((a, b) => (orden.indexOf(a) + 1 || 99) - (orden.indexOf(b) + 1 || 99))
  return ordenados.map((id, i) => ({ id, tamano: i === 0 ? 'grande' : i === 1 ? 'ancha' : 'normal' }))
}

/** Cuántas columnas ocupa cada baldosa para cerrar la última fila, con `columnas` columnas. */
function columnasPorBaldosa(tamanos: Tamano[], columnas: number): number[] {
  const base = tamanos.map((t) => (t === 'normal' ? 1 : Math.min(2, columnas)))
  const celdas = tamanos.map((t, i) => (t === 'grande' ? base[i] * 2 : base[i]))
  const r = base.slice()
  if (r.length < 2) return r
  const usadas = celdas.slice(0, -1).reduce((s, n) => s + n, 0)
  const sobra = usadas % columnas
  let ultima = sobra === 0 ? columnas : columnas - sobra
  // Si a la última le tocaría una sola columna, la anterior crece y la última va a lo ancho.
  if (ultima === 1 && tamanos[r.length - 2] === 'normal') {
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
  const puedeVerPersonas = tieneRol(usuario, 'secretaria', 'bienvenida', 'tesoreria', 'oracion')

  const disposicion = disponer(grupos.map((g) => g.id), modo)
  const tamanos = disposicion.map((d) => d.tamano)
  const enPC = columnasPorBaldosa(tamanos, 4)
  const enCelular = columnasPorBaldosa(tamanos, 2)

  return (
    <>
      <h1>Hola, {usuario?.nombre.split(' ')[0]}</h1>
      {avisos.length > 0 && (
        <div className="tarjeta avisos-hoy">
          {avisos.map((a) => <p key={a.id}><strong>{a.titulo}</strong> {a.texto}</p>)}
        </div>
      )}
      <nav className="mosaico grupos" aria-label="Secciones">
        {disposicion.map(({ id, tamano }, i) => {
          const g = grupos.find((x) => x.id === id)!
          const estilo = { '--col': enPC[i], '--col-celular': enCelular[i] } as CSSProperties
          const conResumen = id === 'calendario' && tamano !== 'normal'
          return (
            <Link
              key={g.id}
              to={g.modulos.length === 1 ? g.modulos[0].ruta! : `/grupo/${g.id}`}
              className={`baldosa grupo ${tamano} grupo-${g.id}`}
              style={estilo}
            >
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
      {tieneRol(usuario, 'secretaria', 'bienvenida', 'oracion') && <FechasDeLaSemana />}
    </>
  )
}
