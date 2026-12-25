import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { armarBosquejo, armarCarta, armarHoja, FORMATO_BOSQUEJO, FORMATO_CARTA, TITULOS_CARTA, type DatosCarta, type DatosHoja } from '../lib/plantillasImpresas'
import '../plantillas.css'

type Pestana = 'carta' | 'hoja' | 'bosquejo'

const CARTA_INICIAL: DatosCarta = {
  titulo: 'CARTA DE ORACIÓN',
  color: 'azul',
  subtitulo: '',
  texto: `Apreciados hermanos:

Los saludo en el nombre de nuestro Señor Jesucristo, esperando que se encuentren muy bien.

Escriba aquí las noticias de la iglesia, un párrafo por bloque, con una línea en blanco entre párrafos.

Les pedimos que oren por:

- Primera petición.
- Segunda petición.

Firmes y adelante,

**Pr. Nombre del pastor**`
}

const BOSQUEJO_INICIAL = `Serie: Nombre de la serie · Domingo 1
# Título del sermón
Texto clave: Juan 3:16 | una frase corta
Idea central: una o dos líneas con la idea del sermón.

## Introducción
Párrafo de la introducción.
> Romanos 5:8

## I. Primer punto
Explicación del primer punto.
- Una viñeta
- Otra viñeta

## Llamado
Párrafo del llamado.`

function leer<T>(clave: string, inicial: T): T {
  try {
    const v = localStorage.getItem(clave)
    return v ? (JSON.parse(v) as T) : inicial
  } catch {
    return inicial
  }
}

