#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const sourceRoot = path.resolve(process.argv[2] || '');
if (!process.argv[2]) {
  console.error('Usage: node scripts/apply-advanced-ui.cjs <path-to-GameForge2D/gameforge2d>');
  process.exit(2);
}
const patchRoot = path.join(__dirname, '..', 'patches');

function readRequired(file) {
  if (!fs.existsSync(file)) throw new Error('Required file not found: ' + file);
  return fs.readFileSync(file, 'utf8');
}
function replaceOnce(source, needle, replacement, label) {
  const index = source.indexOf(needle);
  if (index < 0) throw new Error('Patch anchor not found: ' + label);
  if (source.indexOf(needle, index + needle.length) >= 0) throw new Error('Patch anchor is not unique: ' + label);
  return source.slice(0, index) + replacement + source.slice(index + needle.length);
}
function patchText(file, transform) {
  const original = readRequired(file);
  fs.writeFileSync(file, transform(original));
}

fs.copyFileSync(path.join(patchRoot, 'image-editor.js'), path.join(sourceRoot, 'app', 'image-editor.js'));

// Add the image workspace and the compact Raycast block palette.
patchText(path.join(sourceRoot, 'index.html'), function (html) {
  const spriteTab = '          <button class="workspace-tab" data-view="sprites"><span class="tab-icon">▦</span> Sprites</button>\n';
  const extraTabs = [
    '          <button class="workspace-tab" data-view="images"><span class="tab-icon">▧</span> Imagen</button>',
    '          <button class="workspace-tab" data-view="raycast"><span class="tab-icon">⌖</span> Raycast</button>',
    ''
  ].join('\n');
  if (!html.includes('data-view="images"')) html = replaceOnce(html, spriteTab, spriteTab + extraTabs, 'workspace tabs');

  const imageView = [
    '        <section id="image-view" class="view image-view" hidden>',
    '          <div class="sprite-editor-header">',
    '            <div><strong>Estudio gráfico por capas</strong><span>PNG compatible con GIMP · lápiz · formas · relleno · cuentagotas</span></div>',
    '            <div class="sprite-editor-actions">',
    '              <label>Nombre <input id="image-name" value="ilustracion" maxlength="40"></label>',
    '              <button id="image-import-btn" class="subtle-button">Importar imagen</button>',
    '              <button id="image-export-btn" class="primary-button small">Exportar PNG</button>',
    '              <button id="image-gimp-btn" class="subtle-button">Abrir en GIMP</button>',
    '            </div>',
    '          </div>',
    '          <div class="image-editor-layout">',
    '            <aside class="image-tools">',
    '              <div class="property-heading">Herramientas</div>',
    '              <button data-image-tool="pen" class="image-tool active">✎ Lápiz</button>',
    '              <button data-image-tool="eraser" class="image-tool">◩ Borrador</button>',
    '              <button data-image-tool="line" class="image-tool">／ Línea</button>',
    '              <button data-image-tool="rect" class="image-tool">▱ Rectángulo</button>',
    '              <button data-image-tool="ellipse" class="image-tool">◯ Elipse</button>',
    '              <button data-image-tool="fill" class="image-tool">▧ Relleno</button>',
    '              <button data-image-tool="eyedropper" class="image-tool">⌖ Cuentagotas</button>',
    '              <label>Color<input id="image-color" type="color" value="#66c7ff"></label>',
    '              <label>Pincel<input id="image-brush-size" type="range" min="1" max="48" value="4"></label>',
    '              <button id="image-clear-btn" class="subtle-button">Limpiar capa</button>',
    '            </aside>',
    '            <div class="image-canvas-panel">',
    '              <div class="sprite-canvas-label">LIENZO 512 × 512</div>',
    '              <canvas id="image-canvas" width="512" height="512" aria-label="Lienzo gráfico por capas"></canvas>',
    '              <p>Importa PNG/JPG/WebP, dibuja en capas y exporta el resultado como PNG.</p>',
    '            </div>',
    '            <aside class="image-layers-panel">',
    '              <div class="image-layers-heading"><strong>Capas</strong><span id="image-layer-count">1 capa</span></div>',
    '              <div id="image-layer-list" class="image-layer-list"></div>',
    '              <div class="image-layer-actions"><button id="image-layer-add" class="subtle-button">＋ Capa</button><button id="image-layer-delete" class="subtle-button">− Quitar</button></div>',
    '              <label class="image-layer-opacity">Opacidad<input id="image-layer-opacity" type="range" min="0" max="100" value="100"></label>',
    '              <small>Las capas se combinan al exportar. Para editar en GIMP necesitas tener GIMP instalado.</small>',
    '            </aside>',
    '          </div>',
    '        </section>',
    '',
    '        <section id="raycast-view" class="view raycast-view" hidden>',
    '          <div class="raycast-header"><div><strong>Raycast e interacciones</strong><span>Bloques pequeños para construir escenas y personajes. Pulsa Insertar para añadir código al editor.</span></div></div>',
    '          <div class="raycast-block-grid">',
    '            <article class="raycast-block enemy"><h3>Enemigo</h3><p>Entidad con etiqueta enemy y colisionador circular.</p><button data-raycast-block="enemy" class="subtle-button">＋ Insertar bloque</button></article>',
    '            <article class="raycast-block object"><h3>Objeto</h3><p>Llave, moneda, herramienta o elemento recogible.</p><button data-raycast-block="object" class="subtle-button">＋ Insertar bloque</button></article>',
    '            <article class="raycast-block prop"><h3>Prop / escenario</h3><p>Caja, puerta, pared u otro elemento estático.</p><button data-raycast-block="prop" class="subtle-button">＋ Insertar bloque</button></article>',
    '            <article class="raycast-block ally"><h3>Aliado</h3><p>Personaje amistoso con el que puedes interactuar.</p><button data-raycast-block="ally" class="subtle-button">＋ Insertar bloque</button></article>',
    '            <article class="raycast-block conversation"><h3>Conversación</h3><p>Asigna frases a un aliado o NPC y avanza con nextDialogue().</p><button data-raycast-block="conversation" class="subtle-button">＋ Insertar bloque</button></article>',
    '            <article class="raycast-block ray"><h3>Raycast</h3><p>Busca el primer objeto alcanzado por un rayo y devuelve punto y distancia.</p><button data-raycast-block="raycast" class="subtle-button">＋ Insertar bloque</button></article>',
    '          </div>',
    '          <div class="raycast-note"><strong>Uso:</strong> crea los personajes antes de <code>function update(dt)</code>. Dentro de <code>update</code> puedes comprobar <code>raycast(player, player.rotation, 250)</code> y llamar a <code>interact(hit.object, player)</code>. La conversación se muestra en la parte inferior del juego.</div>',
    '        </section>',
    ''
  ].join('\n');
  if (!html.includes('id="image-view"')) html = replaceOnce(html, '        <section id="scene-view"', imageView + '        <section id="scene-view"', 'image and Raycast views');

  const hiddenInput = '  <input id="new-file-input" type="text" hidden>\n';
  if (!html.includes('id="image-import-input"')) {
    html = replaceOnce(html, hiddenInput, hiddenInput + '  <input id="image-import-input" type="file" accept="image/png,image/jpeg,image/webp" hidden>\n', 'image import input');
  }
  const spriteScript = '  <script src="app/sprite-editor.js"></script>\n';
  if (!html.includes('app/image-editor.js')) {
    html = replaceOnce(html, spriteScript, spriteScript + '  <script src="app/image-editor.js"></script>\n', 'image editor script');
  }
  return html;
});

