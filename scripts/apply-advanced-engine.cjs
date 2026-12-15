#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const sourceRoot = path.resolve(process.argv[2] || '');
if (!process.argv[2]) {
  console.error('Usage: node scripts/apply-advanced-engine.cjs <path-to-GameForge2D/gameforge2d>');
  process.exit(2);
}

const patchRoot = path.join(__dirname, '..', 'patches');
const engineDir = path.join(sourceRoot, 'engine');
const electronDir = path.join(sourceRoot, 'electron');
const testsDir = path.join(sourceRoot, 'tests');

function readRequired(file) {
  if (!fs.existsSync(file)) throw new Error('Required file not found: ' + file);
  return fs.readFileSync(file, 'utf8');
}
function replaceOnce(source, needle, replacement, label) {
  const index = source.indexOf(needle);
  if (index < 0) throw new Error('Patch anchor not found: ' + label);
  if (source.indexOf(needle, index + needle.length) >= 0) {
    throw new Error('Patch anchor is not unique: ' + label);
  }
  return source.slice(0, index) + replacement + source.slice(index + needle.length);
}
function patchText(file, transform) {
  const original = readRequired(file);
  const updated = transform(original);
  fs.writeFileSync(file, updated);
}

fs.copyFileSync(path.join(patchRoot, 'preload.cjs'), path.join(electronDir, 'preload.cjs'));
fs.copyFileSync(path.join(patchRoot, 'test-image-editor.cjs'), path.join(testsDir, 'test-image-editor.cjs'));

