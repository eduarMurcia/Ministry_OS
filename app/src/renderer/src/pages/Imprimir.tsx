// Documentos para imprimir. Cada uno es una hoja tamaño carta con el membrete de la iglesia;
// el botón Imprimir abre el diálogo de impresión del sistema (y ahí se puede guardar como PDF).
import type { ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  useAportesDe, useAvisos, useBienes, useInscripciones, useCierres, useConfigTesoreria, useDatosIglesia, useFicha, useMovimientos, useMovimientosHasta,
  usePersonas, useUsuarios
} from '../lib/datos'
import { nombreMes, pesos } from '../lib/dinero'
import { fechaLocal } from '../lib/plantillas'
import { finDeMes, mesAnterior, saldosPorFondo, sumarPor, totalDe } from '../lib/tesoreria'
import { NOMBRE_ESTADO_BIEN, NOMBRE_MEDIO, NOMBRE_TIPO_ITEM, type Acta, type Evento, type Culto, type DocumentoSecretaria, type Grupo, type ItemCulto, type Movimiento, type Persona } from '../lib/tipos'
import { numeroDocumento } from './Secretaria'
import { usarEntradasDelAño } from './PlanAnual'
import logoAzul from '../assets/marca/logo-azul.png'
import ornamento from '../assets/marca/ornamento.png'
import logoClaro from '../assets/marca/logo-claro.png'
import '../plantillas.css'

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
export const fechaLarga = (f: string) => `${Number(f.slice(8, 10))} de ${MESES[Number(f.slice(5, 7)) - 1]} de ${f.slice(0, 4)}`
const nombreDe = (p: Pick<Persona, 'nombres' | 'apellidos'>) => `${p.nombres} ${p.apellidos}`.trim()
const AVISO_TRIBUTARIO = 'Este documento es una constancia interna de la iglesia. No es un certificado de donación para efectos tributarios.'

function Hoja({ children, membrete = true, clase = '' }: { children: ReactNode; membrete?: boolean; clase?: string }) {
  const navegar = useNavigate()
  return (
    <>
      <div className="fila no-imprimir">
        <button onClick={() => navegar(-1)} className="secundario">Volver</button>
        <span className="espacio" />
        <button onClick={() => window.print()}>Imprimir</button>
      </div>
      <article className={`hoja ${clase}`}>
        {membrete && <Membrete />}
        {children}
      </article>
    </>
  )
}

function Membrete() {
  const i = useDatosIglesia()
  return (
    <header className="membrete">
      <strong>{i.nombre}</strong>
      {i.nit && <span>NIT {i.nit}</span>}
      <span>{[i.direccion, i.ciudad].filter(Boolean).join(' · ')}</span>
      <span>{[i.telefono, i.correo].filter(Boolean).join(' · ')}</span>
    </header>
  )
}

/**
 * Hoja con el diseño de la iglesia (como las cartas de Plantillas PIBB): banda de color arriba con el logo,
 * el título y el subtítulo, y el pie con la dirección. Al imprimir, la banda y el pie se repiten en cada hoja.
 */
function HojaMarca({ titulo, subtitulo, color = 'azul', children }: { titulo: string; subtitulo?: string; color?: 'azul' | 'vino'; children: ReactNode }) {
  const navegar = useNavigate()
  const oscuro = color === 'azul' ? '#172B48' : '#481222'
  return (
    <>
      <div className="fila no-imprimir">
        <button onClick={() => navegar(-1)} className="secundario">Volver</button>
        <span className="espacio" />
        <button onClick={() => window.print()}>Imprimir</button>
      </div>
      <article className={`hoja marca marca-${color}`}>
        <header className="marca-banda" style={{ background: oscuro }}>
          <img src={logoClaro} alt="" />
          <div className="tt"><h1>{titulo}</h1>{subtitulo && <div className="sub">{subtitulo}</div>}</div>
        </header>
        <table className="marca-flujo">
          <thead><tr><td><div className="marca-espacio-arriba" /></td></tr></thead>
          <tbody><tr><td className="marca-cuerpo">{children}</td></tr></tbody>
          <tfoot><tr><td><div className="marca-espacio-abajo" /></td></tr></tfoot>
        </table>
        <footer className="marca-pie">
          <svg className="forma" viewBox="0 0 445 96" preserveAspectRatio="none"><polygon points="0,0 323,0 445,96 0,96" fill={oscuro} /></svg>
          <div className="in">
            <svg viewBox="0 0 24 34" width="22"><path fill="#F6EBD5" d="M12 0C5.4 0 0 5.4 0 12c0 9 12 22 12 22s12-13 12-22C24 5.4 18.6 0 12 0z" /><circle cx="12" cy="12" r="4.6" fill={oscuro} /></svg>
            <div className="dir">Carrera 8 # 22-55<br />Montenegro · Quindío</div>
          </div>
        </footer>
      </article>
    </>
  )
}