// Visual styling for the new workspaces.
patchText(path.join(sourceRoot, 'styles.css'), function (css) {
  if (css.includes('/* Layered raster editor and Raycast quick blocks. */')) return css;
  return css + [
    '',
    '/* Layered raster editor and Raycast quick blocks. */',
    '.image-editor-layout{display:grid;grid-template-columns:150px minmax(260px,1fr) 205px;gap:12px;min-height:360px;flex:1}',
    '.image-tools,.image-canvas-panel,.image-layers-panel{background:#121a26;border:1px solid #243246;border-radius:8px;padding:12px;min-width:0}',
    '.image-tools{display:flex;flex-direction:column;gap:8px}',
    '.image-tools label,.image-layer-opacity{display:flex;flex-direction:column;gap:6px;color:#93a5ba;font-size:11px}',
    '.image-tools input[type=color]{width:100%;height:34px;background:#121b28;border:1px solid #2a394b;border-radius:5px}',
    '.image-tool{padding:8px;border:1px solid #2a394b;border-radius:6px;background:#172333;color:#b9c9dc;text-align:left;font-size:11px}',
    '.image-tool.active{border-color:#59b8ec;background:#1a3b52;color:#f0f8ff}',
    '.image-canvas-panel{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;overflow:auto;background-color:#172231;background-image:linear-gradient(45deg,#202c3b 25%,transparent 25%),linear-gradient(-45deg,#202c3b 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#202c3b 75%),linear-gradient(-45deg,transparent 75%,#202c3b 75%);background-size:24px 24px;background-position:0 0,0 12px,12px -12px,-12px 0}',
    '#image-canvas{display:block;width:min(100%,512px);height:auto;max-height:58vh;object-fit:contain;image-rendering:pixelated;background:transparent;touch-action:none;border:1px solid #52647a;box-shadow:0 8px 26px #0007}',
    '.image-canvas-panel p{margin:0;color:#8295ab;font-size:10px;text-align:center}',
    '.image-layers-panel{display:flex;flex-direction:column;gap:10px}',
    '.image-layers-heading{display:flex;justify-content:space-between;align-items:center;color:#e3edf8;font-size:12px}',
    '.image-layers-heading span,.image-layers-panel small{color:#8193a9;font-size:10px}',
    '.image-layer-list{display:flex;flex-direction:column;gap:5px;max-height:300px;overflow:auto}',
    '.image-layer-row{display:flex;gap:4px;padding:3px;border:1px solid #29394c;border-radius:5px;background:#172333}',
    '.image-layer-row.active{border-color:#59b8ec;background:#1b344a}',
    '.image-layer-select{flex:1;min-width:0;text-align:left;border:0;background:transparent;color:#dce7f3;padding:6px;font-size:11px;overflow:hidden;text-overflow:ellipsis}',
    '.image-layer-eye{width:32px;border:0;background:transparent;color:#9fb2c8}',
    '.image-layer-actions{display:flex;gap:6px}',
    '.image-layer-actions button{flex:1}',
    '.raycast-header{margin-bottom:14px}.raycast-header>div{display:flex;flex-direction:column;gap:5px}.raycast-header strong{font-size:15px;color:#e5edf7}.raycast-header span{font-size:11px;color:#8192a8}',
    '.raycast-block-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}',
    '.raycast-block{padding:14px;background:#121a26;border:1px solid #29394c;border-radius:8px;display:flex;flex-direction:column;gap:9px;min-width:0}',
    '.raycast-block h3{margin:0;color:#e5edf7;font-size:13px}.raycast-block p{margin:0;min-height:32px;color:#8da0b7;font-size:11px;line-height:1.5}.raycast-block button{align-self:flex-start}',
    '.raycast-block.enemy{border-left:3px solid #fb7185}.raycast-block.object{border-left:3px solid #facc15}.raycast-block.prop{border-left:3px solid #94a3b8}.raycast-block.ally{border-left:3px solid #34d399}.raycast-block.conversation{border-left:3px solid #a78bfa}.raycast-block.ray{border-left:3px solid #38bdf8}',
    '.raycast-note{margin-top:14px;padding:12px;background:#111b29;border:1px solid #29394c;border-radius:7px;color:#94a8bf;font-size:11px;line-height:1.6}.raycast-note code{color:#a6dcff}',
    '@media(max-width:900px){.image-editor-layout{grid-template-columns:120px minmax(160px,1fr)}.image-layers-panel{grid-column:1/-1}.raycast-block-grid{grid-template-columns:1fr}}',
    '@media(max-width:620px){.image-editor-layout{grid-template-columns:1fr}.image-tools{display:grid;grid-template-columns:repeat(2,1fr)}.image-tools .property-heading,.image-tools label{grid-column:1/-1}.raycast-block-grid{grid-template-columns:1fr}}',
    ''
  ].join('\n');
});