// GameObject metadata for the fast entity helpers.
patchText(path.join(engineDir, 'runtime.js'), function (runtime) {
  runtime = replaceOnce(
    runtime,
    "      this.tag = options.tag || 'object';\n",
    "      this.tag = options.tag || 'object';\n" +
      "      this.kind = options.kind || options.type || this.tag;\n" +
      "      this.dialogue = Array.isArray(options.dialogue) ? options.dialogue.map(String) : (options.dialogue ? [String(options.dialogue)] : []);\n" +
      "      this.interactionText = options.interactionText ? String(options.interactionText) : '';\n",
    'GameObject metadata'
  );

  runtime = replaceOnce(
    runtime,
    "      this.events = new Map(); this.globals = {}; this.timers = new Map(); this.sounds = new Map(); this.turtleCommands = []; this.gridVisible = false;\n",
    "      this.events = new Map(); this.globals = {}; this.timers = new Map(); this.sounds = new Map(); this.turtleCommands = []; this.gridVisible = false; this.activeConversation = null;\n",
    'Engine conversation state'
  );

  runtime = replaceOnce(
    runtime,
    "      this.elapsed = 0; this.frameCount = 0; this.fps = 0; this._fpsFrames = 0; this._fpsTime = 0; this._inFrameUpdate = false; this._inDrawCallback = false;\n",
    "      this.elapsed = 0; this.frameCount = 0; this.fps = 0; this._fpsFrames = 0; this._fpsTime = 0; this._inFrameUpdate = false; this._inDrawCallback = false; this.activeConversation = null;\n",
    'reset conversation state on run'
  );

  const methods = [
    '    raycast2D(origin, angle, maxDistance = 400, options = {}) {',
    '      if (!origin || !Number.isFinite(Number(origin.x)) || !Number.isFinite(Number(origin.y))) return null;',
    '      const ox = Number(origin.x), oy = Number(origin.y);',
    '      let dx, dy;',
    '      if (angle && typeof angle === "object") { dx = Number(angle.x); dy = Number(angle.y); }',
    '      else { const radians = Number(angle || 0) * Math.PI / 180; dx = Math.cos(radians); dy = Math.sin(radians); }',
    '      const length = Math.hypot(dx, dy);',
    '      if (!Number.isFinite(length) || length < 1e-8) return null;',
    '      dx /= length; dy /= length;',
    '      const max = Math.max(0, Number(maxDistance) || 0);',
    '      const ignored = new Set(Array.isArray(options.ignore) ? options.ignore : (options.ignore ? [options.ignore] : []));',
    '      let closest = null;',
    '      for (const object of this.objects) {',
    '        if (object === origin || object.destroyed || (!object.visible && !options.includeInvisible) || ignored.has(object)) continue;',
    '        if (options.tag && object.tag !== options.tag && object.kind !== options.tag) continue;',
    '        if (typeof options.filter === "function" && !options.filter(object)) continue;',
    '        const w = Math.abs(Number(object.width) * Number(object.scaleX || 1)) / 2;',
    '        const h = Math.abs(Number(object.height) * Number(object.scaleY || 1)) / 2;',
    '        const radians = Number(object.rotation || 0) * Math.PI / 180;',
    '        const cosine = Math.abs(Math.cos(radians)), sine = Math.abs(Math.sin(radians));',
    '        const halfW = cosine * w + sine * h, halfH = sine * w + cosine * h;',
    '        const bounds = { left: object.x - halfW, right: object.x + halfW, top: object.y - halfH, bottom: object.y + halfH };',
    '        let near = 0, far = max, valid = true;',
    '        const axes = [{ start: ox, dir: dx, min: bounds.left, max: bounds.right }, { start: oy, dir: dy, min: bounds.top, max: bounds.bottom }];',
    '        for (const axis of axes) {',
    '          if (Math.abs(axis.dir) < 1e-9) { if (axis.start < axis.min || axis.start > axis.max) { valid = false; break; } continue; }',
    '          let a = (axis.min - axis.start) / axis.dir, b = (axis.max - axis.start) / axis.dir;',
    '          if (a > b) { const swap = a; a = b; b = swap; }',
    '          near = Math.max(near, a); far = Math.min(far, b);',
    '          if (far < near) { valid = false; break; }',
    '        }',
    '        if (!valid || far < 0 || near > max) continue;',
    '        const distance = Math.max(0, near);',
    '        if (!closest || distance < closest.distance) closest = { object, x: ox + dx * distance, y: oy + dy * distance, distance };',
    '      }',
    '      return closest;',
    '    }',
    '    startConversation(target, actor = null) {',
    '      if (typeof target === "string") target = this.getObject(target);',
    '      if (!target || target.destroyed) return null;',
    '      const raw = target.dialogue && target.dialogue.length ? target.dialogue : [target.interactionText || target.name || "Hola."];',
    '      const lines = (Array.isArray(raw) ? raw : [raw]).map(String);',
    '      this.activeConversation = { target, actor, lines, index: 0, line: lines[0] || "" };',
    '      this.emit("conversation:start", this.activeConversation);',
    '      return this.activeConversation;',
    '    }',
    '    nextDialogue() {',
    '      const conversation = this.activeConversation;',
    '      if (!conversation) return null;',
    '      conversation.index += 1;',
    '      if (conversation.index >= conversation.lines.length) { this.endConversation(); return null; }',
    '      conversation.line = conversation.lines[conversation.index];',
    '      this.emit("conversation:line", conversation);',
    '      return conversation;',
    '    }',
    '    endConversation() {',
    '      if (!this.activeConversation) return false;',
    '      const previous = this.activeConversation;',
    '      this.activeConversation = null;',
    '      this.emit("conversation:end", previous);',
    '      return true;',
    '    }',
    '    interact(target, actor = null) {',
    '      if (typeof target === "string") target = this.getObject(target);',
    '      if (!target || target.destroyed) return false;',
    '      this.emit("interact", { target, actor });',
    '      if ((target.dialogue && target.dialogue.length) || target.interactionText) return this.startConversation(target, actor);',
    '      if (typeof target.onInteract === "function") { try { target.onInteract(actor); } catch (error) { this.logError(error); } }',
    '      return true;',
    '    }',
    ''
  ].join('\n');
  if (!runtime.includes('    raycast2D(origin, angle, maxDistance = 400, options = {}) {')) {
    runtime = replaceOnce(runtime, '    createAPI() {\n', methods + '    createAPI() {\n', '2D raycast helper and interaction methods');
  }

  const oldEnemy = "        createEnemy: (options = {}) => engine.createObject({ color: '#fb7185', tag: 'enemy', collider: 'circle', ...options }),\n";
  const newEntityApi = [
    "        createEnemy: (options = {}) => engine.createObject({ color: '#fb7185', tag: 'enemy', kind: 'enemy', collider: 'circle', ...options }),",
    "        createAlly: (options = {}) => engine.createObject({ color: '#34d399', tag: 'ally', kind: 'ally', collider: 'circle', ...options }),",
    "        createProp: (options = {}) => engine.createObject({ color: '#94a3b8', tag: 'prop', kind: 'prop', static: true, solid: true, collider: 'rectangle', ...options }),",
    "        createNPC: (options = {}) => engine.createObject({ color: '#a78bfa', tag: 'npc', kind: 'npc', collider: 'circle', ...options }),",
    "        createEntity: (kind, options = {}) => {",
    "          const presets = { enemy: { color: '#fb7185', collider: 'circle' }, object: { color: '#facc15' }, prop: { color: '#94a3b8', static: true, solid: true, collider: 'rectangle' }, ally: { color: '#34d399', collider: 'circle' }, npc: { color: '#a78bfa', collider: 'circle' } };",
    "          return engine.createObject({ ...(presets[kind] || {}), ...options, kind, tag: options.tag || kind });",
    "        },",
    "        createConversation: (target, lines) => {",
    "          const entity = typeof target === 'string' ? engine.getObject(target) : target;",
    "          if (!entity || entity.destroyed) return null;",
    "          entity.dialogue = (Array.isArray(lines) ? lines : [lines]).map(String);",
    "          return entity;",
    "        },",
    "        raycast2D: (origin, angle, distance, options) => engine.raycast2D(origin, angle, distance, options),",
    "        interact: (target, actor) => engine.interact(target, actor),",
    "        nextDialogue: () => engine.nextDialogue(),",
    "        endConversation: () => engine.endConversation(),",
    ''
  ].join('\n') + '\n';
  if (!runtime.includes('createAlly: (options = {})')) {
    runtime = replaceOnce(runtime, oldEnemy, newEntityApi, 'entity helper API');
  }
  return runtime;
});

