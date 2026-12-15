# GameForge 2D

**GameForge 2D is a Windows desktop game editor. The application itself is packaged as `.exe`.** The HTML export is only for the games users create inside the editor.

## Web Backstreet & Pochi OS

- **Repositorio:** https://github.com/unrandomdelosrandom-ui/motorprueba
- **Descargar HTML:** https://github.com/unrandomdelosrandom-ui/motorprueba/releases/latest/download/Backstreet-PochiOS-Web.html
- **URL pública prevista:** https://unrandomdelosrandom-ui.github.io/motorprueba/

La web está en `site/index.html`. La Release `web-v1.0.0` ya contiene el HTML independiente. Para activar la publicación web, entra una vez en **Settings → Pages** del repositorio y selecciona **GitHub Actions** como fuente de publicación. Después, ejecuta el workflow **Publish Backstreet & Pochi OS website and HTML release** desde la pestaña Actions; los siguientes cambios de `site/` se publicarán automáticamente.

## Download the Windows application

After the latest successful GitHub Actions run, open **Actions → GameForge 2D — validate and build Windows desktop EXE → Artifacts** and download either:

- `GameForge2D-Windows-Setup-EXE` — Windows installer.
- `GameForge2D-Windows-Portable-EXE` — portable Windows editor.

The Windows runner verifies that both files exist before uploading them.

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
5. Checks both EXEs exist, then publishes them as downloadable workflow artifacts.

## Rendering optimization

The game runtime uses camera viewport culling: game objects whose full, rotated and scaled bounds are outside the visible camera area are skipped by the renderer. Partially visible objects are still drawn. Off-screen objects remain in the scene and continue updating, animating and participating in physics; only their rendering is skipped.

## Gráficos, Raycast y cierre de ventana

- **Editor gráfico por capas:** lápiz, borrador, línea, rectángulo, elipse, relleno, cuentagotas, importación de PNG/JPG/WebP y exportación PNG.
- **GIMP:** permite enviar el PNG combinado a una instalación local detectada de GIMP. GIMP no se incluye en GameForge; también puedes exportar el PNG e importarlo manualmente.
- **Raycast:** `raycast(origen, ángulo, distancia)` devuelve el primer objeto alcanzado, el punto de impacto y la distancia.
- **Entidades e interacción:** `createEnemy`, `createObject`, `createProp`, `createAlly`, `createNPC`, `createConversation`, `interact` y `nextDialogue`.
- **Cierre:** al cerrar la ventana con la X se guardan automáticamente los cambios locales, sin bloquear el cierre con un aviso.

## Language support

The editor offers language modes and starter templates for 26 languages. JavaScript is the language executed natively by the browser-based 2D game runtime. The other languages are available for editing and project files, and the CI workflow validates selected compiler/interpreter toolchains; they are not silently translated into JavaScript. Scratch `.sb3` import supports a practical subset of Scratch blocks. Consult the app README for current limitations.

## Version

Desktop application source: **0.2.1**.
