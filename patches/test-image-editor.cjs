const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const assert = require('node:assert/strict');

class FakeContext {
  constructor(canvas) { this.canvas = canvas; this.imageSmoothingEnabled = false; }
  clearRect() {} drawImage() {} save() {} restore() {} beginPath() {} moveTo() {} lineTo() {}
  stroke() {} fill() {} fillRect() {} rect() {} ellipse() {} putImageData() {}
  getImageData() { return { data: new Uint8ClampedArray(this.canvas.width * this.canvas.height * 4) }; }
}
class FakeElement {
  constructor(id = '') {
    this.id = id; this.value = id === 'image-color' ? '#66c7ff' : id === 'image-brush-size' ? '4' : id === 'image-layer-opacity' ? '100' : id === 'image-name' ? 'poster' : '';
    this.dataset = {}; this.listeners = {}; this.children = []; this.width = 512; this.height = 512;
    this.classList = { toggle() {}, add() {}, remove() {} };
  }
  set innerHTML(value) { this._innerHTML = value; this.children = []; }
  get innerHTML() { return this._innerHTML || ''; }
  addEventListener(name, fn) { (this.listeners[name] ||= []).push(fn); }
  click(event = {}) { for (const fn of this.listeners.click || []) fn({ preventDefault() {}, ...event }); }
  dispatch(name, event = {}) { for (const fn of this.listeners[name] || []) fn({ preventDefault() {}, ...event }); }
  append(...nodes) { this.children.push(...nodes); }
  appendChild(node) { this.children.push(node); return node; }
  getContext() { return this._ctx ||= new FakeContext(this); }
  getBoundingClientRect() { return { left: 0, top: 0, width: 512, height: 512 }; }
  setPointerCapture() {}
  toDataURL() { return 'data:image/png;base64,iVBORw0KGgo='; }
}
const ids = [
  'image-canvas','image-layer-list','image-layer-count','image-layer-add','image-layer-delete',
  'image-layer-opacity','image-color','image-brush-size','image-name','image-import-btn',
  'image-import-input','image-export-btn','image-gimp-btn','image-clear-btn'
];
const elements = Object.fromEntries(ids.map((id) => [id, new FakeElement(id)]));
const tools = ['pen','eraser','line','rect','ellipse','fill','eyedropper'].map((name) => {
  const button = new FakeElement(); button.dataset.imageTool = name; return button;
});
global.window = global;
global.document = {
  getElementById: (id) => elements[id],
  createElement: (tag) => new FakeElement(tag),
  querySelectorAll: (selector) => selector === '[data-image-tool]' ? tools : []
};
global.FileReader = class {
  readAsDataURL() { this.result = 'data:image/png;base64,iVBORw0KGgo='; this.onload?.(); }
};
global.Image = class {
  constructor() { this.width = 64; this.height = 64; }
  set src(value) { this._src = value; this.onload?.(); }
  get src() { return this._src; }
};
vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'app', 'image-editor.js'), 'utf8'));
let exported = null;
let opened = null;
const editor = GFGimpEditor.install({
  onExport: (asset) => { exported = asset; },
  onOpenGimp: (data) => { opened = data; }
});
assert.equal(editor.getLayerCount(), 1, 'image editor should start with one layer');
elements['image-layer-add'].click();
assert.equal(editor.getLayerCount(), 2, 'image editor should add a layer');
assert.equal(elements['image-layer-list'].children.length, 2, 'layer panel should render both layers');
const canvas = elements['image-canvas'];
canvas.dispatch('pointerdown', { pointerId: 1, clientX: 120, clientY: 120 });
canvas.dispatch('pointermove', { pointerId: 1, clientX: 170, clientY: 170 });
canvas.dispatch('pointerup', { pointerId: 1, clientX: 170, clientY: 170 });
elements['image-export-btn'].click();
assert(exported && exported.type === 'image' && exported.mime === 'image/png', 'image editor should export a PNG asset');
elements['image-gimp-btn'].click();
assert.equal(opened, 'data:image/png;base64,iVBORw0KGgo=', 'GIMP bridge should receive the composite PNG');
elements['image-layer-delete'].click();
assert.equal(editor.getLayerCount(), 1, 'image editor should remove the selected layer');
editor.open();
console.log('PASS: layered raster editor, drawing, PNG export and GIMP handoff.');