// Wire the two new views and the GIMP hand-off.
patchText(path.join(sourceRoot, 'app', 'main.js'), function (main) {
  const enemyApi = "    ['createEnemy(options)', 'Crea un objeto con etiqueta enemy y colisionador circular.'],\n";
  const apiRows = [
    "    ['createAlly(options)', 'Crea un aliado para interacciones y conversaciones.'],",
    "    ['createProp(options)', 'Crea un elemento estático del escenario.'],",
    "    ['createNPC(options)', 'Crea un personaje no jugador.'],",
    "    ['createConversation(npc, lines)', 'Asigna frases a un aliado o NPC.'],",
    "    ['raycast(origin, angle, distance)', 'Devuelve el primer objeto alcanzado, el punto de impacto y la distancia.'],",
    "    ['interact(target, actor)', 'Interactúa con un objeto o inicia su conversación.'],",
    "    ['nextDialogue()', 'Avanza una línea de la conversación activa.'],",
    ''
  ].join('\n') + '\n';
  if (!main.includes("['createAlly(options)'")) main = replaceOnce(main, enemyApi, enemyApi + apiRows, 'Raycast API help');

  const oldViews = "for (const view of ['code', 'game', 'scene', 'sprites'])";
  if (!main.includes("'images', 'raycast'")) main = replaceOnce(main, oldViews, "for (const view of ['code', 'game', 'scene', 'sprites', 'images', 'raycast'])", 'view switch list');
  const spriteOpen = "    if (name === 'sprites') spriteEditor?.open();\n";
  if (!main.includes("if (name === 'images') imageEditor?.open();")) {
    main = replaceOnce(main, spriteOpen, spriteOpen + "    if (name === 'images') imageEditor?.open();\n", 'image view open');
  }

  if (!main.includes('let imageEditor = null;')) {
    main = replaceOnce(main, '  let spriteEditor = null;\n', '  let spriteEditor = null;\n  let imageEditor = null;\n', 'image editor state');
  }

  const initImageEditor = [
    '  imageEditor = GFGimpEditor.install({',
    '    onExport(asset) {',
    '      const index = project.assets.findIndex((item) => item.name === asset.name);',
    '      if (index >= 0) project.assets[index] = asset; else project.assets.push(asset);',
    '      renderAssets(); syncAssetsToEngine(); markDirty();',
    '      toast("PNG exportado y añadido a Recursos.", "success");',
    '    },',
    '    onOpenGimp(dataUrl) {',
    '      if (!window.gameForgeDesktop || !window.gameForgeDesktop.openInGimp) {',
    '        toast("La apertura directa en GIMP solo está disponible en la aplicación de escritorio.", "error");',
    '        return;',
    '      }',
    '      window.gameForgeDesktop.openInGimp(dataUrl).then((result) => {',
    '        if (result && result.ok) toast(result.message || "Imagen abierta en GIMP.", "success");',
    '        else toast(result && result.message || "No se pudo abrir GIMP.", "error");',
    '      }).catch((error) => toast("No se pudo abrir GIMP: " + error.message, "error"));',
    '    },',
    '    onMessage(message) { toast(message, "error"); }',
    '  });',
    ''
  ].join('\n');
  if (!main.includes('imageEditor = GFGimpEditor.install')) {
    main = replaceOnce(main, '  // GameForge itself is distributed as a Windows desktop EXE.\n', initImageEditor + '  // GameForge itself is distributed as a Windows desktop EXE.\n', 'initialize image editor');
  }

  const raycastBlockCode = [
    '  const raycastBlocks = {',
    '    enemy: "const enemyGuardia = createEnemy({ name: \\"Guardia\\", x: 420, y: 270 });",',
    '    object: "const objetoLlave = createObject({ name: \\"Llave\\", tag: \\"object\\", x: 250, y: 270, color: \\"#facc15\\" });",',
    '    prop: "const propCaja = createProp({ name: \\"Caja\\", x: 320, y: 270 });",',
    '    ally: "const aliado = createAlly({ name: \\"Aliado\\", x: 500, y: 270 });",',
    '    conversation: "const jugadorDialogo = createPlayer({ x: 140, y: 270 });\\nconst guia = createNPC({ name: \\"Guía\\", x: 460, y: 270, dialogue: [\\"Hola\\", \\"¿Necesitas ayuda?\\", \\"¡Hasta luego!\\" ] });\\nfunction update() { if (keyPressed(\\"e\\")) { if (engine.activeConversation) nextDialogue(); else interact(guia, jugadorDialogo); } }",',
    '    raycast: "const jugadorRayo = createPlayer({ x: 120, y: 270 });\\nconst enemigoRayo = createEnemy({ x: 360, y: 270 });\\nfunction update() { const hit = raycast(jugadorRayo, jugadorRayo.rotation, 280, { ignore: [jugadorRayo] }); if (hit && keyPressed(\\"e\\")) interact(hit.object, jugadorRayo); }"',
    '  };',
    '  document.querySelectorAll("[data-raycast-block]").forEach((button) => button.addEventListener("click", () => {',
    '    const snippet = raycastBlocks[button.dataset.raycastBlock];',
    '    if (!snippet) return;',
    '    showView("code"); insertAtCursor("\\n" + snippet + "\\n");',
    '    toast("Bloque de " + button.dataset.raycastBlock + " insertado. Ajusta las posiciones y ejecuta el juego.", "success");',
    '  }));',
    ''
  ].join('\n');
  if (!main.includes('const raycastBlocks =')) {
    const closeAnchor = "  window.addEventListener('beforeunload', (event) => { if (isDirty) { event.preventDefault(); event.returnValue = ''; } });";
    main = replaceOnce(main, closeAnchor, raycastBlockCode + "  window.addEventListener('beforeunload', () => { if (isDirty) saveProject(); if (engine.running) engine.stop(); });", 'raycast blocks and non-blocking close');
  } else {
    main = main.replace(
      "  window.addEventListener('beforeunload', (event) => { if (isDirty) { event.preventDefault(); event.returnValue = ''; } });",
      "  window.addEventListener('beforeunload', () => { if (isDirty) saveProject(); if (engine.running) engine.stop(); });"
    );
  }
  return main;
});

// Extend the structural UI regression test for the new tabs.
patchText(path.join(sourceRoot, 'tests', 'test-ui-structure.cjs'), function (tests) {
  const oldViews = "[['code','code-view'],['game','game-view'],['scene','scene-view'],['sprites','sprite-view']]";
  const newViews = "[['code','code-view'],['game','game-view'],['scene','scene-view'],['sprites','sprite-view'],['images','image-view'],['raycast','raycast-view']]";
  return tests.includes("['images','image-view']") ? tests : replaceOnce(tests, oldViews, newViews, 'new UI view assertions');
});

console.log('Applied layered image editor UI and Raycast block palette.');
