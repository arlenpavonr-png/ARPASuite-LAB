/**
 * Tanda 1 de la primera experiencia (Gerente, 13-dic-2026):
 *  1) el ejemplo de la bienvenida sale en la moneda del país,
 *  2) los 8 oficios más pedidos a la vista + "Mi oficio no está aquí" (oficio general, catálogo vacío),
 *  4) botones de guardar PDF / enviar por WhatsApp siempre a la vista.
 * node --test tests/primera-experiencia-tanda1.test.js
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

function sandbox(country) {
  const store = {};
  const sb = {
    console,
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: (k) => { delete store[k]; }
    },
    navigator: { language: 'es-CO' },
    document: { addEventListener() {}, getElementById: () => null, querySelectorAll: () => [], documentElement: { classList: { contains: () => false, toggle() {} } } },
    CustomEvent: function CustomEvent() {},
    dispatchEvent() {},
    Intl
  };
  sb.window = sb;
  sb.globalThis = sb;
  sb.ArpaBrand = { getSettings: () => (country ? { country } : {}) };
  vm.createContext(sb);
  ['js/arpa-pricing.js', 'js/arpa-oficios.js', 'js/arpa-onboarding.js'].forEach((f) => vm.runInContext(read(f), sb, { filename: f }));
  return sb;
}

const num = (txt) => Number(String(txt).replace(/[^\d]/g, ''));

test('Colombia: el ejemplo sigue igual que siempre ($ 855.000)', () => {
  const sb = sandbox('CO');
  const t = sb.ArpaPrimerMinuto._test;
  const rows = t.sampleFor('_');
  assert.deepStrictEqual([...rows.map((r) => r[1])], [85000, 420000, 350000]);
  assert.strictEqual(t.money(855000), '$ 855.000');
});

test('México: el ejemplo sale en pesos mexicanos, no en pesos colombianos', () => {
  const sb = sandbox('MX');
  const t = sb.ArpaPrimerMinuto._test;
  const rows = t.sampleFor('plomeria');
  const total = rows.reduce((a, r) => a + r[1], 0);
  assert.ok(total > 1000 && total < 5000, 'total en MXN razonable, salió ' + total);
  const txt = t.money(total);
  assert.ok(/^\$ 1,\d{3}$/.test(txt) || /^\$ [1-4],\d{3}$/.test(txt), 'formato mexicano con coma de miles: ' + txt);
  // Las filas usan la misma conversión que el catálogo de la app.
  assert.strictEqual(rows[0][1], sb.ArpaPricing.convertCop(90000, 'MX'));
});

test('Perú: el ejemplo sale en soles (S/)', () => {
  const sb = sandbox('PE');
  const t = sb.ArpaPrimerMinuto._test;
  const total = t.sampleFor('electricidad').reduce((a, r) => a + r[1], 0);
  const txt = t.money(total);
  assert.ok(txt.startsWith('S/ '), txt);
  assert.ok(num(txt) < 2000, 'soles, no pesos colombianos: ' + txt);
});

test('cada oficio con ejemplo existe, y todos los oficios tienen ejemplo o usan el general', () => {
  const sb = sandbox('MX');
  const t = sb.ArpaPrimerMinuto._test;
  const ids = sb.ArpaOficios.getOficiosList().map((o) => o.id);
  Object.keys(t.SAMPLES).filter((k) => k !== '_').forEach((k) => assert.ok(ids.includes(k), 'ejemplo de oficio inexistente: ' + k));
  ids.forEach((id) => assert.strictEqual(t.sampleFor(id).length, 3, id));
});

test('8 oficios a la vista, todos reales, con plomería, electricidad, aires y cerrajería', () => {
  const sb = sandbox('MX');
  const t = sb.ArpaPrimerMinuto._test;
  const ids = sb.ArpaOficios.getOficiosList().map((o) => o.id);
  assert.strictEqual(t.MAIN_OFICIOS.length, 8);
  t.MAIN_OFICIOS.forEach((id) => assert.ok(ids.includes(id), id));
  ['plomeria', 'electricidad', 'refrigeracion', 'metalmecanica'].forEach((id) => assert.ok(t.MAIN_OFICIOS.includes(id), id));
});

test('"Mi oficio no está aquí" es un oficio general con catálogo vacío y formato propio', () => {
  const sb = sandbox('MX');
  const O = sb.ArpaOficios;
  assert.strictEqual(O.normalizeOficioId('otro'), 'otro');
  assert.strictEqual(O.getSeedProductCount('otro'), 0, 'sin catálogo precargado');
  assert.ok(O.getFormatoConfig('otro').opciones.length >= 4);
  assert.strictEqual(O.getOficioLabel('otro'), 'Otro oficio');
  // Lo de siempre no cambia: un id desconocido sigue cayendo en Automatismos y "cerrajeria" en metalmecánica.
  assert.strictEqual(O.normalizeOficioId('xyz'), 'automatismos');
  assert.strictEqual(O.normalizeOficioId('cerrajeria'), 'metalmecanica');
  assert.strictEqual(O.normalizeOficioId(''), 'automatismos');
});

test('la bienvenida no toca licencias, código, plan ni fundador', () => {
  const src = read('js/arpa-onboarding.js');
  assert.ok(!/arpa_suite_license|founder|LICENSE_API|ArpaLicense\.(set|save|activate)/i.test(src), 'el primer minuto no escribe nada de licencia');
});

test('botones de guardar PDF y WhatsApp quedan pegados abajo (cotización y formato)', () => {
  const html = read('index.html');
  assert.ok(/\.pdf-actions-sticky\s*\{[^}]*position:\s*sticky/.test(html));
  assert.ok(/overflow:\s*clip/.test(html), 'la página no corta el sticky');
  assert.ok(/id="pdf-actions-cot"\s+class="pdf-actions-sticky"/.test(html));
  assert.ok(/id="pdf-actions-formato"\s+class="pdf-actions-sticky"/.test(html));
  assert.ok(/id="pdf-actions-cot-extra"/.test(html), 'Cuenta de Cobro separada para no hinchar la barra');
  assert.ok(/pdf-actions-cot-extra/.test(read('js/arpa-views.js')));
  assert.ok(/pdf-actions-cot-extra/.test(read('js/arpa-license.js')), 'el técnico de un plan PYME sigue sin verlo');
  assert.ok(/pdf-actions-cot-extra/.test(read('js/arpa-cotizacion.js')), 'no sale en la impresión');
});