// Show short in-game dialogue overlay in screen space.
patchText(path.join(engineDir, 'renderer.js'), function (renderer) {
  const anchor = '      if (e.hudCallback) { ctx.save(); try { e.hudCallback(ctx, e); } catch (error) { e.logError(error); } ctx.restore(); }\n';
  const dialogueOverlay = [
    '      if (e.activeConversation) {',
    '        const conversation = e.activeConversation;',
    '        const boxHeight = Math.min(104, Math.max(72, e.canvas.height - 32));',
    '        const boxY = e.canvas.height - boxHeight - 14;',
    '        ctx.save();',
    '        ctx.fillStyle = "rgba(8, 15, 26, 0.94)"; ctx.fillRect(18, boxY, e.canvas.width - 36, boxHeight);',
    '        ctx.strokeStyle = "#59b8ec"; ctx.lineWidth = 2; ctx.strokeRect(18, boxY, e.canvas.width - 36, boxHeight);',
    '        ctx.textAlign = "left"; ctx.textBaseline = "top";',
    '        ctx.fillStyle = "#80d4ff"; ctx.font = "bold 13px system-ui";',
    '        ctx.fillText(String(conversation.target && conversation.target.name || "Conversación"), 34, boxY + 12);',
    '        ctx.fillStyle = "#f0f5fb"; ctx.font = "13px system-ui";',
    '        ctx.fillText(String(conversation.line || "").slice(0, 150), 34, boxY + 36);',
    '        ctx.fillStyle = "#91a5bd"; ctx.font = "10px system-ui";',
    '        ctx.fillText("Pulsa E para continuar · nextDialogue()", 34, boxY + boxHeight - 18);',
    '        ctx.restore();',
    '      }'
  ].join('\n');
  if (!renderer.includes('if (e.activeConversation)')) renderer = replaceOnce(renderer, anchor, anchor + dialogueOverlay + '\n', 'conversation HUD overlay');
  return renderer;
});

