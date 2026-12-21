// Lector de CSV sencillo: comillas, saltos de línea dentro de comillas y separador , o ;.

export function leerCSV(texto: string): string[][] {
  const limpio = texto.replace(/^\uFEFF/, '')
  const primera = limpio.split(/\r?\n/, 1)[0] ?? ''
  const sep = (primera.match(/;/g)?.length ?? 0) > (primera.match(/,/g)?.length ?? 0) ? ';' : ','
  const filas: string[][] = []
  let fila: string[] = []
  let campo = ''
  let comillas = false
  for (let i = 0; i < limpio.length; i++) {
    const c = limpio[i]
    if (comillas) {
      if (c === '"' && limpio[i + 1] === '"') { campo += '"'; i++ }
      else if (c === '"') comillas = false
      else campo += c
    } else if (c === '"') comillas = true
    else if (c === sep) { fila.push(campo); campo = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && limpio[i + 1] === '\n') i++
      fila.push(campo); campo = ''
      if (fila.some((x) => x.trim())) filas.push(fila)
      fila = []
    } else campo += c
  }
  fila.push(campo)
  if (fila.some((x) => x.trim())) filas.push(fila)
  return filas
}

const normal = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

/** Adivina qué columna es cada dato a partir de los encabezados (español o inglés, como exporta ChMeetings). */
export function adivinarColumnas(encabezados: string[]) {
  const buscar = (...claves: string[]) => {
    const i = encabezados.findIndex((h) => claves.some((k) => normal(h) === k))
    if (i >= 0) return i
    return encabezados.findIndex((h) => claves.some((k) => normal(h).includes(k)))
  }
  return {
    nombres: buscar('first name', 'nombres', 'nombre'),
    apellidos: buscar('last name', 'apellidos', 'apellido'),
    celular: buscar('mobile', 'celular', 'cell', 'phone', 'telefono'),
    correo: buscar('email', 'correo', 'e-mail')
  }
}

/** Arma un CSV con ; (como lo abre Excel en español) y lo descarga. */
export function descargarCSV(nombreArchivo: string, filas: (string | number)[][]): void {
  const celda = (v: string | number) => {
    const t = String(v)
    return /[";\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t
  }
  const texto = '\uFEFF' + filas.map((f) => f.map(celda).join(';')).join('\r\n')
  const url = URL.createObjectURL(new Blob([texto], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = nombreArchivo
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
