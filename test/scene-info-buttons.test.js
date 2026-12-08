const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');

function loadOverlays() {
  const sandbox = {
    console,
    setTimeout: (fn) => { fn(); return 0; },
    clearTimeout: () => {},
    Math,
    window: null,
    Boteco: {
      catalog: {}
    }
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/js/scene/overlays.js'), 'utf8'), sandbox, { filename: 'overlays.js' });
  return sandbox.Boteco.scene.overlays;
}

test('sceneInfoButtons: retorna lista {id, bounds} a partir de __infoBtnBounds', () => {
  const overlays = loadOverlays();

  const characters = [
    { id: 'c1', name: 'Joao', __infoBtnBounds: { x: 10, y: 20, w: 30, h: 30 } },
    { id: 'c2', name: 'Ana', __infoBtnBounds: { x: 50, y: 60, w: 30, h: 30 } },
    { id: 'c3', name: 'SemBounds' } // sem __infoBtnBounds deve ser filtrado
  ];

  const buttons = overlays.sceneInfoButtons(characters);

  assert.equal(buttons.length, 2);
  assert.equal(buttons[0].id, 'c1');
  assert.equal(buttons[0].bounds.x, 10);
  assert.equal(buttons[0].bounds.y, 20);
  assert.equal(buttons[0].bounds.w, 30);
  assert.equal(buttons[0].bounds.h, 30);
  assert.equal(buttons[1].id, 'c2');
  assert.equal(buttons[1].bounds.x, 50);
  assert.equal(buttons[1].bounds.y, 60);
});

test('sceneInfoButtons: array vazio retorna []', () => {
  const overlays = loadOverlays();
  assert.equal(overlays.sceneInfoButtons([]).length, 0);
  assert.equal(overlays.sceneInfoButtons(null).length, 0);
});

test('botão de info não desenha borda circular ao abrir', () => {
  const source = fs.readFileSync(path.join(ROOT, 'assets/js/scene/overlays.js'), 'utf8');
  const start = source.indexOf('// Botão discreto de info');
  const end = source.indexOf('// Ícone "i"', start);
  assert.ok(start !== -1 && end !== -1);
  const block = source.slice(start, end);
  assert.ok(block.includes('ctx.arc('), 'círculo de preenchimento permanece');
  assert.ok(block.includes('ctx.fill();'));
  assert.ok(!block.includes('ctx.stroke();'), 'sem contorno/borda circular no botão de info');
});
