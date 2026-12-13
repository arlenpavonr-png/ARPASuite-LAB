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
  const { sb } = load();
  assert.strictEqual(sb.checkAndRegisterDevice_('ARPA-PRO-AAA', 'Pro', 'cel-nuevo-0002').ok, true, 'Pro: 2.º celular');
  const antes = sb.checkAndRegisterDevice_('ARPA-PRO-AAA', 'Pro', 'cel-otro-0003');
  assert.strictEqual(antes.ok, false, 'Pro: el 3.º no entra');
  sb.liberarCupoAparato('ARPA-PRO-AAA', 'cel-viejo-0001', 'LIBERAR');
  assert.strictEqual(sb.checkAndRegisterDevice_('ARPA-PRO-AAA', 'Pro', 'cel-otro-0003').ok, true);
  assert.strictEqual(sb.checkAndRegisterDevice_('ARPA-PRO-AAA', 'Pro', 'cel-cuarto-004').ok, false, 'sigue habiendo 2 cupos');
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
  assert.match(src, /nombre desconocido/);
  assert.match(src, /columna DEVICE_ID/);
  assert.match(src, /liberarCupoAparato\(\)/);
});

// ─── Límites 2/4/8 y plan desconocido ────────────────────────────────────────
function llenar(sb, plan, codigo, n) {
  const res = [];
  for (let i = 1; i <= n; i++) res.push(sb.checkAndRegisterDevice_(codigo, plan, 'dispositivo-' + codigo + '-' + i).ok);
  return res;
}

test('límites: Técnico 2, Pro 2, PYME 4, White Label 8 (con los nombres que escribe Arlen)', () => {
  const { sb } = load();
  const casos = [['Técnico', 2], ['Pro', 2], ['PYME', 4], ['White Label', 8], ['tecnico', 2], ['pyme', 4], ['white label', 8], ['Técnico Independiente', 2]];
  casos.forEach(([plan, max], k) => {
    const cod = 'ARPA-X' + k + '-AAAA';
    const r = llenar(sb, plan, cod, max + 1);
    assert.deepStrictEqual(r, Array(max).fill(true).concat([false]), plan + ': entran ' + max + ' y el siguiente no');
  });
});

test('plan desconocido: límite más bajo (2), nunca sin límite, y queda registrado', () => {
  const { sb, hojas } = load();
  const r = llenar(sb, 'Plan Raro 9', 'ARPA-RARO-AAAA', 5);
  assert.deepStrictEqual(r, [true, true, false, false, false]);
  const vacio = llenar(sb, '', 'ARPA-VACIO-AAAA', 3);
  assert.deepStrictEqual(vacio, [true, true, false]);
  const debug = (hojas.Debug && hojas.Debug.values) || [];
  assert.ok(debug.some((f) => String(f[1]) === 'device_check_plan_desconocido' && /Plan Raro 9/.test(String(f[2]))), 'queda en la pestaña Debug');
});

test('no cambia lo que ya existía: fundador y pruebas gratis siguen sin límite de aparatos', () => {
  const { sb } = load();
  assert.ok(llenar(sb, 'Founder', 'ARPA-FOUNDER-X', 12).every(Boolean));
  assert.ok(llenar(sb, 'Free', 'ARPA-FREE-ZZZ', 12).every(Boolean));
});

test('liberar también borra la llave de ese celular (pestaña Llaves) y no las de otros', () => {
  const { sb, hojas } = load();
  hojas.Llaves = fakeSheet('Llaves', [
    ['Codigo', 'DeviceId', 'Llave', 'Creada', 'UltimoUso'],
    ['ARPA-PYME-BBB', 'bbb-celular-0001', 'k1', new Date(), new Date()],
    ['ARPA-PYME-BBB', 'bbb-celular-0002', 'k2', new Date(), new Date()],
    ['ARPA-PRO-AAA', 'cel-viejo-0001', 'k3', new Date(), new Date()],
  ]);
  const prev = sb.liberarCupoAparato('ARPA-PYME-BBB', 'bbb-celular-0002');
  assert.strictEqual(prev.ejecutado, false);
  assert.strictEqual(hojas.Llaves.values.length, 4, 'la vista previa no borra llaves');
  const r = sb.liberarCupoAparato('ARPA-PYME-BBB', 'bbb-celular-0002', 'LIBERAR');
  assert.strictEqual(r.ejecutado, true);
  assert.strictEqual(hojas.Llaves.values.length, 3);
  assert.ok(!hojas.Llaves.values.some((f) => f[1] === 'bbb-celular-0002'), 'la llave del celular liberado ya no está');
  assert.ok(hojas.Llaves.values.some((f) => f[1] === 'bbb-celular-0001') && hojas.Llaves.values.some((f) => f[1] === 'cel-viejo-0001'), 'las demás siguen');
  assert.match(hojas.RegistroCupos.values[1][7], /llaves borradas: 1/);
});

test('arma el plan con las 3 hojas ANTES de borrar: si falla la hoja Llaves no se borra nada', () => {
  const { sb, disp, lic, hojas } = load();
  hojas.Llaves = fakeSheet('Llaves', [['Codigo', 'DeviceId', 'Llave', 'Creada', 'UltimoUso'], ['ARPA-PYME-BBB', 'bbb-celular-0002', 'k2', new Date(), new Date()]]);
  const antesDisp = disp.values.length;
  // Si abrir/leer la hoja Llaves falla, no debe haberse borrado nada de las otras.
  hojas.Llaves.getDataRange = () => { throw new Error('hoja Llaves no disponible'); };
  assert.throws(() => sb.liberarCupoAparato('ARPA-PYME-BBB', 'bbb-celular-0002', 'LIBERAR'), /Llaves no disponible/);
  assert.strictEqual(disp.values.length, antesDisp, 'Dispositivos intacta');
  assert.strictEqual(lic.values[2][6], '', 'hoja de licencias intacta');
  assert.ok(!hojas.RegistroCupos, 'sin registro porque no se ejecutó');
  // El plan incluye las filas de Llaves.
  const plan = sb.planearLiberarCupo_('ARPA-PYME-BBB', 'bbb-celular-0002', disp.values, lic.values, '', [['Codigo', 'DeviceId'], ['ARPA-PYME-BBB', 'bbb-celular-0002'], ['ARPA-PYME-BBB', 'otro']]);
  assert.deepStrictEqual(Array.from(plan.filasLlaves), [2]);
});