function Firma({ nombre, cargo }: { nombre: string; cargo: string }) {
  return (
    <div className="firma">
      <div className="linea-firma" />
      <strong>{nombre || '\u00a0'}</strong>
      <span>{cargo}</span>
    </div>
  )
}

const Cargando = ({ valor, children }: { valor: unknown; children: () => ReactNode }) =>
  valor === undefined ? <p className="nota">Cargando…</p> : valor === null ? <p className="error">No se encontró, o su usuario no tiene permiso para verlo.</p> : <>{children()}</>

export default function Imprimir() {
  const { tipo, id, extra } = useParams()
  switch (tipo) {
    case 'boletin': return <Boletin id={id!} />
    case 'orden': return <OrdenImpreso id={id!} />
    case 'bautismo': return <Bautismo id={id!} />
    case 'membresia': return <Membresia id={id!} />
    case 'carnes': return <Carnes ids={(id ?? '').split(',')} />
    case 'recibo': return <Recibo id={id!} />
    case 'aportes': return <Aportes id={id!} año={extra ?? fechaLocal().slice(0, 4)} />
    case 'grupo': return <ListaGrupo id={id!} />
    case 'informe': return <InformeMensual mes={id!} />
    case 'documento': return <Documento id={id!} />
    case 'acta': return <ActaImpresa id={id!} />
    case 'evento': return <ListaEvento id={id!} />
    case 'inventario': return <ListaInventario />
    case 'plan': return <PlanImpreso año={Number(id)} />
    default: return <p className="error">Documento no encontrado.</p>
  }
}

function Boletin({ id }: { id: string }) {
  const culto = useFicha<Culto>('cultos', id)
  const avisos = useAvisos()
  return (
    <Cargando valor={culto}>{() => {
      const c = culto!
      const vigentes = avisos.filter((a) => a.desde <= c.fecha && a.hasta >= c.fecha)
      return (
        <Hoja clase="boletin">
          <h1>{c.tipo === 'domingo' ? 'Culto del domingo' : 'Culto del miércoles'}</h1>
          <p className="centrado">{fechaLarga(c.fecha)}{c.predica ? ` · Predica: ${c.predica}` : ''}</p>
          <h2>Orden del culto</h2>
          <ol className="orden">
            {c.items.map((i) => <li key={i.id}><strong>{i.titulo || NOMBRE_TIPO_ITEM[i.tipo]}</strong>{i.responsable ? ` · ${i.responsable}` : ''}</li>)}
          </ol>
          {vigentes.length > 0 && (
            <>
              <h2>Avisos</h2>
              {vigentes.map((a) => <div key={a.id} className="aviso-boletin"><strong>{a.titulo}</strong><p>{a.texto}</p></div>)}
            </>
          )}
        </Hoja>
      )
    }}</Cargando>
  )
}

/**
 * Orden del culto con el formato de la plantilla de la iglesia (Plantillas PIBB): lo que el culto tiene
 * escrito sale impreso y lo vacío sale como línea para llenar a mano.
 */
