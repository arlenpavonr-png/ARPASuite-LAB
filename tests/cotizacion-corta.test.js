/**
 * Tanda 2, punto 4: pantalla de cotización más corta y botón de compra sin "Pro".
 * node --test tests/cotizacion-corta.test.js
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const i18n = fs.readFileSync(path.join(__dirname, '..', 'js', 'arpa-i18n.js'), 'utf8');

test('las ayudas (ARPA IA y Pegar pedido) van debajo del resumen, no al principio', () => {
  const cot = html.indexOf('id="view-cotizacion"');
  const datos = html.indexOf('id="cot-nit"', cot);
  const resumen = html.indexOf('cot-cierre-block', cot);
  const ia = html.indexOf('id="arpa-ia-slot-cotizacion"', cot);
  const pp = html.indexOf('id="pp-slot-cotizacion"', cot);
  assert.ok(datos > 0 && resumen > datos && ia > resumen && pp > resumen, 'orden: datos → resumen → ayudas');
  assert.strictEqual((html.match(/id="arpa-ia-slot-cotizacion"/g) || []).length, 1);
  assert.strictEqual((html.match(/id="pp-slot-cotizacion"/g) || []).length, 1);
  assert.ok(/arpa-ia-slot no-print/.test(html) && /id="pp-slot-cotizacion" class="no-print"/.test(html), 'siguen fuera del PDF');
});

test('la pantalla de licencia ofrece "Comprar ARPA Suite" y ya no menciona planes Pro ni PYME en los botones', () => {
  assert.ok(/id="license-btn-comprar"[^>]*>Comprar ARPA Suite</.test(html));
  assert.ok(!/Comprar plan Pro|Comprar plan PYME/.test(html));
  assert.ok(!/id="license-btn-pro"|id="license-btn-pyme"/.test(html));
  assert.ok(/'license_gate.btn_comprar': 'Buy ARPA Suite'/.test(i18n));
  assert.ok(!/Buy Pro plan/.test(i18n));
});

test('cobros más compactos solo en la cotización', () => {
  assert.ok(/#cobros-editor-cot \.cobro-row \{ padding: 8px 10px/.test(html));
});