/** Cartas y bosquejos con el formato de la página "Plantillas PIBB". Lo escrito se guarda en este equipo. */
export default function Plantillas() {
  const [pestana, setPestana] = useState<Pestana>(() => leer('pibb-plantilla-pestana', 'carta' as Pestana))
  const [carta, setCarta] = useState<DatosCarta>(() => leer('pibb-plantilla-carta', CARTA_INICIAL))
  const [bosquejo, setBosquejo] = useState<string>(() => leer('pibb-plantilla-bosquejo', BOSQUEJO_INICIAL))
  const [hoja, setHoja] = useState<DatosHoja>(() => leer('pibb-plantilla-hoja', { color: 'azul', texto: '' } as DatosHoja))
  const [avisos, setAvisos] = useState<string[]>([])
  const [paginas, setPaginas] = useState(0)
  const [escala, setEscala] = useState(1)
  const [letras, setLetras] = useState(0)
  const hojas = useRef<HTMLDivElement>(null)
  const marco = useRef<HTMLDivElement>(null)

  useEffect(() => { localStorage.setItem('pibb-plantilla-pestana', JSON.stringify(pestana)) }, [pestana])
  useEffect(() => { localStorage.setItem('pibb-plantilla-carta', JSON.stringify(carta)) }, [carta])
  useEffect(() => { localStorage.setItem('pibb-plantilla-bosquejo', JSON.stringify(bosquejo)) }, [bosquejo])
  useEffect(() => { localStorage.setItem('pibb-plantilla-hoja', JSON.stringify(hoja)) }, [hoja])
  // Las hojas se arman midiendo el texto, así que se vuelven a armar cuando terminan de cargar las letras.
  useEffect(() => { void document.fonts.ready.then(() => setLetras((n) => n + 1)) }, [])

  useLayoutEffect(() => {
    const destino = hojas.current
    if (!destino) return
    setAvisos(pestana === 'carta' ? armarCarta(destino, carta) : pestana === 'hoja' ? armarHoja(destino, hoja) : armarBosquejo(destino, bosquejo))
    setPaginas(destino.querySelectorAll('.pagina').length)
  }, [pestana, carta, hoja, bosquejo, letras])

  useLayoutEffect(() => {
    const ajustar = () => { if (marco.current) setEscala(Math.min(1, marco.current.clientWidth / 816)) }
    ajustar()
    addEventListener('resize', ajustar)
    return () => removeEventListener('resize', ajustar)
  }, [])

  const cambiarTitulo = (titulo: string) =>
    setCarta({ ...carta, titulo, color: /GRATITUD|THANKS/.test(titulo) ? 'vino' : carta.color })

  return (
    <div className="plantillas">
      <div className="fila no-imprimir">
        <h1>Cartas y plantillas</h1>
        <span className="espacio" />
        <button className={pestana === 'carta' ? '' : 'secundario'} onClick={() => setPestana('carta')}>Carta</button>
        <button className={pestana === 'hoja' ? '' : 'secundario'} onClick={() => setPestana('hoja')}>Hoja con membrete</button>
        <button className={pestana === 'bosquejo' ? '' : 'secundario'} onClick={() => setPestana('bosquejo')}>Bosquejo del sermón</button>
      </div>
      <p className="nota no-imprimir">
        Con el formato de la iglesia. El orden del culto se imprime desde cada culto, en <Link to="/cultos">Cultos</Link>.
        Lo que escriba aquí se guarda en este computador.
      </p>

      <div className="plantillas-mesa">
        <section className="tarjeta formulario no-imprimir">
          {pestana === 'carta' ? (
            <>
              <div className="fila">
                <label>Título
                  <select value={carta.titulo} onChange={(e) => cambiarTitulo(e.target.value)}>
                    {TITULOS_CARTA.map((t) => <option key={t.valor} value={t.valor}>{t.nombre}</option>)}
                  </select>
                </label>
                <label>Color
                  <select value={carta.color} onChange={(e) => setCarta({ ...carta, color: e.target.value as DatosCarta['color'] })}>
                    <option value="azul">Azul profundo</option>
                    <option value="vino">Vino</option>
                  </select>
                </label>
              </div>
              <label>Subtítulo (periodo)<input value={carta.subtitulo} placeholder="Diciembre 2026 – Enero 2027" onChange={(e) => setCarta({ ...carta, subtitulo: e.target.value })} /></label>
              <label>Texto de la carta<textarea rows={16} value={carta.texto} onChange={(e) => setCarta({ ...carta, texto: e.target.value })} /></label>
              <details><summary>Formato del texto</summary><pre className="formato">{FORMATO_CARTA}</pre></details>
            </>
          ) : pestana === 'hoja' ? (
            <>
              <label>Color
                <select value={hoja.color} onChange={(e) => setHoja({ ...hoja, color: e.target.value as DatosHoja['color'] })}>
                  <option value="azul">Azul profundo</option>
                  <option value="vino">Vino</option>
                </select>
              </label>
              <label>Texto (opcional)
                <textarea rows={16} value={hoja.texto} placeholder="Déjelo vacío para imprimir la hoja en blanco y escribir a mano." onChange={(e) => setHoja({ ...hoja, texto: e.target.value })} />
              </label>
              <p className="nota">Sirve para cartas, agradecimientos, constancias o avisos. Usa el mismo formato de texto de la carta; la firma es opcional.</p>
            </>
          ) : (
            <>
              <label>Texto del bosquejo<textarea rows={22} value={bosquejo} onChange={(e) => setBosquejo(e.target.value)} /></label>
              <details><summary>Formato del texto</summary><pre className="formato">{FORMATO_BOSQUEJO}</pre></details>
            </>
          )}
          {avisos.map((a) => <p key={a} className="aviso-plantilla">{a}</p>)}
          <div className="fila">
            <button onClick={() => window.print()}>Imprimir o guardar en PDF</button>
            <span className="nota">{paginas === 1 ? '1 página' : `${paginas} páginas`}</span>
          </div>
        </section>

        <section className="plantillas-vista" ref={marco}>
          <div className="plantillas-escala" style={{ transform: `scale(${escala})`, height: `${paginas * 1074 * escala}px` }}>
            <div ref={hojas} className="plantillas-hojas" />
          </div>
        </section>
      </div>
    </div>
  )
}