function OrdenImpreso({ id }: { id: string }) {
  const culto = useFicha<Culto>('cultos', id)
  const avisos = useAvisos()
  return (
    <Cargando valor={culto}>{() => {
      const c = culto!
      const domingo = c.tipo === 'domingo'
      const items = c.items
      // Primer y segundo tiempo: por la sección de cada paso; en cultos viejos sin secciones, el segundo
      // tiempo empieza con los himnos que van justo antes de la predicación.
      let corte = items.length
      if (domingo) {
        if (items.some((x) => x.seccion)) corte = items.findIndex((x) => x.seccion === 'Segundo tiempo')
        else {
          const p = items.findIndex((x) => x.tipo === 'predicacion')
          if (p >= 0) {
            corte = p
            while (corte > 0 && items[corte - 1].tipo === 'himno') corte--
          }
        }
        if (corte < 0) corte = items.length
      }
      const t1 = items.slice(0, corte), t2 = items.slice(corte)
      const generico = /^(himno( final)?|enseñanza|predicación|diezmos( y ofrendas)?|anuncios|peticiones de oración)$/i
      const valor = (x?: ItemCulto) => (x && x.titulo.trim() && !generico.test(x.titulo.trim()) ? x.titulo.replace(/^(enseñanza|predicación):\s*/i, '').trim() : '')
      const lineas = (valores: string[], n: number) => [...valores, ...Array.from({ length: Math.max(0, n - valores.length) }, () => '')]
      const himnosDe = (lista: ItemCulto[]) => lista.filter((x) => x.tipo === 'himno')
      const respDe = (lista: ItemCulto[]) => lista.find((x) => x.responsable.trim())?.responsable ?? ''
      const ens = t1.find((x) => x.tipo === 'ensenanza' && !/escuela/i.test(x.titulo))
      const diezmos = t1.find((x) => x.tipo === 'ofrenda')
      const grandes = items.find((x) => /grandes/i.test(x.titulo))
      const pequenos = items.find((x) => /peque/i.test(x.titulo))
      const pred = items.find((x) => x.tipo === 'predicacion')
      const peticiones = items.find((x) => x.tipo === 'oracion' && /petici/i.test(x.titulo))
      const anuncios = avisos.filter((a) => a.desde <= c.fecha && a.hasta >= c.fecha).map((a) => a.titulo)
      const [a, m, d] = c.fecha.split('-')

      const Lista = ({ valores }: { valores: string[] }) => <>{valores.map((v, i) => <div key={i} className="item"><span className="o">○</span><span>{v}</span></div>)}</>
      const Linea = ({ texto }: { texto: string }) => <div className="val">{texto}</div>
      const Resp = ({ texto }: { texto: string }) => <div className="resp"><b>Responsable:</b><span>{texto}</span></div>

      return (
        <Hoja clase="orden-plantilla" membrete={false}>
          <img className="logo" src={logoAzul} alt="" />
          <h1>{domingo ? 'SERVICIO DOMINICAL' : 'SERVICIO DEL MIÉRCOLES'}</h1>
          <div className="fecha"><b>Fecha:</b> {d} / {m} / {a}</div>
          <img className="orn" src={ornamento} alt="" />
          {domingo ? (
            <>
              <p className="tiempo">PRIMER TIEMPO</p>
              <div className="cols">
                <div>
                  <div className="lab">Himnos</div>
                  <Lista valores={lineas(himnosDe(t1).map(valor), 5)} />
                  <Resp texto={respDe(himnosDe(t1))} />
                </div>
                <div>
                  <div className="lab big">Enseñanza:</div>
                  <Linea texto={valor(ens)} />
                  <span className="min">40 min</span>
                  <Resp texto={ens?.responsable ?? ''} />
                  <div className="lab big">Diezmos:</div>
                  <Linea texto={diezmos?.responsable ?? ''} />
                </div>
              </div>
              <div className="escuela">
                <b>Escuela dominical:</b>
                <span>○ Grandes: {grandes?.responsable ?? ''}</span>
                <span>○ Pequeños: {pequenos?.responsable ?? ''}</span>
              </div>
              <img className="orn" src={ornamento} alt="" />
              <p className="tiempo">SEGUNDO TIEMPO</p>
              <div className="cols">
                <div>
                  <div className="lab">Himnos</div>
                  <Lista valores={lineas(himnosDe(t2).map(valor), 3)} />
                  <div className="lab big">Predicación:</div>
                  <Linea texto={c.predica || valor(pred)} />
                  <span className="min">40 min</span>
                  <Resp texto={pred?.responsable ?? ''} />
                </div>
                <div>
                  <div className="lab">Anuncios</div>
                  <Lista valores={lineas(anuncios, 6)} />
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="cols">
                <div>
                  <div className="lab">Himnos</div>
                  <Lista valores={lineas(himnosDe(items).map(valor), 4)} />
                  <Resp texto={respDe(himnosDe(items))} />
                  <div className="lab big">Enseñanza:</div>
                  <Linea texto={valor(ens)} />
                  <span className="min">40 min</span>
                  <Resp texto={ens?.responsable ?? ''} />
                </div>
                <div>
                  <div className="lab">Anuncios</div>
                  <Lista valores={lineas(anuncios, 7)} />
                </div>
              </div>
              <img className="orn" src={ornamento} alt="" />
              <div className="lab">Peticiones de oración</div>
              <div className="peticiones">{peticiones?.texto ?? ''}</div>
            </>
          )}
          <footer className="pie-orden">
            <img className="orn" src={ornamento} alt="" />
            <b>Primera Iglesia Bíblica Bautista de Montenegro</b>
            <span>Carrera 8 # 22-55 · Montenegro – Quindío</span>
          </footer>
        </Hoja>
      )
    }}</Cargando>
  )
}

