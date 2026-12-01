/**
 * Datos de la empresa en la nube (1-dic-2026): un aparato que todavía no trajo los datos de la
 * nube con su licencia primero restaura y no sube nada; así la bienvenida de técnico nuevo no
 * puede pisar los datos reales. Datos inventados.
 * node --test tests/empresa-nube.test.js
 */
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'arpa-brand.js'), 'utf8');
const LIC = 'ARPA-FOUNDER-PRUEBA0001';

function crear(opts) {
  const store = Object.assign({ arpa_suite_license_code: LIC }, opts.store || {});
  const llamadas = [];
  const elementos = {};
  const sandbox = {
    console: { log() {}, warn() {}, error() {} },
    Date, Math, JSON, Number, String, Array, Object, RegExp, Error, Map, Set, Promise, encodeURIComponent,
    setTimeout, clearTimeout,
    localStorage: {
      getItem: (k) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: (k) => { delete store[k]; }
    },
    // El dominio de producción se toma del propio código (igual que tests/helpers/historial-sandbox.js).
    location: { hostname: src.match(/hostname !== '([^']+)'/)[1] },
    CustomEvent: function CustomEvent(t) { this.type = t; },
    dispatchEvent() {},
    addEventListener() {}
  };
  // JSONP falso: cada <script src=...> responde con lo que diga opts.servidor(params).
  const head = {
    appendChild(el) {
      const url = new URL(el.src);
      const params = Object.fromEntries(url.searchParams.entries());
      llamadas.push(params);
      const cb = params.callback;
      setTimeout(() => {
        try { sandbox[cb](opts.servidor(params)); } catch (e) { if (el.onerror) el.onerror(); }
      }, 0);
    }
  };
  sandbox.document = {
    readyState: 'complete',
    head,
    body: { classList: { contains: () => false, add() {}, remove() {}, toggle() {} }, appendChild() {} },
    createElement: () => ({ setAttribute() {}, remove() {}, style: {} }),
    getElementById: (id) => elementos[id] || null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
    documentElement: { lang: 'es' }
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox, { filename: 'arpa-brand.js' });
  return { B: sandbox.ArpaBrand, store, llamadas };
}
const esperar = () => new Promise((r) => setTimeout(r, 30));

const NUBE = {
  ok: true, encontrado: true, licencia: LIC, nombreEmpresa: 'Puertas Demo S.A.S', nit: '900000009',
  direccion: 'Calle Falsa 123', ciudad: 'Bogotá', telefono: '+573000000009', sitioWeb: 'demo.example',
  logoBase64: '', banco: 'Banco Demo', tipoCuenta: 'Ahorros', numeroCuenta: '0000', titularCuenta: 'Puertas Demo S.A.S',
  documentoTitular: '900000009', nombreTecnico: 'Técnico Demo', documentoTecnico: '', codigoTecnico: 'TD'
};
const local = { companyName: 'automatismos', logoBase64: '' };

describe('datos de la empresa en un aparato nuevo', () => {
  it('con licencia nueva en el aparato hay que restaurar aunque ya haya un nombre local', () => {
    const { B } = crear({ store: { arpa_suite_user_settings: JSON.stringify(local), arpa_suite_settings_configured: 'true' }, servidor: () => NUBE });
    assert.equal(B.needsCompanyRestoreFromSheets(), true);
  });

  it('Guardar no sube lo del aparato: primero trae la nube, que gana, y no se manda saveCompanyData', async () => {
    const { B, store, llamadas } = crear({ store: { arpa_suite_user_settings: JSON.stringify(local), arpa_suite_settings_configured: 'true' }, servidor: () => NUBE });
    B.pushCompanyDataToSheets(B.getSettings());
    await esperar();
    assert.ok(llamadas.some((p) => p.accion === 'getCompanyData'), 'pidió los datos de la nube');
    assert.ok(!llamadas.some((p) => p.accion === 'saveCompanyData'), 'no subió "automatismos" encima');
    const s = JSON.parse(store.arpa_suite_user_settings);
    assert.equal(s.companyName, 'Puertas Demo S.A.S');
    assert.equal(s.phone, '+573000000009');
    assert.equal(store.arpa_company_restored_for, LIC);
  });

  it('ya restaurado con esta licencia, Guardar sí sube', async () => {
    const { B, llamadas } = crear({ store: { arpa_company_restored_for: LIC, arpa_suite_user_settings: JSON.stringify(Object.assign({}, local, { companyName: 'Puertas Demo S.A.S' })), arpa_suite_settings_configured: 'true' }, servidor: () => ({ ok: true }) });
    B.pushCompanyDataToSheets(B.getSettings());
    await esperar();
    assert.ok(llamadas.some((p) => p.accion === 'saveCompanyData'));
  });

  it('si la nube no tiene datos de la licencia, se marca y se suben los del aparato', async () => {
    const { B, store, llamadas } = crear({
      store: { arpa_suite_user_settings: JSON.stringify({ companyName: 'Empresa Nueva Demo' }), arpa_suite_settings_configured: 'true' },
      servidor: (p) => (p.accion === 'getCompanyData' ? { ok: true, encontrado: false } : { ok: true })
    });
    B.pushCompanyDataToSheets(B.getSettings());
    await esperar();
    await esperar();
    assert.equal(store.arpa_company_restored_for, LIC);
    const save = llamadas.find((p) => p.accion === 'saveCompanyData');
    assert.ok(save, 'subió');
    assert.equal(save.nombreEmpresa, 'Empresa Nueva Demo');
  });

  it('sin conexión no marca ni sube nada', async () => {
    const { B, store, llamadas } = crear({ store: { arpa_suite_user_settings: JSON.stringify(local) }, servidor: () => { throw new Error('offline'); } });
    B.pushCompanyDataToSheets(B.getSettings());
    await esperar();
    assert.equal(store.arpa_company_restored_for, undefined);
    assert.ok(!llamadas.some((p) => p.accion === 'saveCompanyData'));
  });

  it('otra licencia en el mismo aparato vuelve a pedir restaurar', () => {
    const { B } = crear({ store: { arpa_company_restored_for: 'ARPA-FREE-OTRA-0001', arpa_suite_user_settings: JSON.stringify(local) }, servidor: () => NUBE });
    assert.equal(B.needsCompanyRestoreFromSheets(), true);
  });
});