// GIMP remains a separately installed application; GameForge safely hands it an exported PNG.
patchText(path.join(electronDir, 'main.cjs'), function (main) {
  main = replaceOnce(
    main,
    "const { app, BrowserWindow, shell } = require('electron');\n",
    "const { app, BrowserWindow, shell, ipcMain, dialog } = require('electron');\n" +
      "const fs = require('node:fs');\n" +
      "const { spawn, spawnSync } = require('node:child_process');\n",
    'Electron IPC imports'
  );
  main = replaceOnce(
    main,
    '      webSecurity: true\n',
    "      webSecurity: true,\n      preload: path.join(__dirname, 'preload.cjs')\n",
    'Electron preload path'
  );

  const launcher = [
    'function findGimpExecutable() {',
    '  const roots = [process.env.ProgramFiles, process.env["ProgramFiles(x86)"], process.env.LOCALAPPDATA].filter(Boolean);',
    '  const candidates = [process.env.GIMP_EXECUTABLE, ...roots.flatMap((root) => [',
    '    path.join(root, "GIMP 3", "bin", "gimp-3.0.exe"),',
    '    path.join(root, "GIMP 3", "bin", "gimp.exe"),',
    '    path.join(root, "GIMP 2", "bin", "gimp-2.10.exe"),',
    '    path.join(root, "GIMP 2.10", "bin", "gimp-2.10.exe"),',
    '    path.join(root, "Programs", "GIMP 3", "bin", "gimp-3.0.exe")',
    '  ])].filter(Boolean);',
    '  for (const candidate of candidates) {',
    '    try { if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate; } catch {}',
    '  }',
    '  const command = process.platform === "win32" ? "where.exe" : "which";',
    '  const names = process.platform === "win32" ? ["gimp-3.0.exe", "gimp-2.10.exe", "gimp.exe"] : ["gimp", "gimp-3.0"];',
    '  for (const name of names) {',
    '    try {',
    '      const result = spawnSync(command, [name], { encoding: "utf8", windowsHide: true });',
    '      if (result.status === 0 && result.stdout.trim()) {',
    '        const candidate = result.stdout.trim().split(/\\r?\\n/)[0];',
    '        if (fs.existsSync(candidate)) return candidate;',
    '      }',
    '    } catch {}',
    '  }',
    '  return null;',
    '}',
    '',
    'ipcMain.handle("gameforge:open-in-gimp", async (_event, dataUrl) => {',
    '  const match = /^data:image\\/png;base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ""));',
    '  if (!match || match[1].length > 64 * 1024 * 1024) return { ok: false, message: "Se necesita un PNG válido de menos de 48 MB." };',
    '  const png = Buffer.from(match[1], "base64");',
    '  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);',
    '  if (png.length < 8 || !png.subarray(0, 8).equals(signature)) return { ok: false, message: "El archivo exportado no contiene una cabecera PNG válida." };',
    '  const folder = path.join(app.getPath("temp"), "GameForge2D", "gimp-exports");',
    '  fs.mkdirSync(folder, { recursive: true });',
    '  const imagePath = path.join(folder, "GameForge-" + Date.now() + ".png");',
    '  fs.writeFileSync(imagePath, png);',
    '  let executable = findGimpExecutable();',
    '  if (!executable) {',
    '    const selection = await dialog.showOpenDialog({',
    '      title: "Selecciona la aplicación GIMP",',
    '      properties: ["openFile"]',
    '    });',
    '    if (selection.canceled || !selection.filePaths || !selection.filePaths[0]) {',
    '      return { ok: false, cancelled: true, message: "No se seleccionó GIMP. El PNG se guardó en: " + imagePath };',
    '    }',
    '    executable = selection.filePaths[0];',
    '    if (!fs.existsSync(executable) || !fs.statSync(executable).isFile()) {',
    '      return { ok: false, message: "El archivo seleccionado no existe o no es ejecutable." };',
    '    }',
    '  }',
    '  try {',
    '    await new Promise((resolve, reject) => {',
    '      const child = spawn(executable, [imagePath], { detached: true, stdio: "ignore", windowsHide: false });',
    '      child.once("error", reject);',
    '      child.once("spawn", () => { child.unref(); resolve(); });',
    '    });',
    '  } catch (error) {',
    '    return { ok: false, message: "No se pudo iniciar GIMP: " + error.message + ". El PNG está guardado en: " + imagePath };',
    '  }',
    '  return { ok: true, message: "PNG abierto en GIMP.", path: imagePath };',
    '});',
    ''
  ].join('\n'); 
  if (!main.includes('ipcMain.handle("gameforge:open-in-gimp"')) {
    main = replaceOnce(main, 'app.whenReady().then(() => {\n', launcher + 'app.whenReady().then(() => {\n', 'GIMP launcher IPC');
  }
  return main;
});

// Add 2D hit-test and conversation coverage to engine tests.
patchText(path.join(testsDir, 'test-engine.cjs'), function (tests) {
  const marker = "console.log('PASS: engine startup, WASD, input state, solid collision, textures, animation, Turtle API, scenes, standalone HTML execution and escaping.');";
  const additions = [
    '// Entity helpers and short conversations.',
    'const rayEngine = new GameForge.Engine({ canvas: new FakeCanvas() });',
    'const rayAPI = rayEngine.createAPI();',
    "const rayOrigin = rayEngine.createObject({ name: 'Rayo', x: 100, y: 100, width: 10, height: 10 });",
    "const rayEnemy = rayAPI.createEnemy({ name: 'Guardia', x: 180, y: 100, width: 20, height: 20 });",
    "const rayProp = rayAPI.createProp({ name: 'Caja', x: 260, y: 100, width: 24, height: 24 });",
    "assert.strictEqual(rayEnemy.kind, 'enemy');",
    "assert.strictEqual(rayProp.kind, 'prop');",
    'const rayHit = rayAPI.raycast2D(rayOrigin, 0, 220);',
    "assert(rayHit && rayHit.object === rayEnemy, 'raycast2D should return the nearest object on the ray');",
    "assert(Math.abs(rayHit.distance - 70) < 0.001, 'raycast2D should report the distance to the first hit');",
    "assert.strictEqual(rayAPI.raycast2D(rayOrigin, 0, 40), null, 'raycast2D should respect its maximum distance');",
    "const rayAlly = rayAPI.createAlly({ name: 'Aliado', x: 130, y: 170, dialogue: ['Hola', 'Adiós'] });",
    "assert.strictEqual(rayAlly.kind, 'ally');",
    'const firstLine = rayAPI.interact(rayAlly, rayOrigin);',
    "assert.strictEqual(firstLine.line, 'Hola', 'interacting with a character should start its conversation');",
    "assert.strictEqual(rayAPI.nextDialogue().line, 'Adiós', 'nextDialogue should advance the conversation');",
    "assert.strictEqual(rayAPI.nextDialogue(), null, 'conversation should finish after its last line');",
    'rayAPI.createConversation(rayAlly, ["Nueva frase"]);',
    "assert.strictEqual(rayAPI.interact(rayAlly, rayOrigin).line, 'Nueva frase', 'createConversation should replace an NPC dialogue');",
    'rayAPI.endConversation();',
    ''
  ].join('\n');
  if (!tests.includes('Entity helpers and short conversations.')) {
    tests = replaceOnce(tests, marker, additions + marker, '2D raycast unit tests');
  }
  return tests;
});