function Bautismo({ id }: { id: string }) {
  const p = useFicha<Persona>('personas', id)
  const i = useDatosIglesia()
  return (
    <Cargando valor={p}>{() => (
      <Hoja clase="certificado">
        <h1>Certificado de bautismo</h1>
        <p className="grande">La {i.nombre} certifica que</p>
        <p className="nombre-certificado">{nombreDe(p!)}</p>
        <p className="grande">
          fue bautizado(a) por inmersión, en obediencia al mandato del Señor Jesucristo,
          {p!.fechaBautismo ? ` el ${fechaLarga(p!.fechaBautismo)}` : ''}.
        </p>
        <p className="cita">"Así que, los que recibieron su palabra fueron bautizados." Hechos 2:41</p>
        <p>Dado en {i.ciudad}, el {fechaLarga(fechaLocal())}.</p>
        <div className="firmas"><Firma nombre={i.pastor} cargo="Pastor" /></div>
      </Hoja>
    )}</Cargando>
  )
}

function Membresia({ id }: { id: string }) {
  const p = useFicha<Persona>('personas', id)
  const i = useDatosIglesia()
  return (
    <Cargando valor={p}>{() => (
      <Hoja>
        <p className="derecha">{i.ciudad}, {fechaLarga(fechaLocal())}</p>
        <h1>Constancia de membresía</h1>
        <p className="grande">
          El pastor de la {i.nombre} hace constar que <strong>{nombreDe(p!)}</strong>, identificado(a) con documento
          número ____________________, es miembro activo de esta iglesia
          {p!.fechaBautismo ? `, bautizado(a) el ${fechaLarga(p!.fechaBautismo)}` : ''}.
        </p>
        <p className="grande">Se expide a solicitud del interesado(a).</p>
        <div className="firmas"><Firma nombre={i.pastor} cargo="Pastor" /></div>
      </Hoja>
    )}</Cargando>
  )
}

function Carnes({ ids }: { ids: string[] }) {
  const personas = usePersonas()
  const i = useDatosIglesia()
  const lista = ids.map((x) => personas.find((p) => p.id === x)).filter((p): p is Persona => !!p)
  const año = fechaLocal().slice(0, 4)
  return (
    <Hoja membrete={false} clase="hoja-carnes">
      <div className="carnes">
        {lista.map((p) => (
          <div key={p.id} className="carne">
            <small>{i.nombre}</small>
            <strong className="carne-nombre">{nombreDe(p)}</strong>
            <span>Miembro</span>
            {p.fechaBautismo && <small>Bautizado(a): {p.fechaBautismo}</small>}
            <small>Vigente {año}</small>
          </div>
        ))}
      </div>
      {lista.length < ids.length && <p className="nota no-imprimir">Cargando personas…</p>}
    </Hoja>
  )
}

