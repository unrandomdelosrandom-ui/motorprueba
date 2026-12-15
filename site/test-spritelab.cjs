'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

class FakeContext {
  constructor(canvas) { this.canvas = canvas; this.operations = []; this.imageSmoothingEnabled = true; }
  clearRect(...args) { this.operations.push(['clearRect', ...args]); }
  drawImage(...args) { this.operations.push(['drawImage', ...args]); }
  fillRect(...args) { this.operations.push(['fillRect', ...args]); }
}

class FakeElement {
  constructor(tag = 'div', id = '') {
    this.tagName = tag.toUpperCase();
    this.id = id;
    this.width = 32;
    this.height = 32;
    this.value = id === 'sprite-color' ? '#202060' : id === 'sprite-brush' ? '1' : '';
    this.children = [];
    this.listeners = {};
    this.dataset = {};
    this.className = '';
    this.download = '';
    this.href = '';
    this.style = {};
    this.classList = {
      toggle: () => {},
      add: () => {},
      remove: () => {}
    };
  }
  set textContent(value) {
    this._textContent = String(value);
    this.children = [];
  }
  get textContent() { return this._textContent || ''; }
  addEventListener(name, handler) {
    (this.listeners[name] ||= []).push(handler);
  }
  dispatch(name, event = {}) {
    for (const handler of this.listeners[name] || []) {
      handler({ preventDefault() {}, pointerId: 1, clientX: 160, clientY: 160, ...event });
    }
  }
  click() { this.dispatch('click'); }
  append(...items) { this.children.push(...items); }
  appendChild(item) { this.children.push(item); return item; }
  getContext() { return this._context ||= new FakeContext(this); }
  getBoundingClientRect() { return { left: 0, top: 0, width: 320, height: 320 }; }
  setPointerCapture() {}
  toDataURL() { return 'data:image/png;base64,ZmFrZQ=='; }
}

const page = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const start = page.indexOf('  // SpriteLab — pixel editor and horizontal PNG spritesheet exporter.');
const end = page.indexOf('  // Screensaver', start);
assert(start >= 0 && end > start, 'SpriteLab runtime block should exist in the website');

const ids = [
  'sprite-canvas', 'sprite-preview', 'sprite-frame-list', 'sprite-count',
  'sprite-color', 'sprite-brush', 'sprite-play', 'sprite-clear',
  'sprite-add', 'sprite-duplicate', 'sprite-delete', 'sprite-export'
];
const elements = Object.fromEntries(ids.map((id) => {
  const tag = id.includes('canvas') || id === 'sprite-preview' ? 'canvas' : 'div';
  return [id, new FakeElement(tag, id)];
}));
const toolButtons = ['pen', 'eraser'].map((tool) => {
  const button = new FakeElement('button');
  button.dataset.spriteTool = tool;
  return button;
});
const createdLinks = [];
const document = {
  getElementById: (id) => elements[id] || null,
  createElement: (tag) => {
    const element = new FakeElement(tag);
    if (tag === 'a') createdLinks.push(element);
    return element;
  },
  querySelectorAll: (selector) => selector === '[data-sprite-tool]' ? toolButtons : []
};
const intervals = new Map();
let nextTimer = 1;
const window = { addEventListener() {} };
const $ = (id) => document.getElementById(id);
vm.runInNewContext(page.slice(start, end), {
  document,
  $,
  window,
  setInterval(callback) { const id = nextTimer++; intervals.set(id, callback); return id; },
  clearInterval(id) { intervals.delete(id); }
});

assert.equal(elements['sprite-count'].textContent, '1 frame', 'editor starts with one frame');
elements['sprite-canvas'].dispatch('pointerdown', { clientX: 160, clientY: 160 });
elements['sprite-canvas'].dispatch('pointermove', { clientX: 180, clientY: 180 });
elements['sprite-canvas'].dispatch('pointerup');
assert(
  elements['sprite-canvas'].getContext().operations.some((operation) => operation[0] === 'fillRect'),
  'pointer drawing should paint pixels'
);

elements['sprite-add'].click();
assert.equal(elements['sprite-count'].textContent, '2 frames', 'new frame should be added');
elements['sprite-duplicate'].click();
assert.equal(elements['sprite-count'].textContent, '3 frames', 'active frame should be duplicated');
elements['sprite-delete'].click();
assert.equal(elements['sprite-count'].textContent, '2 frames', 'selected frame should be deleted');
assert.equal(elements['sprite-frame-list'].children.length, 2, 'frame strip should show the remaining frames');

elements['sprite-play'].click();
assert.equal(intervals.size, 1, 'preview should start an animation timer');
const previewTick = [...intervals.values()][0];
previewTick();
assert(elements['sprite-preview'].getContext().operations.some((operation) => operation[0] === 'drawImage'), 'preview should render frames');
elements['sprite-play'].click();
assert.equal(intervals.size, 0, 'preview should stop when clicked again');

elements['sprite-export'].click();
assert.equal(createdLinks.length, 1, 'export should create a download link');
assert.equal(createdLinks[0].download, 'spritesheet.png', 'export should be a PNG spritesheet download');
assert.match(createdLinks[0].href, /^data:image\/png;base64,/, 'export should generate a PNG data URL');

console.log('PASS: SpriteLab drawing, frame management, preview and spritesheet PNG export.');
