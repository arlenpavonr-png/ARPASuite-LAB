/**
 * Primera experiencia: el ejemplo de la bienvenida usa la moneda y el formato del país y el oficio
 * elegido; hay 8 oficios a la vista + "Mi oficio no está aquí"; se mide el tiempo al primer documento.
 * Corre js/arpa-onboarding.js con navegador simulado (sin red).
 * node --test tests/primera-experiencia.test.js
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const code = fs.readFileSync(path.join(__dirname, '..', 'js/arpa-onboarding.js'), 'utf8');

function load(opts) {
  opts = opts || {};
  const store = Object.assign({}, opts.stored || {});
  const win = {
    console,
    navigator: { language: opts.lang || 'es' },
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: (k) => { delete store[k]; }
    },
    document: {
      addEventListener() {}, getElementById: () => null, head: { appendChild() {} },
      createElement: () => ({ style: {}, classList: { add() {} }, addEventListener() {} })
    },
    addEventListener() {},
    dispatchEvent() {},
    CustomEvent: function (n, d) { this.type = n; this.detail = d && d.detail; },
    Intl
  };
  win.window = win;
  if (opts.tc) win.ArpaTrialCapture = opts.tc;
  vm.createContext(win);
  vm.runInContext(code, win);
  return { win, store };
}

test('el ejemplo sale en la moneda y el formato del país', () => {
  const { win } = load();
  const T = win.ArpaPrimerMinuto._test;
  const fmt = (pais, oficio) => {
    const items = T.buildSample(oficio, pais, 'es');
    const total = items.reduce((a, it) => a + it[1], 0);
    return T.formatMoney(total, pais);
  };
  assert.match(fmt('CO', 'plomeria'), /^\$ 560\.000$/);
  assert.match(fmt('MX', 'plomeria'), /^\$ [\d,]+$/);
  assert.ok(!/\./.test(fmt('MX', 'plomeria')), 'México usa coma para miles, no punto');
  assert.match(fmt('PE', 'electricidad'), /^S\/ [\d,]+$/);
  // un plomero de México no ve cientos de miles de pesos colombianos
  const mx = T.buildSample('plomeria', 'MX', 'es');
  assert.ok(mx.every((it) => it[1] < 5000), 'precios en pesos mexicanos, no colombianos');
  const co = T.buildSample('plomeria', 'CO', 'es');
  assert.ok(co.every((it) => it[1] >= 100000));
});

test('cada oficio de la lista tiene su propio ejemplo', () => {
  const { win } = load();
  const T = win.ArpaPrimerMinuto._test;
  assert.deepStrictEqual(Array.from(T.MAIN_OFICIOS), ['plomeria', 'electricidad', 'refrigeracion', 'metalmecanica', 'automatismos', 'cctv', 'gas', 'solar']);
  const generico = JSON.stringify(T.buildSample('_', 'CO', 'es').map((x) => x[0]));
  T.MAIN_OFICIOS.forEach((id) => {
    assert.notStrictEqual(JSON.stringify(T.buildSample(id, 'CO', 'es').map((x) => x[0])), generico, id);
  });
});

test('el país sale del idioma del celular o, si no, de la zona horaria', () => {
  assert.strictEqual(load({ lang: 'es-MX' }).win.ArpaPrimerMinuto._test.detectPais(), 'MX');
  assert.strictEqual(load({ lang: 'es-PE' }).win.ArpaPrimerMinuto._test.detectPais(), 'PE');
  assert.strictEqual(load({ lang: 'es-CO' }).win.ArpaPrimerMinuto._test.detectPais(), 'CO');
});

test('medición: guarda los minutos del primer documento una sola vez', () => {
  let llamadas = 0;
  const tc = { onDocumentSaved() { llamadas += 1; } };
  const { win, store } = load({ tc, stored: { arpa_pe_t0: String(Date.now() - 150000), arpa_rubro: 'plomeria', arpa_trial_pais: 'MX' } });
  win.ArpaPrimeraExperiencia.init();
  tc.onDocumentSaved('cotizacion');
  const rec = win.ArpaPrimeraExperiencia.getMedicion();
  assert.ok(rec && rec.seg >= 149 && rec.seg <= 155, 'segundos ~150');
  assert.strictEqual(rec.en3, true);
  assert.strictEqual(rec.pais, 'MX');
  assert.strictEqual(llamadas, 1, 'sigue llamando a la función original');
  const antes = store.arpa_pe_primer_pdf;
  tc.onDocumentSaved('cotizacion');
  assert.strictEqual(store.arpa_pe_primer_pdf, antes, 'solo cuenta el primero');
  assert.strictEqual(llamadas, 2);
});

test('medición: quien ya había guardado un documento no se cuenta', () => {
  const tc = { onDocumentSaved() {} };
  const { win } = load({ tc, stored: { arpa_pe_t0: String(Date.now() - 60000), arpa_trial_doc_saved: 'true' } });
  win.ArpaPrimeraExperiencia.init();
  tc.onDocumentSaved('cotizacion');
  assert.strictEqual(win.ArpaPrimeraExperiencia.getMedicion(), null);
});

test('el primer paso tiene los oficios, "Mi oficio no está aquí" y el botón fijo', () => {
  assert.ok(code.includes("t('otro')"));
  assert.ok(/\.pm-foot\{position:sticky;bottom:0/.test(code), 'el botón Seguir queda fijo abajo');
  assert.ok(code.includes("id=\"pm-next1\""));
});
