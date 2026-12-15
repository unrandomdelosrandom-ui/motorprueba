#!/usr/bin/env node
'use strict';

// Applies the maintained renderer optimization to the source archive after extraction.
const fs = require('node:fs');
const path = require('node:path');

const sourceRoot = process.argv[2];
if (!sourceRoot) {
  console.error('Usage: node scripts/apply-viewport-culling.cjs <path-to-GameForge2D/gameforge2d>');
  process.exit(2);
}

const resolvedRoot = path.resolve(sourceRoot);
const rendererPath = path.join(resolvedRoot, 'engine', 'renderer.js');
const testPath = path.join(resolvedRoot, 'tests', 'test-engine.cjs');

function readRequired(file) {
  if (!fs.existsSync(file)) throw new Error('Required source file not found: ' + file);
  return fs.readFileSync(file, 'utf8');
}

let renderer = readRequired(rendererPath);
let tests = readRequired(testPath);

const methods = [
  '    // Convert the camera visible screen rectangle into world coordinates.',
  '    getViewportBounds() {',
  '      const { engine } = this;',
  '      const camera = engine.camera;',
  '      const canvasWidth = Number(engine.canvas.width);',
  '      const canvasHeight = Number(engine.canvas.height);',
  '      const cameraX = Number(camera.x);',
  '      const cameraY = Number(camera.y);',
  '      const rawZoom = Number(camera.zoom);',
  '      const zoom = Number.isFinite(rawZoom) && Math.abs(rawZoom) > Number.EPSILON ? Math.abs(rawZoom) : 1;',
  '',
  '      if (![canvasWidth, canvasHeight, cameraX, cameraY].every(Number.isFinite)) {',
  '        return { left: -Infinity, top: -Infinity, right: Infinity, bottom: Infinity };',
  '      }',
  '',
  '      const halfWidth = canvasWidth / (2 * zoom);',
  '      const halfHeight = canvasHeight / (2 * zoom);',
  '      return {',
  '        left: cameraX - halfWidth,',
  '        top: cameraY - halfHeight,',
  '        right: cameraX + halfWidth,',
  '        bottom: cameraY + halfHeight',
  '      };',
  '    }',
  '',
  '    // Use rotated and scaled sprite bounds so partially visible objects are kept.',
  '    isObjectInViewport(object, viewport = this.getViewportBounds()) {',
  '      if (!viewport) return true;',
  '',
  '      const x = Number(object.x);',
  '      const y = Number(object.y);',
  '      const width = Number(object.width);',
  '      const height = Number(object.height);',
  '      const scaleX = Number(object.scaleX ?? 1);',
  '      const scaleY = Number(object.scaleY ?? 1);',
  '      const rotation = Number(object.rotation ?? 0);',
  '      const { left, top, right, bottom } = viewport;',
  '',
  '      // Fail open for malformed objects/viewports instead of hiding them unexpectedly.',
  '      if (![x, y, width, height, scaleX, scaleY, rotation, left, top, right, bottom].every(Number.isFinite)) {',
  '        return true;',
  '      }',
  '',
  '      const halfWidth = Math.abs(width * scaleX) / 2;',
  '      const halfHeight = Math.abs(height * scaleY) / 2;',
  '      const angle = rotation * Math.PI / 180;',
  '      const cos = Math.abs(Math.cos(angle));',
  '      const sin = Math.abs(Math.sin(angle));',
  '      const rotatedHalfWidth = cos * halfWidth + sin * halfHeight;',
  '      const rotatedHalfHeight = sin * halfWidth + cos * halfHeight;',
  '',
  '      return x + rotatedHalfWidth >= left &&',
  '        x - rotatedHalfWidth <= right &&',
  '        y + rotatedHalfHeight >= top &&',
  '        y - rotatedHalfHeight <= bottom;',
  '    }',
  '',
].join('\n');

const renderLoop = [
  '      const viewport = this.getViewportBounds();',
  '      if (e.gridVisible) this.drawGrid();',
  '      for (const object of e.objects) {',
  '        if (!object.destroyed && object.visible && this.isObjectInViewport(object, viewport)) {',
  '          this.drawObject(object);',
  '        }',
  '      }'
].join('\n');

