# GameForge 2D

**GameForge 2D is a Windows desktop game editor. The application itself is packaged as `.exe`.** The HTML export is only for the games users create inside the editor.

## Web Backstreet & Pochi OS

- **Repositorio:** https://github.com/unrandomdelosrandom-ui/motorprueba
- **HTML actualizado:** https://github.com/unrandomdelosrandom-ui/motorprueba/blob/main/site/index.html
- **Código HTML sin procesar:** https://raw.githubusercontent.com/unrandomdelosrandom-ui/motorprueba/main/site/index.html
- **URL pública prevista:** https://unrandomdelosrandom-ui.github.io/motorprueba/

La web está en `site/index.html` y se publica por GitHub Pages; no se sube a Releases. Incluye una sección independiente para [RayCast.js 3D](https://github.com/emre-aki/raycast.js), un editor web SpriteLab que exporta spritesheets PNG y una sección de [GIMP](https://github.com/GNOME/gimp) con enlaces a sus descargas y documentación. RayCast.js es un motor 3D distinto del raycast 2D de GameForge; el proyecto original marca sus sprites 2D como trabajo pendiente. GIMP es una aplicación de escritorio separada y no se ejecuta dentro del navegador.

Para activar la publicación web, entra una vez en **Settings → Pages** del repositorio y selecciona **GitHub Actions** como fuente de publicación. Después, ejecuta el workflow **Publish Backstreet & Pochi OS website** desde la pestaña Actions; los siguientes cambios de `site/` se publicarán automáticamente.

## Download the Windows application

After the latest successful Windows build, open **Releases → GameForge 2D v0.2.1 — Windows** and download either:

- [GameForge2D-Setup.exe](https://github.com/unrandomdelosrandom-ui/motorprueba/releases/latest/download/GameForge2D-Setup.exe) — Windows installer.
- [GameForge2D-Portable.exe](https://github.com/unrandomdelosrandom-ui/motorprueba/releases/latest/download/GameForge2D-Portable.exe) — portable Windows editor.

The same files are also kept as temporary GitHub Actions artifacts. The Windows runner verifies both EXEs exist before publishing the Release.

**One-time permission setup for the first Release:** GitHub's connected automation token returned a 403 when creating a Release. Create a fine-grained Personal Access Token restricted to this repository with **Actions: Read-only** and **Contents: Read and write**, then save it in **Settings → Secrets and variables → Actions** as `GH_RELEASE_TOKEN`. Do not paste the token into chat or commit it to the repository. Then run **Actions → Publish GameForge EXEs from a successful build** (the default run ID is already filled in). Future Windows builds will use this secret automatically.

## Source archive

The complete desktop source (engine, Electron app, Scratch importer, sprite editor, tests, language templates and examples) is stored under `.source/` as ordered Base64 parts of `GameForge2D-v0.2.1-source.tar.xz`. GitHub Actions reassembles and extracts this archive before running tests and building the Windows app.

To reconstruct the source locally:

**Linux/macOS**
```sh
cat .source/source-*.b64 | base64 --decode > GameForge2D-v0.2.1-source.tar.xz
tar -xJf GameForge2D-v0.2.1-source.tar.xz
node scripts/apply-viewport-culling.cjs GameForge2D/gameforge2d
node scripts/apply-advanced-engine.cjs GameForge2D/gameforge2d
node scripts/apply-advanced-ui.cjs GameForge2D/gameforge2d
cd GameForge2D/gameforge2d
npm install
npm test
```

**Windows PowerShell**
```powershell
$parts = Get-ChildItem .source/source-*.b64 | Sort-Object Name
$b64 = ($parts | ForEach-Object { Get-Content $_.FullName -Raw }) -join ''
[IO.File]::WriteAllBytes('GameForge2D-v0.2.1-source.tar.xz', [Convert]::FromBase64String($b64))
tar -xJf GameForge2D-v0.2.1-source.tar.xz
node scripts/apply-viewport-culling.cjs GameForge2D/gameforge2d
node scripts/apply-advanced-engine.cjs GameForge2D/gameforge2d
node scripts/apply-advanced-ui.cjs GameForge2D/gameforge2d
cd GameForge2D/gameforge2d
npm install
npm test
npm run dist:win
```

## Build pipeline

On every push to `main` and every pull request, the workflow:
1. Reassembles the source archive.
2. Checks JavaScript syntax and runs the engine/importer/editor tests.
3. Validates Python, Lua, Java, C, C++ and C# toolchains.
4. Only after validation succeeds, uses a Windows runner to build the actual GameForge desktop editor as Setup and Portable EXEs.
5. Checks both EXEs exist, keeps workflow artifacts, and publishes both files in the GameForge 2D GitHub Release.

## Rendering optimization

The game runtime uses camera viewport culling: game objects whose full, rotated and scaled bounds are outside the visible camera area are skipped by the renderer. Partially visible objects are still drawn. Off-screen objects remain in the scene and continue updating, animating and participating in physics; only their rendering is skipped.

## Gráficos, Raycast y cierre de ventana

- **Editor gráfico por capas:** lápiz, borrador, línea, rectángulo, elipse, relleno, cuentagotas, importación de PNG/JPG/WebP y exportación PNG.
- **GIMP:** la aplicación de escritorio exporta el PNG combinado y lo abre con una instalación local de GIMP; si no lo detecta, permite seleccionar el ejecutable. GIMP no se incluye en GameForge; también puedes exportar el PNG e importarlo manualmente.
- **Raycast 2D de GameForge:** `raycast(origen, ángulo, distancia)` devuelve el primer objeto alcanzado, el punto de impacto y la distancia. No es el proyecto independiente [RayCast.js 3D](https://github.com/emre-aki/raycast.js).
- **Entidades e interacción:** `createEnemy`, `createObject`, `createProp`, `createAlly`, `createNPC`, `createConversation`, `interact` y `nextDialogue`.
- **Cierre:** al cerrar la ventana con la X se guardan automáticamente los cambios locales, sin bloquear el cierre con un aviso.

## Language support

The editor offers language modes and starter templates for 26 languages. JavaScript is the language executed natively by the browser-based 2D game runtime. The other languages are available for editing and project files, and the CI workflow validates selected compiler/interpreter toolchains; they are not silently translated into JavaScript. Scratch `.sb3` import supports a practical subset of Scratch blocks. Consult the app README for current limitations.

## Version

Desktop application source: **0.2.1**.
