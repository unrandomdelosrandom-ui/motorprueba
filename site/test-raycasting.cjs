'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

class FakeContext {
  constructor(canvas) { this.canvas = canvas; this.operations = []; }
  fillRect(...args) { this.operations.push(['fillRect', ...args]); }
  beginPath() { this.operations.push(['beginPath']); }
  arc(...args) { this.operations.push(['arc', ...args]); }
  fill() { this.operations.push(['fill']); }
  stroke() { this.operations.push(['stroke']); }
  moveTo(...args) { this.operations.push(['moveTo', ...args]); }
  lineTo(...args) { this.operations.push(['lineTo', ...args]); }
}

class FakeCanvas {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.listeners = {};
    this.context = new FakeContext(this);
  }
  getContext() { return this.context; }
  addEventListener(name, callback) { (this.listeners[name] ||= []).push(callback); }
}

class FakeButton {
  constructor(key) { this.dataset = { rayKey: key }; this.listeners = {}; }
  addEventListener(name, callback) { (this.listeners[name] ||= []).push(callback); }
  setPointerCapture() {}
  dispatch(name, event = {}) {
    for (const callback of this.listeners[name] || []) {
      callback({ preventDefault() {}, pointerId: 1, ...event });
    }
  }
}

const page = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const start = page.indexOf('  // Neutral 3D raycasting maze demo.');
const end = page.indexOf('  // SpriteLab — pixel editor and horizontal PNG spritesheet exporter.', start);
assert(start >= 0 && end > start, 'The independent 3D raycasting demo should be present');

const elements = {
  'raycast-canvas': new FakeCanvas(640, 360),
  'raycast-map': new FakeCanvas(160, 128),
  'raycast-status': { textContent: '' }
};
const buttons = ['w', 'ArrowLeft', 's', 'ArrowRight'].map((key) => new FakeButton(key));
const documentListeners = {};
const document = {
  addEventListener(name, callback) { (documentListeners[name] ||= []).push(callback); },
  querySelectorAll(selector) { return selector === '[data-ray-key]' ? buttons : []; }
};
const windowListeners = {};
const window = { addEventListener(name, callback) { (windowListeners[name] ||= []).push(callback); } };
const timers = new Map();
let timerId = 1;
const $ = (id) => elements[id] || null;

vm.runInNewContext(page.slice(start, end), {
  document,
  window,
  $,
  Math,
  setInterval(callback) { const id = timerId++; timers.set(id, callback); return id; },
  clearInterval(id) { timers.delete(id); }
});

const view = elements['raycast-canvas'].context;
const map = elements['raycast-map'].context;
assert(view.operations.filter((op) => op[0] === 'fillRect').length > 100, 'The 3D view should draw a wall column for many screen pixels');
assert(map.operations.some((op) => op[0] === 'fillRect'), 'The minimap should draw its map cells');
assert.match(elements['raycast-status'].textContent, /X 1\.5/);

const before = elements['raycast-status'].textContent;
for (const callback of documentListeners.keydown || []) callback({ key: 'w', preventDefault() {} });
const tick = [...timers.values()][0];
assert.equal(typeof tick, 'function', 'The demo should register its frame timer');
tick();
assert.notEqual(elements['raycast-status'].textContent, before, 'Holding W should move the player and update the status');
for (const callback of documentListeners.keyup || []) callback({ key: 'w' });

buttons[1].dispatch('pointerdown');
tick();
buttons[1].dispatch('pointerup');
assert(view.operations.length > 200, 'The 3D renderer should keep drawing after input changes');
assert(windowListeners.beforeunload?.length === 1, 'The demo should register timer cleanup');

console.log('PASS: independent 3D raycasting view, minimap, player movement and input cleanup.');
