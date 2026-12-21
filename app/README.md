# PIBB Central

App principal de la Primera Iglesia Bíblica Bautista de Montenegro. Se instala en los dos PC de la iglesia y abre en un modo distinto en cada uno:

- **Oficina:** personas, bandeja de impresión, tesorería y secretaría.
- **Salón:** culto en vivo, proyección con FreeShow, pistas y señales de sonido.
- **Celular:** la misma app como página web, para formularios, seguimientos y señales desde atrás.

Propuesta completa: [App principal de la iglesia: propuesta para dos PC](https://claude.ai/artifact/QetzAGJR1NTGFSZV4B95X4). Decisiones 5 a 7 en `../GOV-001_Metodologia_de_Ingenieria.md`.

## Estado: Fase 0 (base)

| Listo | Qué hace |
| --- | --- |
| Modos Oficina y Salón | Cada PC elige su modo la primera vez; se cambia en Configuración |
| Pantalla completa e inicio con Windows | Opciones por PC en Configuración |
| Cuentas y roles | Entrar con correo; quien crea su cuenta queda sin acceso hasta que el pastor la active y le dé roles |
| Personas | Lista, búsqueda y ficha con autorización de datos (Ley 1581 de 2012) obligatoria |
| Familias | Hogares con sus integrantes y parentesco |
| Inicio | Botones por modo y rol; lo de fases siguientes aparece como "Próximamente" |
| Sin internet | Firestore guarda una copia local y sincroniza al volver la conexión |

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

## Instalador para Windows

```
npm run package:win
```

Deja el instalador en `dist/`. En cada PC: instalar, entrar, elegir Oficina o Salón y, en Configuración, marcar "Abrir la app al iniciar Windows" y "Pantalla completa".

## Versión web para el celular

```
npm run build:web
firebase deploy --only hosting
```

## Estructura

```
src/main        Proceso principal de Electron (ventana, configuración local del PC)
src/preload     Puente seguro entre la interfaz y Electron
src/renderer    Interfaz React, la misma para PC y celular
  src/lib       Firebase, sesión, tipos, catálogo de módulos, acceso a datos
  src/pages     Pantallas
firestore.rules Permisos por rol
```

## Próxima fase

Fase 1, culto e impresión: cultos y orden del culto, checklist, himnario, sermones, avisos, archivos, modo culto, bandeja de impresión por correo y señales de sonido.