function Recibo({ id }: { id: string }) {
  const m = useFicha<Movimiento>('movimientos', id)
  const p = useFicha<Persona>('personas', m?.personaId ?? undefined)
  const i = useDatosIglesia()
  return (
    <Cargando valor={m}>{() => (
      <Hoja clase="recibo">
        <h1>Recibo de aporte</h1>
        <p className="derecha">Fecha del aporte: {fechaLarga(m!.fecha)}</p>
        <table className="tabla-doc">
          <tbody>
            <tr><th>Recibido de</th><td>{p ? nombreDe(p) : m!.personaId ? '' : 'Ofrenda general'}</td></tr>
            <tr><th>Concepto</th><td>{m!.categoria}{m!.descripcion ? `, ${m!.descripcion}` : ''}</td></tr>
            <tr><th>Fondo</th><td>{m!.fondo}</td></tr>
            <tr><th>Medio</th><td>{NOMBRE_MEDIO[m!.medio]}</td></tr>
            <tr><th>Valor</th><td><strong>{pesos(m!.monto)}</strong></td></tr>
          </tbody>
        </table>
        <p>Recibido con gratitud a Dios. {m!.creadoPor ? `Registró: ${m!.creadoPor}.` : ''}</p>
        <div className="firmas"><Firma nombre="" cargo={`Tesorería · ${i.nombre}`} /></div>
        <p className="pie">{AVISO_TRIBUTARIO}</p>
      </Hoja>
    )}</Cargando>
  )
}

function Aportes({ id, año }: { id: string; año: string }) {
  const p = useFicha<Persona>('personas', id)
  const aportes = useAportesDe(id).filter((m) => m.tipo === 'ingreso' && m.fecha.startsWith(año)).sort((a, b) => a.fecha.localeCompare(b.fecha))
  const i = useDatosIglesia()
  const porCategoria = sumarPor(aportes, (m) => m.categoria)
  return (
    <Cargando valor={p}>{() => (
      <Hoja>
        <p className="derecha">{i.ciudad}, {fechaLarga(fechaLocal())}</p>
        <h1>Constancia de aportes {año}</h1>
        <p className="grande">
          La tesorería de la {i.nombre} hace constar que <strong>{nombreDe(p!)}</strong> registró durante {año} los
          siguientes aportes a la iglesia:
        </p>
        <table className="tabla-doc">
          <tbody>
            {Object.entries(porCategoria).map(([k, v]) => <tr key={k}><th>{k}</th><td className="derecha">{pesos(v)}</td></tr>)}
            <tr><th>Total</th><td className="derecha"><strong>{pesos(totalDe(aportes, 'ingreso'))}</strong></td></tr>
          </tbody>
        </table>
        {aportes.length === 0 && <p>No hay aportes con su nombre registrados en {año}.</p>}
        <div className="firmas"><Firma nombre="" cargo="Tesorería" /><Firma nombre={i.pastor} cargo="Pastor" /></div>
        <p className="pie">{AVISO_TRIBUTARIO} Solo incluye los aportes registrados con su nombre.</p>
      </Hoja>
    )}</Cargando>
  )
}

function ListaGrupo({ id }: { id: string }) {
  const g = useFicha<Grupo>('grupos', id)
  const personas = usePersonas()
  return (
    <Cargando valor={g}>{() => {
      const miembros = g!.miembros.map((x) => personas.find((p) => p.id === x)).filter((p): p is Persona => !!p)
        .sort((a, b) => nombreDe(a).localeCompare(nombreDe(b)))
      return (
        <Hoja>
          <h1>{g!.nombre}</h1>
          <p className="centrado">{[g!.lider && `Líder: ${g!.lider}`, g!.reunion].filter(Boolean).join(' · ')}</p>
          <table className="tabla-doc lista-asistencia">
            <thead><tr><th>#</th><th>Nombre</th><th>Celular</th>{Array.from({ length: 5 }, (_, k) => <th key={k} className="casilla">____</th>)}</tr></thead>
            <tbody>
              {miembros.map((p, k) => (
                <tr key={p.id}><td>{k + 1}</td><td>{nombreDe(p)}</td><td>{p.celular}</td>{Array.from({ length: 5 }, (_, j) => <td key={j} className="casilla" />)}</tr>
              ))}
              {Array.from({ length: 4 }, (_, k) => <tr key={`v${k}`}><td>&nbsp;</td><td /><td />{Array.from({ length: 5 }, (_, j) => <td key={j} className="casilla" />)}</tr>)}
            </tbody>
          </table>
          {miembros.length < g!.miembros.length && <p className="nota no-imprimir">Algunos miembros no se pudieron leer con su usuario.</p>}
        </Hoja>
      )
    }}</Cargando>
  )
}