// Check the preload bridge and non-blocking close behavior.
patchText(path.join(testsDir, 'test-desktop-build.cjs'), function (tests) {
  const marker = "console.log('PASS: GameForge desktop app is configured to produce its own Windows installer EXE and portable EXE.');";
  const additions = [
    "assert(fs.existsSync(path.join(root, 'electron/preload.cjs')));",
    "assert(electronMain.includes(\"preload: path.join(__dirname, 'preload.cjs')\"));",
    "assert(electronMain.includes('gameforge:open-in-gimp'));",
    "assert(electronMain.includes('findGimpExecutable'));",
    "assert(electronMain.includes('dialog.showOpenDialog'), 'GIMP integration should provide executable selection');",
    "assert(electronMain.includes('cabecera PNG válida'), 'GIMP integration should validate PNG data');",
    "const editorMain = fs.readFileSync(path.join(root, 'app/main.js'), 'utf8');",
    "assert(editorMain.includes('if (isDirty) saveProject()'), 'closing the editor should auto-save instead of cancelling window close');",
    "assert(!editorMain.includes('event.preventDefault(); event.returnValue'), 'beforeunload must not block the X close button');",
    ''
  ].join('\n');
  if (!tests.includes('closing the editor should auto-save')) tests = replaceOnce(tests, marker, additions + marker, 'window close tests');
  return tests;
});

// Add the layered drawing module to the standard project test commands.
patchText(path.join(sourceRoot, 'package.json'), function (packageText) {
  const pkg = JSON.parse(packageText);
  if (!pkg.scripts.test.includes('test-image-editor.cjs')) pkg.scripts.test += ' && node tests/test-image-editor.cjs';
  if (!pkg.scripts.check.includes('app/image-editor.js')) pkg.scripts.check += ' && node --check app/image-editor.js';
  if (!pkg.scripts.check.includes('electron/preload.cjs')) pkg.scripts.check += ' && node --check electron/preload.cjs';
  return JSON.stringify(pkg, null, 2) + '\n';
});

// Keep feature documentation in the extracted source tree.
patchText(path.join(sourceRoot, 'README.md'), function (readme) {
  if (readme.includes('## Graphics, 2D hit testing and window closing')) return readme;
  const section = [
    '',
    '## Graphics, 2D hit testing and window closing',
    '',
    '- Layered raster editor: pencil, eraser, line, rectangle, ellipse, fill, eyedropper, PNG/JPG/WebP import and PNG export.',
    '- GIMP hand-off: the Open in GIMP action opens the composite PNG in a locally installed copy of GIMP. GIMP itself is not bundled with GameForge.',
    '- 2D hit testing: raycast2D(origin, angle, distance) returns the first object hit, impact point and distance, with optional tag filters. This is not the separate RayCast.js 3D project.',
    '- Entity helpers: createEnemy, createObject, createProp, createAlly, createNPC, createConversation, interact and nextDialogue.',
    '- Window close: the desktop editor saves local changes during the unload event without cancelling the X close button.',
    ''
  ].join('\n');
  const anchor = '\n## Language support\n';
  return readme.includes(anchor) ? readme.replace(anchor, section + anchor) : readme + section;
});

console.log('Applied 2D hit testing, entity interactions, GIMP PNG hand-off, and desktop close fixes.');
