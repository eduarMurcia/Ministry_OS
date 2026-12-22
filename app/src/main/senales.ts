// Señales de sonido: un servidor pequeño en la red local del templo.
// El celular de atrás abre http://IP:PUERTO/senales?t=CLAVE y manda botones;
// el PC del salón los muestra en grande y responde "Entendido".
// El mismo servidor sirve el control remoto (/control?t=CLAVE_CONTROL), con su propia clave,
// para que el QR de señales pegado atrás no sirva para mover la proyección ni las pistas.
import { createServer, type Server } from 'node:http'
import { networkInterfaces } from 'node:os'
import { WebSocketServer, WebSocket } from 'ws'

export const CANALES = ['mic1', 'mic2', 'pistas'] as const
export type Canal = (typeof CANALES)[number]
export type NombresCanales = Record<Canal, string>

export type Senal =
  | { id: string; tipo: 'volumen'; canal: Canal; direccion: 'subir' | 'bajar'; cantidad: 'poco' | 'mucho'; en: number }
  | { id: string; tipo: 'acople'; en: number }
  | { id: string; tipo: 'bien'; en: number }

export const ORDENES_CONTROL = [
  'siguiente', 'anterior', 'negro', 'logo', 'mostrar', 'paso-siguiente', 'paso-anterior',
  'pista-tocar', 'pista-pausa', 'pista-detener', 'pista-desvanecer', 'pista-paso'
] as const
export type OrdenControl = (typeof ORDENES_CONTROL)[number]

export interface EstadoSenales {
  activo: boolean
  direccion: string | null
  /** Dirección del control remoto (proyección y pistas). */
  control: string | null
  clientes: number
  error: string | null
}

let servidor: Server | null = null
let wss: WebSocketServer | null = null
const controles = new WeakSet<WebSocket>()
let ultimoEstadoControl = '{}' 
let estado: EstadoSenales = { activo: false, direccion: null, control: null, clientes: 0, error: null }

export function ipLocal(): string | null {
  for (const lista of Object.values(networkInterfaces())) {
    for (const i of lista ?? []) {
      if (i.family === 'IPv4' && !i.internal) return i.address
    }
  }
  return null
}

/** Valida lo que llega del celular: solo se aceptan los botones conocidos. */
function leerSenal(texto: string): Senal | null {
  let d: Record<string, unknown>
  try {
    d = JSON.parse(texto)
  } catch {
    return null
  }
  const id = Math.random().toString(36).slice(2, 10)
  const en = Date.now()
  if (d.tipo === 'acople') return { id, tipo: 'acople', en }
  if (d.tipo === 'bien') return { id, tipo: 'bien', en }
  if (
    d.tipo === 'volumen' &&
    CANALES.includes(d.canal as Canal) &&
    (d.direccion === 'subir' || d.direccion === 'bajar') &&
    (d.cantidad === 'poco' || d.cantidad === 'mucho')
  ) {
    return { id, tipo: 'volumen', canal: d.canal as Canal, direccion: d.direccion, cantidad: d.cantidad, en }
  }
  return null
}

function leerConfirmacion(texto: string): string | null {
  try {
    const d = JSON.parse(texto)
    return d.tipo === 'entendido' && typeof d.id === 'string' && /^[a-z0-9]{1,12}$/.test(d.id) ? d.id : null
  } catch {
    return null
  }
}

function difundir(mensaje: object): void {
  const texto = JSON.stringify(mensaje)
  for (const c of wss?.clients ?? []) if (c.readyState === WebSocket.OPEN && !controles.has(c)) c.send(texto)
}

/** Lo que muestran los celulares de control: qué se proyecta y qué pista suena. */
export function difundirEstadoControl(estado: object): void {
  ultimoEstadoControl = JSON.stringify({ tipo: 'estado', ...estado })
  for (const c of wss?.clients ?? []) if (c.readyState === WebSocket.OPEN && controles.has(c)) c.send(ultimoEstadoControl)
}

function leerOrden(texto: string): OrdenControl | null {
  try {
    const d = JSON.parse(texto)
    return d.tipo === 'control' && ORDENES_CONTROL.includes(d.orden) ? d.orden : null
  } catch {
    return null
  }
}