function InformeMensual({ mes }: { mes: string }) {
  const movs = useMovimientos(`${mes}-01`, finDeMes(mes))
  const hasta = useMovimientosHasta(finDeMes(mes))
  const config = useConfigTesoreria()
  const cierre = useCierres().find((c) => c.id === mes)
  const usuarios = useUsuarios()
  const i = useDatosIglesia()
  const inicio = saldosPorFondo(config, hasta, finDeMes(mesAnterior(mes)))
  const fin = saldosPorFondo(config, hasta, finDeMes(mes))
  const ingresos = sumarPor(movs.filter((m) => m.tipo === 'ingreso'), (m) => m.categoria)
  const egresos = sumarPor(movs.filter((m) => m.tipo === 'egreso'), (m) => m.categoria)
  const tesorero = usuarios.find((u) => u.activo && u.roles.includes('tesoreria'))?.nombre ?? ''
  return (
    <HojaMarca titulo="INFORME DE TESORERÍA" subtitulo={nombreMes(mes).charAt(0).toUpperCase() + nombreMes(mes).slice(1)}>
      <p className="estado-informe">{cierre ? `Mes cerrado el ${new Date(cierre.cerradoEn).toLocaleDateString('es-CO')}` : 'Mes sin cerrar (borrador)'}</p>
      <h2>Ingresos</h2>
      <table className="tabla-doc">
        <tbody>
          {Object.entries(ingresos).map(([k, v]) => <tr key={k}><th>{k}</th><td className="derecha">{pesos(v)}</td></tr>)}
          <tr><th>Total ingresos</th><td className="derecha"><strong>{pesos(totalDe(movs, 'ingreso'))}</strong></td></tr>
        </tbody>
      </table>
      <h2>Egresos</h2>
      <table className="tabla-doc">
        <tbody>
          {Object.entries(egresos).map(([k, v]) => <tr key={k}><th>{k}</th><td className="derecha">{pesos(-v)}</td></tr>)}
          <tr><th>Total egresos</th><td className="derecha"><strong>{pesos(totalDe(movs, 'egreso'))}</strong></td></tr>
        </tbody>
      </table>
      <h2>Fondos</h2>
      <table className="tabla-doc">
        <thead><tr><th>Fondo</th><th className="derecha">Saldo al iniciar</th><th className="derecha">Saldo al terminar</th></tr></thead>
        <tbody>
          {Object.keys(fin).map((f) => <tr key={f}><th>{f}</th><td className="derecha">{pesos(inicio[f] ?? 0)}</td><td className="derecha">{pesos(fin[f])}</td></tr>)}
        </tbody>
      </table>
      <p>Resultado del mes: <strong>{pesos(totalDe(movs, 'ingreso') - totalDe(movs, 'egreso'))}</strong>. Movimientos registrados: {movs.length}.
        {movs.some((m) => m.medio !== 'efectivo' && !m.conciliado) ? ' Hay movimientos de banco o Nequi sin conciliar.' : ''}</p>
      <div className="firmas"><Firma nombre={tesorero} cargo="Tesorería" /><Firma nombre={i.pastor} cargo="Pastor" /></div>
    </HojaMarca>
  )
}

function Documento({ id }: { id: string }) {
  const d = useFicha<DocumentoSecretaria>('documentos', id)
  const i = useDatosIglesia()
  return (
    <Cargando valor={d}>{() => (
      <Hoja>
        <p className="fila-doc"><span>{numeroDocumento(d!)}</span><span>{i.ciudad}, {fechaLarga(d!.fecha)}</span></p>
        {d!.destinatario && <p className="destinatario">{d!.destinatario}</p>}
        {d!.asunto && <p><strong>{d!.tipo === 'carta' ? `Asunto: ${d!.asunto}` : d!.asunto}</strong></p>}
        <div className="cuerpo">{d!.cuerpo}</div>
        <div className="firmas"><Firma nombre={d!.firma} cargo={d!.firma === i.pastor ? 'Pastor' : ''} /></div>
      </Hoja>
    )}</Cargando>
  )
}

