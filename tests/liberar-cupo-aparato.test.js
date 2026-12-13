/**
 * Liberar el cupo de un aparato (Apps Script): borra su fila en Dispositivos y vacía su DEVICE_ID en la hoja
 * de licencias, con vista previa, confirmación y registro. Corre el .gs real con hojas simuladas.
 * node --test tests/liberar-cupo-aparato.test.js
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const src = fs.readFileSync(path.join(__dirname, '..', 'arpa-licencias-apps-script.gs'), 'utf8');

function fakeSheet(name, values) {
  const sh = {
    name, values,
    getDataRange: () => ({ getValues: () => sh.values.map((r) => r.slice()) }),
    deleteRow: (n) => { sh.values.splice(n - 1, 1); },
    appendRow: (r) => { sh.values.push(r); },
    getRange: (f, c, nf, nc) => ({
      setValue: (v) => { sh.values[f - 1][c - 1] = v; },
      setValues: (m) => { m.forEach((row, i) => row.forEach((v, j) => { (sh.values[f - 1 + i] = sh.values[f - 1 + i] || [])[c - 1 + j] = v; })); },
    }),
  };
  return sh;
}

function load(planes) {
  const lic = fakeSheet('Hoja 1', [
    ['CODIGO', 'PLAN', 'CLIENTE', 'EMAIL', 'VENCIMIENTO', 'ACTIVO', 'DEVICE_ID'],
    ['ARPA-PRO-AAA', 'Pro', 'Ana', '', '', 'SI', 'cel-viejo-0001'],
    ['ARPA-PYME-BBB', 'PYME', 'Beto', '', '', 'SI', ''],
    ['ARPA-FREE-T1', 'Free', 'Trial', '', '', 'SI', 'trial-device-123'],
  ]);
  const disp = fakeSheet('Dispositivos', planes || [
    ['Codigo', 'DeviceId', 'FechaActivacion'],
    ['ARPA-PRO-AAA', 'cel-viejo-0001', new Date()],
    ['ARPA-PYME-BBB', 'bbb-celular-0001', new Date()],
    ['ARPA-PYME-BBB', 'bbb-celular-0002', new Date()],
    ['ARPA-PYME-BBB', 'bbb-celular-0003', new Date()],
  ]);
  const hojas = { 'Hoja 1': lic, Dispositivos: disp };
  const sb = {
    console, Logger: { log() {} },
    SpreadsheetApp: {
      openById: () => ({
        getSheetByName: (n) => hojas[n] || null,
        insertSheet: (n) => (hojas[n] = fakeSheet(n, [])),
      }),
    },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Session: { getActiveUser: () => ({ getEmail: () => 'arlen@ejemplo.com' }), getEffectiveUser: () => ({ getEmail: () => '' }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (k === 'FOUNDER_CODE' ? 'ARPA-FOUNDER-X' : null), setProperty() {} }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ text: t, setMimeType() { return this; } }) },
  };
  vm.createContext(sb);
  vm.runInContext(src, sb, { filename: 'arpa-licencias-apps-script.gs' });
  return { sb, lic, disp, hojas };
}

test('sin confirmar solo muestra qué haría y no cambia nada', () => {
  const { sb, lic, disp, hojas } = load();
  const r = sb.liberarCupoAparato('arpa-pro-aaa', 'cel-viejo-0001');
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.ejecutado, false);
  assert.match(r.mensaje, /VISTA PREVIA/);
  assert.strictEqual(disp.values.length, 5);
  assert.strictEqual(lic.values[1][6], 'cel-viejo-0001');
  assert.ok(!hojas.RegistroCupos, 'no crea registro en la vista previa');
});

test('con "LIBERAR" borra la fila de Dispositivos, vacía DEVICE_ID y deja registro; la licencia sigue', () => {
  const { sb, lic, disp, hojas } = load();
  const r = sb.liberarCupoAparato('ARPA-PRO-AAA', 'cel-viejo-0001', 'LIBERAR');
  assert.strictEqual(r.ejecutado, true, r.mensaje);
  assert.strictEqual(disp.values.length, 4);
  assert.ok(!disp.values.some((f) => f[1] === 'cel-viejo-0001'));
  assert.strictEqual(lic.values[1][0], 'ARPA-PRO-AAA', 'la fila de la licencia NO se borra');
  assert.strictEqual(lic.values[1][2], 'Ana');
  assert.strictEqual(lic.values[1][6], '');
  const reg = hojas.RegistroCupos.values;
  assert.strictEqual(reg.length, 2);
  assert.strictEqual(reg[1][1], 'arlen@ejemplo.com');
  assert.strictEqual(reg[1][2], 'ARPA-PRO-AAA');
  assert.strictEqual(reg[1][3], 'cel-viejo-0001');
  assert.strictEqual(reg[1][4], 'LIBERAR');
});

test('después de liberar, un celular nuevo entra; antes quedaba bloqueado', () => {
  const { sb } = load([['Codigo', 'DeviceId', 'FechaActivacion'], ['ARPA-PRO-AAA', 'cel-viejo-0001', new Date()], ['ARPA-PRO-AAA', 'cel-viejo-0002', new Date()]]);
  const antes = sb.checkAndRegisterDevice_('ARPA-PRO-AAA', 'Pro', 'cel-nuevo-0002', null);
  assert.strictEqual(antes.ok, false);
  sb.liberarCupoAparato('ARPA-PRO-AAA', 'cel-viejo-0001', 'LIBERAR');
  assert.strictEqual(sb.checkAndRegisterDevice_('ARPA-PRO-AAA', 'Pro', 'cel-nuevo-0002', null).ok, true);
  assert.strictEqual(sb.checkAndRegisterDevice_('ARPA-PRO-AAA', 'Pro', 'cel-otro-0003', null).ok, false, 'el Técnico tiene 2 cupos');
});

test('libera solo UN celular de un plan con varios y no toca las otras licencias', () => {
  const { sb, disp, lic } = load();
  sb.liberarCupoAparato('ARPA-PYME-BBB', 'bbb-celular-0002', 'LIBERAR');
  const ids = disp.values.slice(1).map((f) => f[1]);
  assert.deepStrictEqual(ids, ['cel-viejo-0001', 'bbb-celular-0001', 'bbb-celular-0003']);
  assert.strictEqual(lic.values[3][6], 'trial-device-123', 'la prueba gratis no se toca');
});

test('acepta un prefijo único de 8+ caracteres; rechaza prefijos cortos o ambiguos', () => {
  const { sb, disp } = load();
  assert.strictEqual(sb.liberarCupoAparato('ARPA-PYME-BBB', 'bbb-celu', 'LIBERAR').ok, false, 'ambiguo');
  assert.strictEqual(sb.liberarCupoAparato('ARPA-PYME-BBB', 'bbb', 'LIBERAR').ok, false, 'muy corto');
  assert.strictEqual(sb.liberarCupoAparato('ARPA-PYME-BBB', 'bbb-celular-0003', 'LIBERAR').ok, true);
  assert.strictEqual(disp.values.length, 4);
  assert.strictEqual(sb.liberarCupoAparato('ARPA-PRO-AAA', 'cel-vieJ', 'LIBERAR').ok, false);
  assert.strictEqual(sb.liberarCupoAparato('ARPA-PRO-AAA', 'cel-vie', 'LIBERAR').ok, false);
  assert.strictEqual(sb.liberarCupoAparato('ARPA-PRO-AAA', 'cel-viej', 'LIBERAR').ok, true, 'prefijo de 8 caracteres y único');
});

test('nunca libera todos: exige celular, y rechaza pruebas gratis, fundador y celulares ajenos', () => {
  const { sb, disp } = load();
  assert.strictEqual(sb.liberarCupoAparato('ARPA-PYME-BBB', '', 'LIBERAR').ok, false);
  assert.strictEqual(sb.liberarCupoAparato('', 'bbb-celular-0001', 'LIBERAR').ok, false);
  assert.strictEqual(sb.liberarCupoAparato('ARPA-FREE-T1', 'trial-device-123', 'LIBERAR').ok, false);
  assert.strictEqual(sb.liberarCupoAparato('ARPA-FOUNDER-X', 'cualquiera-0001', 'LIBERAR').ok, false);
  assert.strictEqual(sb.liberarCupoAparato('ARPA-PRO-AAA', 'bbb-celular-0001', 'LIBERAR').ok, false, 'ese celular es de otra licencia');
  assert.strictEqual(sb.liberarCupoAparato('ARPA-PYME-BBB', 'bbb-celular-0001', 'si').ejecutado, false, 'otra palabra no confirma');
  assert.strictEqual(disp.values.length, 5);
});

test('es solo para el administrador: la web (doGet/doPost) no la ofrece', () => {
  assert.ok(!/accion\s*===\s*'liberar/i.test(src), 'ninguna acción de la web llama a liberar');
  const web = src.slice(src.indexOf('function doGet'), src.indexOf('function doGet') + 6000);
  assert.ok(!/liberarCupoAparato/.test(web));
});

test('el script explica dónde se guardan los aparatos (Dispositivos y DEVICE_ID de la hoja de licencias)', () => {
  assert.match(src, /CUPOS DE APARATOS/);
  assert.match(src, /Pestaña "Dispositivos"/);
  assert.match(src, /columna DEVICE_ID/);
  assert.match(src, /liberarCupoAparato\(\)/);
});

test('límites finales 2/4/8 y plan desconocido = 2 (el más bajo)', () => {
  const { sb } = load();
  assert.strictEqual(sb.deviceLimitForPlan_('Pro'), 2);
  assert.strictEqual(sb.deviceLimitForPlan_('Técnico Independiente'), 2);
  assert.strictEqual(sb.deviceLimitForPlan_('PYME'), 4);
  assert.strictEqual(sb.deviceLimitForPlan_('White Label'), 8);
  assert.strictEqual(sb.deviceLimitForPlan_('Plan Rarísimo'), 2);
  assert.strictEqual(sb.deviceLimitForPlan_(''), 2);
  assert.strictEqual(sb.checkAndRegisterDevice_('ARPA-PYME-BBB', 'PYME', 'bbb-celular-0004', null).ok, true, 'PYME admite el 4.º');
  assert.strictEqual(sb.checkAndRegisterDevice_('ARPA-PYME-BBB', 'PYME', 'bbb-celular-0005', null).ok, false, 'PYME se bloquea en el 5.º');
  assert.strictEqual(sb.checkAndRegisterDevice_('ARPA-ZZZ', 'Plan Rarísimo', 'x-celular-00001', null).ok, true);
  assert.strictEqual(sb.checkAndRegisterDevice_('ARPA-ZZZ', 'Plan Rarísimo', 'x-celular-00002', null).ok, true);
  assert.strictEqual(sb.checkAndRegisterDevice_('ARPA-ZZZ', 'Plan Rarísimo', 'x-celular-00003', null).ok, false, 'desconocido se bloquea en el 3.º');
});
