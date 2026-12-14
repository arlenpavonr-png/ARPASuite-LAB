/**
 * Tanda 2 de la primera experiencia (Gerente, 13-dic-2026):
 *  1) Perú: RUC / DNI y teléfono de ejemplo según el país (no el de México).
 *  2) Carga rápida de catálogo (pegar lista, Excel con otros encabezados, sin referencia).
 *  3) Cobros según el oficio.
 * node --test tests/primera-experiencia-tanda2.test.js
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const plain = (v) => JSON.parse(JSON.stringify(v));

function mem() {
  const data = {};
  return { getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); }, removeItem: (k) => { delete data[k]; }, data };
}

function loadI18n(country, lang) {
  const store = mem();
  if (lang) store.setItem('arpa_lang', lang);
  const sb = {
    console, setTimeout: () => 0, clearTimeout() {}, localStorage: store, navigator: { language: 'es-CO' },
    ArpaPricing: { getCountryCode: () => country },
    document: { querySelectorAll: () => [], getElementById: () => null, documentElement: { lang: 'es' }, addEventListener() {}, readyState: 'loading' }
  };
  sb.window = sb; sb.globalThis = sb;
  vm.createContext(sb);
  vm.runInContext(read('js/arpa-i18n.js'), sb, { filename: 'arpa-i18n.js' });
  return sb.ArpaI18n;
}

test('Perú: el documento de la empresa se llama RUC y el de la persona DNI (no NIT ni cédula)', () => {
  const t = loadI18n('PE');
  assert.strictEqual(t.t('settings.label.nit'), 'RUC');
  assert.strictEqual(t.t('formato.label.nit_cedula'), 'RUC / DNI');
  assert.strictEqual(t.t('cc.cobrador.nit_empresa'), 'RUC empresa');
  assert.strictEqual(t.t('cc.cobrador.cedula_nit'), 'DNI personal');
  assert.strictEqual(t.t('settings.label.technician_doc_optional'), 'DNI del técnico (opcional)');
  assert.ok(!/NIT|[Cc]édula/.test(t.t('settings.label.holder_doc_optional')));
});

test('Colombia y México no cambian: NIT / Cédula y RFC', () => {
  assert.ok(!/RUC|RFC/.test(loadI18n('CO').t('settings.label.nit')), 'Colombia no cambia (sigue con el texto de la pantalla: NIT)');
  assert.strictEqual(loadI18n('MX').t('formato.label.nit_cedula'), 'RFC');
  assert.strictEqual(loadI18n('MX').t('settings.label.nit'), 'RFC');
});

test('el teléfono de ejemplo de la prueba sale con el prefijo del país', () => {
  assert.match(loadI18n('MX').t('trial_capture.placeholder_phone'), /\+52/);
  assert.match(loadI18n('PE').t('trial_capture.placeholder_phone'), /\+51/);
  assert.match(loadI18n('CO').t('trial_capture.placeholder_phone'), /\+57/);
  assert.match(loadI18n('CL').t('trial_capture.placeholder_phone'), /\+56/);
  assert.ok(!/\+52/.test(loadI18n('PE').t('formato.placeholder.telefono')));
});

test('la etiqueta del documento fiscal de Perú es RUC en el resto de la app', () => {
  const sb = { console, localStorage: mem(), navigator: { language: 'es-PE' }, document: { addEventListener() {} } };
  sb.window = sb; vm.createContext(sb);
  vm.runInContext(read('js/arpa-pricing.js'), sb);
  assert.strictEqual(sb.ArpaPricing.getTaxIdLabel('PE'), 'RUC');
  assert.strictEqual(sb.ArpaPricing.getTaxIdLabel('MX'), 'RFC');
  assert.strictEqual(sb.ArpaPricing.getTaxIdLabel('CO'), 'NIT');
});

function loadCatalogo() {
  const sb = { console, localStorage: mem(), navigator: { language: 'es-CO' }, document: { addEventListener() {}, getElementById: () => null, readyState: 'complete' } };
  sb.window = sb; vm.createContext(sb);
  vm.runInContext(read('js/arpa-mi-catalogo.js'), sb, { filename: 'arpa-mi-catalogo.js' });
  return sb.ArpaMiCatalogo._import;
}

test('precios: acepta puntos y comas de miles, símbolos y decimales', () => {
  const { parsePvp } = loadCatalogo();
  assert.strictEqual(parsePvp('15.000'), 15000);
  assert.strictEqual(parsePvp('$ 1.250.000'), 1250000);
  assert.strictEqual(parsePvp('15,000'), 15000);
  assert.strictEqual(parsePvp('1.250,50'), 1250.5);
  assert.strictEqual(parsePvp('12.5'), 12.5);
  assert.strictEqual(parsePvp('S/ 85'), 85);
  assert.strictEqual(parsePvp(35000), 35000);
  assert.strictEqual(parsePvp('abc'), 0);
});

test('pegar lista: una línea por producto, en los formatos de siempre', () => {
  const { parsePastedList, buildImportPreview } = loadCatalogo();
  const txt = [
    'Llave de paso 1/2" - 35.000',
    'Tubo PVC 3/4 : 12000',
    'Sifón botella $ 18.500',
    'Grifo monomando;120000',
    'Cinta teflón\t4500',
    'solo un nombre'
  ].join('\n');
  const rows = buildImportPreview(parsePastedList(txt));
  assert.deepStrictEqual(plain(rows.slice(0, 5).map((r) => [r.nom, r.pvp, r.valid])), [
    ['Llave de paso 1/2"', 35000, true],
    ['Tubo PVC 3/4', 12000, true],
    ['Sifón botella', 18500, true],
    ['Grifo monomando', 120000, true],
    ['Cinta teflón', 4500, true]
  ]);
  assert.strictEqual(rows[5].valid, false, 'sin precio no entra');
  assert.ok(rows.every((r) => r.categoria === 'General'));
});

test('Excel pegado o archivo con otros encabezados (Producto, Valor) y sin referencia', () => {
  const { matrixToRawRows, buildImportPreview } = loadCatalogo();
  const rows = buildImportPreview(matrixToRawRows([
    ['Producto', 'Valor', 'Categoría'],
    ['Codo 90°', '2.500', 'PVC'],
    ['Válvula', 18000, 'Metal']
  ]));
  assert.deepStrictEqual(plain(rows.map((r) => [r.nom, r.pvp, r.categoria, r.cod, r.valid])), [
    ['Codo 90°', 2500, 'PVC', '', true],
    ['Válvula', 18000, 'Metal', '', true]
  ]);
});

test('lista sin encabezados: nombre y precio por posición', () => {
  const { matrixToRawRows, buildImportPreview } = loadCatalogo();
  const rows = buildImportPreview(matrixToRawRows([['Cable 12 AWG', '3.200'], ['Breaker 20A', '28000']]));
  assert.deepStrictEqual(plain(rows.map((r) => [r.nom, r.pvp])), [['Cable 12 AWG', 3200], ['Breaker 20A', 28000]]);
});

test('productos sin referencia reciben una automática que no choca con las que ya hay', () => {
  const { assignAutoCodes } = loadCatalogo();
  const nuevos = [{ nom: 'A', cod: '' }, { nom: 'B', cod: 'PLO-002' }, { nom: 'C', cod: '' }];
  assignAutoCodes(nuevos, [{ cod: 'PLO-001' }], 'plomeria');
  const codes = nuevos.map((p) => p.cod.toLowerCase());
  assert.strictEqual(new Set(codes).size, 3, 'sin repetidos');
  assert.ok(nuevos[0].cod.startsWith('PLO-') && nuevos[2].cod.startsWith('PLO-'));
});

test('los botones de pegar e importar existen en cada oficio y en Puertas', () => {
  const src = read('js/arpa-mi-catalogo.js');
  assert.ok(/btn-catalogo-pegar-oficio/.test(src) && /btn-catalogo-importar-oficio/.test(src));
  assert.ok(/btn-catalogo-pegar/.test(src));
});

function loadOficios() {
  const sb = { console, localStorage: mem(), navigator: { language: 'es-CO' }, document: { addEventListener() {} } };
  sb.window = sb; sb.globalThis = sb; vm.createContext(sb);
  vm.runInContext(read('js/arpa-oficios.js'), sb);
  return sb.ArpaOficios;
}

test('cobros por oficio: cada oficio de la lista tiene los suyos, Automatismos y "otro" siguen igual', () => {
  const O = loadOficios();
  const conLista = ['plomeria', 'electricidad', 'refrigeracion', 'metalmecanica', 'cctv', 'gas', 'solar', 'plagas', 'linea_blanca', 'taller_motos', 'construccion'];
  conLista.forEach((id) => {
    const p = O.getCobrosPreset(id);
    assert.ok(p && p.length >= 4, id);
    p.forEach((x) => assert.ok(x.es && x.en && x.cop > 0, id));
  });
  assert.strictEqual(O.getCobrosPreset('automatismos'), null);
  assert.strictEqual(O.getCobrosPreset('otro'), null);
  assert.ok(O.getCobrosPreset('plomeria').some((x) => /fuga/i.test(x.es)));
  assert.ok(!O.getCobrosPreset('plomeria').some((x) => /portón|motor/i.test(x.es)));
});

test('cobros: con el oficio activo parte de sus cobros; si la persona cambió sus precios, se respeta', () => {
  const sb = { console, localStorage: mem(), navigator: { language: 'es-MX' }, document: { addEventListener() {}, getElementById: () => null } };
  sb.window = sb; sb.globalThis = sb; vm.createContext(sb);
  ['js/arpa-pricing.js', 'js/arpa-oficios.js'].forEach((f) => vm.runInContext(read(f), sb));
  sb.ArpaI18n = { t: (k) => k, getLang: () => 'es', translateIn: (k) => k };
  let activo = 'plomeria';
  sb.ArpaMiCatalogo = { getActiveOficioId: () => activo };
  vm.runInContext(read('js/arpa-cobros.js'), sb);
  sb.ArpaCobros.seedFromPriceList('t1');
  let lines = sb.ArpaCobros.getLines('t1');
  assert.ok(lines.some((l) => /fuga/i.test(l.nom)), 'plomería: ' + JSON.stringify(lines.map((l) => l.nom)));
  assert.strictEqual(lines[1].pvp, sb.ArpaPricing.convertCop(180000), 'en la moneda del país');
  // Automatismos: lista de siempre.
  activo = 'automatismos';
  sb.ArpaCobros.setLines('t2', [], {});
  sb.ArpaCobros.seedFromPriceList('t2');
  lines = sb.ArpaCobros.getLines('t2');
  assert.ok(lines.length === 5 && !lines.some((l) => /fuga/i.test(l.nom)));
  // Lista de precios personalizada: no se pisa.
  sb.localStorage.setItem('arpa_suite_price_list', JSON.stringify({ instalacion: { value: 999, userEdited: true } }));
  activo = 'plomeria';
  sb.ArpaCobros.seedFromPriceList('t3');
  lines = sb.ArpaCobros.getLines('t3');
  assert.ok(lines.length === 5 && !lines.some((l) => /fuga/i.test(l.nom)), 'con precios propios se queda la lista de siempre');
});

test('cobros: si la app se abrió antes de elegir oficio, al elegirlo los cobros sin tocar se cambian; los editados no', () => {
  const sb = { console, localStorage: mem(), navigator: { language: 'es-CO' }, document: { addEventListener() {}, getElementById: () => null } };
  sb.window = sb; sb.globalThis = sb; vm.createContext(sb);
  ['js/arpa-pricing.js', 'js/arpa-oficios.js'].forEach((f) => vm.runInContext(read(f), sb));
  sb.ArpaI18n = { t: (k) => k, getLang: () => 'es', translateIn: (k) => k };
  let activo = 'automatismos';
  sb.ArpaMiCatalogo = { getActiveOficioId: () => activo };
  vm.runInContext(read('js/arpa-cobros.js'), sb);
  sb.ArpaCobros.seedFromPriceList('c');
  assert.strictEqual(sb.ArpaCobros.getLines('c').length, 5);
  activo = 'electricidad';
  sb.ArpaCobros.seedFromPriceList('c');
  assert.ok(sb.ArpaCobros.getLines('c').some((l) => /tablero/i.test(l.nom)), 'cobros de electricidad');
  // La persona edita un cobro: ya no se reemplazan.
  sb.ArpaCobros.getLines('c');
  const store = sb.ArpaCobros;
  store.setLines('d', [{ desc: 'Mi cobro', value: 5000 }], { keepSeeded: true });
  activo = 'gas';
  store.seedFromPriceList('d');
  assert.ok(store.getLines('d').some((l) => l.nom === 'Mi cobro'), 'lo escrito por la persona se conserva');
});
