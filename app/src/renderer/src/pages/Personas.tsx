import { useMemo, useState, type FormEvent } from 'react'
import { guardarPersona, importarPersonas, useFamilias, useGrupos, usePersonas, type PersonaNueva } from '../lib/datos'
import { adivinarColumnas, leerCSV } from '../lib/csv'
import { cumpleDe } from '../lib/fechasEspeciales'

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
import { ESTADOS_FORMACION, ESTADOS_PERSONA, FORMACIONES, NOMBRE_ESTADO_FORMACION, NOMBRE_FORMACION, type EstadoFormacion, type EstadoPersona, type Persona } from '../lib/tipos'

const CARGOS = ['Pastor', 'Diácono', 'Tesorera', 'Secretaria', 'Maestro de escuela dominical', 'Maestra de escuela dominical', 'Líder de jóvenes', 'Líder de damas', 'Músico', 'Ujier', 'Proyección', 'Sonido']

const VACIA: PersonaNueva = {
  nombres: '', apellidos: '', celular: '', correo: '', estado: 'visitante',
  familiaId: null, parentesco: '', fechaNacimiento: null, fechaBautismo: null,
  notas: '', autorizaDatos: false, fechaAutorizacion: null
}

const hoy = () => new Date().toISOString().slice(0, 10)

