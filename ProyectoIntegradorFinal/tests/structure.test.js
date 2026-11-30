const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { validarCedula } = require('../lib/cedula');
const root = path.join(__dirname, '..');

test('el menú JSON contiene 17 ejercicios en secuencia 01–17', () => {
  const data = JSON.parse(fs.readFileSync(path.join(root, 'public/data/menu.json'), 'utf8'));
  assert.equal(data.menu.length, 17);
  assert.deepEqual(data.menu.map(item => item.id), Array.from({ length: 17 }, (_, i) => String(i + 1).padStart(2, '0')));
});

test('los recursos originales vinculados al menú existen', () => {
  const data = JSON.parse(fs.readFileSync(path.join(root, 'public/data/menu.json'), 'utf8'));
  for (const item of data.menu) {
    if (!item.resource) continue;
    const relative = decodeURIComponent(item.resource.replace(/^\/originales\//, ''));
    const file = path.join(root, 'private/originales', relative);
    assert.ok(fs.existsSync(file), `No se encontró el recurso del ejercicio ${item.id}: ${relative}`);
  }
});

test('el algoritmo módulo 10 valida el ejemplo documentado del proyecto original', () => {
  assert.equal(validarCedula('00112345673'), true);
  assert.equal(validarCedula('001-1234567-4'), false);
  assert.equal(validarCedula('123'), null);
});

test('el servicio de búsqueda del chatbot puede cargarse sin dependencias externas', () => {
  const service = require('../private/chatbot/services/generadorRespuesta');
  assert.equal(typeof service.generarRespuesta, 'function');
  assert.equal(typeof service.obtenerFuentes, 'function');
});
