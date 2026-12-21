import { useState } from 'react'
import { actualizarDoc, enlaceWhatsApp, usePeticiones } from '../lib/datos'
import { useSesion } from '../lib/sesion'
import type { Peticion } from '../lib/tipos'

const ESTADOS: Peticion['estado'][] = ['nueva', 'orando', 'respondida', 'archivada']
const NOMBRE_ESTADO: Record<Peticion['estado'], string> = { nueva: 'Nueva', orando: 'Orando', respondida: 'Respondida', archivada: 'Archivada' }

export default function Peticiones() {
  const { usuario } = useSesion()
  const esPastor = usuario?.roles.includes('pastor') ?? false
  const peticiones = usePeticiones(esPastor)
  const [filtro, setFiltro] = useState<'activas' | 'respondida' | 'archivada'>('activas')

  const lista = peticiones
    .filter((p) => (filtro === 'activas' ? p.estado === 'nueva' || p.estado === 'orando' : p.estado === filtro))
    .sort((a, b) => (b.creadoEn?.toMillis() ?? 0) - (a.creadoEn?.toMillis() ?? 0))

  return (
    <>
      <h1>Peticiones de oración</h1>
      <p className="nota">
        {esPastor ? 'Usted ve todas. Las marcadas como privadas solo las ve el pastor.' : 'Aquí están las peticiones que la persona aceptó compartir con el equipo de oración.'}
      </p>
      <div className="fila pestanas">
        {(['activas', 'respondida', 'archivada'] as const).map((f) => (
          <button key={f} className={filtro === f ? '' : 'secundario'} onClick={() => setFiltro(f)}>
            {f === 'activas' ? 'Activas' : NOMBRE_ESTADO[f]}
          </button>
        ))}
      </div>
      {lista.length === 0 && <p className="nota">No hay peticiones aquí.</p>}
      {lista.map((p) => {
        const wa = p.quiereLlamada ? enlaceWhatsApp(p.celular, `Hola ${p.nombre.split(' ')[0] || ''}, le escribimos de la Primera Iglesia Bíblica Bautista de Montenegro por su petición de oración.`) : null
        return (
          <div key={p.id} className="tarjeta solicitud">
            <div className="fila">
              <strong>{p.nombre || 'Anónimo'}</strong>
              {!p.compartir && <span className="etiqueta">Privada</span>}
              <span className="nota">{p.creadoEn ? new Date(p.creadoEn.toMillis()).toLocaleDateString('es-CO') : ''}</span>
              <span className="espacio" />
              <select value={p.estado} onChange={(e) => void actualizarDoc('peticiones', p.id, { estado: e.target.value })}>
                {ESTADOS.map((s) => <option key={s} value={s}>{NOMBRE_ESTADO[s]}</option>)}
              </select>
            </div>
            <p className="estrofa">{p.texto}</p>
            {p.quiereLlamada && (
              <div className="fila">
                <span className="nota">Pidió que le llamen: {p.celular}</span>
                <a className="boton secundario" href={`tel:${p.celular.replace(/\s/g, '')}`}>Llamar</a>
                {wa && <a className="boton secundario" href={wa} target="_blank" rel="noreferrer">WhatsApp</a>}
              </div>
            )}
          </div>
        )
      })}
    </>
  )
}
