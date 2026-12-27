# PIBB Central

App principal de la Primera Iglesia Bíblica Bautista de Montenegro. Se instala en los dos PC de la iglesia y abre en un modo distinto en cada uno:

- **Oficina:** personas, bandeja de impresión, tesorería y secretaría.
- **Salón:** culto en vivo, proyección con FreeShow, pistas y señales de sonido.
- **Celular:** la misma app como página web, para formularios, seguimientos y señales desde atrás.

Propuesta completa: [App principal de la iglesia: propuesta para dos PC](https://claude.ai/artifact/QetzAGJR1NTGFSZV4B95X4). Decisiones 5 a 7 en `../GOV-001_Metodologia_de_Ingenieria.md`.

## Estado: Fases 0 a 5 (todas las de la propuesta)

| Listo | Qué hace |
| --- | --- |
| Modos Oficina y Salón | Cada PC elige su modo la primera vez; se cambia en Configuración |
| Pantalla completa e inicio con Windows | Opciones por PC en Configuración |
| Cuentas y roles | Entrar con correo; quien crea su cuenta queda sin acceso hasta que el pastor la active y le dé roles |
| Personas | Lista, búsqueda y ficha con autorización de datos (Ley 1581 de 2012) obligatoria |
| Familias | Hogares con sus integrantes y parentesco |
| Inicio | Botones por modo y rol; lo de fases siguientes aparece como "Próximamente" |
| Sin internet | Firestore guarda una copia local y sincroniza al volver la conexión |
| Cultos | Domingos y miércoles con su orden (plantilla del Alcance v1) y su checklist por rol; se crean 4 semanas con un botón |
| Checklist | Cada persona marca lo suyo; dos personas pueden marcar a la vez sin pisarse |
| Himnario, sermones, avisos y archivos | Listas con búsqueda; los himnos se imprimen; los avisos vigentes salen en Inicio y en el modo culto |
| Modo culto (salón) | El culto paso a paso: qué va, qué sigue, quién dirige y qué pista; flechas del teclado para avanzar |
| Bandeja de impresión (oficina) | Al abrir la app y cada 10 minutos baja los adjuntos del correo de impresión; los de personas registradas quedan listos para imprimir y los demás van a Revisar |
| Bienvenida y oración por QR | Formularios públicos sin cuenta; la persona autoriza sus datos (Ley 1581). Los nuevos llegan a Bienvenida, donde se registran como visitantes |
| Seguimientos | Al registrar a alguien se crean 5 seguimientos para un responsable: en 48 horas y uno semanal por cuatro semanas; botones de WhatsApp y llamada |
| Peticiones de oración | Las privadas solo las ve el pastor; las compartidas, el equipo de oración |
| Grupos y ministerios | Grupos pequeños, ministerios, escuela dominical y equipos de servicio con sus integrantes |
| Voluntarios y turnos | Quién sirve en cada equipo en cada culto, con recordatorio por WhatsApp |
| Asistencia | Conteo de adultos, niños y visitantes por culto; lista por grupo |
| Importar de ChMeetings | Personas desde un CSV exportado, sin repetir celulares ni correos |
| Señales de sonido (salón) | El celular de atrás manda señales por el wifi del templo y el PC del salón las muestra en grande hasta que alguien toca Entendido |
| Tesorería (oficina) | Ingresos y egresos en pesos por fondo, categoría y medio (efectivo, Nequi, banco); saldo de cada fondo; las ofrendas de un culto se registran de una vez; enlace al soporte en Drive |
| Cierre de mes | Totales por categoría y medio, saldos al final del mes, conciliación con el extracto en CSV del banco o Nequi, y cierre: un mes cerrado ya no se puede cambiar y solo el pastor lo reabre |
| Para el contador | Movimientos del mes en CSV (se abre en Excel) e informe mensual para imprimir |
| Informes | Personas por estado y nuevas por mes, promedio de asistencia, seguimientos vencidos por responsable e ingresos y egresos por mes, según el rol |
| Impresión de documentos | Boletín del culto, certificado de bautismo, constancia de membresía, carnés, recibo de aporte, constancia anual de aportes, lista de un grupo |
| Secretaría | Actas, cartas y constancias con número consecutivo que no se repite; el membrete se llena en Datos de la iglesia |
| Proyección (salón) | Himnos del himnario (estrofa y coro), avisos y texto libre en el proyector, en una pantalla a pantalla completa en el segundo monitor; negro y logo; teclado y vista previa |
| FreeShow (opcional) | Si se prefiere FreeShow, la app abre el show por nombre o le manda la letra, y Siguiente, Anterior y Negro también mueven FreeShow |
| Pistas (salón) | Reproductor de los audios de la carpeta Documentos\PIBB\Pistas; sigue sonando al cambiar de pantalla; "Bajar despacio"; el paso del culto con pista tiene su botón |
| Eventos e inscripciones | Retiros y conferencias con formulario público por enlace o QR, cupo que no se pasa, acompañantes, pagado y asistió, lista en CSV o impresa, y "Pasar a Personas" |
| Inventario de bienes | Equipos y muebles por categoría y ubicación, estado, serial, valor, responsable y última revisión; CSV y lista impresa por ubicación para revisar |
| Control remoto | Un celular en el wifi del templo pasa diapositivas, pone negro o logo, mueve el orden del culto y maneja las pistas. Tiene su propio QR y su propia clave, distinta de la de señales |

## Tecnología

React 19 + TypeScript, Electron (escritorio), Vite (versión web), Firebase Authentication y Firestore.

## Cómo ponerlo a andar

Requisitos: Node.js 24 LTS (Firebase pide Node 24.12 o más nuevo para sus herramientas) y una cuenta de Google para Firebase.

1. Crear un proyecto en la [consola de Firebase](https://console.firebase.google.com) y, dentro, una app web.
2. Activar **Authentication** con el método "Correo y contraseña".
3. Crear la base **Firestore** (ubicación sugerida: `southamerica-east1`) y publicar las reglas de `firestore.rules`.
4. Copiar `.env.example` como `.env` y llenar los cuatro valores de la app web.
5. Instalar y abrir:

   ```
   npm install
   npm run dev
   ```

6. El primer pastor: crear la cuenta desde la app con "Crear una cuenta nueva", y luego en la consola de Firestore abrir `usuarios/{uid}` y cambiar `activo` a `true` y `roles` a `["pastor"]`. Desde ahí el pastor activa a los demás en Usuarios y roles.

## Bandeja de impresión (PC de oficina)

1. Crear una cuenta de Gmail solo para impresión y activar la verificación en dos pasos.
2. En esa cuenta, crear una contraseña de aplicación (Cuenta de Google > Seguridad > Contraseñas de aplicaciones).
3. En la app: Bandeja de impresión > escribir el correo y la contraseña de aplicación. La contraseña se guarda cifrada en el PC.
4. Si la cuenta recibe otros correos, dejar la etiqueta `imprimir`: la gente envía a `cuenta+imprimir@gmail.com`, Gmail lo entrega en la misma bandeja y la app solo toma esos correos. Los demás no se descargan ni se marcan como leídos.
5. Opcional pero recomendado:
   - [LibreOffice](https://www.libreoffice.org) para convertir Word, Excel y PowerPoint a PDF antes de imprimir.
   - [SumatraPDF](https://www.sumatrapdfreader.org) para imprimir PDF directo, con el número de copias. Sin él, se usa el programa que Windows tenga para cada archivo, una vez por copia.

Los archivos quedan en `Documentos\PIBB\Impresión\` en las carpetas Para imprimir, Revisar, Impresos y Descartados. En el asunto del correo se puede poner `copias: 3`.

## Señales de sonido (PC del salón)

1. El PC del salón y los celulares deben estar en el mismo wifi.
2. La primera vez, Windows pregunta por el firewall: permitir el acceso en redes privadas (puerto 4300).
3. En la app: Señales de sonido > imprimir el código QR y pegarlo en la pared del fondo.
4. Escribir el nombre de cada canal de la Peavey, para que el aviso diga qué perilla mover.

El celular del frente puede abrir su propio QR para ver las señales y sentir la vibración.

## Instalador para Windows y actualización automática

La app se instala una sola vez con `PIBB-Central-Setup-X.Y.Z.exe` (instalación por usuario, sin permisos de administrador). Como la app no está firmada, Windows muestra "editor desconocido" la primera vez: Más información > Ejecutar de todas formas.

Después se actualiza sola: al abrir, y cada 6 horas, revisa los Releases de GitHub de este repositorio, baja solo lo que cambió y muestra "Reiniciar y actualizar". Si no se reinicia, la versión nueva se instala al cerrar la app. En Configuración se ve la versión y hay un botón "Buscar actualización". La copia que viene del zip no se actualiza sola.

Publicar una versión: suba `version` en `app/package.json` y una el cambio a `main`. El flujo `.github/workflows/publicar-escritorio.yml` arma el instalador en Windows y crea el Release `vX.Y.Z`. Si esa versión ya existe, no hace nada. Necesita una sola vez las 4 variables `VITE_FIREBASE_*` en Settings > Secrets and variables > Actions > Variables.

Armar el instalador a mano en un PC con Windows (con `app/.env`): `npm run package:win`. Queda en `dist/`.

## Versión web para el celular y formularios del QR

Los formularios de bienvenida y oración, y la app en el celular, viven en Firebase Hosting. Antes de `npm run build:web` debe existir `app/.env` con la configuración de Firebase (copie `.env.example` y llénelo); sin ese archivo la página publicada no puede conectarse.

```
npm install -g firebase-tools
firebase login
npm run build:web
firebase deploy --only hosting,firestore:rules --project ibbm-1610e
```

Quedan en `https://ibbm-1610e.web.app`. Los códigos QR para imprimir están en Bienvenida > Códigos QR. El mismo comando publica las reglas de `firestore.rules`.

## Pruebas

`npm run test:reglas` prueba las reglas de Firestore en el emulador (necesita Java 21 y firebase-tools). En GitHub, el flujo "Pruebas" revisa los tipos y las reglas en cada PR.

## Estructura

```
src/main        Proceso principal de Electron (ventana, configuración local del PC)
src/preload     Puente seguro entre la interfaz y Electron
src/renderer    Interfaz React, la misma para PC y celular
  src/lib       Firebase, sesión, tipos, catálogo de módulos, acceso a datos
  src/pages     Pantallas
firestore.rules Permisos por rol
```

## Tesorería: cómo empezar

1. El pastor abre Tesorería > Fondos y categorías, revisa los fondos y escribe el saldo inicial de cada uno con la fecha de ese saldo.
2. El pastor llena Secretaría > Datos de la iglesia (NIT, dirección, teléfono, nombre del pastor) para el membrete.
3. Después de cada culto, tesorería usa "Ofrendas del culto".
4. Cada mes: Cierre de mes > abrir el extracto del banco o Nequi en CSV > marcar conciliados > cerrar el mes > descargar el CSV y el informe para el contador.

Los recibos y constancias de aportes son internos; no son certificados tributarios.

## Proyección, pistas y control remoto (PC del salón)

- **Pantalla propia:** en Proyección, "Abrir pantalla". Si hay un segundo monitor (el proyector), la pantalla se abre allí a pantalla completa; si no, en una ventana. Flechas o espacio avanzan, B pone negro, L el logo y Enter vuelve a mostrar.
- **FreeShow:** en Configuración > Proyección elija FreeShow. En FreeShow active Configuración > Conexiones > "WebSocket/REST API" (puerto 5506). Con "Probar conexión" se revisa.
- **Pistas:** copie los audios en `Documentos\PIBB\Pistas`. Para que un paso del culto tenga su pista, escriba en el paso el nombre del archivo.
- **Control remoto:** abra Control remoto en el PC del salón y escanee el QR con el celular de quien maneja proyección y pistas, conectado al mismo wifi. No lo pegue en la pared: ese QR mueve la pantalla. El QR de señales no sirve para esto.

## Videos de himnos (PC del salón)

**Videos de himnos** (grupo Culto, PC del salón) reproduce los himnos en video, con su audio, en la pantalla del proyector. El sonido sale por la salida de audio del PC hacia la consola.

- Los videos van en una carpeta del PC (por defecto `Documentos\PIBB\Himnos en video`; se cambia con **Cambiar carpeta**). Cada archivo lleva el número del himno al comienzo: `012 Santo, santo, santo.mp4`. Sirven MP4, M4V, WEBM y MOV; los MP4 que exporta PowerPoint funcionan.
- **Usar los himnos del culto** arma la lista con los himnos del orden del próximo culto, buscando el video por número (o por título). Un himno sin video proyecta su letra del Himnario.
- Controles: pausa y seguir (espacio), desde el inicio, adelantar con la barra, siguiente de la lista (N), detener al logo (L), negro (B) y volumen. Al terminar un himno la pantalla vuelve al logo.
- Los videos no salen del PC: no van al repositorio ni a Firebase.

## Importar el himnario (letras)

En **Himnario**, **Importar himnario** lee un archivo `himnos.json` y guarda las letras en Firebase: el himno con el mismo número se reemplaza y los demás se agregan. El archivo se arma en el PC desde el Word del himnario y **no se sube al repositorio** (es público). Formato:

```json
[
  { "numero": 1, "titulo": "Santo, santo, santo", "tono": "Re", "estrofas": ["Primera estrofa…", "Segunda estrofa…"], "coro": "" }
]
```

`numero`, `titulo` y `estrofas` son los importantes; `tono`, `coro` y `notas` son opcionales.

## Eventos

En Eventos, "Nuevo evento" con fechas, cupo (en personas, contando acompañantes) y valor. Cada evento tiene su QR y su enlace (`https://ibbm-1610e.web.app/#/formulario/evento/ID`) para compartir por WhatsApp. El formulario no necesita cuenta. Las reglas solo aceptan una inscripción si el contador del evento sube con ella, así que el cupo no se pasa aunque dos personas se inscriban a la vez. Para dejar de recibir inscripciones: "Cerrar inscripciones".

## Lo que sigue

Las cinco fases de la propuesta están hechas. Lo siguiente es probarlas en los dos PC y ajustar con lo que salga del uso.