export function iniciarSenales(opciones: {
  puerto: number
  clave: string
  /** Clave del control remoto; distinta de la de señales. */
  claveControl: string
  canales: NombresCanales
  alRecibir: (s: Senal) => void
  alControl: (orden: OrdenControl) => void
  /** El celular del frente tocó Entendido. */
  alConfirmar: (id: string) => void
  alCambiarEstado: (e: EstadoSenales) => void
}): void {
  detenerSenales()
  const { puerto, clave, claveControl, canales, alRecibir, alControl, alConfirmar, alCambiarEstado } = opciones
  const avisar = (cambios: Partial<EstadoSenales>) => {
    estado = { ...estado, ...cambios }
    alCambiarEstado(estado)
  }

  servidor = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://local')
    if (url.pathname === '/senales' && url.searchParams.get('t') === clave) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
      res.end(paginaCelular(canales))
      return
    }
    if (url.pathname === '/frente' && url.searchParams.get('t') === clave) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
      res.end(paginaFrente(canales))
      return
    }
    if (url.pathname === '/control' && claveControl && url.searchParams.get('t') === claveControl) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
      res.end(paginaControl())
      return
    }
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end('No encontrado')
  })

  wss = new WebSocketServer({ noServer: true, maxPayload: 1024 })
  servidor.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url ?? '/', 'http://local')
    const t = url.searchParams.get('t')
    const esControl = !!claveControl && t === claveControl
    if (url.pathname !== '/ws' || (t !== clave && !esControl)) {
      socket.destroy()
      return
    }
    wss!.handleUpgrade(req, socket, head, (ws) => {
      if (esControl) controles.add(ws)
      wss!.emit('connection', ws)
    })
  })

  wss.on('connection', (ws) => {
    avisar({ clientes: wss!.clients.size })
    if (controles.has(ws)) {
      ws.send(ultimoEstadoControl)
      ws.on('message', (datos) => {
        const orden = leerOrden(datos.toString())
        if (orden) alControl(orden)
      })
      ws.on('close', () => avisar({ clientes: wss?.clients.size ?? 0 }))
      return
    }
    ws.on('message', (datos) => {
      const texto = datos.toString()
      const confirmacion = leerConfirmacion(texto)
      if (confirmacion) {
        alConfirmar(confirmacion)
        difundir({ tipo: 'entendido', id: confirmacion })
        return
      }
      const senal = leerSenal(texto)
      if (!senal) return
      alRecibir(senal)
      ws.send(JSON.stringify({ tipo: 'enviado', id: senal.id }))
      // El celular del frente, si está abierto, también recibe la señal y vibra.
      difundir({ tipo: 'senal', senal })
    })
    ws.on('close', () => avisar({ clientes: wss?.clients.size ?? 0 }))
  })

  servidor.on('error', (e) => avisar({ activo: false, error: e.message }))
  servidor.listen(puerto, '0.0.0.0', () => {
    const ip = ipLocal()
    avisar({
      activo: true, error: null,
      direccion: ip ? `http://${ip}:${puerto}/senales?t=${clave}` : null,
      control: ip && claveControl ? `http://${ip}:${puerto}/control?t=${claveControl}` : null
    })
  })
}

/** El frente confirmó: se avisa a los celulares conectados. */
export function confirmarSenal(id: string): void {
  difundir({ tipo: 'entendido', id })
}

export function detenerSenales(): void {
  for (const c of wss?.clients ?? []) c.terminate()
  wss?.close()
  servidor?.close()
  wss = null
  servidor = null
  estado = { activo: false, direccion: null, control: null, clientes: 0, error: null }
}

export const estadoSenales = (): EstadoSenales => estado

const esc = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