const oldRenderLoop = [
  '      if (e.gridVisible) this.drawGrid();',
  '      for (const object of e.objects) if (!object.destroyed && object.visible) this.drawObject(object);'
].join('\n');

if (!renderer.includes('isObjectInViewport(object, viewport = this.getViewportBounds())')) {
  if (!renderer.includes('    drawGrid() {\n')) throw new Error('Cannot find Renderer.drawGrid() insertion point.');
  if (!renderer.includes(oldRenderLoop)) throw new Error('Cannot find the original object render loop.');
  renderer = renderer.replace('    drawGrid() {\n', methods + '    drawGrid() {\n');
  renderer = renderer.replace(oldRenderLoop, renderLoop);
}

const testMarker = '// VIEWPORT_CULLING_TESTS';
const testAnchor = "assert.strictEqual(drawImageCalls.at(-1)[0], sprite.animations.get('walk').image, 'renderer should draw the animation source texture');";
const cullingTests = [
  '',
  '',
  '// VIEWPORT_CULLING_TESTS',
  '// Fully off-screen objects are skipped; partially visible and rotated objects stay visible.',
  'const cullingEngine = new GameForge.Engine({ canvas: new FakeCanvas() });',
  "cullingEngine.assets['cull-inside.png'] = 'data:image/png;base64,AA==';",
  "cullingEngine.assets['cull-outside.png'] = 'data:image/png;base64,AA==';",
  "cullingEngine.assets['cull-edge.png'] = 'data:image/png;base64,AA==';",
  "cullingEngine.assets['cull-rotated.png'] = 'data:image/png;base64,AA==';",
  "cullingEngine.assets['cull-zoom.png'] = 'data:image/png;base64,AA==';",
  "const inView = cullingEngine.createSprite('cull-inside.png', 480, 270, { width: 40, height: 40 });",
  "const offScreen = cullingEngine.createSprite('cull-outside.png', 1400, 900, { width: 40, height: 40 });",
  "const edgeSprite = cullingEngine.createSprite('cull-edge.png', 980, 270, { width: 60, height: 40 });",
  "const rotatedSprite = cullingEngine.createSprite('cull-rotated.png', 990, 270, { width: 50, height: 100, rotation: 45 });",
  '',
  'drawImageCalls.length = 0;',
  'cullingEngine.renderer.render();',
  'let renderedImages = new Set(drawImageCalls.map((call) => call[0]));',
  "assert(renderedImages.has(inView._image), 'objects inside the camera viewport should render');",
  "assert(!renderedImages.has(offScreen._image), 'objects completely outside the camera viewport should not render');",
  "assert(renderedImages.has(edgeSprite._image), 'objects that are only partly visible should still render');",
  "assert(renderedImages.has(rotatedSprite._image), 'rotated bounds that overlap the viewport should still render');",
  "assert(cullingEngine.objects.includes(offScreen) && !offScreen.destroyed, 'culling must not remove or destroy off-screen objects');",
  '',
  'cullingEngine.camera.setZoom(2);',
  "const outsideAfterZoom = cullingEngine.createSprite('cull-zoom.png', 780, 270, { width: 40, height: 40 });",
  'drawImageCalls.length = 0;',
  'cullingEngine.renderer.render();',
  'renderedImages = new Set(drawImageCalls.map((call) => call[0]));',
  "assert(!renderedImages.has(outsideAfterZoom._image), 'culling should respect the camera zoom level');",
  ''
].join('\n');

if (!tests.includes(testMarker)) {
  if (!tests.includes(testAnchor)) throw new Error('Cannot find the sprite-rendering test insertion point.');
  tests = tests.replace(testAnchor, testAnchor + cullingTests);
}

fs.writeFileSync(rendererPath, renderer);
fs.writeFileSync(testPath, tests);
console.log('Applied viewport culling: off-screen game objects are skipped during rendering; tests added.');