function ActaImpresa({ id }: { id: string }) {
  const a = useFicha<Acta>('actas', id)
  const i = useDatosIglesia()
  return (
    <Cargando valor={a}>{() => (
      <HojaMarca titulo="ACTA" subtitulo={fechaLarga(a!.fecha)}>
        <h2 className="titulo-acta">{a!.titulo}</h2>
        <h2>Asistentes</h2><div className="cuerpo">{a!.asistentes}</div>
        <h2>Temas tratados</h2><div className="cuerpo">{a!.temas}</div>
        <h2>Decisiones</h2><div className="cuerpo">{a!.decisiones}</div>
        <div className="firmas"><Firma nombre={a!.redacto} cargo="Redactó" /><Firma nombre={i.pastor} cargo="Pastor" /></div>
      </HojaMarca>
    )}</Cargando>
  )
}

function ListaEvento({ id }: { id: string }) {
  const e = useFicha<Evento>('eventos', id)
  const lista = [...useInscripciones(id)].sort((a, b) => `${a.apellidos} ${a.nombres}`.localeCompare(`${b.apellidos} ${b.nombres}`))
  return (
    <Cargando valor={e}>{() => (
      <Hoja>
        <h1>{e!.titulo}</h1>
        <p className="centrado">{fechaLarga(e!.fecha)}{e!.lugar ? ` · ${e!.lugar}` : ''} · {e!.inscritos ?? 0} personas</p>
        <table className="tabla-doc lista-asistencia">
          <thead><tr><th>#</th><th>Nombre</th><th>Celular</th><th>Con él</th>{e!.costo > 0 && <th>Pagó</th>}<th className="casilla">Llegó</th></tr></thead>
          <tbody>
            {lista.map((i, k) => (
              <tr key={i.id}>
                <td>{k + 1}</td><td>{i.apellidos} {i.nombres}{i.notas ? <><br /><small>{i.notas}</small></> : null}</td><td>{i.celular}</td>
                <td>{i.acompanantes || ''}</td>{e!.costo > 0 && <td>{i.pagado ? 'Sí' : ''}</td>}<td className="casilla" />
              </tr>
            ))}
          </tbody>
        </table>
      </Hoja>
    )}</Cargando>
  )
}

function ListaInventario() {
  const bienes = useBienes().filter((b) => b.estado !== 'baja')
  const ubicaciones = [...new Set(bienes.map((b) => b.ubicacion || 'Sin ubicación'))].sort()
  return (
    <Hoja>
      <h1>Inventario de bienes</h1>
      <p className="centrado">Al {fechaLarga(fechaLocal())} · {bienes.length} bienes</p>
      {ubicaciones.map((u) => (
        <section key={u}>
          <h2>{u}</h2>
          <table className="tabla-doc">
            <thead><tr><th>Bien</th><th>Marca y serial</th><th>Cant.</th><th>Estado</th><th className="derecha">Valor</th><th className="casilla">Revisado</th></tr></thead>
            <tbody>
              {bienes.filter((b) => (b.ubicacion || 'Sin ubicación') === u).map((b) => (
                <tr key={b.id}>
                  <td>{b.nombre}</td><td>{[b.marca, b.serial].filter(Boolean).join(' · ')}</td><td>{b.cantidad}</td>
                  <td>{NOMBRE_ESTADO_BIEN[b.estado]}</td><td className="derecha">{b.valor ? pesos(b.valor * b.cantidad) : ''}</td><td className="casilla" />
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
      <div className="firmas"><Firma nombre="" cargo="Revisó" /><Firma nombre="" cargo="Pastor" /></div>
    </Hoja>
  )
}

const MESES_PLAN = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']

function PlanImpreso({ año }: { año: number }) {
  const entradas = usarEntradasDelAño(año, false)
  return (
    <Hoja clase="plan-impreso">
      <h1>Plan del año {año}</h1>
      <div className="plan-año impreso">
        {MESES_PLAN.map((nombre, m) => (
          <section key={m}>
            <h2>{nombre}</h2>
            <ul className="plan-lista">
              {entradas.filter((e) => Number(e.fecha.slice(5, 7)) === m + 1).map((e) => (
                <li key={e.clave} className={`plan-${e.tipo}`}><span className="dia">{Number(e.fecha.slice(8, 10))}</span><span className="que">{e.titulo}</span></li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Hoja>
  )
}
