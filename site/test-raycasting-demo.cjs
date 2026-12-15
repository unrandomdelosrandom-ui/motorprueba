'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

class FakeContext {
  constructor(canvas) {
    this.canvas = canvas;
    this.operations = [];
    this.imageSmoothingEnabled = true;
  }
  fillRect(...args) { this.operations.push(['fillRect', ...args]); }
  beginPath() { this.operations.push(['beginPath']); }
  arc(...args) { this.operations.push(['arc', ...args]); }
  fill() { this.operations.push(['fill']); }
  stroke() { this.operations.push(['stroke']); }
  moveTo(...args) { this.operations.push(['moveTo', ...args]); }
  lineTo(...args) { this.operations.push(['lineTo', ...args]); }
}

class FakeElement {
  constructor(id) {
    this.id = id;
    this.width = id === 'raycast-canvas' ? 640 : 160;
    this.height = id === 'raycast-canvas' ? 360 : 128;
    this.dataset = {};
    this.listeners = {};
    this.textContent = '';
  }
  getContext() { return this.context ||= new FakeContext(this); }
  addEventListener(name, callback) { (this.listeners[name] ||= []).push(callback); }
  dispatch(name, event = {}) {
    for (const callback of this.listeners[name] || []) {
      callback({ preventDefault() {}, pointerId: 1, ...event });
    }
  }
  setPointerCapture() {}
}

const page = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const start = page.indexOf('  // Neutral 3D raycasting maze demo. This is separate from GameForge\'s 2D hit-test API.');
const end = page.indexOf('  // SpriteLab — pixel editor and horizontal PNG spritesheet exporter.', start);
assert(start >= 0 && end > start, 'The independent 3D raycasting demo should be included');

const elements = {
  'raycast-canvas': new FakeElement('raycast-canvas'),
  'raycast-map': new FakeElement('raycast-map'),
  'raycast-status': new FakeElement('raycast-status')
};
const controls = ['w', 's', 'ArrowLeft', 'ArrowRight'].map((key) => {
  const button = new FakeElement('control-' + key);
  button.dataset.rayKey = key;
  return button;
});
const documentListeners = {};
const document = {
  getElementById: (id) => elements[id] || null,
  querySelectorAll: (selector) => selector === '[data-ray-key]' ? controls : [],
  addEventListener: (name, callback) => { (documentListeners[name] ||= []).push(callback); }
};
const window = { addEventListener() {} };
let timerCallback = null;
vm.runInNewContext(page.slice(start, end), {
  document,
  window,
  $: (id) => document.getElementById(id),
  setInterval(callback) { timerCallback = callback; return 1; },
  clearInterval() {}
});

assert.equal(typeof timerCallback, 'function', 'The 3D demo should install its animation loop');
assert(elements['raycast-canvas'].getContext().operations.some((op) => op[0] === 'fillRect'), 'The initial frame should render the 3D scene');
assert(elements['raycast-map'].getContext().operations.some((op) => op[0] === 'fillRect'), 'The minimap should render');
const initialStatus = elements['raycast-status'].textContent;

for (const handler of documentListeners.keydown || []) handler({ key: 'w', preventDefault() {} });
timerCallback();
for (const handler of documentListeners.keyup || []) handler({ key: 'w' });

assert.notEqual(elements['raycast-status'].textContent, initialStatus, 'W should move the player and update minimap coordinates');
assert(elements['raycast-canvas'].getContext().operations.length > 10, 'The raycaster should render wall columns');

const leftButton = controls.find((button) => button.dataset.rayKey === 'ArrowLeft');
leftButton.dispatch('pointerdown');
timerCallback();
leftButton.dispatch('pointerup');
assert(elements['raycast-map'].getContext().operations.some((op) => op[0] === 'lineTo'), 'Player direction should be drawn on the minimap');

console.log('PASS: independent 3D raycasting maze, first render, movement and minimap.');