/** Página que abre el celular de atrás. HTML simple, sin dependencias. */
function paginaCelular(canales: NombresCanales): string {
  const fila = (canal: Canal) => `
    <section>
      <h2>${esc(canales[canal])}</h2>
      <div class="g">
        <button class="sube" data-c="${canal}" data-d="subir" data-n="poco">▲ Un poco</button>
        <button class="sube" data-c="${canal}" data-d="subir" data-n="mucho">▲▲ Mucho</button>
        <button class="baja" data-c="${canal}" data-d="bajar" data-n="poco">▼ Un poco</button>
        <button class="baja" data-c="${canal}" data-d="bajar" data-n="mucho">▼▼ Mucho</button>
      </div>
    </section>`
  return `<!doctype html><html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no">
<title>Señales de sonido</title>
<style>
body{font-family:system-ui,sans-serif;margin:0;padding:12px;background:#111;color:#eee}
h1{font-size:18px;margin:4px 0 8px}h2{font-size:15px;margin:14px 0 6px;color:#bbb}
.g{display:grid;grid-template-columns:1fr 1fr;gap:8px}
button{font-size:18px;padding:18px 8px;border:0;border-radius:12px;color:#fff;width:100%}
.sube{background:#1f7a3d}.baja{background:#b85c00}.acople{background:#b3261e;margin-top:14px}
.bien{background:#2f5fa8;margin-top:8px}
#estado{margin-top:12px;padding:10px;border-radius:10px;background:#222;text-align:center;font-size:15px}
#estado.ok{background:#1f7a3d}#estado.mal{background:#7a1f1f}
</style></head><body>
<h1>Señales de sonido</h1>
${CANALES.map(fila).join('')}
<button class="acople" data-t="acople">Acople (pitido)</button>
<button class="bien" data-t="bien">Se escucha bien</button>
<div id="estado">Conectando…</div>
<script>
const clave=new URLSearchParams(location.search).get('t');let ws;const est=document.getElementById('estado');
function ver(t,c){est.textContent=t;est.className=c||''}
function conectar(){ws=new WebSocket('ws://'+location.host+'/ws?t='+encodeURIComponent(clave));
ws.onopen=()=>ver('Conectado. Toque un botón.');
ws.onclose=()=>{ver('Sin conexión. Reintentando…','mal');setTimeout(conectar,2000)};
ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.tipo==='enviado')ver('Enviado. Esperando que el frente lo vea…');if(m.tipo==='entendido')ver('El frente lo recibió ✓','ok')}}
document.querySelectorAll('button').forEach(b=>b.onclick=()=>{if(!ws||ws.readyState!==1){ver('Sin conexión','mal');return}
const m=b.dataset.t?{tipo:b.dataset.t}:{tipo:'volumen',canal:b.dataset.c,direccion:b.dataset.d,cantidad:b.dataset.n};
ws.send(JSON.stringify(m));if(navigator.vibrate)navigator.vibrate(40)});
conectar();
</script></body></html>`
}

