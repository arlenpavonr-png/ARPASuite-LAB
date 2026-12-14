/**
 * Bienvenida y cotización en USTED, cobros legibles y CLABE solo en México (Gerente, 13-dic-2026).
 * node --test tests/primera-experiencia-usted.test.js
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

test('bienvenida: textos en español de usted', () => {
  const src = read('js/arpa-onboarding.js');
  const es = src.slice(src.indexOf('es: {'), src.indexOf('en: {'));
  assert.match(es, /magic_title: 'Mire, \{name\}\.'/);
  assert.match(es, /magic_title2: 'Así lo van a ver sus clientes\.'/);
  assert.match(es, /Su cliente recibe esto/);
  assert.match(es, /así queda con sus productos/);
  assert.match(es, /share: 'Enviármela por WhatsApp'/);
  assert.doesNotMatch(es, /\b(tu|tus|te van|Mira|tienes|haces|Toma|Ponle|quédate|mandes|Mandármela)\b/);
});

test('cotización: textos en usted (asistente IA, pegar pedido, catálogo)', () => {
  assert.match(read('js/arpa-ia/arpa-ia-panels.js'), /Describa el trabajo en sus palabras/);
  assert.match(read('js/arpa-ia/perfiles.js'), /Describa el trabajo en sus palabras/);
  const pp = read('js/arpa-pegar-pedido.js');
  assert.match(pp, /Pegar pedido \(de su asistente IA\)/);
  assert.doesNotMatch(pp, /de tu asistente IA|armó tu asistente|con tus precios/);
  assert.match(read('index.html'), /Vaya a Mi Catálogo para agregar sus productos/);
});

test('cobros: la descripción es un cuadro de 2 líneas (se lee completa a 390 px)', () => {
  const c = read('js/arpa-cobros.js');
  assert.match(c, /<textarea class="cobro-desc" rows="2"/);
  assert.match(read('index.html'), /textarea\.cobro-desc \{[^}]*min-height: 52px/);
  assert.match(read('js/arpa-cotizacion.js'), /textarea:not\(\.cobro-desc\)/);
});

test('CLABE solo se ofrece en México', () => {
  const src = read('js/arpa-i18n.js');
  assert.match(src, /function ocultarClabeFueraDeMexico\(scope\)/);
  assert.match(src, /opt\.hidden = !esMx && !elegida;/);
  assert.match(src, /ocultarClabeFueraDeMexico\(scope\);/);
});

test('datos de demo (DEMO-RFC-000, Av. Reforma 100, CLABE) solo viven en el modo demo del LAB', () => {
  const demo = read('js/arpa-lab-demo.js');
  assert.match(demo, /DEMO-RFC-000/);
  for (const f of ['index.html', 'js/arpa-brand.js', 'js/arpa-onboarding.js', 'js/arpa-cotizacion.js']) {
    assert.doesNotMatch(read(f), /DEMO-RFC-000|Av\. Reforma 100/, f);
  }
});

test('pantalla "Así funciona ARPA Suite" en usted', () => {
  const h = read('index.html');
  assert.match(h, /Va a llenar este formato/);
  assert.match(h, /Llene los datos del servicio/);
  assert.match(h, /Genere el PDF profesional/);
  assert.match(h, /Compártalo por WhatsApp o guárdelo/);
});
