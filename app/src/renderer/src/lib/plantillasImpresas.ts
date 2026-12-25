// Cartas y bosquejos con el formato de la página "Plantillas PIBB" de la iglesia.
// Arma las hojas tamaño carta (816 × 1056 px, a 96 ppp) dentro de un contenedor y pasa a otra hoja
// lo que no cabe. Es la misma lógica de la página de plantillas, adaptada a la app.
import logoAzul from '../assets/marca/logo-azul.png'
import logoVino from '../assets/marca/logo-vino.png'
import logoClaro from '../assets/marca/logo-claro.png'
import qrContacto from '../assets/marca/qr-contacto.png'

const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
const enLinea = (t: string): string => esc(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>')

export const TITULOS_CARTA = [
  { valor: 'CARTA DE ORACIÓN', nombre: 'Carta de oración' },
  { valor: 'CARTA DE GRATITUD', nombre: 'Carta de gratitud' },
  { valor: 'NUESTRA IGLESIA', nombre: 'Carta de presentación' },
  { valor: 'PRAYER LETTER', nombre: 'Prayer letter (inglés)' },
  { valor: 'LETTER OF THANKS', nombre: 'Letter of thanks (inglés)' }
] as const

export interface DatosCarta {
  titulo: string
  color: 'azul' | 'vino'
  subtitulo: string
  texto: string
}

/** Hoja con membrete: el nombre de la iglesia arriba y el pie abajo; el texto es opcional (vacía se llena a mano). */
export interface DatosHoja {
  color: 'azul' | 'vino'
  texto: string
}

export const FORMATO_CARTA = `Apreciados hermanos:        ← saludo (línea que termina en ":")
Párrafos separados por una línea en blanco.
**negrita**   *cursiva*
- Petición de oración        ← lista
[ QR ]                       ← pone el código QR abajo a la derecha
Firmes y adelante,
**Pr. Nombre del pastor**    ← firma (todo lo que sigue)`

export const FORMATO_BOSQUEJO = `Serie: Nombre de la serie · Domingo 1
# Título del sermón
Texto clave: Juan 3:16 | frase corta
Idea central: una o dos líneas
## Introducción
Párrafo…
> Romanos 5:8                ← cita (solo la referencia)
## I. Primer punto
Párrafo…
- viñeta
## Llamado`

function leerCarta(texto: string) {
  const lineas = texto.replace(/\r/g, '').split('\n')
  const bloques: ['p' | 'ul', string][] = []
  let saludo: string | null = null
  const firma: string[] = []
  let parrafo: string[] = [], lista: string[] = [], despedida: string | null = null, qr = false
  const vaciar = () => {
    if (parrafo.length) { bloques.push(['p', enLinea(parrafo.join(' '))]); parrafo = [] }
    if (lista.length) { bloques.push(['ul', lista.map((x) => `<li>${enLinea(x)}</li>`).join('')]); lista = [] }
  }
  for (const l of lineas) {
    const s = l.trim()
    if (/^(\*\*)?(Fecha|Date|Para:|Dirección)/.test(s) || s.startsWith('#') || s === '---') continue
    if (/^\[\s*QR/i.test(s)) { vaciar(); qr = true; continue }
    if (saludo === null && /^(Apreciad|Dear|Querid|Amad|Estimad)/.test(s) && /[:,]$/.test(s)) { saludo = s; continue }
    if (/^(Firmes y adelante|Steadfast and forward)/i.test(s)) { vaciar(); despedida = s.replace(/[,.]$/, ''); continue }
    if (despedida) { if (s) firma.push(s.replace(/\*\*/g, '')); continue }
    if (!s) { vaciar(); continue }
    if (s.startsWith('- ')) { if (parrafo.length) vaciar(); lista.push(s.slice(2)); continue }
    if (lista.length) vaciar()
    parrafo.push(s)
  }
  vaciar()
  return { saludo: saludo ?? '', bloques, firma, despedida: despedida ?? 'Firmes y adelante', qr }
}

/** Arma la carta en `destino` y devuelve los avisos (lo que falta en el texto). */
export function armarCarta(destino: HTMLElement, c: DatosCarta, membrete = false): string[] {
  destino.textContent = ''
  destino.style.removeProperty('--fs')
  const oscuro = c.color === 'azul' ? '#172B48' : '#481222'
  const acento = c.color === 'azul' ? '#172B48' : '#6B1E2E'
  const ingles = /PRAYER|THANKS/.test(c.titulo)
  const d = leerCarta(c.texto)
  const fuente = document.createElement('div')
  fuente.innerHTML =
    (d.saludo ? `<h2 class="saludo" style="color:${acento}">${esc(d.saludo)}</h2>` : '') +
    d.bloques.map(([k, h]) => (k === 'p' ? `<p class="blk">${h}</p>` : `<ul class="blk">${h}</ul>`)).join('') +
    (membrete && !d.firma.length ? '' : `<div class="blk firma"><div class="fy" style="color:${acento}">${esc(d.despedida)}</div><div class="nm">${d.firma.map(esc).join('<br>')}</div></div>`)
  fuente.querySelectorAll('strong,em').forEach((e) => ((e as HTMLElement).style.color = acento))

  const nuevaHoja = (): HTMLElement => {
    const hoja = document.createElement('section')
    hoja.className = `pagina carta${membrete ? ' membrete' : ''}`
    hoja.innerHTML =
      `<header class="banda" style="background:${oscuro}"><img src="${logoClaro}" alt=""><div class="tt"><h1>${esc(c.titulo)}</h1>${c.subtitulo.trim() ? `<div class="sub">${esc(c.subtitulo)}</div>` : ''}</div></header>` +
      `<img class="wm" src="${c.color === 'azul' ? logoAzul : logoVino}" alt=""><main class="cuerpo"${d.qr ? ' style="height:790px"' : ''}></main>` +
      `<footer class="pie"><svg class="forma" viewBox="0 0 445 96" preserveAspectRatio="none"><polygon points="0,0 323,0 445,96 0,96" fill="${oscuro}"/></svg>` +
      `<div class="in"><svg viewBox="0 0 24 34" width="24"><path fill="#F6EBD5" d="M12 0C5.4 0 0 5.4 0 12c0 9 12 22 12 22s12-13 12-22C24 5.4 18.6 0 12 0z"/><circle cx="12" cy="12" r="4.6" fill="${oscuro}"/></svg>` +
      `<div class="dir">Carrera 8 # 22-55<br>Montenegro · Quindío</div></div></footer>`
    destino.appendChild(hoja)
    return hoja.querySelector('.cuerpo') as HTMLElement
  }

  const hijos = [...fuente.children] as HTMLElement[]
  let cuerpo = nuevaHoja()
  hijos.forEach((h) => cuerpo.appendChild(h))
  // Primero se intenta que quepa en una hoja achicando un poco la letra; si no, se reparte en varias.
  let cabe = false
  for (let fs = 16.4; fs >= 13.4; fs -= 0.2) {
    destino.style.setProperty('--fs', `${fs.toFixed(1)}px`)
    if (cuerpo.scrollHeight <= cuerpo.clientHeight + 1) { cabe = true; break }
  }
  if (!cabe) {
    destino.style.setProperty('--fs', '15.2px')
    destino.textContent = ''
    cuerpo = nuevaHoja()
    for (const el of hijos) {
      cuerpo.appendChild(el)
      if (cuerpo.scrollHeight > cuerpo.clientHeight + 1) {
        cuerpo.removeChild(el)
        const sigue = document.createElement('div')
        sigue.className = 'cont'
        sigue.style.color = acento
        sigue.textContent = ingles ? 'continued…' : 'continúa…'
        cuerpo.parentElement!.appendChild(sigue)
        cuerpo = nuevaHoja()
        cuerpo.appendChild(el)
      }
    }
  }
  if (d.qr) {
    const hojas = destino.querySelectorAll('.pagina')
    const q = document.createElement('div')
    q.className = 'qrabs'
    q.innerHTML = `<span style="color:${acento}">${ingles ? 'Scan the code to get to know us' : 'Escanea el código para conocernos y contactarnos'}</span><img src="${qrContacto}" alt="" style="border:1px solid ${acento}40">`
    hojas[hojas.length - 1].appendChild(q)
  }
  if (membrete) return []
  const avisos: string[] = []
  if (!d.saludo) avisos.push('No encontré el saludo: la primera línea debe terminar en ":" (por ejemplo "Apreciados hermanos:").')
  if (!d.firma.length) avisos.push('Falta la firma después de "Firmes y adelante".')
  return avisos
}

function leerBosquejo(texto: string) {
  const d = { serie: '', titulo: '', clave: '', fraseClave: '', idea: '', bloques: [] as [string, string][] }
  let parrafo: string[] = [], lista: string[] = []
  const vaciar = () => {
    if (parrafo.length) { d.bloques.push(['p', enLinea(parrafo.join(' '))]); parrafo = [] }
    if (lista.length) { d.bloques.push(['ul', lista.map((x) => `<li>${enLinea(x)}</li>`).join('')]); lista = [] }
  }
  for (const l of texto.replace(/\r/g, '').split('\n')) {
    const s = l.trim()
    let m: RegExpMatchArray | null
    if (!s) { vaciar(); continue }
    if ((m = s.match(/^Serie:\s*(.*)$/i))) { d.serie = m[1]; continue }
    if ((m = s.match(/^#\s+(.*)$/))) { d.titulo = m[1]; continue }
    if ((m = s.match(/^Texto clave:\s*(.*)$/i))) { const [a, b] = m[1].split('|'); d.clave = (a || '').trim(); d.fraseClave = (b || '').trim(); continue }
    if ((m = s.match(/^Idea central:\s*(.*)$/i))) { d.idea = m[1]; continue }
    if ((m = s.match(/^##\s+(.*)$/))) { vaciar(); d.bloques.push(['h2', enLinea(m[1])]); continue }
    if ((m = s.match(/^>\s*(.*)$/))) { vaciar(); d.bloques.push(['cita', esc(m[1])]); continue }
    if ((m = s.match(/^[-•]\s+(.*)$/))) { if (parrafo.length) { d.bloques.push(['p', enLinea(parrafo.join(' '))]); parrafo = [] } lista.push(m[1]); continue }
    if (lista.length) vaciar()
    parrafo.push(s)
  }
  vaciar()
  return d
}

/** Arma el bosquejo del sermón en `destino` y devuelve los avisos. */
export function armarBosquejo(destino: HTMLElement, texto: string): string[] {
  destino.textContent = ''
  const d = leerBosquejo(texto)
  const titulo = d.titulo || 'Título del sermón'
  let n = 0
  const nuevaHoja = (): HTMLElement => {
    n++
    const hoja = document.createElement('section')
    hoja.className = 'pagina bosq'
    const banda = n === 1
      ? `<header class="banda"><img src="${logoClaro}" alt=""><div class="tt">${d.serie ? `<p class="bs">${esc(d.serie)}</p>` : ''}<h1 class="bt">${esc(titulo)}</h1></div></header>`
      : `<header class="banda mini"><img src="${logoClaro}" alt=""><div class="tt"><h1 class="bt">${esc(titulo)}</h1></div></header>`
    hoja.innerHTML = `${banda}<main class="cuerpo"></main><div class="pie"><span>Predicar la gracia de Dios · Servir con amor · Buscar la edificación · Guiados por la Biblia</span><span class="n">${n}</span></div>`
    destino.appendChild(hoja)
    if (n === 1) {
      const b = hoja.querySelector('.banda') as HTMLElement, tt = b.querySelector('.tt') as HTMLElement, h = b.querySelector('.bt') as HTMLElement
      for (let fs = 30; fs >= 18; fs--) { h.style.fontSize = `${fs}px`; if (tt.scrollHeight <= b.clientHeight - 16) break }
    }
    return hoja.querySelector('.cuerpo') as HTMLElement
  }
  let cuerpo = nuevaHoja()
  if (d.clave || d.idea) {
    const dl = document.createElement('dl')
    dl.className = 'clave'
    dl.innerHTML =
      (d.clave ? `<dt>Texto clave</dt><dd><span class="ref">${esc(d.clave)}</span>${d.fraseClave ? ` · ${esc(d.fraseClave)}` : ''}</dd>` : '') +
      (d.idea ? `<dt>Idea central</dt><dd>${enLinea(d.idea)}</dd>` : '')
    cuerpo.appendChild(dl)
  }
  destino.style.setProperty('--fs', '15px')
  const els = d.bloques.map(([k, h]) => {
    const e = document.createElement(k === 'h2' ? 'h2' : k === 'ul' ? 'ul' : 'p')
    if (k === 'cita') e.className = 'cita'
    e.innerHTML = h
    return e
  })
  for (let i = 0; i < els.length; i++) {
    const el = els[i]
    cuerpo.appendChild(el)
    if (cuerpo.scrollHeight > cuerpo.clientHeight + 1) {
      cuerpo.removeChild(el); cuerpo = nuevaHoja(); cuerpo.appendChild(el)
    } else if ((el.tagName === 'H2' || el.classList.contains('cita')) && els[i + 1]) {
      // Un título o una cita no se quedan solos al final de la hoja.
      cuerpo.appendChild(els[i + 1])
      const pasa = cuerpo.scrollHeight > cuerpo.clientHeight + 1
      cuerpo.removeChild(els[i + 1])
      if (pasa) { cuerpo.removeChild(el); cuerpo = nuevaHoja(); cuerpo.appendChild(el) }
    }
  }
  const avisos: string[] = []
  if (/\bApocalipsis\b/i.test(texto)) avisos.push('Dice "Apocalipsis": la norma de la iglesia es escribir "Revelación".')
  if (/\bHechos\s+\d/.test(texto)) avisos.push('Dice "Hechos": la norma de la iglesia es escribir "Actos".')
  if (!d.titulo) avisos.push('Falta el título: una línea que empiece con "# ".')
  return avisos
}

/** Arma la hoja con membrete (multiuso). */
export function armarHoja(destino: HTMLElement, h: DatosHoja): string[] {
  return armarCarta(destino, { titulo: 'PRIMERA IGLESIA BÍBLICA BAUTISTA', subtitulo: 'de Montenegro · Valera 1865', color: h.color, texto: h.texto }, true)
}