/** Página opcional para el celular de quien maneja el sonido al frente: muestra y vibra. */
function paginaFrente(canales: NombresCanales): string {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Señales: frente</title>
<style>body{font-family:system-ui,sans-serif;margin:0;padding:16px;background:#111;color:#eee;text-align:center}
#s{font-size:34px;font-weight:700;margin:30vh 0 16px}#s.sube{color:#4cd07a}#s.baja{color:#ffa24d}#s.acople{color:#ff5a4f}#s.bien{color:#7fb0ff}
button{font-size:20px;padding:16px 28px;border:0;border-radius:12px;background:#2f5fa8;color:#fff}</style></head><body>
<div id="s">Esperando señales…</div><button id="ok" hidden>Entendido</button>
<script>
const nombres=${JSON.stringify(canales)};const clave=new URLSearchParams(location.search).get('t');
const s=document.getElementById('s'),ok=document.getElementById('ok');let ws,ultima=null;
function texto(x){if(x.tipo==='acople')return['ACOPLE: bajar el micrófono que pita','acople'];if(x.tipo==='bien')return['Se escucha bien','bien'];
const f=x.direccion==='subir'?(x.cantidad==='mucho'?'▲▲ ':'▲ '):(x.cantidad==='mucho'?'▼▼ ':'▼ ');return[f+(x.direccion==='subir'?'Subir ':'Bajar ')+nombres[x.canal],x.direccion==='subir'?'sube':'baja']}
function conectar(){ws=new WebSocket('ws://'+location.host+'/ws?t='+encodeURIComponent(clave));ws.onclose=()=>setTimeout(conectar,2000);
ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.tipo==='senal'){ultima=m.senal;const[t,c]=texto(m.senal);s.textContent=t;s.className=c;ok.hidden=m.senal.tipo==='bien';if(navigator.vibrate)navigator.vibrate([200,100,200])}
if(m.tipo==='entendido'&&ultima&&m.id===ultima.id){s.textContent='Entendido ✓';s.className='';ok.hidden=true}}}
ok.onclick=()=>{if(ultima&&ws.readyState===1)ws.send(JSON.stringify({tipo:'entendido',id:ultima.id}))};conectar();
</script></body></html>`
}

/** Control remoto para el celular de quien maneja proyección y pistas. */
function paginaControl(): string {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no">
<title>Control remoto</title>
<style>
body{font-family:system-ui,sans-serif;margin:0;padding:12px;background:#16161A;color:#F1E9D8}
h2{font-size:14px;color:#b9b0a1;margin:16px 0 6px;text-transform:uppercase;letter-spacing:.05em}
.g{display:grid;grid-template-columns:1fr 1fr;gap:8px}.g3{grid-template-columns:1fr 1fr 1fr}
button{font-size:18px;font-weight:600;padding:18px 8px;border:0;border-radius:14px;color:#fff;background:#7A2232;width:100%;
box-shadow:4px 4px 10px rgba(0,0,0,.5),-3px -3px 8px rgba(255,255,255,.05);transition:transform .08s,box-shadow .08s,filter .08s}
button:active{transform:scale(.97);filter:brightness(.8);box-shadow:inset 3px 3px 8px rgba(0,0,0,.6)}
button.gris{background:#2A2A31;color:#F1E9D8}button.rojo{background:#8f1d1d}button.verde{background:#1f7a3d}
.grande{font-size:24px;padding:28px 8px}
#ahora{background:#22222A;border-radius:12px;padding:12px;min-height:70px;white-space:pre-line;font-size:16px}
#ahora small{color:#9aa4ae;display:block;margin-bottom:4px}
#pista{background:#22222A;border-radius:12px;padding:10px;font-size:15px}
#estado{margin-top:12px;text-align:center;font-size:13px;color:#9aa4ae}
</style></head><body>
<h2>Proyección</h2>
<div id="ahora"><small>Conectando…</small></div>
<div class="g" style="margin-top:8px">
<button class="gris grande" data-o="anterior">◀ Anterior</button><button class="grande" data-o="siguiente">Siguiente ▶</button>
</div>
<div class="g g3" style="margin-top:8px">
<button class="gris" data-o="negro">Negro</button><button class="gris" data-o="logo">Logo</button><button class="gris" data-o="mostrar">Mostrar</button>
</div>
<h2>Orden del culto</h2>
<div class="g"><button class="gris" data-o="paso-anterior">◀ Paso</button><button class="gris" data-o="paso-siguiente">Paso ▶</button></div>
<h2>Pista</h2>
<div id="pista">Sin pista</div>
<div class="g" style="margin-top:8px">
<button class="verde" data-o="pista-paso">Pista del paso</button><button class="verde" data-o="pista-tocar">▶ Tocar</button>
<button class="gris" data-o="pista-pausa">❚❚ Pausa</button><button class="gris" data-o="pista-desvanecer">Bajar despacio</button>
<button class="rojo" data-o="pista-detener" style="grid-column:span 2">■ Detener</button>
</div>
<div id="estado"></div>
<script>
const clave=new URLSearchParams(location.search).get('t');let ws;
const ahora=document.getElementById('ahora'),pista=document.getElementById('pista'),est=document.getElementById('estado');
const t=(s)=>String(s??'').replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
const mmss=(s)=>{s=Math.max(0,Math.floor(s||0));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
function pintar(m){const p=m.proyeccion;if(p){const d=p.diapositivas&&p.diapositivas[p.indice];
const modo=p.modo==='negro'?'PANTALLA EN NEGRO':p.modo==='logo'?'MOSTRANDO EL LOGO':'';
ahora.innerHTML='<small>'+t(p.titulo||'Nada cargado')+(p.diapositivas&&p.diapositivas.length?' · '+(p.indice+1)+' de '+p.diapositivas.length:'')+(d&&d.etiqueta?' · '+t(d.etiqueta):'')+'</small>'+(modo?'<b>'+modo+'</b>\n':'')+t(d?d.texto:'')}
const q=m.pistas;if(q){pista.textContent=q.nombre?((q.sonando?'▶ ':'❚❚ ')+q.nombre+'  '+mmss(q.posicion)+' / '+mmss(q.duracion)):'Sin pista'}
if(m.paso)est.textContent='Paso del culto: '+m.paso}
function conectar(){ws=new WebSocket('ws://'+location.host+'/ws?t='+encodeURIComponent(clave));
ws.onopen=()=>{est.textContent='Conectado'};ws.onclose=()=>{est.textContent='Sin conexión. Reintentando…';setTimeout(conectar,2000)};
ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.tipo==='estado')pintar(m)}}
document.querySelectorAll('button').forEach(b=>b.onclick=()=>{if(ws&&ws.readyState===1){ws.send(JSON.stringify({tipo:'control',orden:b.dataset.o}));if(navigator.vibrate)navigator.vibrate(30)}});
conectar();
</script></body></html>`
}