export default function Personas() {
  const personas = usePersonas()
  const familias = useFamilias()
  const grupos = useGrupos()
  const [buscar, setBuscar] = useState('')
  const [editando, setEditando] = useState<(PersonaNueva & { id?: string }) | null>(null)
  const [error, setError] = useState('')
  const [importando, setImportando] = useState<{ filas: string[][]; columnas: ReturnType<typeof adivinarColumnas>; autoriza: boolean; mensaje: string } | null>(null)

  const filtradas = useMemo(() => {
    const t = buscar.trim().toLowerCase()
    if (!t) return personas
    return personas.filter((p) =>
      `${p.nombres} ${p.apellidos} ${p.celular} ${p.correo}`.toLowerCase().includes(t)
    )
  }, [personas, buscar])

  const nombreFamilia = (id: string | null) => familias.find((f) => f.id === id)?.nombre ?? ''

  async function guardar(e: FormEvent) {
    e.preventDefault()
    if (!editando) return
    if (!editando.autorizaDatos) {
      setError('Sin la autorización de datos (Ley 1581) no se puede guardar la ficha.')
      return
    }
    setError('')
    // Con la caché sin conexión, la escritura queda guardada aunque no haya internet.
    // Un cumpleaños a medias (solo día o solo mes) no se guarda.
    const cumpleanos = editando.cumpleanos && !editando.cumpleanos.includes('00') ? editando.cumpleanos : null
    void guardarPersona({ ...editando, cumpleanos })
    setEditando(null)
  }

  const campo = <K extends keyof PersonaNueva>(k: K, v: PersonaNueva[K]) =>
    setEditando((p) => (p ? { ...p, [k]: v } : p))

  // Cumpleaños: día y mes, sin exigir el año. Si no se ha puesto, sale el de la fecha de nacimiento.
  const md = editando ? (editando.cumpleanos || cumpleDe(editando)) : null
  const parte = (x: string | undefined) => (x && x !== '00' ? x : '')
  const cumple = { dia: parte(md?.slice(3, 5)), mes: parte(md?.slice(0, 2)) }
  const ponerCumple = (dia: string, mes: string) => campo('cumpleanos', dia && mes ? `${mes}-${dia}` : dia || mes ? `${mes || '00'}-${dia || '00'}` : null)

  async function elegirArchivo(archivo: File | undefined) {
    if (!archivo) return
    const filas = leerCSV(await archivo.text())
    if (filas.length < 2) return setImportando({ filas: [], columnas: adivinarColumnas([]), autoriza: false, mensaje: 'El archivo no tiene filas.' })
    setImportando({ filas, columnas: adivinarColumnas(filas[0]), autoriza: false, mensaje: '' })
  }

  if (importando) {
    const actual = importando
    const [encabezados = [], ...datos] = importando.filas
    const col = importando.columnas
    const valor = (f: string[], i: number) => (i >= 0 ? (f[i] ?? '').trim() : '')
    const existentes = new Set(personas.flatMap((p) => [p.celular.replace(/\D/g, ''), p.correo.toLowerCase()]).filter(Boolean))
    const nuevas = datos
      .map((f) => ({ nombres: valor(f, col.nombres), apellidos: valor(f, col.apellidos), celular: valor(f, col.celular), correo: valor(f, col.correo).toLowerCase() }))
      .filter((p) => p.nombres)
      .filter((p) => !existentes.has(p.celular.replace(/\D/g, '')) && !existentes.has(p.correo))
    const elegir = (k: keyof typeof col) => (
      <label>{k === 'nombres' ? 'Nombres' : k === 'apellidos' ? 'Apellidos' : k === 'celular' ? 'Celular' : 'Correo'}
        <select value={col[k]} onChange={(e) => setImportando({ ...importando, columnas: { ...col, [k]: Number(e.target.value) } })}>
          <option value={-1}>(ninguna)</option>
          {encabezados.map((h, i) => <option key={i} value={i}>{h}</option>)}
        </select>
      </label>
    )
    async function importar() {
      const hoy = new Date().toISOString().slice(0, 10)
      const n = await importarPersonas(nuevas.map((p) => ({
        ...p, estado: 'asistente', familiaId: null, parentesco: '', fechaNacimiento: null, fechaBautismo: null,
        notas: 'Importado de ChMeetings', autorizaDatos: true, fechaAutorizacion: hoy
      })))
      setImportando({ ...actual, filas: [], mensaje: `Se importaron ${n} personas.` })
    }
    return (
      <div className="formulario">
        <h1>Importar personas (CSV)</h1>
        {importando.mensaje && <p className="nota">{importando.mensaje}</p>}
        {encabezados.length > 0 && (
          <>
            <p className="nota">Revise qué columna del archivo corresponde a cada dato. Las personas cuyo celular o correo ya están en la app no se repiten.</p>
            <div className="fila">{elegir('nombres')}{elegir('apellidos')}{elegir('celular')}{elegir('correo')}</div>
            <table className="tabla">
              <thead><tr><th>Nombres</th><th>Apellidos</th><th>Celular</th><th>Correo</th></tr></thead>
              <tbody>{nuevas.slice(0, 5).map((p, i) => <tr key={i} className="sin-hover"><td>{p.nombres}</td><td>{p.apellidos}</td><td>{p.celular}</td><td>{p.correo}</td></tr>)}</tbody>
            </table>
            <p className="nota">{nuevas.length} personas nuevas de {datos.length} filas.</p>
            <label className="casilla">
              <input type="checkbox" checked={importando.autoriza} onChange={(e) => setImportando({ ...importando, autoriza: e.target.checked })} />
              Estas personas ya dieron su autorización de datos a la iglesia (Ley 1581 de 2012)
            </label>
          </>
        )}
        <div className="fila">
          {encabezados.length > 0 && <button disabled={!importando.autoriza || nuevas.length === 0} onClick={() => void importar()}>Importar {nuevas.length}</button>}
          <button className="secundario" onClick={() => setImportando(null)}>Volver</button>
        </div>
      </div>
    )
  }

  if (editando) {
    return (
      <form className="formulario" onSubmit={guardar}>
        <h1>{editando.id ? 'Editar persona' : 'Nueva persona'}</h1>
        <div className="fila">
          <label>Nombres<input value={editando.nombres} onChange={(e) => campo('nombres', e.target.value)} required /></label>
          <label>Apellidos<input value={editando.apellidos} onChange={(e) => campo('apellidos', e.target.value)} required /></label>
        </div>
        <div className="fila">
          <label>Celular<input type="tel" value={editando.celular} onChange={(e) => campo('celular', e.target.value)} /></label>
          <label>Correo<input type="email" value={editando.correo} onChange={(e) => campo('correo', e.target.value)} /></label>
        </div>
        <div className="fila">
          <label>
            Estado
            <select value={editando.estado} onChange={(e) => campo('estado', e.target.value as EstadoPersona)}>
              {ESTADOS_PERSONA.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
          <label>
            Familia
            <select value={editando.familiaId ?? ''} onChange={(e) => campo('familiaId', e.target.value || null)}>
              <option value="">Sin familia</option>
              {familias.map((f) => <option key={f.id} value={f.id}>{f.nombre}</option>)}
            </select>
          </label>
          <label>Parentesco<input value={editando.parentesco} onChange={(e) => campo('parentesco', e.target.value)} placeholder="Esposa, hijo…" /></label>
        </div>
        <div className="fila">
          <label>Cumpleaños
            <span className="fila cumple">
              <select value={cumple.dia} onChange={(e) => ponerCumple(e.target.value, cumple.mes)}>
                <option value="">Día</option>
                {Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0')).map((d) => <option key={d} value={d}>{Number(d)}</option>)}
              </select>
              <select value={cumple.mes} onChange={(e) => ponerCumple(cumple.dia, e.target.value)}>
                <option value="">Mes</option>
                {MESES.map((m, i) => <option key={m} value={String(i + 1).padStart(2, '0')}>{m}</option>)}
              </select>
            </span>
          </label>
          <label>Fecha de nacimiento (opcional, con año)<input type="date" value={editando.fechaNacimiento ?? ''} onChange={(e) => campo('fechaNacimiento', e.target.value || null)} /></label>
          <label>Fecha de bautismo<input type="date" value={editando.fechaBautismo ?? ''} onChange={(e) => campo('fechaBautismo', e.target.value || null)} /></label>
          <label>Fecha de matrimonio<input type="date" value={editando.fechaMatrimonio ?? ''} onChange={(e) => campo('fechaMatrimonio', e.target.value || null)} /></label>
        </div>
        <div className="fila">
          <label>Cargo en la iglesia
            <input list="lista-cargos" value={editando.cargo ?? ''} placeholder="Sin cargo" onChange={(e) => campo('cargo', e.target.value)} />
            <datalist id="lista-cargos">{CARGOS.map((c) => <option key={c} value={c} />)}</datalist>
          </label>
        </div>
        {editando.id && (
          <p className="nota">Ministerios y grupos: {grupos.filter((g) => g.miembros.includes(editando.id!)).map((g) => g.nombre).join(', ') || 'ninguno todavía (se agregan en Grupos y ministerios)'}</p>
        )}
        <fieldset className="formacion">
          <legend>Formación</legend>
          <div className="fila">
            {FORMACIONES.map((f) => (
              <label key={f}>{NOMBRE_FORMACION[f]}
                <select value={editando.formacion?.[f] ?? 'no'}
                  onChange={(e) => campo('formacion', { ...(editando.formacion ?? {}), [f]: e.target.value as EstadoFormacion })}>
                  {ESTADOS_FORMACION.map((x) => <option key={x} value={x}>{NOMBRE_ESTADO_FORMACION[x]}</option>)}
                </select>
              </label>
            ))}
          </div>
        </fieldset>
        <label>Notas<textarea value={editando.notas} onChange={(e) => campo('notas', e.target.value)} rows={3} /></label>
        <label className="casilla">
          <input
            type="checkbox"
            checked={editando.autorizaDatos}
            onChange={(e) => {
              campo('autorizaDatos', e.target.checked)
              campo('fechaAutorizacion', e.target.checked ? editando.fechaAutorizacion ?? hoy() : null)
            }}
          />
          La persona firmó la autorización de tratamiento de datos (Ley 1581 de 2012)
        </label>
        {error && <p className="error">{error}</p>}
        <div className="fila">
          <button type="submit">Guardar</button>
          <button type="button" className="secundario" onClick={() => setEditando(null)}>Cancelar</button>
        </div>
      </form>
    )
  }

  return (
    <>
      <div className="fila">
        <h1>Personas</h1>
        <span className="espacio" />
        <label className="boton secundario">
          Importar CSV
          <input type="file" accept=".csv,text/csv" hidden onChange={(e) => void elegirArchivo(e.target.files?.[0])} />
        </label>
        <button onClick={() => setEditando({ ...VACIA })}>Nueva persona</button>
      </div>
      <input className="buscador" placeholder="Buscar por nombre, celular o correo" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
      <p className="nota">{filtradas.length} de {personas.length} personas</p>
      <table className="tabla">
        <thead><tr><th>Nombre</th><th>Celular</th><th>Estado</th><th>Cargo</th><th>Familia</th></tr></thead>
        <tbody>
          {filtradas.map((p: Persona) => (
            <tr key={p.id} onClick={() => setEditando({ ...p })}>
              <td>{p.nombres} {p.apellidos}</td>
              <td>{p.celular}</td>
              <td>{p.estado}</td>
              <td>{p.cargo ?? ''}</td>
              <td>{nombreFamilia(p.familiaId)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}
