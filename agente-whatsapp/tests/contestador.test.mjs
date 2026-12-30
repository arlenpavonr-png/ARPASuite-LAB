// Pruebas unitarias de las funciones puras del contestador.
// Correr: node --test agente-whatsapp/tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { crearEntorno } from '../ensayo/simulador.mjs';
import worker, { firmaValida, reenviar, tokenD360Valido } from '../intermediario-cloudflare/worker.js';

const { gs } = crearEntorno({ silencioso: true });
const NEG = gs.NEGOCIOS.automatismos;
// ARPA Suite responde en 2 campos (JSON): así lo arma Claude.
const J = (txt, nota = '') => JSON.stringify({ para_cliente: txt, nota_para_arlen: nota });
const COL = (y, m, d, h, min = 0) => Date.UTC(y, m - 1, d, h + 5, min); // hora Colombia → ms UTC

test('filtro de precios: deja pasar solo los de la ficha', () => {
  const ok = gs.filtrarPrecios_('Raptor 1200 desde $1.399.900; visita técnica $80.000.', NEG.preciosPermitidos);
  assert.equal(ok.ok, true);
  assert.deepEqual([...ok.encontrados], [1399900, 80000]);
  // 4-dic-2026: solo los precios publicados en la web. Bulldozer 850, Bulldog 1100 y Deimos A600 no están.
  for (const t of ['Bulldozer 850 desde $1.459.900', 'Bulldog 1100 desde $1.799.900', 'Deimos A600 desde $2.391.900']) {
    assert.equal(gs.filtrarPrecios_(t, NEG.preciosPermitidos).ok, false, t);
  }
  for (const t of ['Elite Slide 500 desde $1.199.900', 'Deimos A400 desde $1.948.900', 'Eagle 250 desde $2.199.900',
    'Phobos A25 desde $3.278.900', 'Shark 1000 desde $1.095.900']) {
    assert.equal(gs.filtrarPrecios_(t, NEG.preciosPermitidos).ok, true, t);
  }
  assert.equal(gs.filtrarPrecios_('La visita vale 80 mil pesos', NEG.preciosPermitidos).ok, true);
  // El Fox 1000 Pro se quitó de la web el 18-oct: su precio ya no puede salir.
  assert.equal(gs.filtrarPrecios_('Fox 1000 Pro desde $ 799.900', NEG.preciosPermitidos).ok, false);
  // El Pitbull 400 ($1.099.900) ya no se ofrece (Arlen, 26-oct).
  assert.equal(gs.filtrarPrecios_('Pitbull 400 desde $1.099.900', NEG.preciosPermitidos).ok, false);
  assert.equal(gs.filtrarPrecios_('Garantía de 2 años y 50 % de anticipo', NEG.preciosPermitidos).ok, true);
});

test('filtro de precios: bloquea valores inventados', () => {
  for (const t of ['La instalación vale $350.000', 'Le sale en 350 mil', 'Unos 1,5 millones con todo',
    'Son $1.200.000', 'El control adicional cuesta 90.000 pesos', 'Cuesta 300 USD', '$1.459.900 instalado']) {
    assert.equal(gs.filtrarPrecios_(t, NEG.preciosPermitidos).ok, false, t);
  }
});

test('filtro de precios: precio permitido junto a "instalación" sin aclarar que va aparte', () => {
  assert.equal(gs.filtrarPrecios_('Con instalación queda en $1.399.900', NEG.preciosPermitidos).ok, false);
  assert.equal(gs.filtrarPrecios_('Desde $1.399.900; la instalación se cotiza aparte.', NEG.preciosPermitidos).ok, true);
});

test('handoff: casos que se pasan a Arlen', () => {
  const casos = {
    '¿Cuánto cobra por instalar?': 'precio_instalacion',
    'cuanto vale la mano de obra': 'precio_instalacion',
    'Quiero agendar una visita': 'visita',
    '¿Pueden venir mañana?': 'visita',
    'Lo quiero, ¿cómo le pago?': 'compra',
    'Quiero hablar con una persona': 'persona',
    'Pésimo servicio': 'molesto',
    'Nadie responde en este número': 'molesto'
  };
  for (const [t, motivo] of Object.entries(casos)) {
    assert.equal(gs.decidirHandoff_(t).motivo, motivo, t);
  }
  assert.equal(gs.decidirHandoff_('La puerta mide 3 x 2 metros', { tieneFotos: true }).motivo, 'medidas_con_fotos');
});

test('handoff: preguntas normales no se pasan', () => {
  for (const t of ['Hola', '¿Cuánto vale un motor corredizo?', '¿El motor funciona sin luz?', '¿Tienen garantía?',
    'La puerta mide 3 x 2 metros']) {
    assert.equal(gs.decidirHandoff_(t, { tieneFotos: false }).pasar, false, t);
  }
});

test('silencio tras el eco de Arlen (12 h por defecto)', () => {
  const ahora = COL(2026, 10, 22, 10);
  const hist = [{ rol: 'cliente', ms: ahora - 7200000 }, { rol: 'arlen', ms: ahora - 3600000 }];
  assert.equal(gs.enSilencio_(hist, ahora, 12), true);
  assert.equal(gs.enSilencio_(hist, ahora + 12 * 3600000, 12), false);
  assert.equal(gs.enSilencio_([{ rol: 'asistente', ms: ahora }], ahora, 12), false);
});

test('cuándo responde Arlen: siempre "lo antes posible", sin días ni horas', () => {
  const h = NEG.horario;
  for (const ms of [COL(2026, 10, 21, 10), COL(2026, 10, 21, 16, 30), COL(2026, 10, 24, 22), COL(2026, 10, 23, 18),
    COL(2026, 11, 1, 12), COL(2026, 10, 22, 6)]) {
    assert.equal(gs.cuandoResponde_(ms, h, []).cuando, 'lo antes posible');
  }
  assert.equal(gs.cuandoResponde_(COL(2026, 10, 21, 10), h, []).enHorario, true);
  assert.equal(gs.cuandoResponde_(COL(2026, 10, 24, 22), h, []).enHorario, false);
  assert.equal(gs.cuandoResponde_(COL(2026, 10, 26, 10), h, ['2026-10-26']).cuando, 'lo antes posible');
});

test('emergencias: respuesta fija de Automatismos, sin horarios inventados', () => {
  for (const t of ['Hola, atienden emergencias?', 'Tienen servicio nocturno?', 'es una emergencia, no cierra el portón']) {
    assert.equal(gs.decidirHandoff_(t).motivo, 'emergencia', t);
  }
  assert.equal(gs.decidirHandoff_('Necesito un motor urgente').pasar, false);
  const f = gs.respuestaFija_(NEG, 'emergencia');
  assert.match(f, /^No prestamos servicio de emergencias. Si su equipo lo instalamos nosotros, le damos prioridad en horario laboral./);
  assert.match(f, /le responde lo antes posible/);
  assert.match(f, /foto o video/);
  assert.doesNotMatch(f, /lunes|mañana|primera hora|hoy mismo/);
  assert.match(gs.CEREBRO_AUTOMATISMOS, /EMERGENCIAS: no se prestan/);
  assert.match(gs.CEREBRO_AUTOMATISMOS, /Nunca invente horarios, servicios, tiempos de entrega, descuentos ni garantías/);
  // ARPA Suite no usa esta regla.
  assert.equal(gs.decidirHandoff_('¿Atienden emergencias?', { reglas: gs.NEGOCIOS.arpasuite.reglasHandoff }).pasar, false);
});

test('armado del prompt: sistema y mensajes', () => {
  const sis = gs.construirSistema_(NEG, { fecha: 'x', enHorario: false, cuando: 'lo antes posible', handoff: 'visita', nombre: 'Ana' });
  assert.equal(sis.length, 2);
  assert.match(sis[0].text, /NUNCA dé precios de instalación/);
  assert.equal(sis[0].cache_control.type, 'ephemeral');
  assert.match(sis[1].text, /Arlen responde: lo antes posible/);
  assert.match(sis[1].text, /\[ARLEN\]/);
  const msgs = gs.construirMensajes_([
    { rol: 'asistente', texto: 'mensaje viejo' },
    { rol: 'cliente', tipo: 'text', texto: 'Hola' },
    { rol: 'cliente', tipo: 'image', texto: '' },
    { rol: 'sistema', texto: 'no va' },
    { rol: 'arlen', texto: 'Ya le cotizo' },
    { rol: 'cliente', tipo: 'text', texto: 'Gracias' }
  ], 20);
  assert.deepEqual(JSON.parse(JSON.stringify(msgs)), [
    { role: 'user', content: 'Hola\n(El cliente envió una foto)' },
    { role: 'assistant', content: '(Arlen escribió desde su celular) Ya le cotizo' },
    { role: 'user', content: 'Gracias' }
  ]);
  const cuerpo = gs.cuerpoClaude_('claude-sonnet-5-5', sis, msgs);
  assert.equal(cuerpo.model, 'claude-sonnet-5-5');
  assert.equal(cuerpo.fallbacks, 'default');
  assert.ok(!('temperature' in cuerpo));
});

test('revisión de la respuesta: marca, markdown y respaldo', () => {
  const r1 = gs.revisarRespuesta_(NEG, '[ARLEN] **Claro**. Le paso su caso a Arlen.', { handoff: '' }, 'hoy mismo');
  assert.equal(r1.handoff, true);
  assert.equal(r1.enviar, 'Claro. Le paso su caso a Arlen.');
  const r2 = gs.revisarRespuesta_(NEG, 'La instalación vale $300.000', {}, 'lo antes posible');
  assert.equal(r2.bloqueada, true);
  assert.match(r2.enviar, /Le paso su caso a Arlen, que le responde lo antes posible/);
  const r3 = gs.revisarRespuesta_(NEG, 'Con gusto le ayudamos.', { handoff: 'visita' }, 'hoy mismo');
  assert.match(r3.enviar, /Le paso su caso a Arlen/);
  const r4 = gs.revisarRespuesta_(NEG, '', {}, 'hoy mismo');
  assert.equal(r4.handoff, true);
});

test('tono de usted', () => {
  assert.equal(gs.tieneTuteo_('¿Me puede enviar fotos de su puerta?'), false);
  assert.equal(gs.tieneTuteo_('¿Me puedes enviar fotos de tu puerta?'), true);
  assert.equal(gs.tieneTuteo_('Si tú quieres, te paso con Arlen'), true);
});

test('lectura del webhook: mensajes, ecos y estados', () => {
  const ev = gs.parsearWebhook_({ entry: [{ changes: [
    { field: 'messages', value: { metadata: { phone_number_id: '1' }, contacts: [{ wa_id: '573001', profile: { name: 'Ana' } }],
      messages: [{ from: '573001', id: 'w1', timestamp: '1700000000', type: 'text', text: { body: 'Hola' } },
        { from: '573001', id: 'w2', timestamp: '1700000001', type: 'image', image: { id: 'm1', caption: 'puerta' } }] } },
    { field: 'messages', value: { metadata: { phone_number_id: '1' }, statuses: [{ id: 'x', status: 'read' }] } },
    { field: 'smb_message_echoes', value: { metadata: { phone_number_id: '1' },
      message_echoes: [{ from: '573005683914', to: '573001', id: 'w3', timestamp: '1700000002', type: 'text', text: { body: 'Hola, soy Arlen' } }] } },
    { field: 'history', value: {} }
  ] }] });
  assert.equal(ev.length, 3);
  assert.equal(ev[0].nombre, 'Ana');
  assert.equal(ev[1].texto, 'puerta');
  assert.equal(ev[1].mediaId, 'm1');
  assert.equal(ev[2].tipo, 'eco');
  assert.equal(ev[2].cliente, '573001');
});

test('intermediario: firma X-Hub-Signature-256', async () => {
  const cuerpo = '{"entry":[]}';
  const secreto = 'secreto-de-prueba';
  const firma = 'sha256=' + crypto.createHmac('sha256', secreto).update(cuerpo).digest('hex');
  assert.equal(await firmaValida(cuerpo, firma, secreto), true);
  assert.equal(await firmaValida(cuerpo + ' ', firma, secreto), false);
  assert.equal(await firmaValida(cuerpo, 'sha256=00', secreto), false);
  assert.equal(await firmaValida(cuerpo, firma, ''), false);
});

test('intermediario: ruta /d360 de 360dialog exige código y no se salta la firma de Meta en las demás rutas', async () => {
  assert.equal(tokenD360Valido('abc123', 'abc123'), true);
  assert.equal(tokenD360Valido('abc124', 'abc123'), false);
  assert.equal(tokenD360Valido('', 'abc123'), false);
  assert.equal(tokenD360Valido(null, 'abc123'), false);
  assert.equal(tokenD360Valido('abc123', ''), false);
  assert.equal(tokenD360Valido('abc123', undefined), false);

  const llamadas = [];
  const fetchOriginal = globalThis.fetch;
  globalThis.fetch = async (url, opts) => { llamadas.push({ url, opts }); return { status: 200 }; };
  const pendientes = [];
  const ctx = { waitUntil: (p) => pendientes.push(p) };
  const env = { D360_TOKEN: 'codigo-secreto', APPS_SCRIPT_URL: 'https://ejemplo.test/web', RELAY_TOKEN: 'rel', META_APP_SECRET: 'meta' };
  const post = (ruta, cabeceras = {}) => worker.fetch(new Request('https://w.test' + ruta, { method: 'POST', body: '{"x":1}', headers: cabeceras }), env, ctx);
  try {
    assert.equal((await post('/d360?token=codigo-secreto')).status, 200);
    await Promise.all(pendientes);
    assert.equal(llamadas.length, 1);
    assert.equal(llamadas[0].url, 'https://ejemplo.test/web?relay_token=rel');
    assert.equal(llamadas[0].opts.body, '{"x":1}');

    assert.equal((await post('/d360?token=otro')).status, 401);
    assert.equal((await post('/d360')).status, 401);
    assert.equal((await post('/')).status, 401);              // sin firma de Meta, sigue rechazado
    assert.equal((await post('/?token=codigo-secreto')).status, 401); // el código solo vale en /d360
    assert.equal((await worker.fetch(new Request('https://w.test/d360?token=codigo-secreto', { method: 'POST', body: '{}' }), { ...env, D360_TOKEN: '' }, ctx)).status, 401);
    assert.equal(llamadas.length, 1);                          // ninguna de las rechazadas reenvió
  } finally {
    globalThis.fetch = fetchOriginal;
  }
});

test('intermediario: reenvía a Apps Script con relay_token', async () => {
  const llamadas = [];
  const estado = await reenviar('{"a":1}', { APPS_SCRIPT_URL: 'https://ejemplo.test/web', RELAY_TOKEN: 'abc' },
    async (url, opts) => { llamadas.push({ url, opts }); return { status: 200 }; });
  assert.equal(estado, 200);
  assert.equal(llamadas[0].url, 'https://ejemplo.test/web?relay_token=abc');
  assert.equal(llamadas[0].opts.body, '{"a":1}');
  assert.equal(llamadas[0].opts.redirect, 'follow');
});

test('descuentos: ni afirmar ni negar; "Eso se lo confirma Arlen directamente; ya le pasé su caso." y sin distribuidor/proveedor/lista oficial', () => {
  const c = NEG.cerebro;
  const s = Array.isArray(c) ? c.join(' ') : String(c);
  assert.match(s, /NO afirme que hay descuentos ni que no los hay/);
  assert.match(s, /NUNCA mencione distribuidor, proveedor ni "lista oficial"/);
  assert.doesNotMatch(s, /no manejamos rebajas/);
  assert.doesNotMatch(s, /son los de la lista oficial del distribuidor/);
  for (const t of ['¿Me hace un descuento?', 'Me pueden hacer una rebaja', 'Cuál es el último precio', 'Cuál es el mejor precio?']) {
    assert.equal(gs.decidirHandoff_(t).motivo, 'descuento', t);
  }
  assert.notEqual(gs.decidirHandoff_('¿La visita se descuenta si compro?').motivo, 'descuento');
  assert.equal(gs.respuestaFija_(NEG, 'descuento'), 'Eso se lo confirma Arlen directamente; ya le pasé su caso.');
  for (const t of ['Nuestros precios son los de la lista oficial del distribuidor y no manejamos rebajas.', 'Se lo consulto a nuestro proveedor.',
    '¡Bienvenido a Automatismos ARPA!']) {
    const r = gs.revisarRespuesta_(NEG, t, { handoff: '' }, 'lo antes posible');
    assert.equal(r.bloqueada, true, t);
  }
  assert.equal(gs.revisarRespuesta_(NEG, 'Le damos la bienvenida a Automatismos ARPA. ¿Qué tipo de puerta desea automatizar?', { handoff: '' }, 'lo antes posible').bloqueada, false);
  assert.match(s, /Le damos la bienvenida a Automatismos ARPA/);
  // ARPA Suite (6-dic): descuento y devolución tienen respuesta fija, sin pasar a Arlen (ver prueba propia).
  assert.equal(gs.decidirHandoff_('¿Me hace un descuento?', { reglas: gs.NEGOCIOS.arpasuite.reglasHandoff }).motivo, 'descuento');
});

// ── ARPA Suite (301 609 2542), Arlen 9-nov-2026 ──
const AS = gs.NEGOCIOS.arpasuite;
const opAS = { permiteUsd: true, revisaInstalacion: false };

test('ARPA Suite: activo, con cerebro de usted, link de prueba y soporte como la web', () => {
  assert.equal(AS.activo, true);
  assert.equal(AS.trato, 'usted');
  assert.equal(AS.usaPais, true);
  assert.equal(AS.pausaPersona, true);
  const c = gs.textoCerebro_(AS);
  assert.match(c, /Asistente ARPA Suite/);
  assert.match(c, /link de la prueba gratis: https:\/\/arpatechnologyglobal\.com/); // sin la propiedad, la página principal
  assert.match(c, /NO hay descuentos, promociones ni devoluciones/);
  assert.match(c, /No diga que es una persona/);
  assert.match(c, /Siempre de USTED/);
  assert.match(c, /"Soporte incluido"/);
  assert.match(c, /nunca use "ella" ni "él"/);
  assert.equal(gs.tieneTuteo_(c.split('\n').filter((l) => /^- (Salude|Explique|Pídale)/.test(l)).join(' ')), false);
  assert.equal(gs.textoCerebro_(NEG), NEG.cerebro);
});

test('ARPA Suite: pagos, Gumroad fuera de Colombia y pasar a Arlen en Colombia', () => {
  const c = gs.textoCerebro_(AS);
  assert.match(c, /https:\/\/arpatech\.gumroad\.com\/l\/arpa-suite-tecnico/);
  assert.match(c, /https:\/\/arpatech\.gumroad\.com\/l\/vdfeuq/);
  assert.match(c, /https:\/\/arpatech\.gumroad\.com\/l\/frpjcu/);
  assert.match(c, /EN COLOMBIA \(Nequi o transferencia\): usted NO da enlaces de pago/);
});

test('ARPA Suite: precios de la web (USD, COP, MXN, PEN) permitidos; los demás no', () => {
  for (const t of ['La licencia Técnico vale 83 USD, pago único.', 'PYME: 190 USD. White Label: USD 333.',
    'Son $83 USD de por vida.', 'En Colombia: $340.000, $779.000 y $1.365.000 COP.', '83 dólares, sin mensualidades',
    'En México: $1,535 MXN, $3,515 MXN y $6,160 MXN.', 'Son 1,535 MXN de por vida.', 'MXN 3,515 pago único',
    'En Perú: S/ 307, S/ 703 y S/ 1,232.', 'Son 307 soles, pago único.', 'Plan PYME: S/. 703']) {
    assert.equal(gs.filtrarPrecios_(t, AS.preciosPermitidos, opAS).ok, true, t);
  }
  for (const t of ['Hoy te la dejo en 59 USD.', 'Cuesta $59.', 'Son 1.616 MXN aprox.', 'Vale 75 dólares', 'Son 300 soles',
    'Son $1,600 MXN', 'Cuesta S/ 250', 'Son 1,000 pesos mexicanos', '25 euros']) {
    assert.equal(gs.filtrarPrecios_(t, AS.preciosPermitidos, opAS).ok, false, t);
  }
});

test('ARPA Suite: país por el número del cliente', () => {
  assert.equal(gs.paisPorNumero_('528115551234'), 'México');
  assert.equal(gs.paisPorNumero_('+57 301 609 2542'), 'Colombia');
  assert.equal(gs.paisPorNumero_('51987654321'), 'Perú');
  assert.equal(gs.paisPorNumero_('593991234567'), 'Ecuador');
  assert.equal(gs.paisPorNumero_('12125551234'), 'Estados Unidos o Canadá');
  assert.equal(gs.paisPorNumero_('99912345'), '');
  const sis = gs.construirSistema_(AS, { fecha: 'x', enHorario: true, cuando: 'hoy', pais: 'México' });
  assert.match(sis[1].text, /País del cliente \(por el indicativo de su número de WhatsApp\): México\. Cotice en pesos mexicanos/);
  assert.match(sis[1].text, /enlace de Gumroad/);
  const col = gs.construirSistema_(AS, { fecha: 'x', enHorario: true, cuando: 'hoy', pais: 'Colombia' });
  assert.match(col[1].text, /se pasa el caso a Arlen/);
  const sin = gs.construirSistema_(AS, { fecha: 'x', enHorario: true, cuando: 'hoy', pais: '' });
  assert.match(sin[1].text, /no se sabe/);
  // Automatismos no lleva línea de país.
  assert.doesNotMatch(gs.construirSistema_(NEG, { fecha: 'x', enHorario: true, cuando: 'hoy' })[1].text, /País del cliente/);
});

test('ARPA Suite: "instalar la app" no se confunde con mano de obra', () => {
  assert.equal(gs.filtrarPrecios_('Son 83 USD y para instalar la app tocas el botón Instalar.', AS.preciosPermitidos, opAS).ok, true);
  assert.equal(gs.decidirHandoff_('¿Cuánto cuesta instalar la app?', { reglas: AS.reglasHandoff }).pasar, false);
  assert.equal(gs.decidirHandoff_('¿Cómo la descargo?', { reglas: AS.reglasHandoff }).pasar, false);
});

test('ARPA Suite: compra pasa a Arlen solo en Colombia (o país desconocido); fuera, el robot da Gumroad', () => {
  const r = { reglas: AS.reglasHandoff };
  assert.equal(gs.decidirHandoff_('Ya quiero comprar, ¿cómo pago?', { reglas: AS.reglasHandoff, pais: 'Colombia' }).motivo, 'compra');
  assert.equal(gs.decidirHandoff_('Ya quiero comprar, ¿cómo pago?', { reglas: AS.reglasHandoff, pais: '' }).motivo, 'compra');
  assert.equal(gs.decidirHandoff_('Ya quiero comprar, ¿cómo pago?', { reglas: AS.reglasHandoff, pais: 'México' }).pasar, false);
  assert.equal(gs.decidirHandoff_('Quiero hablar con una persona', { reglas: AS.reglasHandoff, pais: 'México' }).motivo, 'persona');
  assert.equal(gs.decidirHandoff_('Quiero hablar con una persona', r).motivo, 'persona');
  assert.equal(gs.decidirHandoff_('Pésimo, nadie responde', r).motivo, 'molesto');
  assert.equal(gs.decidirHandoff_('¿Eres un bot?', r).pasar, false);
  assert.equal(gs.decidirHandoff_('¿Pueden venir mañana?', r).pasar, false);
  // Automatismos no cambia: el robot sí se pasa a Arlen.
  assert.equal(gs.decidirHandoff_('¿Es un robot?').motivo, 'persona');
});

test('ARPA Suite: planificar usa el país del número para decidir la compra', () => {
  const base = { negocio: AS, config: { activo: true, excluidos: [], silencioHoras: 0 }, historial: [], ahoraMs: 1000, duplicado: false };
  const ev = (cliente) => ({ tipo: 'mensaje', msgTipo: 'text', texto: '¿Cómo pago?', cliente, timestampMs: 1000 });
  assert.equal(gs.planificar_(ev('57300111222'), base).handoff, 'compra');
  assert.equal(gs.planificar_(ev('528115551234'), base).handoff, '');
  assert.equal(gs.planificar_(ev('51987654321'), base).handoff, '');
});

test('ARPA Suite: persona = respuesta fija de usted y pausa; nunca "él"/"ella"', () => {
  assert.equal(gs.respuestaFija_(AS, 'persona'), 'Con gusto, le paso su caso a Arlen, que le responde lo antes posible.');
  assert.equal(gs.respuestaFija_(AS, 'compra'), '');
  assert.equal(gs.limpiarRespuesta_('Eso lo confirma ella directamente.'), 'Eso lo confirma Arlen directamente.');
});

test('ARPA Suite: respaldo y acuse de usted', () => {
  const rev = gs.revisarRespuesta_(AS, J('Hoy te la dejo en 59 USD.'), { handoff: '' }, 'mañana a las 8 a. m.');
  assert.equal(rev.bloqueada, true);
  assert.match(rev.enviar, /Le paso su caso a Arlen/);
  assert.match(rev.enviar, /7 días gratis, sin tarjeta, dando clic en/);
  assert.equal(gs.tieneTuteo_(rev.enviar), false);
  const ok = gs.revisarRespuesta_(AS, J('[ARLEN] Listo, para el pago le aviso a Arlen.'), { handoff: 'compra' }, 'hoy');
  assert.equal(ok.handoff, true);
  assert.equal(ok.bloqueada, false);
  assert.equal(gs.textoAcuse_(AS, 'image', 'hoy'), 'Recibimos su foto, gracias. Arlen le responde hoy.');
  assert.equal(gs.textoAcuse_(AS, 'audio', 'hoy').includes('escríbanos'), true);
  assert.equal(gs.textoAcuse_(NEG, 'image', 'hoy'), 'Recibimos su foto, gracias. Arlen le responde hoy.');
});
test('contador: escribieron, cotizados, compraron y mirones (sin que Arlen marque nada)', () => {
  const dia = COL(2026, 11, 20, 0);
  const h = (hora, min = 0) => COL(2026, 11, 20, hora, min);
  const F = (ms, cliente, rol, tipo, texto, nota = '', nombre = '') => ({ ms, negocio: 'automatismos', cliente, nombre, rol, tipo, texto, nota });
  const filas = [
    // Mirón: pregunta el precio y se va.
    F(h(9), '571', 'cliente', 'text', '¿Cuánto vale el motor corredizo?', 'normal', 'Pedro'),
    F(h(9, 1), '571', 'asistente', 'text', 'Desde $1.459.900...', 'normal'),
    // Cotizado: Arlen le manda la cotización de ARPA Suite desde el celular.
    F(h(10), '572', 'cliente', 'text', 'Necesito instalar un motor batiente', 'handoff_precio_instalacion', 'Lucía'),
    F(h(11), '572', 'arlen', 'document', '', 'eco;archivo=Cotizacion_AP-COT-213_Lucia_Gomez.pdf'),
    // Venta casi segura: el cliente dice que ya consignó.
    F(h(12), '573', 'cliente', 'text', 'Buenas, el control no me funciona', 'normal', 'Mario'),
    F(h(13), '573', 'arlen', 'text', 'Le envío la cotización: $180.000', 'eco'),
    F(h(15), '573', 'cliente', 'text', 'Listo, ya le consigné. ¿Cuándo vienen?', 'normal'),
    // Venta confirmada: Arlen manda la cuenta de cobro de ARPA Suite (el cliente escribió ayer).
    F(dia - 3600000, '574', 'cliente', 'text', 'Me interesa el Bulldozer', 'normal', 'Ana'),
    F(h(16), '574', 'arlen', 'document', '', 'eco;archivo=CuentaCobro_CC-012_Ana_Ruiz.pdf'),
    // Posible comprobante: foto después de la cotización.
    F(h(8), '575', 'cliente', 'text', 'Precio de la fotocelda', 'normal', 'Juan'),
    F(h(8, 30), '575', 'arlen', 'text', 'Cotización: el par queda en $120.000', 'eco'),
    F(h(17), '575', 'cliente', 'image', '', 'media_image'),
    // Chat que solo abrió Arlen: no cuenta.
    F(h(18), '576', 'arlen', 'text', 'Hola, ¿cómo le fue con la puerta?', 'eco'),
  ];
  const chats = gs.clasificarChats_(filas, dia, h(23));
  const por = Object.fromEntries(chats.map((c) => [c.cliente, c.estado]));
  assert.equal(por['571'], 'solo_pregunto');
  assert.equal(por['572'], 'cotizado');
  assert.equal(por['573'], 'venta_probable');
  assert.equal(por['574'], 'venta');
  assert.equal(por['575'], 'venta_probable');
  assert.equal(por['576'], undefined);
  const r = gs.resumenEmbudo_(chats);
  assert.equal(r.escribieron, 4); // Ana escribió ayer: cuenta por la venta, no como "escribió hoy"
  assert.equal(r.nuevos, 4);
  assert.equal(r.ventas, 1);
  assert.equal(r.ventasProbables, 2);
  assert.equal(r.cotizados, 1);
  assert.equal(r.soloPreguntaron, 1);
  assert.ok(r.temas['precio'] >= 2 && r.temas['instalación'] === 1);
  const texto = gs.textoInformeEmbudo_(chats, { titulo: 'Hoy', negocios: { automatismos: 'Automatismos ARPA' }, preguntarVentas: true, bloqueGemini: true });
  assert.match(texto, /Compraron: 1 \+ 2 casi seguro/);
  assert.match(texto, /Solo preguntaron \(mirones\): 1/);
  assert.match(texto, /Mario \+573/);
  const gemini = texto.split('Para Gemini')[1];
  assert.ok(gemini && !/57\d|Mario|Lucía|Pedro/.test(gemini), 'el bloque de Gemini no lleva nombres ni teléfonos');
  // Un día después, sin movimiento: no aparece nadie.
  assert.equal(gs.clasificarChats_(filas, h(23), h(23) + 86400000).length, 0);
  assert.equal(gs.inicioDiaColombia_(h(15)), dia);
});

test('contador: el eco guarda el nombre del PDF que manda Arlen', () => {
  const ev = gs.parsearWebhook_({ entry: [{ changes: [{ field: 'smb_message_echoes', value: { metadata: { phone_number_id: '1' },
    message_echoes: [{ id: 'w1', to: '573001112233', timestamp: '1', type: 'document', document: { filename: 'Cotizacion_AP-COT-213_Diego_Villa.pdf' } }] } }] }] });
  assert.equal(ev[0].archivo, 'Cotizacion_AP-COT-213_Diego_Villa.pdf');
  assert.equal(gs.archivoDeNota_('eco;archivo=Cotizacion_AP-COT-213_Diego_Villa.pdf'), 'Cotizacion_AP-COT-213_Diego_Villa.pdf');
});

/* ---------- 19-nov-2026: visita reembolsable, calificar al cliente, topes y avisos de falla ---------- */

test('cerebro: visita reembolsable en Medellín y las preguntas para calificar', () => {
  const c = gs.CEREBRO_AUTOMATISMOS;
  assert.match(c, /reembolsable/);
  assert.match(c, /se le descuentan de la compra/);
  assert.doesNotMatch(c, /descontar o no cobrar, diga que eso lo revisa Arlen/);
  assert.match(c, /Para cuándo lo necesita/);
  assert.match(c, /ya tiene motor/);
  assert.match(c, /Ciudad o municipio/);
  assert.match(c, /nunca como menú/);
});

test('tope diario: por chat y en total, avisando una sola vez', () => {
  const lim = { dia: 3, chat: 2 };
  let e = null;
  let r = gs.decidirCupo_(e, '2026-11-19', 'A', lim); assert.equal(r.ok, true); e = r.estado;
  r = gs.decidirCupo_(e, '2026-11-19', 'A', lim); assert.equal(r.ok, true); e = r.estado;
  r = gs.decidirCupo_(e, '2026-11-19', 'A', lim); assert.equal(r.ok, false); assert.equal(r.motivo, 'tope_chat'); assert.equal(r.recienLlego, true); e = r.estado;
  r = gs.decidirCupo_(e, '2026-11-19', 'A', lim); assert.equal(r.recienLlego, false); e = r.estado;
  r = gs.decidirCupo_(e, '2026-11-19', 'B', lim); assert.equal(r.ok, true); e = r.estado;
  r = gs.decidirCupo_(e, '2026-11-19', 'C', lim); assert.equal(r.ok, false); assert.equal(r.motivo, 'tope_dia'); assert.equal(r.recienLlego, true); e = r.estado;
  // Día nuevo: arranca de cero.
  r = gs.decidirCupo_(e, '2026-11-20', 'A', lim); assert.equal(r.ok, true); assert.equal(r.estado.total, 1);
});

test('resumen para priorizar: ciudad, urgencia y motor actual', () => {
  let r = gs.resumenLead_(['Hola, vivo en Envigado', 'lo necesito urgente, la puerta no cierra', 'el motor se dañó']);
  assert.equal(r.ciudad, 'envigado (zona de instalación)');
  assert.equal(r.urgencia, 'ALTA');
  assert.equal(r.motor, 'ya tiene motor (cambio)');
  r = gs.resumenLead_(['Soy de Bogotá, solo estoy averiguando', 'es la primera vez, no tiene motor']);
  assert.equal(r.ciudad, 'fuera del Valle de Aburrá (envío)');
  assert.equal(r.urgencia, 'baja (averiguando)');
  assert.equal(r.motor, 'primera vez');
  r = gs.resumenLead_(['para mañana si se puede']);
  assert.equal(r.urgencia, 'ALTA');
  r = gs.resumenLead_(['Hola']);
  assert.deepEqual({ ...r }, { ciudad: 'sin dato', urgencia: 'sin dato', motor: 'sin dato' });
});

test('integración: al pasar el tope del chat responde el mensaje fijo y avisa a Arlen una vez', async () => {
  const sim = await import('../ensayo/simulador.mjs');
  const ent = sim.instalar(sim.crearEntorno({ silencioso: true }), { MAX_RESPUESTAS_CHAT_DIA: '2' });
  for (let i = 0; i < 4; i += 1) {
    ent.estado.reloj += 60000;
    sim.postear(ent, sim.texto(ent, '573001112233', 'Ana', 'Hola, info del motor corredizo ' + i));
  }
  assert.equal(ent.estado.llamadasClaude.length, 2, 'solo 2 llamadas a Claude');
  assert.equal(ent.estado.enviados.length, 4, 'el cliente siempre recibe respuesta');
  assert.match(ent.estado.enviados[3].texto, /Le paso su caso a Arlen/);
  const fallas = ent.estado.correos.filter((c) => /^\[FALLA\]/.test(c.subject));
  assert.equal(fallas.length, 1);
  assert.match(fallas[0].subject, /tope_chat/);
});

test('integración: si Claude falla, a Arlen le llega un correo de falla (uno por hora)', async () => {
  const sim = await import('../ensayo/simulador.mjs');
  const ent = sim.instalar(sim.crearEntorno({ silencioso: true, claude: () => ({ __status: 500, type: 'error' }) }));
  for (let i = 0; i < 3; i += 1) {
    ent.estado.reloj += 60000;
    sim.postear(ent, sim.texto(ent, '57300999000' + i, 'Cliente', 'Hola'));
  }
  const fallas = ent.estado.correos.filter((c) => /^\[FALLA\]/.test(c.subject));
  assert.equal(fallas.length, 1, 'no llena el buzón');
  assert.match(fallas[0].subject, /claude_500/);
  assert.equal(ent.estado.enviados.length, 3, 'el cliente igual recibe el mensaje fijo');
});

test('integración: el correo de "pasar a Arlen" trae la pista para priorizar', async () => {
  const sim = await import('../ensayo/simulador.mjs');
  const ent = sim.instalar(sim.crearEntorno({ silencioso: true }));
  sim.postear(ent, sim.texto(ent, '573004445566', 'Luis', 'Vivo en Itagüí y es urgente, quiero agendar una visita'));
  const caso = ent.estado.correos.find((c) => /Pasar a Arlen/.test(c.subject));
  assert.ok(caso, 'llega el aviso');
  assert.match(caso.subject, /\[PRIORIDAD ALTA\]/);
  assert.match(caso.body, /Ciudad: itagui \(zona de instalación\)/);
  assert.match(caso.body, /Urgencia: ALTA/);
});
/* ---------- 8 correcciones del Paso 0 (Arlen y el Gerente General, 4-dic-2026) ---------- */

test('(a)(b) no salen IVA, Addi ni crédito: la respuesta se cambia por el mensaje fijo', () => {
  for (const t of ['El precio ya tiene el IVA incluido.', 'Puede pagar con Addi.', 'Se lo dejamos a crédito.',
    'Tenemos financiación a 6 cuotas.']) {
    const r = gs.revisarRespuesta_(NEG, t, { handoff: '' }, 'hoy mismo');
    assert.equal(r.handoff, true, t);
    assert.match(r.enviar, /Arlen/, t);
    assert.ok(r.motivos.some((m) => /^prohibida_/.test(m)), t);
  }
  const bien = gs.revisarRespuesta_(NEG, 'Elite Slide 500 desde $1.199.900; la instalación se cotiza aparte.', { handoff: '' }, 'hoy mismo');
  assert.equal(bien.handoff, false);
  assert.match(bien.enviar, /1\.199\.900/);
});

test('(a)(b)(c) el cerebro no menciona IVA incluido y dice que no cotiza a medida', () => {
  const c = gs.CEREBRO_AUTOMATISMOS;
  assert.doesNotMatch(c, /IVA incluido/);
  assert.doesNotMatch(c, /tarjeta de crédito/);
  assert.match(c, /NUNCA mencione el IVA/);
  assert.match(c, /Eso se lo confirma Arlen directamente; ya le pasé su caso y le responde lo antes posible./);
  assert.match(c, /No cotiza puertas a medida/);
  assert.match(c, /Raptor 1200 desde \$1\.399\.900/);
});

test('(c) puertas a medida, IVA o crédito pasan el caso a Arlen', () => {
  for (const t of ['¿Ustedes fabrican la puerta a la medida?', 'Necesito una puerta nueva', '¿Eso incluye IVA?',
    '¿Lo puedo pagar a crédito?', '¿Manejan cuotas?']) {
    assert.equal(gs.decidirHandoff_(t, {}).pasar, true, t);
  }
  // ARPA Suite no usa estas reglas.
  assert.equal(gs.decidirHandoff_('¿Eso incluye IVA?', { reglas: gs.NEGOCIOS.arpasuite.reglasHandoff }).pasar, false);
});

test('(e) chat en pausa tras pedir una persona, hasta #robot o reactivarChat', () => {
  const pausa = { rol: 'sistema', tipo: 'pausa', nota: 'pausa_persona', texto: '' };
  assert.equal(gs.chatEnPausa_([]), false);
  assert.equal(gs.chatEnPausa_([pausa]), true);
  assert.equal(gs.chatEnPausa_([pausa, { rol: 'cliente', texto: 'hola?' }]), true);
  assert.equal(gs.chatEnPausa_([pausa, { rol: 'arlen', texto: 'Listo, #robot' }]), false);
  assert.equal(gs.chatEnPausa_([pausa, { rol: 'sistema', nota: 'reactivado' }]), false);
  assert.equal(gs.chatEnPausa_([{ rol: 'sistema', nota: 'reactivado' }, pausa]), true);
});

test('(d) fila del Tablero de ventas con origen "WhatsApp robot"', () => {
  const fila = gs.filaTablero_({ cliente: '573001112233', nombre: 'Ana', texto: 'Hola, vivo en Envigado y tengo un portón corredizo' },
    '04/12/2026', NEG.origenTablero);
  assert.deepEqual([...fila.slice(0, 6)], ['04/12/2026', 'Ana', 'envigado', 'WhatsApp robot', 'Corrediza', 'Nuevo']);
  assert.match(fila[9], /^Tel\. \+573001112233\. Primer mensaje: "Hola, vivo en Envigado/);
  assert.equal(fila.length, 10);
});

test('(h) el modelo por defecto es Haiku y no pide reintento con otro modelo', () => {
  assert.equal(gs.CONTESTADOR_DEFAULTS.CLAUDE_MODELO, 'claude-haiku-5-5');
  const cuerpo = gs.cuerpoClaude_('claude-haiku-5-5', [], [{ role: 'user', content: 'Hola' }]);
  assert.equal(cuerpo.model, 'claude-haiku-5-5');
  assert.equal(cuerpo.fallbacks, undefined);
});

test('integración (d)(e): anota en el Tablero, y si pide una persona el robot se calla hasta #robot', async () => {
  const sim = await import('../ensayo/simulador.mjs');
  const ent = sim.instalar(sim.crearEntorno({ silencioso: true }));
  const tablero = ent.gs.SpreadsheetApp.create('Tablero de ventas (simulado)');
  tablero.insertSheet('Contactos');
  ent.estado.props.TABLERO_SHEET_ID = tablero.getId();
  const cli = '573007778899';
  sim.postear(ent, sim.texto(ent, cli, 'Marta', 'Hola, tengo una puerta de garaje en Bello'));
  const filas = tablero.getSheetByName('Contactos').filas;
  assert.equal(filas.length, 1, 'cliente nuevo anotado');
  assert.equal(filas[0][3], 'WhatsApp robot');
  ent.estado.reloj += 60000;
  sim.postear(ent, sim.texto(ent, cli, 'Marta', 'Quiero hablar con una persona'));
  assert.equal(filas.length, 1, 'no se anota dos veces');
  const enviadosAntes = ent.estado.enviados.length;
  assert.ok(ent.estado.correos.some((c) => /Pasar a Arlen/.test(c.subject) && /#robot/.test(c.body)), 'aviso a Arlen');
  ent.estado.reloj += 60000;
  sim.postear(ent, sim.texto(ent, cli, 'Marta', '¿Hola? ¿Siguen ahí?'));
  assert.equal(ent.estado.enviados.length, enviadosAntes, 'en pausa: no contesta');
  // Arlen escribe #robot desde el celular y pasan las 12 h de silencio: vuelve a contestar.
  sim.postear(ent, sim.ecoArlen(ent, cli, '#robot'));
  ent.estado.reloj += 13 * 3600000;
  sim.postear(ent, sim.texto(ent, cli, 'Marta', 'Otra pregunta'));
  assert.equal(ent.estado.enviados.length, enviadosAntes + 1, 'reactivado');
});

test('avisos a Arlen por WhatsApp (4-dic-2026): borrador, pasar y plantilla', () => {
  const ev = { cliente: '573001112233', nombre: 'Carolina', texto: 'Quiero hablar\ncon una persona', msgTipo: 'text' };
  const b = gs.textoAvisoWhatsApp_('borrador', NEG, ev, '', 'Con gusto le ayudo.');
  assert.match(b, /^\[Borrador\]/);
  assert.match(b, /Con gusto le ayudo\./);
  assert.match(b, /wa\.me\/573001112233/);
  const p = gs.textoAvisoWhatsApp_('pasar', NEG, ev, 'handoff_persona', '');
  assert.match(p, /^Pasar a Arlen/);
  assert.match(p, /Motivo: pidió hablar con una persona/);
  const t = gs.plantillaPersona_(ev);
  assert.equal(t.name, 'cliente_pide_persona');
  assert.equal(t.language.code, 'es_CO');
  const datos = t.components[0].parameters.map(x => x.text);
  assert.equal(JSON.stringify(datos), JSON.stringify(['Carolina', '+573001112233', 'Quiero hablar con una persona', '573001112233']));
  for (const d of datos) assert.doesNotMatch(d, /[\r\n\t]/);
  assert.equal(gs.textoCorto_('x'.repeat(500), 200, true).length, 200);
});

test('estados "failed" de Meta: se leen con su motivo (4-dic-2026)', () => {
  const payload = { entry: [{ changes: [{ field: 'messages', value: {
    metadata: { phone_number_id: '111' },
    statuses: [
      { id: 'wamid.ok', status: 'delivered', recipient_id: '573003208557' },
      { id: 'wamid.mal', status: 'failed', recipient_id: '+57 300 320 8557',
        errors: [{ code: 131047, title: 'Re-engagement message', error_data: { details: 'Fuera de 24 h' } }] }
    ]
  } }] }] };
  const f = gs.estadosFallidos_(payload);
  assert.equal(f.length, 1);
  assert.equal(f[0].destino, '573003208557');
  assert.equal(f[0].wamid, 'wamid.mal');
  assert.match(f[0].motivo, /131047 Re-engagement message — Fuera de 24 h/);
  assert.equal(gs.parsearWebhook_(payload).length, 0);
  assert.equal(gs.estadosFallidos_({}).length, 0);
});

/* ---------- Revisión del Gerente General a las 5 pruebas de Arlen (4-dic-2026) ---------- */

test('(1) sigue el tipo de puerta del ÚLTIMO mensaje', () => {
  assert.equal(gs.tipoPuertaEn_('No, ahora es una corrediza'), 'corrediza');
  assert.equal(gs.tipoPuertaEn_('Tengo un techo corredizo'), 'techo corredizo');
  assert.equal(gs.tipoPuertaEn_('Es batiente de 2 hojas'), 'batiente');
  assert.equal(gs.tipoPuertaEn_('Hola, buenas'), '');
  const sis = gs.construirSistema_(NEG, { fecha: 'x', enHorario: true, cuando: 'lo antes posible', tipoPuerta: 'corrediza' });
  assert.match(sis[1].text, /ÚLTIMO mensaje el cliente habla de: corrediza/);
  assert.match(gs.CEREBRO_AUTOMATISMOS, /siga el tipo de su ÚLTIMO mensaje/);
});

test('(1) en borrador, lo que el robot habría respondido cuenta como respuesta, y el reinicio borra lo viejo', () => {
  const msgs = gs.construirMensajes_([
    { rol: 'cliente', tipo: 'text', texto: 'Prueba vieja de garaje' },
    { rol: 'sistema', tipo: 'borrador', texto: 'Respuesta vieja Shark 1000', nota: 'normal' },
    { rol: 'sistema', tipo: 'reinicio', texto: 'Historial reiniciado', nota: 'reinicio' },
    { rol: 'cliente', tipo: 'text', texto: 'Hola, tengo una puerta de garaje' },
    { rol: 'sistema', tipo: 'borrador', texto: 'Para garaje tenemos el Shark 1000.', nota: 'normal' },
    { rol: 'sistema', tipo: 'pausa', texto: 'no va', nota: 'pausa_persona' },
    { rol: 'cliente', tipo: 'text', texto: 'Mejor una corrediza' }
  ], 20);
  assert.deepEqual(JSON.parse(JSON.stringify(msgs)), [
    { role: 'user', content: 'Hola, tengo una puerta de garaje' },
    { role: 'assistant', content: 'Para garaje tenemos el Shark 1000.' },
    { role: 'user', content: 'Mejor una corrediza' }
  ]);
  const pausa = { rol: 'sistema', tipo: 'pausa', nota: 'pausa_persona', texto: '' };
  assert.equal(gs.chatEnPausa_([pausa, { rol: 'sistema', nota: 'reinicio' }]), false);
  assert.equal(gs.historialDesdeReinicio_([{ rol: 'cliente' }]).length, 1);
});

test('(1) integración en borrador: los mensajes no se juntan y el contexto trae la puerta nueva', async () => {
  const sim = await import('../ensayo/simulador.mjs');
  const ent = sim.instalar(sim.crearEntorno({ silencioso: true }), { MODO_BORRADOR: 'SI' });
  const cli = '573003208557';
  sim.postear(ent, sim.texto(ent, cli, 'Arlen', 'Hola, tengo una puerta de garaje'));
  ent.estado.reloj += 60000;
  sim.postear(ent, sim.texto(ent, cli, 'Arlen', 'No, mejor es una corrediza'));
  const ultima = ent.estado.llamadasClaude[ent.estado.llamadasClaude.length - 1].body;
  assert.deepEqual(ultima.messages.map((m) => m.role), ['user', 'assistant', 'user']);
  assert.match(ultima.system[1].text, /habla de: corrediza/);
  assert.equal(ent.estado.enviados.filter((e) => e.to === cli).length, 0, 'en borrador no se le escribe al cliente');
});

test('(2) nunca promete "hoy mismo"', () => {
  const h = NEG.horario;
  for (let hora = 0; hora < 24; hora += 1) {
    assert.notEqual(gs.cuandoResponde_(COL(2026, 10, 21, hora), h, []).cuando, 'hoy mismo');
  }
  assert.match(gs.CEREBRO_AUTOMATISMOS, /Nunca prometa que Arlen responde "hoy mismo"/);
});

test('(3)(4) persona e IVA/crédito: respuesta fija, sin Claude', async () => {
  const sim = await import('../ensayo/simulador.mjs');
  const ent = sim.instalar(sim.crearEntorno({ silencioso: true }));
  const cli = '573001231234';
  sim.postear(ent, sim.texto(ent, cli, 'Pedro', '¿El precio incluye IVA?'));
  assert.equal(ent.estado.llamadasClaude.length, 0);
  assert.equal(ent.estado.enviados[0].texto, 'Eso se lo confirma Arlen directamente; ya le pasé su caso y le responde lo antes posible.');
  ent.estado.reloj += 60000;
  sim.postear(ent, sim.texto(ent, cli, 'Pedro', '¿Lo puedo pagar a crédito?'));
  assert.equal(ent.estado.enviados[1].texto, 'Eso se lo confirma Arlen directamente; ya le pasé su caso y le responde lo antes posible.');
  ent.estado.reloj += 60000;
  sim.postear(ent, sim.texto(ent, cli, 'Pedro', 'Quiero hablar con una persona'));
  assert.equal(ent.estado.llamadasClaude.length, 0);
  assert.equal(ent.estado.enviados[2].texto, 'Con gusto, le paso su caso a Arlen, que le responde lo antes posible.');
  ent.estado.reloj += 60000;
  sim.postear(ent, sim.texto(ent, cli, 'Pedro', '¿Hola?'));
  assert.equal(ent.estado.enviados.length, 3, 'después de pedir una persona se calla en ese chat');
  assert.ok(ent.estado.correos.some((c) => /Motivo: pidió hablar con una persona/.test(c.body)));
  assert.doesNotMatch(gs.CEREBRO_AUTOMATISMOS, /Arlen le confirma el valor final/);
});

test('(5) el motivo del aviso sale en español claro', () => {
  assert.deepEqual([...gs.palabrasProhibidasEn_('Eso no incluye IVA', NEG.palabrasProhibidas)], ['prohibida_iva']);
  assert.equal(gs.motivoLegible_('normal,prohibida_iva'), 'la respuesta mencionaba IVA, crédito o financiación (no se envió)');
  assert.equal(gs.motivoLegible_('handoff_iva_credito,respuesta_fija'), 'preguntó por IVA o crédito');
  assert.equal(gs.motivoLegible_('media_image'), 'mandó una foto');
  assert.equal(gs.motivoLegible_(''), 'el robot le pasa el caso');
  const ev = { cliente: '573001112233', nombre: 'Ana', texto: '¿Incluye IVA?', msgTipo: 'text' };
  const p = gs.textoAvisoWhatsApp_('pasar', NEG, ev, 'normal,prohibida_iva', '');
  assert.match(p, /Motivo: la respuesta mencionaba IVA/);
  assert.doesNotMatch(p, /prohibida|normal/);
  assert.ok(!p.includes(String.fromCharCode(92)), 'sin barras invertidas');
});

test('Arlen siempre se nombra "Arlen", nunca "ella" ni "él"', () => {
  assert.match(gs.CEREBRO_AUTOMATISMOS, /nunca use "ella" ni "él"/);
  assert.equal(gs.limpiarRespuesta_('La cotiza ella directamente.'), 'La cotiza Arlen directamente.');
  assert.equal(gs.limpiarRespuesta_('Eso lo confirma él, y le responde ella hoy.'), 'Eso lo confirma Arlen, y le responde Arlen hoy.');
  assert.equal(gs.limpiarRespuesta_('Arlen le responde lo antes posible.'), 'Arlen le responde lo antes posible.');
  assert.equal(gs.limpiarRespuesta_('Ella tiene la puerta abierta.'), 'Ella tiene la puerta abierta.');
});

test('puerta a medida: también "fabriquen" y "hagan la puerta", sin confundir con "fábrica"', () => {
  for (const t of ['Necesito que fabriquen la puerta también', 'Quiero que me hagan la puerta', '¿Me la fabrican?']) {
    assert.equal(gs.decidirHandoff_(t, {}).motivo, 'a_medida', t);
  }
  assert.equal(gs.decidirHandoff_('Es la puerta de una fábrica de zapatos', {}).pasar, false);
});

test('"#robot on" desde el número de Arlen quita la pausa, sin tocar el código', async () => {
  const A = '573003208557';
  assert.deepEqual({ ...gs.ordenReactivar_({ cliente: A, texto: '#robot on' }, A) }, { numero: A });
  assert.deepEqual({ ...gs.ordenReactivar_({ cliente: A, texto: ' #Robot ON ' }, A) }, { numero: A });
  assert.deepEqual({ ...gs.ordenReactivar_({ cliente: A, texto: '#robot on 300 111 2233' }, A) }, { numero: '573001112233' });
  assert.deepEqual({ ...gs.ordenReactivar_({ cliente: A, texto: '#robot on +57 300 111 2233' }, A) }, { numero: '573001112233' });
  assert.equal(gs.ordenReactivar_({ cliente: '573009998877', texto: '#robot on' }, A), null, 'solo desde el número de Arlen');
  assert.equal(gs.ordenReactivar_({ cliente: A, texto: 'hola #robot on' }, A), null);
  assert.equal(gs.ordenReactivar_({ cliente: A, texto: '#robot on' }, ''), null, 'sin WHATSAPP_ARLEN no hay órdenes');
  const sim = await import('../ensayo/simulador.mjs');
  const ent = sim.instalar(sim.crearEntorno({ silencioso: true }), { WHATSAPP_ARLEN: A, MODO_BORRADOR: 'SI' });
  sim.postear(ent, sim.texto(ent, A, 'Arlen', 'Quiero hablar con una persona'));
  const llamadas = ent.estado.llamadasClaude.length;
  ent.estado.reloj += 60000;
  sim.postear(ent, sim.texto(ent, A, 'Arlen', 'Nadie responde, sigo aquí'));
  const sinRespuesta = ent.estado.correos.length;
  ent.estado.reloj += 60000;
  sim.postear(ent, sim.texto(ent, A, 'Arlen', '#robot on'));
  ent.estado.reloj += 60000;
  sim.postear(ent, sim.texto(ent, A, 'Arlen', 'Hola, tengo una puerta corrediza'));
  assert.equal(ent.estado.llamadasClaude.length, llamadas + 1, 'después de #robot on vuelve a contestar con Claude');
  assert.ok(ent.estado.correos.length > sinRespuesta);
});

test('ARPA Suite: al preguntar cómo probarla, siempre "7 días gratis, sin tarjeta" y clic en arpatechnologyglobal.com', () => {
  const c = gs.cerebroArpaSuite_();
  assert.match(c, /SI PREGUNTAN CÓMO PROBARLA/);
  assert.match(c, /"7 días gratis, sin tarjeta"/);
  assert.match(c, /dando clic en arpatechnologyglobal\.com/);
});

test('ARPA Suite: sin descuentos ni devoluciones; respuesta fija, sin pasar a Arlen', async () => {
  const AS = gs.NEGOCIOS.arpasuite;
  const DESC = 'Entiendo. El precio de ARPA Suite es fijo y es un pago único, sin mensualidades. Por eso le recomiendo aprovechar los 7 días gratis: así la prueba en su trabajo real antes de pagar nada.';
  const DEV = 'Entiendo su inquietud. Por ser un pago único no manejamos devoluciones, y por eso puede probar la app 7 días gratis, sin tarjeta, antes de pagar. Le paso su caso a Arlen.';
  assert.equal(gs.respuestaFija_(AS, 'descuento'), DESC);
  assert.equal(gs.respuestaFija_(AS, 'devolucion'), DEV);
  const DEVPAGO = gs.respuestaFija_(AS, 'devolucion', 'México', { yaPago: true });
  assert.ok(/Lamento el inconveniente/.test(DEVPAGO) && !/gratis|7 días/.test(DEVPAGO) && /qué pasó/.test(DEVPAGO));
  assert.equal(gs.clienteYaPago_(['ya pagué y quiero mi dinero']), true);
  assert.equal(gs.clienteYaPago_(['¿hacen devoluciones?']), false);
  for (const t of ['¿Hacen devoluciones?', 'Si no me sirve, ¿me devuelven el dinero?', 'Quiero un reembolso', 'Quiero mi dinero de vuelta']) {
    assert.equal(gs.decidirHandoff_(t, { reglas: AS.reglasHandoff, pais: 'México' }).motivo, 'devolucion', t);
  }
  // Automatismos no cambia: la regla de devolución no se aplica sin lista de reglas.
  assert.notEqual(gs.decidirHandoff_('¿Hacen devoluciones?').motivo, 'devolucion');
  assert.match(gs.cerebroArpaSuite_(), /Por ser un pago único no manejamos devoluciones/);
  const A = '573003208557', P = '100000000000001';
  const sim = await import('../ensayo/simulador.mjs');
  const ent = sim.instalar(sim.crearEntorno({ silencioso: true }), { WHATSAPP_ARLEN: A, MODO_BORRADOR: 'SI', PHONE_ID_PRUEBA: P });
  const dice = (txt) => { ent.estado.reloj += 60000; sim.postear(ent, sim.texto(ent, A, 'Arlen', txt)); };
  dice('#arpasuite');
  const correos0 = ent.estado.correos.length;
  const llamadas0 = ent.estado.llamadasClaude.length;
  dice('¿Me hace un descuento?');
  dice('¿Hacen devoluciones?');
  assert.equal(ent.estado.llamadasClaude.length, llamadas0, 'sin Claude: respuesta fija');
  const todo = JSON.stringify(ent.estado);
  assert.ok(todo.includes('El precio de ARPA Suite es fijo'));
  assert.ok(todo.includes('Por ser un pago único no manejamos devoluciones'));
});

test('ARPA Suite ronda 4: "ya pagué" sin disculpas, tono natural y país distinto al del número', () => {
  const c = gs.cerebroArpaSuite_();
  assert.match(c, /SI DICE "YA PAGUÉ"/);
  assert.match(c, /NO se disculpe ni diga "disculpe la molestia"/);
  assert.match(c, /NO agradezca cada respuesta/);
  assert.match(c, /OTRO país \(por ejemplo "soy electricista en Lima"\)/);
  // 14-dic (FRENTE 1): ya no se pasa a Arlen ni se dice que Arlen confirma el precio por decir otro país.
  assert.match(c, /Trátelo como cliente de ese país: precio en su moneda y pago según su país/);
  assert.match(c, /NO diga que Arlen le confirma el precio ni pase el caso por eso/);
  assert.doesNotMatch(c, /que Arlen le confirma el precio para su país/);
  assert.match(gs.lineaPais_('Colombia'), /OTRO país/);
});

test('ARPA Suite (producción): internet, sin link de pago, sin mensajes solos al cliente, aparatos', () => {
  const c = gs.cerebroArpaSuite_();
  assert.match(c, /puede crear formatos y cotizaciones SIN internet/);
  assert.match(c, /NUNCA diga que no funciona sin internet/);
  assert.doesNotMatch(c, /Necesita internet\./);
  assert.match(c, /NO tiene link de pago/);
  assert.match(c, /NO le escribe sola al cliente/);
  assert.match(c, /le recuerda cuándo toca el próximo mantenimiento y le deja escribirle al cliente en un toque/);
  assert.match(c, /hasta 2 celulares \(el suyo y uno más\)/);
  assert.match(c, /REGLA DE ORO SOBRE LA APP/);
  assert.doesNotMatch(c, /NO tiene avisos ni recordatorios|NUNCA diga que la app "le avisa/);
  const AS = gs.NEGOCIOS.arpasuite;
  for (const t of ['Tiene link de pago en la cotización', 'La app le escribe sola a su cliente cuando toca el mantenimiento', 'Le mando un enlace de pago', 'La app avisa automáticamente a sus clientes', 'La app no funciona sin internet']) {
    assert.equal(gs.revisarRespuesta_(AS, J(t), { handoff: '' }, 'lo antes posible').bloqueada, true, t);
  }
  for (const t of ['La app le recuerda cuándo toca el próximo mantenimiento y le deja escribirle al cliente en un toque.', 'Sí, puede crear cotizaciones sin internet; solo la necesita para activar la licencia.', 'Aquí está el enlace de compra de Gumroad: https://arpatech.gumroad.com/l/vdfeuq',
    'El plan Técnico se puede usar en hasta 2 aparatos.', 'La cuenta de cobro trae los datos de su banco.']) {
    assert.equal(gs.revisarRespuesta_(AS, J(t), { handoff: '' }, 'lo antes posible').bloqueada, false, t);
  }
});

test('ARPA Suite: fuentes válidas (código de la app y página de venta); firma, fotos, idiomas y respaldo en la nube', () => {
  const c = gs.cerebroArpaSuite_();
  assert.match(c, /DOS fuentes válidas/);
  assert.match(c, /página de venta vigente/);
  assert.match(c, /Firma del cliente: el cliente firma con el dedo/);
  assert.match(c, /Fotos de antes y después: en el Formato de Servicio/);
  assert.match(c, /Español e inglés: la app se usa en español o en inglés/);
  assert.match(c, /Respaldo en la nube: con la licencia de pago/);
  assert.doesNotMatch(c, /exportar el historial a CSV antes|exportar a CSV para respaldo|está "próximamente": recomiende/);
  assert.match(c, /ni recomiende exportar a CSV/);
  assert.doesNotMatch(c, /según el manual|vienen del manual|código de la app\)/);
  assert.match(c, /PRODUCCIÓN/);
  const AS = gs.NEGOCIOS.arpasuite;
  for (const t of ['El cliente firma con el dedo en la pantalla y la firma sale en el PDF.', 'Puede agregar fotos de antes y después del trabajo.',
    'La app se usa en español y en inglés.', 'Con su licencia, sus datos se respaldan solos en la nube.']) {
    assert.equal(gs.revisarRespuesta_(AS, J(t), { handoff: '' }, 'lo antes posible').bloqueada, false, t);
  }
});

test('ARPA Suite: "¿tiene link de pago?" tiene respuesta fija sin avisar a Arlen; el filtro solo bloquea si AFIRMA el link; motivos reales', () => {
  const AS = gs.NEGOCIOS.arpasuite;
  const reglas = AS.reglasHandoff;
  for (const q of ['¿Tiene link de pago?', 'la app trae enlace de pago', 'Puedo cobrar con un botón de pago en la cotización', 'tiene link de pago en la cuenta de cobro?']) {
    const h = gs.decidirHandoff_(q, { reglas, pais: 'Colombia' });
    assert.equal(h.motivo, 'link_pago', q);
    assert.match(gs.respuestaFija_(AS, h.motivo), /^Hoy la app no trae link de pago\. En la cuenta de cobro salen sus datos bancarios \(banco, Nequi, etc\.\) para que su cliente le pague\.$/);
  }
  assert.ok(AS.sinAvisoFija.includes('link_pago'));
  assert.notEqual(gs.decidirHandoff_('Quiero comprar el plan Técnico', { reglas, pais: 'Colombia' }).motivo, 'link_pago');
  const ok = (t) => gs.revisarRespuesta_(AS, J(t), { handoff: '' }, 'lo antes posible').bloqueada;
  assert.equal(ok('Hoy la app no trae link de pago. En la cuenta de cobro salen sus datos bancarios para que su cliente le pague.'), false);
  assert.equal(ok('La app no tiene enlace de pago, pero sí datos bancarios.'), false);
  assert.equal(ok('Sí, la app trae link de pago en la cotización.'), true);
  assert.equal(ok('Hola. Tiene un botón de pago para sus clientes.'), true);
  const r = gs.revisarRespuesta_(AS, J('Sí, tiene link de pago.'), { handoff: '' }, 'lo antes posible');
  assert.deepEqual([...r.motivos], ['prohibida_link_pago']);
  const m = gs.motivoLegible_('normal,' + r.motivos[0]);
  assert.doesNotMatch(m, /IVA/);
  assert.match(m, /afirmaba que la app tiene link de pago/);
  assert.match(gs.motivoLegible_('handoff_link_pago,respuesta_fija'), /^preguntó si la app tiene link de pago/);
  assert.equal(gs.motivoLegible_('normal,prohibida_iva'), 'la respuesta mencionaba IVA, crédito o financiación (no se envió)');
});

test('ARPA Suite v34/v36: Excel y aparatos con respuesta fija sin avisar; el cliente nunca ve notas internas ni su país por el número', () => {
  const AS = gs.NEGOCIOS.arpasuite;
  const reglas = AS.reglasHandoff;
  for (const q of ['¿Por qué es mejor que Excel?', 'qué diferencia tiene con Excel', 'por qué usar esto y no Excel']) {
    const h = gs.decidirHandoff_(q, { reglas, pais: 'México' });
    assert.equal(h.motivo, 'excel', q);
  }
  assert.notEqual(gs.decidirHandoff_('Hoy hago mis cotizaciones en Excel', { reglas, pais: 'México' }).motivo, 'excel');
  const fe = gs.respuestaFija_(AS, 'excel');
  assert.match(fe, /^Con Excel arma todo a mano\./);
  assert.match(fe, /firma del cliente y fotos de antes y después/);
  assert.match(fe, /Pruébela 7 días gratis, sin tarjeta: https:\/\/arpatechnologyglobal\.com$/);
  assert.ok(AS.sinAvisoFija.includes('excel') && AS.sinAvisoFija.includes('aparatos'));
  // v36 (Arlen, 6-dic): límites finales Técnico 2, PYME 4, White Label 8; sin pasar a Arlen salvo que pida más de 8.
  for (const q of ['¿Puedo usarla en 2 celulares con el plan Técnico?', '¿Puedo usarla en celular y PC?', '¿Cuántos celulares puedo tener?', '¿se puede usar en mi tablet y mi celular?', '¿Con PYME puedo usar 4 celulares?', '¿Cuántos dispositivos permite el White Label?', '¿Puedo usarla en 5 celulares?']) {
    assert.equal(gs.decidirHandoff_(q, { reglas, pais: 'Perú' }).motivo, 'aparatos', q);
  }
  for (const q of ['¿Puedo usarla en 12 celulares?', '¿Se puede usar en nueve dispositivos?', 'Necesito más de 8 celulares', 'Tengo un computador en la oficina']) {
    assert.notEqual(gs.decidirHandoff_(q, { reglas, pais: 'Perú' }).motivo, 'aparatos', q);
  }
  assert.equal(gs.respuestaFija_(AS, 'aparatos'), 'El plan Técnico Independiente es para 2 celulares: el suyo y uno más. Si son 3 técnicos, el plan PYME sirve para hasta 4 celulares con la misma licencia. ¿Cuántas personas lo usarían?');
  assert.match(gs.motivoLegible_('handoff_aparatos,respuesta_fija'), /aparatos/);
  const c = gs.cerebroArpaSuite_();
  assert.match(c, /SOLO pase el caso si pide MÁS de 8/);
  assert.doesNotMatch(c, /3 celulares|1 jefe \+ 2 técnicos/);
  assert.match(c, /NUNCA diga "este cliente", "según el sistema" ni de qué país es su número/);
  const bloq = (t) => gs.revisarRespuesta_(AS, J(t), { handoff: '' }, 'lo antes posible');
  for (const t of ['Este cliente dice estar en Lima, pero según el sistema su número es de Colombia.', 'Según el sistema usted es de Colombia.', 'Su número es de México, ¿verdad?', 'El indicativo es de Perú.']) {
    const r = bloq(t);
    assert.equal(r.bloqueada, true, t);
    assert.deepEqual([...r.motivos], ['prohibida_nota_interna'], t);
  }
  assert.equal(bloq('Con gusto. La app le sirve para cotizar en el sitio. Arlen le confirma el precio para su país. Pruébela gratis: https://arpatechnologyglobal.com').bloqueada, false);
  assert.equal(gs.codigoPaisDistinto_(['Soy electricista en Lima'], 'Colombia'), 'pais_dice_Perú_numero_Colombia');
  assert.equal(gs.codigoPaisDistinto_(['Soy electricista en Medellín'], 'Colombia'), '');
  assert.equal(gs.codigoPaisDistinto_(['hola'], 'Colombia'), '');
  assert.equal(gs.motivoLegible_('normal,pais_dice_Perú_numero_Colombia'), 'dice estar en Perú, pero su número es de Colombia');
  assert.match(gs.motivoLegible_('handoff_excel,respuesta_fija'), /Excel/);
});

test('ARPA Suite v35: respuesta en 2 campos; al cliente solo "para_cliente"; formato dañado = mensaje fijo; segunda barrera', () => {
  const AS = gs.NEGOCIOS.arpasuite;
  assert.equal(AS.respuestaJson, true);
  assert.equal(gs.NEGOCIOS.automatismos.respuestaJson, undefined);
  const ok = gs.separarRespuesta_(JSON.stringify({ para_cliente: '[ARLEN] Hola, le pasamos su caso.', nota_para_arlen: 'Dice estar en Lima' }));
  assert.equal(ok.ok, true);
  assert.equal(ok.nota, 'Dice estar en Lima');
  const r = gs.revisarRespuesta_(AS, JSON.stringify({ para_cliente: '[ARLEN] Con gusto, Arlen le confirma el precio.', nota_para_arlen: 'Cliente que dice estar en Lima (Perú); pregunta precio para Perú.' }), { handoff: '' }, 'lo antes posible');
  assert.equal(r.bloqueada, false);
  assert.equal(r.handoff, true);
  assert.doesNotMatch(r.enviar, /Lima|Perú|Cliente que/);
  assert.match(r.nota, /Lima \(Perú\)/);
  assert.equal(gs.separarRespuesta_('```json\n{"para_cliente":"Hola","nota_para_arlen":""}\n```').ok, true);
  for (const roto of ['', 'Hola, con gusto.', '{"para_cliente":"Hola"', 'Hola {"para_cliente":"Hola"}', '{"para_cliente":"","nota_para_arlen":"x"}', '{"para_cliente":"Hola","otra":"x"}',
    '{"para_cliente":"{\\"para_cliente\\":\\"x\\"}"}', '{"nota_para_arlen":"solo nota"}', '{"para_cliente":"Hola","nota_para_arlen":5}', '["Hola"]', '{"para_cliente":"Hola"} y esto otro']) {
    assert.equal(gs.separarRespuesta_(roto).ok, false, roto);
    const rv = gs.revisarRespuesta_(AS, roto, { handoff: '' }, 'lo antes posible');
    assert.equal(rv.handoff, true, roto);
    assert.doesNotMatch(rv.enviar, /para_cliente|nota_para_arlen/, roto);
    assert.match(rv.enviar, /Le paso su caso a Arlen/, roto);
  }
  assert.deepEqual([...gs.revisarRespuesta_(AS, 'Hola, con gusto [ARLEN]', { handoff: '' }, 'hoy').motivos], ['formato_danado']);
  // Segunda barrera: si la nota se cuela en "para_cliente", el filtro la frena.
  for (const t of ['Este cliente dice estar en Lima.', 'Cliente electricista que dice estar en Lima (Perú); pregunta precio para Perú.', 'Dice estar en Quito.']) {
    const x = gs.revisarRespuesta_(AS, J(t), { handoff: '' }, 'lo antes posible');
    assert.equal(x.bloqueada, true, t);
    assert.doesNotMatch(x.enviar, /Lima|Quito/);
  }
  // El formato se le pide a Claude y la nota llega al aviso.
  const sis = gs.construirSistema_(AS, { fecha: 'x', enHorario: true, cuando: 'lo antes posible', pais: 'Colombia' }).map((b) => b.text).join('\n');
  assert.match(sis, /FORMATO DE SU RESPUESTA \(obligatorio\)/);
  assert.match(sis, /"para_cliente".*"nota_para_arlen"/);
  const sinFormato = gs.construirSistema_(gs.NEGOCIOS.automatismos, { fecha: 'x', enHorario: true, cuando: 'lo antes posible' }).map((b) => b.text).join('\n');
  assert.doesNotMatch(sinFormato, /FORMATO DE SU RESPUESTA/);
  assert.match(gs.motivoLegible_('formato_danado'), /formato dañado/);
});

test('"#reset" desde el número de Arlen borra pausa e historial y confirma', async () => {
  const A = '573003208557';
  assert.deepEqual({ ...gs.ordenReiniciar_({ cliente: A, texto: '#reset' }, A) }, { numero: A });
  assert.deepEqual({ ...gs.ordenReiniciar_({ cliente: A, texto: ' #RESET ' }, A) }, { numero: A });
  assert.equal(gs.ordenReiniciar_({ cliente: '573009998877', texto: '#reset' }, A), null, 'solo desde el número de Arlen');
  assert.equal(gs.ordenReiniciar_({ cliente: A, texto: 'hola #reset' }, A), null);
  assert.equal(gs.ordenReiniciar_({ cliente: A, texto: '#reset' }, ''), null);
  assert.equal(gs.TEXTO_RESET, 'Listo, reinicié la conversación de prueba.');
  const sim = await import('../ensayo/simulador.mjs');
  const ent = sim.instalar(sim.crearEntorno({ silencioso: true }), { WHATSAPP_ARLEN: A, MODO_BORRADOR: 'SI' });
  sim.postear(ent, sim.texto(ent, A, 'Arlen', 'Quiero hablar con una persona'));
  ent.estado.reloj += 60000;
  sim.postear(ent, sim.texto(ent, A, 'Arlen', 'Sigo aquí'));
  const llamadas = ent.estado.llamadasClaude.length;
  ent.estado.reloj += 60000;
  sim.postear(ent, sim.texto(ent, A, 'Arlen', '#reset'));
  assert.ok(JSON.stringify(ent.estado).includes('Listo, reinicié la conversación de prueba.'));
  ent.estado.reloj += 60000;
  sim.postear(ent, sim.texto(ent, A, 'Arlen', 'Hola, tengo una puerta corrediza'));
  assert.equal(ent.estado.llamadasClaude.length, llamadas + 1, 'tras #reset vuelve a contestar con Claude');
  // El historial anterior ya no llega a Claude.
  const cuerpo = JSON.stringify(ent.estado.llamadasClaude[ent.estado.llamadasClaude.length - 1]);
  assert.ok(!cuerpo.includes('Quiero hablar con una persona'));
});

test('"#arpasuite" / "#automatismos": solo en el número de prueba y solo desde el número de Arlen', async () => {
  const A = '573003208557';
  const P = '100000000000001';
  const o = (texto, cliente = A, phoneNumberId = P) => gs.ordenCambiarModo_({ cliente, texto, phoneNumberId }, A, P);
  assert.deepEqual({ ...o('#arpasuite') }, { negocio: 'arpasuite', pais: '', paisInvalido: false });
  assert.deepEqual({ ...o(' #ARPASuite ') }, { negocio: 'arpasuite', pais: '', paisInvalido: false });
  assert.equal(o('#arpasuite peru'), null, 'ya no se simula el país: sale del número real');
  assert.deepEqual({ ...o('#automatismos') }, { negocio: 'automatismos', pais: '', paisInvalido: false });
  assert.equal(o('hola #arpasuite'), null);
  assert.equal(o('#arpasuite', '573009998877'), null, 'solo desde el número de Arlen');
  assert.equal(o('#arpasuite', A, '999'), null, 'nunca en un número que no es el de prueba');
  assert.equal(gs.ordenCambiarModo_({ cliente: A, texto: '#arpasuite', phoneNumberId: P }, A, ''), null, 'sin PHONE_ID_PRUEBA no hay cambio');
  assert.equal(gs.leerModoPrueba_('arpasuite|', gs.NEGOCIOS).negocio, 'arpasuite');
  assert.equal(gs.leerModoPrueba_('', gs.NEGOCIOS), null);
  assert.equal(gs.leerModoPrueba_('inventado|México', gs.NEGOCIOS), null);

  const sim = await import('../ensayo/simulador.mjs');
  const ent = sim.instalar(sim.crearEntorno({ silencioso: true }), { WHATSAPP_ARLEN: A, MODO_BORRADOR: 'SI', PHONE_ID_PRUEBA: P });
  const sistemaDe = (i) => JSON.stringify(ent.estado.llamadasClaude[i].body.system);
  const dice = (txt) => { ent.estado.reloj += 60000; sim.postear(ent, sim.texto(ent, A, 'Arlen', txt)); };
  dice('Hola, tengo una puerta corrediza');
  assert.equal(ent.estado.llamadasClaude.length, 1);
  assert.ok(sistemaDe(0).includes('Automatismos'), 'por defecto contesta Automatismos');
  dice('#arpasuite');
  assert.equal(ent.estado.llamadasClaude.length, 1, 'la orden no va a Claude');
  assert.ok(JSON.stringify(ent.estado).includes('Asistente ARPA Suite (el país sale de su número)'));
  // 14-dic: preguntar el precio diciendo otro país ya no pasa por Claude: plantilla fija del país que dice (USD para Ecuador), sin pase a Arlen.
  dice('Soy plomero en Quito, Ecuador, ¿cuánto vale?');
  assert.equal(ent.estado.llamadasClaude.length, 1, 'el precio es plantilla fija: no llama a Claude');
  assert.ok(JSON.stringify(ent.estado).includes('83 USD'));
  dice('Soy plomero en Quito, Ecuador');
  assert.equal(ent.estado.llamadasClaude.length, 2);
  assert.ok(sistemaDe(1).includes('Asistente ARPA Suite'));
  // Ronda 4 (6-dic): el país sale SIEMPRE del indicativo del número real (+57 = Colombia), nunca de una prueba anterior.
  assert.ok(sistemaDe(1).includes('Colombia') && !sistemaDe(1).includes('México (MXN)') && !/ México\. Cotice/.test(sistemaDe(1)));
  assert.ok(sistemaDe(1).includes('OTRO país'), 'si el cliente dice otro país, se pasa a Arlen sin inventar');
  assert.ok(!JSON.stringify(ent.estado.llamadasClaude[1].body.messages).includes('#arpasuite'), 'la orden no entra al historial de Claude');
  assert.ok(!JSON.stringify(ent.estado.llamadasClaude[1].body.messages).includes('puerta corrediza'), 'cada negocio tiene su historial');
  // Una propiedad vieja con país guardado ("arpasuite|México") ya no cambia el país.
  ent.estado.props.MODO_PRUEBA = 'arpasuite|México';
  dice('Hola otra vez, ¿qué tal?');
  assert.ok(sistemaDe(2).includes('Colombia') && !sistemaDe(2).includes('pesos mexicanos'));
  // Otro cliente que escribe al mismo número NO cambia de negocio.
  ent.estado.reloj += 60000;
  sim.postear(ent, sim.texto(ent, '573001112233', 'Cliente', 'Hola, quiero un motor para mi portón'));
  assert.ok(sistemaDe(3).includes('Automatismos'));
  dice('#automatismos');
  assert.ok(JSON.stringify(ent.estado).includes('vuelve a contestar el robot de Automatismos'));
  dice('Hola de nuevo');
  assert.ok(sistemaDe(4).includes('Automatismos'));
  // Sin PHONE_ID_PRUEBA configurado, "#arpasuite" no cambia nada.
  const ent2 = sim.instalar(sim.crearEntorno({ silencioso: true }), { WHATSAPP_ARLEN: A, MODO_BORRADOR: 'SI' });
  sim.postear(ent2, sim.texto(ent2, A, 'Arlen', '#arpasuite'));
  assert.equal(ent2.estado.props.MODO_PRUEBA, undefined);
});

test('la pausa por "quiero una persona" se quita sola a los 3 días sin mensajes de Arlen; si Arlen escribe, reinicia el contador', () => {
  const DIA = 24 * 3600 * 1000;
  const t0 = Date.UTC(2026, 11, 1, 15, 0, 0);
  const pausa = { rol: 'sistema', tipo: 'pausa', nota: 'pausa_persona', texto: '', ms: t0 };
  assert.equal(gs.PAUSA_DIAS, 3);
  assert.equal(gs.chatEnPausa_([pausa], t0 + 1 * DIA), true);
  assert.equal(gs.chatEnPausa_([pausa], t0 + 3 * DIA - 1000), true);
  assert.equal(gs.chatEnPausa_([pausa], t0 + 3 * DIA), false);
  assert.equal(gs.chatEnPausa_([pausa], t0 + 10 * DIA), false);
  // Arlen escribe a los 2 días: la pausa dura 3 días más desde ese mensaje.
  const arlen = { rol: 'arlen', texto: 'Ya lo reviso', ms: t0 + 2 * DIA };
  assert.equal(gs.chatEnPausa_([pausa, arlen], t0 + 3 * DIA), true);
  assert.equal(gs.chatEnPausa_([pausa, arlen], t0 + 5 * DIA - 1000), true);
  assert.equal(gs.chatEnPausa_([pausa, arlen], t0 + 5 * DIA), false);
  // Un mensaje de Arlen ANTERIOR a la pausa no cuenta.
  assert.equal(gs.chatEnPausa_([{ rol: 'arlen', texto: 'hola', ms: t0 - DIA }, pausa], t0 + 3 * DIA), false);
  // Los mensajes del cliente no reinician el contador.
  assert.equal(gs.chatEnPausa_([pausa, { rol: 'cliente', texto: 'hola?', ms: t0 + 2 * DIA }], t0 + 3 * DIA), false);
  // planificar_ usa la hora actual.
  const base = { negocio: gs.NEGOCIOS.automatismos, config: { activo: true, excluidos: [], silencioHoras: 0 }, duplicado: false };
  const ev = { tipo: 'mensaje', msgTipo: 'text', texto: 'hola', cliente: '573001112233', timestampMs: t0 + 3 * DIA };
  assert.equal(gs.planificar_(ev, { ...base, historial: [pausa], ahoraMs: t0 + 1 * DIA }).motivo, 'pausa_persona');
  assert.notEqual(gs.planificar_(ev, { ...base, historial: [pausa], ahoraMs: t0 + 3 * DIA }).motivo, 'pausa_persona');
});

test('reparación (Arlen, 6-dic): solo motores que instalamos; otros se cambian por uno nuevo; sin consejos técnicos', () => {
  const s = gs.CEREBRO_AUTOMATISMOS;
  assert.match(s, /REPARACIONES, FALLAS Y MANTENIMIENTO/);
  assert.match(s, /Solo revisamos motores que instaló Automatismos ARPA/);
  assert.match(s, /"¿El motor lo instaló Automatismos ARPA\?"/);
  assert.match(s, /pida foto o video del motor y de la puerta y responda: "Ya le pasé su caso a Arlen, que le responde lo antes posible\." sin dar ningún precio/);
  assert.match(s, /"No revisamos ni reparamos motores instalados por otras personas\. Si quiere, le ayudamos a cambiarlo por un motor nuevo\."/);
  assert.match(s, /siga la venta normal/);
  assert.match(s, /no sabe quién lo instaló o duda: pase el caso a Arlen/);
  assert.match(s, /mantenimiento preventivo es solo para clientes con equipo instalado por Automatismos ARPA/);
  assert.match(s, /NUNCA dé consejos técnicos ni instrucciones de reparación/);
  assert.doesNotMatch(s, /NO reparamos motores ni puertas/);
  assert.doesNotMatch(s, /Trae una llave de desbloqueo/);
  // Ya no hay handoff ni texto fijo por "falla": la conversación la lleva el cerebro (pregunta quién lo instaló).
  assert.notEqual(gs.decidirHandoff_('Mi puerta no abre').motivo, 'falla');
  assert.equal(gs.respuestaFija_(NEG, 'falla'), '');
  // Emergencias sigue teniendo prioridad (probado por Arlen el 5-dic).
  assert.equal(gs.decidirHandoff_('Hola. Atienden emergencias? Mi puerta no abre').motivo, 'emergencia');
  // Red de seguridad: si Claude da un consejo técnico, no sale.
  for (const x of ['Revise el breaker o los fusibles.', 'Use la llave de desbloqueo para abrirla a mano.', 'Desconecte el motor y vuelva a conectarlo.']) {
    const r = gs.revisarRespuesta_(NEG, x, { handoff: '' }, 'lo antes posible');
    assert.equal(r.bloqueada, true, x);
    assert.match(r.enviar, /Le paso su caso a Arlen/);
  }
  // Las respuestas de la regla nueva sí pasan el filtro.
  for (const x of ['No revisamos ni reparamos motores instalados por otras personas. Si quiere, le ayudamos a cambiarlo por un motor nuevo.',
    'Ya le pasé su caso a Arlen, que le responde lo antes posible.', 'Le damos la bienvenida a Automatismos ARPA. ¿El motor lo instaló Automatismos ARPA?']) {
    assert.equal(gs.revisarRespuesta_(NEG, x, { handoff: '' }, 'lo antes posible').bloqueada, false, x);
  }
});

test('360dialog: el proveedor se elige por número (Meta directo por defecto; 360dialog para el 300 568 3914)', async () => {
  assert.deepEqual({ ...gs.parsearProveedores_('1409117888948921=meta, 555123=360dialog ,basura,12=') },
    { 1409117888948921: 'meta', 555123: '360dialog' });
  assert.deepEqual({ ...gs.parsearProveedores_('') }, {});
  const mapa = gs.parsearProveedores_('1409117888948921=meta,555123=360dialog');
  assert.equal(gs.proveedorDe_(mapa, '555123'), '360dialog');
  assert.equal(gs.proveedorDe_(mapa, '1409117888948921'), 'meta');
  assert.equal(gs.proveedorDe_(mapa, '999'), 'meta');
  assert.equal(gs.proveedorDe_({}, '555123'), 'meta');
  // Pedido de envío: sin versión ni phone id en la ruta de 360dialog; encabezado D360-API-KEY en vez del token de Meta.
  const p360 = gs.pedidoEnvio_('360dialog', { d360Key: 'k360', metaToken: 'tm', metaVersion: 'v24.0', phoneNumberId: '555123' });
  assert.equal(p360.url, 'https://waba-v2.360dialog.io/messages');
  assert.deepEqual({ ...p360.headers }, { 'D360-API-KEY': 'k360' });
  assert.equal(p360.falta, '');
  assert.equal(gs.pedidoEnvio_('360dialog', { metaToken: 'tm' }).falta, 'D360_API_KEY');
  const pm = gs.pedidoEnvio_('meta', { metaToken: 'tm', metaVersion: 'v24.0', phoneNumberId: '1409117888948921' });
  assert.equal(pm.url, 'https://graph.facebook.com/v24.0/1409117888948921/messages');
  assert.deepEqual({ ...pm.headers }, { Authorization: 'Bearer tm' });
  assert.equal(gs.pedidoEnvio_('meta', { metaVersion: 'v24.0', phoneNumberId: '1' }).falta, 'META_TOKEN');

  // Integración: el número de prueba sigue por Meta; si está marcado como 360dialog, envía por 360dialog.
  const sim = await import('../ensayo/simulador.mjs');
  const A = '573003208557';
  const meta = sim.instalar(sim.crearEntorno({ silencioso: true }), { WHATSAPP_ARLEN: A });
  sim.postear(meta, sim.texto(meta, '573001112233', 'Cliente', 'Hola, quiero un motor para una puerta corrediza'));
  assert.ok(meta.estado.enviados.length >= 1);
  assert.ok(meta.estado.enviados.every((e) => e.url.indexOf('https://graph.facebook.com/') === 0));
  assert.equal(meta.estado.enviados[0].headers.Authorization, 'Bearer token-simulado');

  const d360 = sim.instalar(sim.crearEntorno({ silencioso: true }), {
    WHATSAPP_ARLEN: A, PROVEEDOR_POR_NUMERO: sim.PHONE_ID_PRUEBA + '=360dialog', D360_API_KEY: 'clave-360'
  });
  sim.postear(d360, sim.texto(d360, '573001112233', 'Cliente', 'Hola, quiero un motor para una puerta corrediza'));
  assert.ok(d360.estado.enviados.length >= 1);
  for (const e of d360.estado.enviados) {
    assert.equal(e.url, 'https://waba-v2.360dialog.io/messages');
    assert.equal(e.headers['D360-API-KEY'], 'clave-360');
    assert.equal(e.headers.Authorization, undefined, 'no se manda el token de Meta a 360dialog');
  }
  // Sin la clave de 360dialog no se envía nada y queda el error en el Registro.
  const sinClave = sim.instalar(sim.crearEntorno({ silencioso: true }), { PROVEEDOR_POR_NUMERO: sim.PHONE_ID_PRUEBA + '=360dialog' });
  sim.postear(sinClave, sim.texto(sinClave, '573001112233', 'Cliente', 'Hola'));
  assert.equal(sinClave.estado.enviados.length, 0);
});

// ---------- v37 (6-dic-2026) ----------
test('v37: país que dice el cliente ≠ indicativo → sin precios (regla de código)', () => {
  assert.equal(gs.paisDichoDistinto_(['Soy plomero en Quito'], 'Colombia'), 'Ecuador');
  assert.equal(gs.paisDichoDistinto_(['Trabajo en Lima'], 'Colombia'), 'Perú');
  assert.equal(gs.paisDichoDistinto_(['Estoy en Monterrey, México'], 'Colombia'), 'México');
  assert.equal(gs.paisDichoDistinto_(['Soy técnico en Medellín'], 'Colombia'), '');
  assert.equal(gs.paisDichoDistinto_(['Hola, ¿cuánto vale?'], 'Colombia'), '');
  const plan = { handoff: 'pais_distinto', sinPrecios: true, motivo: 'handoff_pais_distinto' };
  const r = gs.revisarRespuesta_(AS, J('[ARLEN] En Ecuador el plan Técnico cuesta USD 59 al año.'), plan, 'hoy');
  assert.equal(r.bloqueada, true);
  assert.ok(r.motivos.includes('prohibida_precio_pais_distinto'));
  assert.ok(/sirve para hacer cotizaciones/.test(r.enviar), 'el mensaje fijo dice para qué sirve la app');
  const ok = gs.revisarRespuesta_(AS, J('[ARLEN] Con gusto. Arlen le confirma el precio para su país. Pruébela 7 días gratis.'), plan, 'hoy');
  assert.equal(ok.bloqueada, false);
  // Sin la bandera, el comportamiento anterior no cambia.
  const sin = gs.revisarRespuesta_(AS, J('El plan Técnico cuesta $340.000.'), { handoff: '' }, 'hoy');
  assert.equal(sin.bloqueada, false);
});

test('v37: prohibido "don", "doña", "amigo", "parcero"', () => {
  for (const t of ['Claro, don Pedro, con gusto.', 'Hola doña María, ¿cómo le va?', 'Con gusto, amigo.', 'Claro amiga, le ayudo.', 'Listo parcero, le cuento.']) {
    const r = gs.revisarRespuesta_(AS, J(t), { handoff: '' }, 'hoy');
    assert.equal(r.bloqueada, true, t);
    assert.ok(r.motivos.includes('prohibida_trato_informal'), t);
  }
  const bien = gs.revisarRespuesta_(AS, J('Con gusto, ¿a qué se dedica usted?'), { handoff: '' }, 'hoy');
  assert.equal(bien.bloqueada, false);
});

test('v37: JSON con saltos de línea reales se repara; el dañado de verdad no', () => {
  const raw = '{"para_cliente": "Hola\nsegunda línea", "nota_para_arlen": ""}';
  const s = gs.separarRespuesta_(raw);
  assert.equal(s.ok, true);
  assert.equal(s.paraCliente, 'Hola\nsegunda línea');
  assert.equal(gs.separarRespuesta_('{"para_cliente": "Hola", "nota_para_arlen": "x"').ok, false);
});

test('v37: reintento de 1 vez si el JSON se rompe (flujo completo)', async () => {
  const sim = await import('../ensayo/simulador.mjs');
  const respuestas = ['texto suelto sin JSON', J('Con gusto. ARPA Suite le hace cotizaciones con su logo desde el celular.')];
  let n = 0;
  const ent = sim.instalar(sim.crearEntorno({ silencioso: true, claude: () => ({ content: [{ type: 'text', text: respuestas[Math.min(n++, 1)] }], stop_reason: 'end_turn' }) }),
    { PHONE_ID_AUTOMATISMOS: '999', PHONE_ID_ARPASUITE: sim.PHONE_ID_PRUEBA });
  ent.estado.reloj = Date.UTC(2026, 11, 7, 15);
  sim.postear(ent, sim.texto(ent, '573001112233', 'Cliente', 'Hola, ¿qué hace ARPA Suite?'));
  assert.equal(ent.estado.llamadasClaude.length, 2, 'un solo reintento');
  const env = ent.estado.enviados.map((m) => m.texto).join('|');
  assert.ok(/cotizaciones con su logo/.test(env));
});

// ---------- v38 (6-dic-2026) ----------
test('v38: el número de Arlen no tiene tope por chat; los demás sí', () => {
  const lim = { dia: 200, chat: 3 };
  let e = null;
  for (let i = 0; i < 10; i += 1) { const r = gs.decidirCupo_(e, '2026-12-06', 'ARLEN', lim, true); assert.equal(r.ok, true, 'vuelta ' + i); e = r.estado; }
  let o = null;
  for (let i = 0; i < 3; i += 1) o = gs.decidirCupo_(e, '2026-12-06', 'OTRO', lim, false), e = o.estado;
  assert.equal(gs.decidirCupo_(e, '2026-12-06', 'OTRO', lim, false).motivo, 'tope_chat');
  assert.equal(gs.decidirCupo_(e, '2026-12-06', 'ARLEN', { dia: 13, chat: 3 }, true).motivo, 'tope_dia', 'el tope del día sí cuenta');
});

test('v38: el cerebro recomienda PYME a quien dice que tiene varios técnicos, sin pasar a Arlen', () => {
  const c = typeof AS.cerebro === 'function' ? AS.cerebro() : AS.cerebro;
  assert.ok(/tengo 3 técnicos/.test(c) && /plan PYME/.test(c) && /NO pase el caso a Arlen por esto/.test(c));
  assert.equal(gs.decidirHandoff_('Tengo 3 técnicos, ¿qué plan me sirve?', { reglas: AS.reglasHandoff, pais: 'Colombia' }).pasar, false);
});

test('v38: [EMERGENCIA] solo en el número de prueba', async () => {
  const sim = await import('../ensayo/simulador.mjs');
  const mal = () => ({ content: [{ type: 'text', text: 'texto suelto roto' }], stop_reason: 'end_turn' });
  const hacer = (phone) => {
    const em = sim.instalar(sim.crearEntorno({ silencioso: true, claude: mal }), { PHONE_ID_AUTOMATISMOS: '999', PHONE_ID_ARPASUITE: phone, PHONE_ID_PRUEBA: sim.PHONE_ID_PRUEBA });
    em.estado.reloj = Date.UTC(2026, 11, 7, 15);
    sim.postear(em, sim.texto(em, '573001112233', 'Cliente', 'Hola'));
    return em.estado.enviados.map((m) => m.texto).join('|');
  };
  assert.ok(/^\[EMERGENCIA\] /.test(hacer(sim.PHONE_ID_PRUEBA)));
});

test('v39: cerebro ARPA Suite — pasar a Arlen una vez, oficio una vez, máx. 4 líneas y sin cambiar el tono de descuentos', () => {
  const c = typeof AS.cerebro === 'function' ? AS.cerebro() : AS.cerebro;
  assert.ok(/dígalo UNA sola vez por conversación y SOLO cuando el cliente quiera comprar en Colombia, pida factura/.test(c));
  assert.ok(/pregúntelo como máximo UNA vez por conversación/.test(c));
  assert.ok(/Máximo 4 líneas por respuesta/.test(c) && /UNA sola pregunta corta/.test(c) && /Siempre de usted/.test(c));
  // El texto de descuentos y devoluciones queda como lo aprobó Arlen (sin regla nueva de tono).
  assert.ok(/El precio de ARPA Suite es fijo y es un pago único/.test(c));
  assert.ok(!/dígalo con calidez en una frase y ofrezca lo que sí hay/.test(c));
});

test('v39: precios y pago en el cerebro — COP, MXN, aparatos 2/4/8 y enlaces de Gumroad reales', () => {
  const c = typeof AS.cerebro === 'function' ? AS.cerebro() : AS.cerebro;
  for (const t of ['$340.000 COP', '$779.000 COP', '$1.365.000 COP', '$1,535 MXN', '$3,515 MXN', '$6,160 MXN']) assert.ok(c.includes(t), t);
  assert.ok(/hasta 2 celulares/.test(c) && /permite hasta 4/.test(c) && /hasta 8/.test(c));
  assert.ok(c.includes('https://arpatech.gumroad.com/l/'), 'enlaces de Gumroad');
  assert.ok(/EN COLOMBIA \(Nequi o transferencia\): usted NO da enlaces de pago/.test(c));
});

test('v39: lo anterior a la conexión de 360dialog (8-dic) no genera borradores ni se procesa', () => {
  const base = { negocio: AS, config: { activo: true, excluidos: [], silencioHoras: 0 }, historial: [], ahoraMs: Date.UTC(2026, 11, 13, 16), duplicado: false };
  const viejo = { tipo: 'mensaje', msgTipo: 'text', texto: 'Hola, quiero ver ARPA Suite', cliente: '573001112233', timestampMs: Date.UTC(2026, 11, 7, 15) };
  const p = gs.planificar_(viejo, base);
  assert.equal(p.accion, 'registrar');
  assert.equal(p.motivo, 'mensaje_viejo');
  // El historial y los contactos que 360dialog entrega al sincronizar no son mensajes nuevos.
  const ev = gs.parsearWebhook_({ entry: [{ changes: [{ field: 'history', value: { metadata: { phone_number_id: '1' }, history: [{ threads: [{ id: '573001112233', messages: [{ id: 'x', from: '573001112233', timestamp: '1796000000', type: 'text', text: { body: 'viejo' } }] }] }] } }] }] });
  assert.equal(ev.length, 0);
});

test('v39: el chat de prueba acepta ?tel= (solo dígitos) para simular el país del cliente', () => {
  const html = String(gs.HTML_CHAT_PRUEBA.join ? gs.HTML_CHAT_PRUEBA.join('\n') : gs.HTML_CHAT_PRUEBA);
  assert.ok(html.includes('TEL="__TEL__"') && html.includes('responderPrueba(TOKEN,hist,NEGOCIO,TEL||undefined)'));
});

test('v39: aviso a Arlen cuando se descarta un mensaje de más de 120 minutos', () => {
  assert.equal(gs.textoAvisoMensajeViejo_('573001112233', 'Hola, quiero ver  ARPA Suite'), 'Mensaje viejo descartado de +573001112233: Hola, quiero ver ARPA Suite');
  assert.equal(gs.textoAvisoMensajeViejo_('573001112233', ''), 'Mensaje viejo descartado de +573001112233: (sin texto)');
  assert.ok(gs.textoAvisoMensajeViejo_('1', 'x'.repeat(500)).length < 260);
});

test('v39: flujo completo — mensaje de más de 120 min: no se contesta y Arlen recibe 1 aviso por hora por cliente', async () => {
  const sim = await import('../ensayo/simulador.mjs');
  const ent = sim.instalar(sim.crearEntorno({ silencioso: true, claude: () => ({ content: [{ type: 'text', text: J('Hola') }], stop_reason: 'end_turn' }) }),
    { PHONE_ID_AUTOMATISMOS: '999', PHONE_ID_ARPASUITE: sim.PHONE_ID_PRUEBA, WHATSAPP_ARLEN: '573003208557' });
  const ahora = Date.UTC(2026, 11, 13, 16);
  ent.estado.reloj = ahora;
  const viejo = (id, txt) => {
    const p = sim.texto(ent, '573001112233', 'Cliente', txt);
    const m = p.entry[0].changes[0].value.messages[0];
    m.timestamp = String(Math.floor((ahora - 3 * 3600 * 1000) / 1000)); // 3 horas antes
    m.id = id;
    return p;
  };
  sim.postear(ent, viejo('wamid.v1', 'Hola, quiero ver ARPA Suite'));
  sim.postear(ent, viejo('wamid.v2', 'Sigo esperando'));
  assert.equal(ent.estado.llamadasClaude.length, 0, 'no llama a Claude con mensajes viejos');
  const avisos = ent.estado.enviados.filter((m) => m.to === '573003208557');
  assert.equal(avisos.length, 1, 'un solo aviso por cliente en la hora');
  assert.equal(avisos[0].texto, 'Mensaje viejo descartado de +573001112233: Hola, quiero ver ARPA Suite');
  assert.equal(ent.estado.enviados.filter((m) => m.to === '573001112233').length, 0, 'nada al cliente');
});

test('v39: "pasar a Arlen" una sola vez por conversación (unidad)', () => {
  assert.equal(gs.yaSePasoAArlen_([{ nota: 'handoff_compra,pasado_a_arlen' }]), true);
  assert.equal(gs.yaSePasoAArlen_([{ nota: 'x' }, { nota: '' }]), false);
  const NEG = gs.NEGOCIOS.arpasuite;
  const r = gs.revisarRespuesta_(NEG, J('[ARLEN] Claro, le ayudo con eso.'), { yaPasado: true, handoff: 'molesto' }, 'hoy mismo');
  assert.equal(r.handoff, false);
  assert.ok(!/Le paso su caso/.test(r.enviar));
  const r2 = gs.revisarRespuesta_(NEG, J('[ARLEN] Claro.'), { handoff: 'molesto' }, 'hoy mismo');
  assert.equal(r2.handoff, true);
});

test('v39: flujo completo — dos mensajes molestos: un solo aviso y una sola vez "Le paso su caso a Arlen"', async () => {
  const sim = await import('../ensayo/simulador.mjs');
  const ent = sim.instalar(sim.crearEntorno({ silencioso: true, claude: () => ({ content: [{ type: 'text', text: J('[ARLEN] Lamento la demora. Le paso su caso a Arlen, que le responde lo antes posible.') }], stop_reason: 'end_turn' }) }),
    { PHONE_ID_AUTOMATISMOS: '999', PHONE_ID_ARPASUITE: sim.PHONE_ID_PRUEBA, WHATSAPP_ARLEN: '573003208557', MODO_BORRADOR: 'NO' });
  ent.estado.reloj = Date.UTC(2026, 11, 13, 16);
  const cliente = '573001112233';
  sim.postear(ent, sim.texto(ent, cliente, 'Cliente', 'esto es una porquería, pésimo servicio, nadie me contesta'));
  ent.estado.reloj += 60000;
  sim.postear(ent, sim.texto(ent, cliente, 'Cliente', 'sigo molesto, qué desastre'));
  const alCliente = ent.estado.enviados.filter((m) => m.to === cliente).map((m) => m.texto);
  assert.equal(alCliente.length, 2);
  assert.ok(/Le paso su caso a Arlen/.test(alCliente[0]), 'la primera sí');
  assert.ok(!/Le paso su caso a Arlen/.test(alCliente[1]), 'la segunda no repite la frase');
  assert.ok(/YA tiene el caso/.test(JSON.stringify(ent.estado.llamadasClaude[1].body.system)), 'la segunda le avisa a Claude');
});

test('v39: cerebro — tres planes completos, solo Gumroad y respuestas cortas sin cortar frases', () => {
  const c = typeof AS.cerebro === 'function' ? AS.cerebro() : AS.cerebro;
  assert.ok(/SIEMPRE los TRES planes completos/.test(c));
  assert.ok(/SOLO por el enlace de Gumroad: no ofrezca ni mencione PayPal, dLocal/.test(c));
  assert.ok(/nunca deje una frase a la mitad/.test(c));
});

test('v39: chat de prueba — deduce "ya se pasó a Arlen" del texto de las respuestas', () => {
  assert.equal(gs.yaSePasoEnTextos_([{ rol: 'asistente', texto: 'Con gusto. Le paso su caso a Arlen, que le responde pronto.' }]), true);
  assert.equal(gs.yaSePasoEnTextos_([{ rol: 'cliente', texto: 'paso su caso a Arlen' }, { rol: 'asistente', texto: 'Hola' }]), false);
});

test('v39: respuesta fija de aparatos (texto exacto del Gerente) y cuándo NO se dispara', () => {
  assert.equal(AS.respuestasFijas.aparatos, 'El plan Técnico Independiente es para 2 celulares: el suyo y uno más. Si son 3 técnicos, el plan PYME sirve para hasta 4 celulares con la misma licencia. ¿Cuántas personas lo usarían?');
  const h = (t) => gs.decidirHandoff_(t, { reglas: AS.reglasHandoff, pais: 'México' }).motivo;
  assert.equal(h('cuántos celulares puedo usar con cada plan?'), 'aparatos');
  assert.notEqual(h('puedo cambiar de celular y seguir con mi licencia?'), 'aparatos');
  assert.notEqual(h('la firma del cliente se hace en el celular?'), 'aparatos');
});

test('v39: cerebro — ronda 4: Colombia sin pasar por precio, "cómo cotiza" una vez, "ya pagué" una respuesta, molesto sin prueba gratis, precios en 4 líneas', () => {
  const c = typeof AS.cerebro === 'function' ? AS.cerebro() : AS.cerebro;
  assert.ok(/EN COLOMBIA, preguntar el precio NO pasa a Arlen/.test(c));
  assert.ok(/MÁXIMO UNA vez por conversación, aunque no se la responda/.test(c));
  assert.ok(/UNA sola respuesta corta: agradézcale/.test(c) && /sin prometer plazo ni hora/.test(c));
  assert.ok(/NO le ofrezca la prueba gratis ni le venda nada/.test(c));
  assert.ok(/FORMATO FIJO, máximo 4 líneas: una línea corta de introducción y una línea por plan/.test(c));
});

test('v40: plantilla fija de precios por país (4 líneas, valores aprobados)', () => {
  const p = (x) => gs.textoPreciosArpaSuite_(x);
  assert.equal(p('Colombia'), 'Son pagos únicos, sin mensualidades:\nTécnico Independiente (1 persona): $340.000 COP\nPYME (equipos): $779.000 COP\nWhite Label (distribuidores): $1.365.000 COP');
  assert.ok(/\$1,535 MXN/.test(p('México')) && /\$3,515 MXN/.test(p('México')) && /\$6,160 MXN/.test(p('México')));
  assert.ok(/S\/ 307/.test(p('Perú')) && /S\/ 703/.test(p('Perú')) && /S\/ 1,232/.test(p('Perú')));
  for (const otro of ['Argentina', '', 'Chile']) assert.ok(/83 USD/.test(p(otro)) && /190 USD/.test(p(otro)) && /333 USD/.test(p(otro)));
  assert.equal(p('México').split('\n').length, 4);
  assert.ok(!/gumroad|http/i.test(p('México')));
});

test('v40: regla "precios": solo preguntas de precio, no compra ni instalar la app', () => {
  const d = (t, pais = 'México') => gs.decidirHandoff_(t, { reglas: AS.reglasHandoff, pais }).motivo;
  assert.equal(d('hola, soy cerrajero en Monterrey, cuánto cuesta'), 'precios');
  assert.equal(d('qué precios tienen?'), 'precios');
  assert.notEqual(d('quiero comprar el plan técnico'), 'precios');
  assert.notEqual(d('¿Cuánto cuesta instalar la app?'), 'precios');
  assert.equal(d('quiero comprar el de equipos, cómo pago', 'Colombia'), 'compra');
});

test('v40: saludo inicial y frase "pasar a Arlen" dicha con otras palabras', () => {
  assert.equal(gs.esSaludoInicial_('Hola', []), true);
  assert.equal(gs.esSaludoInicial_('quiero ver Arpasuite', []), true);
  assert.equal(gs.esSaludoInicial_('Hola', [{ rol: 'cliente', texto: 'x' }]), false);
  assert.equal(gs.esSaludoInicial_('tengo un problema con la licencia que compré ayer y no funciona', []), false);
  const NEG = gs.NEGOCIOS.arpasuite;
  const r = gs.revisarRespuesta_(NEG, J('Bienvenido. Pruebe 7 días gratis. Le paso el caso a Arlen. ¿A qué oficio se dedica?'), { sinHandoff: true }, 'hoy');
  assert.equal(r.handoff, false);
  assert.ok(!/Arlen/.test(r.enviar) && /oficio/.test(r.enviar));
  const r2 = gs.revisarRespuesta_(NEG, J('Lamento lo ocurrido. Pasaré su caso a Arlen para que lo revise. ¿Qué pasó?'), { yaPasado: true }, 'hoy');
  assert.ok(!/Arlen/.test(r2.enviar));
});

test('v40: flujo completo Colombia — precio sin Claude ni aviso; comprar pasa una vez; molesto/persona después no repiten', async () => {
  const sim = await import('../ensayo/simulador.mjs');
  const ent = sim.instalar(sim.crearEntorno({ silencioso: true, claude: () => ({ content: [{ type: 'text', text: J('[ARLEN] Perfecto. Le paso su caso a Arlen, que le da los datos para pagar y activa su licencia.') }], stop_reason: 'end_turn' }) }),
    { PHONE_ID_AUTOMATISMOS: '999', PHONE_ID_ARPASUITE: sim.PHONE_ID_PRUEBA, WHATSAPP_ARLEN: '573003208557', MODO_BORRADOR: 'NO' });
  ent.estado.reloj = Date.UTC(2026, 11, 13, 16);
  const cli = '573001112233';
  const enviar = (t) => { ent.estado.reloj += 60000; sim.postear(ent, sim.texto(ent, cli, 'Cliente', t)); };
  const alCliente = () => ent.estado.enviados.filter((m) => m.to === cli).map((m) => m.texto);
  const avisos = () => ent.estado.enviados.filter((m) => m.to === '573003208557').length;
  enviar('cuánto cuesta');
  assert.equal(ent.estado.llamadasClaude.length, 0, 'el precio lo escribe el código, no Claude');
  assert.equal(alCliente()[0], gs.textoPreciosArpaSuite_('Colombia'));
  assert.equal(avisos(), 0, 'preguntar el precio no avisa a Arlen');
  enviar('listo, quiero comprar el de equipos, cómo pago');
  assert.equal(avisos(), 1, 'al querer comprar, un aviso');
  assert.ok(/Le paso su caso a Arlen/.test(alCliente()[1]));
  enviar('quiero hablar con una persona');
  // Arlen, 28-dic-2026: pedir una persona siempre le llega, aunque el caso ya se haya pasado (antes: sin segundo aviso).
  assert.equal(avisos(), 2, 'pedir una persona avisa aunque ya se haya pasado por compra');
  assert.ok(!/Le paso su caso a Arlen/.test(alCliente()[2]));
  assert.ok(/Arlen ya tiene su caso/.test(alCliente()[2]));
});

test('v40: molesto sin prueba gratis y sin "otra forma de pago" (código)', () => {
  const NEG = gs.NEGOCIOS.arpasuite;
  const r = gs.revisarRespuesta_(NEG, J('Lamento lo ocurrido. Mientras tanto puede probar ARPA Suite gratis por 7 días. ¿Qué pasó exactamente?'), { handoff: 'molesto' }, 'hoy');
  assert.ok(!/prueb|gratis|7 d/i.test(r.enviar), r.enviar);
  assert.ok(/Lamento/.test(r.enviar) && /¿Qué pasó/.test(r.enviar));
  const r2 = gs.revisarRespuesta_(NEG, J('El pago es solo por Gumroad. Si necesita otra forma, Arlen se lo confirma.'), {}, 'hoy');
  assert.equal(r2.enviar, 'El pago es solo por Gumroad.');
  const r3 = gs.revisarRespuesta_(NEG, J('Con gusto. Puede probarla 7 días gratis.'), {}, 'hoy');
  assert.ok(/7 días gratis/.test(r3.enviar), 'fuera de molesto la prueba sí se ofrece');
});

test('v40: tras un mensaje molesto, ningún mensaje siguiente de ese chat ofrece la prueba gratis', () => {
  const NEG = gs.NEGOCIOS.arpasuite;
  const r = gs.revisarRespuesta_(NEG, J('Con gusto le ayudo. Puede probar la app 7 días gratis. ¿Qué licencia tiene?'), { molesto: true }, 'hoy');
  assert.ok(!/prueb|gratis/i.test(r.enviar) && /¿Qué licencia/.test(r.enviar), r.enviar);
});

test('v41: quitarFrases_ quita la frase COMPLETA aunque lleve enlaces o dominios', () => {
  const t = 'Lamento lo ocurrido. Puede probar la app 7 días gratis en https://arpatechnologyglobal.com o en arpatechnologyglobal.com, sin tarjeta. ¿Qué pasó exactamente?';
  const r = gs.quitarFrases_(t, /prueb[ae]|probar|gratis|7 d[ií]as/);
  assert.equal(r, 'Lamento lo ocurrido. ¿Qué pasó exactamente?');
  const t2 = 'Mire las fotos del antes y del después. Pruébela gratis en arpatechnologyglobal.com, y dígame a qué se dedica usted?';
  const r2 = gs.quitarFrases_(t2, /prueb[ae]|probar|gratis|7 d[ií]as/);
  assert.ok(!/\.com|Pru[eé]bela/.test(r2), r2);
  assert.equal(gs.quitarFrases_('Todo bien en https://a.com/x.', /gratis/), 'Todo bien en https://a.com/x.');
});

test('v41: molesto — la prueba con enlace se quita completa y el resto queda sano', () => {
  const NEG = gs.NEGOCIOS.arpasuite;
  const r = gs.revisarRespuesta_(NEG, J('Lamento la demora. Mientras tanto, pruébela 7 días gratis en https://arpatechnologyglobal.com y dígame qué pasó. ¿Qué licencia tiene?'), { molesto: true }, 'hoy');
  assert.ok(!/prueb|gratis|\.com/i.test(r.enviar), r.enviar);
  assert.ok(/Lamento la demora/.test(r.enviar) && /¿Qué licencia tiene\?/.test(r.enviar), r.enviar);
});

test('v41: "Fuera de Colombia, el pago" se corrige y el cerebro dice "celulares" y "Para México"', () => {
  const NEG = gs.NEGOCIOS.arpasuite;
  const r = gs.revisarRespuesta_(NEG, J('Fuera de Colombia, el pago se hace solo por Gumroad.'), {}, 'hoy');
  assert.equal(r.enviar, 'El pago se hace solo por Gumroad.');
  const c = typeof AS.cerebro === 'function' ? AS.cerebro() : AS.cerebro;
  assert.ok(/Para México, el pago es por Gumroad/.test(c));
  assert.ok(/hasta 4 celulares/.test(c) && /hasta 8 celulares/.test(c));
  assert.ok(/máximo UNA vez por conversación/.test(c) && /¿Quiere probarlo gratis\?/.test(c));
  assert.ok(/NO invente otras reglas de cambio de aparato/.test(c));
});

test('v42: "¿Cómo hace hoy sus cotizaciones?" una sola vez; "ya pagué" sin correo; Gumroad una vez; "2 celulares"', () => {
  const NEG = gs.NEGOCIOS.arpasuite;
  assert.equal(gs.yaPreguntoCotizacion_([{ rol: 'asistente', texto: 'Bienvenido. ¿Cómo hace hoy sus cotizaciones, en papel, WhatsApp o Excel?' }]), true);
  assert.equal(gs.yaPreguntoCotizacion_([{ rol: 'sistema', tipo: 'borrador', texto: '¿Cómo cotiza hoy sus trabajos?' }]), true);
  assert.equal(gs.yaPreguntoCotizacion_([{ rol: 'cliente', texto: '¿cómo hace hoy sus cotizaciones?' }]), false);
  const r = gs.revisarRespuesta_(NEG, J('Sí funciona sin internet. ¿Cómo hace hoy sus cotizaciones, en papel o WhatsApp?'), { yaPreguntoCotiza: true }, 'hoy');
  assert.equal(r.enviar, 'Sí funciona sin internet.');
  const r0 = gs.revisarRespuesta_(NEG, J('Sí funciona sin internet. ¿Cómo hace hoy sus cotizaciones?'), {}, 'hoy');
  assert.ok(/¿Cómo hace hoy/.test(r0.enviar));
  const r2 = gs.revisarRespuesta_(NEG, J('Gracias por su compra. Arlen activa su licencia. ¿Me confirma el correo de Gumroad?'), { yaPasado: true }, 'hoy');
  assert.ok(!/correo/i.test(r2.enviar) && /Arlen activa/.test(r2.enviar), r2.enviar);
  const r3 = gs.revisarRespuesta_(NEG, J('El pago es por Gumroad. Para México, el pago se hace solo por Gumroad en https://arpatech.gumroad.com/l/arpa-suite-tecnico.'), {}, 'hoy');
  assert.equal((r3.enviar.replace(/https?:\/\/\S+/g, '').match(/Gumroad/g) || []).length, 1, r3.enviar);
  const c = typeof AS.cerebro === 'function' ? AS.cerebro() : AS.cerebro;
  assert.ok(!/celulares o aparatos/.test(c.replace('nunca "aparatos" ni "celulares o aparatos"', '')) && /hasta 2 celulares \(el suyo y uno más\)/.test(c));
});

test('v43: cambiar de celular con texto fijo y "Suba su logo" siempre de usted', () => {
  const NEG = gs.NEGOCIOS.arpasuite;
  const c = typeof NEG.cerebro === 'function' ? NEG.cerebro() : NEG.cerebro;
  assert.ok(/Sí, puede volver a entrar con su mismo código en el celular nuevo\. Su plan permite N celulares\. Se recuperan sus datos de empresa, catálogo y cotizaciones; las fotos no se recuperan\. Si no le deja entrar, Arlen le ayuda\./.test(c));
  assert.ok(/ni diga que Arlen se lo confirma/.test(c));
  const r = gs.revisarRespuesta_(NEG, J('Bienvenido. Sube su logo y haga su primera cotización hoy mismo.'), {}, 'hoy');
  assert.ok(/Suba su logo/.test(r.enviar) && !/Sube su/.test(r.enviar), r.enviar);
});

test('v44: PayPal respuesta corta, devoluciones (ya pagó/no, un solo pase), sin líneas en blanco y cambiar de celular sin plan', () => {
  const AS = gs.NEGOCIOS.arpasuite;
  assert.equal(gs.decidirHandoff_('¿puedo pagar con PayPal?', { reglas: AS.reglasHandoff, pais: 'México' }).motivo, 'paypal');
  assert.equal(gs.respuestaFija_(AS, 'paypal', 'México'), 'El pago se hace por Gumroad. ¿Qué plan le interesa: Técnico, PYME o White Label?');
  assert.ok(!/https?:/.test(gs.respuestaFija_(AS, 'paypal', 'México')));
  assert.notEqual(gs.decidirHandoff_('¿PayPal?', {}).motivo, 'paypal'); // solo ARPA Suite
  assert.ok(AS.sinAvisoFija.indexOf('paypal') !== -1 && AS.sinAvisoFija.indexOf('devolucion') === -1);
  const r = gs.revisarRespuesta_(AS, J('Hola.\n\n\nBienvenido a ARPA Suite.\n\n¿A qué se dedica?'), {}, 'hoy');
  assert.ok(!/\n\s*\n/.test(r.enviar), JSON.stringify(r.enviar));
  const c = AS.cerebro();
  assert.ok(/Técnico 2 celulares, PYME 4 y White Label 8\./.test(c));
});

test('v45: devolución también por arrepentimiento, cancelar, anular, mi plata; ya pasado = "Arlen ya tiene su caso"', () => {
  const AS = gs.NEGOCIOS.arpasuite;
  for (const t of ['¿y si me arrepiento?', 'me arrepentí', 'quiero cancelar', 'quiero anular la compra', 'me devuelven el dinero?', 'quiero mi plata', 'reembolso por favor']) {
    assert.equal(gs.decidirHandoff_(t, { reglas: AS.reglasHandoff, pais: 'México' }).motivo, 'devolucion', t);
  }
  // No debe confundirse con otras cosas.
  assert.notEqual(gs.decidirHandoff_('¿Cómo hago una cotización?', { reglas: AS.reglasHandoff, pais: 'México' }).motivo, 'devolucion');
  assert.notEqual(gs.decidirHandoff_('¿y si me arrepiento?', {}).motivo, 'devolucion'); // solo ARPA Suite
});

test('v46: el plan de $340.000 se llama "plan Técnico Independiente" y el texto de aparatos lo usa', () => {
  const AS = gs.NEGOCIOS.arpasuite;
  assert.equal(gs.respuestaFija_(AS, 'aparatos'), 'El plan Técnico Independiente es para 2 celulares: el suyo y uno más. Si son 3 técnicos, el plan PYME sirve para hasta 4 celulares con la misma licencia. ¿Cuántas personas lo usarían?');
  const c = AS.cerebro();
  assert.ok(/siempre "plan Técnico Independiente", nunca "plan Técnico" a secas/.test(c));
  assert.ok(!/el plan Técnico es una|todo lo del plan Técnico,|plan Técnico incluye/.test(c));
});

test('v47: cambio de celular = texto fijo sin aviso (con plan conocido y sin él); precios con Técnico Independiente', () => {
  const AS = gs.NEGOCIOS.arpasuite, R = { reglas: AS.reglasHandoff, pais: 'México' };
  for (const t of ['¿puedo cambiar de celular después?', 'cambié de celular, puedo entrar con mi código?', 'compré un celular nuevo', 'perdí mi celular']) {
    assert.equal(gs.decidirHandoff_(t, R).motivo, 'cambio_celular', t);
  }
  assert.notEqual(gs.decidirHandoff_('¿cuántos celulares puedo usar?', R).motivo, 'cambio_celular');
  assert.notEqual(gs.decidirHandoff_('¿puedo cambiar de celular después?', {}).motivo, 'cambio_celular');
  assert.ok(AS.sinAvisoFija.indexOf('cambio_celular') !== -1);
  const sin = gs.respuestaFija_(AS, 'cambio_celular', 'México', {});
  assert.equal(sin, 'Sí, puede volver a entrar con su mismo código en el celular nuevo. Técnico Independiente permite 2 celulares, PYME 4 y White Label 8. Se recuperan sus datos de empresa, catálogo y cotizaciones; las fotos no se recuperan. Si no le deja entrar, Arlen le ayuda.');
  const con = gs.respuestaFija_(AS, 'cambio_celular', 'Colombia', { plan: gs.planMencionado_(['ya compré el plan técnico']) });
  assert.equal(con, 'Sí, puede volver a entrar con su mismo código en el celular nuevo. Su plan Técnico Independiente permite 2 celulares. Se recuperan sus datos de empresa, catálogo y cotizaciones; las fotos no se recuperan. Si no le deja entrar, Arlen le ayuda.');
  assert.match(gs.respuestaFija_(AS, 'cambio_celular', 'México', { plan: gs.planMencionado_(['tengo el pyme']) }), /Su plan PYME permite 4 celulares\./);
  assert.match(gs.respuestaFija_(AS, 'cambio_celular', 'México', { plan: gs.planMencionado_(['white label']) }), /Su plan White Label permite 8 celulares\./);
  assert.equal(gs.planMencionado_(['cuál es la diferencia entre técnico y pyme']), null);
  assert.equal(gs.planMencionado_(['hola']), null);
  assert.ok(gs.textoPreciosArpaSuite_('México').split('\n')[1].startsWith('Técnico Independiente (1 persona):'));
  assert.equal(gs.textoPreciosArpaSuite_('México').split('\n').length, 4);
});

/* ---------- FRENTE 1 (Gerente General, 14-dic-2026): país dicho distinto al del número ---------- */

function entornoPais_(sim, sistemaClaude) {
  const claude = (body) => {
    const ctx = body.system.map((b) => b.text).join('\n');
    const t = /Este mensaje SÍ se pasa a Arlen/.test(ctx)
      ? '[ARLEN] Perfecto. Le paso su caso a Arlen, que le responde lo antes posible.'
      : 'Con gusto. Cuénteme, ¿a qué oficio se dedica?';
    return { content: [{ type: 'text', text: J(t) }], stop_reason: 'end_turn' };
  };
  const ent = sim.instalar(sim.crearEntorno({ silencioso: true, claude }),
    { PHONE_ID_AUTOMATISMOS: '999', PHONE_ID_ARPASUITE: sim.PHONE_ID_PRUEBA, WHATSAPP_ARLEN: '573003208557', MODO_BORRADOR: 'NO' });
  ent.estado.reloj = Date.UTC(2026, 11, 14, 16);
  const cli = '573001112233';
  const enviar = (t) => { ent.estado.reloj += 60000; sim.postear(ent, sim.texto(ent, cli, 'Cliente', t)); };
  const alCliente = () => ent.estado.enviados.filter((m) => m.to === cli).map((m) => m.texto);
  const avisos = () => ent.estado.enviados.filter((m) => m.to === '573003208557').length;
  return { ent, enviar, alCliente, avisos };
}

test('FRENTE 1: +57 que dice "estoy en Perú" y pregunta precio → soles, sin pase a Arlen ni aviso', async () => {
  const sim = await import('../ensayo/simulador.mjs');
  const { ent, enviar, alCliente, avisos } = entornoPais_(sim);
  enviar('Estoy en Perú, ¿cuánto cuesta?');
  assert.equal(ent.estado.llamadasClaude.length, 0, 'plantilla fija, sin Claude');
  const r = alCliente()[0];
  assert.equal(r, gs.textoPreciosArpaSuite_('Perú'));
  assert.ok(/S\/ 307/.test(r) && /S\/ 703/.test(r) && /S\/ 1,232/.test(r));
  assert.ok(!/Arlen|\$340\.000|USD/.test(r));
  assert.equal(avisos(), 0);
  // En dos mensajes: primero dice el país (sin pedir precio) y luego pregunta.
  const b = entornoPais_(sim);
  b.enviar('Soy electricista en Lima');
  assert.ok(!/Le paso su caso a Arlen/.test(b.alCliente()[0]), b.alCliente()[0]);
  assert.equal(b.avisos(), 0, 'decir el país no avisa a Arlen');
  b.enviar('¿Cuánto vale?');
  assert.equal(b.alCliente()[1], gs.textoPreciosArpaSuite_('Perú'));
  assert.equal(b.avisos(), 0);
  // Y lo que Claude recibe para hablar con él: soles y Gumroad, sin "pase el caso a Arlen" por el país.
  const sis = JSON.stringify(b.ent.estado.llamadasClaude[0].body.system);
  assert.ok(/soles/.test(sis) && /Gumroad/.test(sis) && /NO pase el caso a Arlen por eso/.test(sis));
  assert.ok(!/NO dé NINGÚN precio/.test(sis));
});

test('FRENTE 1: +57 que dice "México" y pregunta precio → pesos MXN, sin pase; otros países → USD; Colombia → COP', async () => {
  const sim = await import('../ensayo/simulador.mjs');
  const a = entornoPais_(sim);
  a.enviar('Trabajo en Monterrey, México. ¿Cuánto cuestan los planes?');
  assert.equal(a.alCliente()[0], gs.textoPreciosArpaSuite_('México'));
  assert.ok(/\$1,535 MXN/.test(a.alCliente()[0]) && /\$3,515 MXN/.test(a.alCliente()[0]) && /\$6,160 MXN/.test(a.alCliente()[0]));
  assert.equal(a.avisos(), 0);
  assert.equal(a.ent.estado.llamadasClaude.length, 0);
  const c = entornoPais_(sim);
  c.enviar('Soy técnico en Santiago, Chile, ¿qué precio tiene?');
  assert.ok(/83 USD/.test(c.alCliente()[0]) && /190 USD/.test(c.alCliente()[0]) && /333 USD/.test(c.alCliente()[0]));
  assert.equal(c.avisos(), 0);
  assert.equal(gs.textoPreciosArpaSuite_('Colombia'), 'Son pagos únicos, sin mensualidades:\nTécnico Independiente (1 persona): $340.000 COP\nPYME (equipos): $779.000 COP\nWhite Label (distribuidores): $1.365.000 COP');
  // Número de México que dice estar en Colombia → pesos colombianos.
  const sim2 = entornoPais_(sim);
  sim.postear(sim2.ent, sim.texto(sim2.ent, '525512345678', 'Cliente', 'Estoy en Medellín, ¿cuánto vale?'));
  const aMx = sim2.ent.estado.enviados.filter((m) => m.to === '525512345678').map((m) => m.texto);
  assert.equal(aMx[0], gs.textoPreciosArpaSuite_('Colombia'));
});

test('FRENTE 1: saludo con historial viejo de otro país → sin la frase "Le paso su caso a Arlen" y sin aviso', async () => {
  const sim = await import('../ensayo/simulador.mjs');
  const { ent, enviar, alCliente, avisos } = entornoPais_(sim);
  enviar('Soy plomero en Quito, Ecuador');
  enviar('Estoy en Monterrey, México');
  ent.estado.reloj += 10 * 86400000; // días después
  enviar('Hola, buenas tardes');
  for (const t of alCliente()) assert.ok(!/Le paso su caso a Arlen/.test(t), t);
  assert.equal(avisos(), 0);
  assert.equal(alCliente().length, 3);
  // Lo MÁS RECIENTE manda: si ahora dice que está en Medellín (su país), el precio es el de Colombia.
  enviar('Ahora estoy en Medellín, ¿cuánto cuesta?');
  assert.equal(alCliente()[3], gs.textoPreciosArpaSuite_('Colombia'));
  assert.equal(gs.paisDichoDistinto_(['Soy de Lima', 'Ahora estoy en Medellín'], 'Colombia'), '');
  assert.equal(gs.paisDichoDistinto_(['Estoy en Medellín', 'Me mudé a Lima'], 'Colombia'), 'Perú');
});

test('FRENTE 1: "quiero pagar" pasa a Arlen UNA vez; el segundo no repite pase ni aviso', async () => {
  const sim = await import('../ensayo/simulador.mjs');
  const { ent, enviar, alCliente, avisos } = entornoPais_(sim);
  enviar('Quiero pagar, ¿cómo hago?');
  assert.equal(avisos(), 1, 'un solo aviso');
  assert.ok(/Le paso su caso a Arlen/.test(alCliente()[0]));
  enviar('Quiero pagar ya mismo');
  assert.equal(avisos(), 1, 'sin segundo aviso');
  assert.ok(!/Le paso su caso a Arlen/.test(alCliente()[1]), alCliente()[1]);
  enviar('Quiero pagar, por favor');
  assert.equal(avisos(), 1);
  assert.ok(!/Le paso su caso a Arlen/.test(alCliente()[2]));
  assert.equal((alCliente().join('\n').match(/Le paso su caso a Arlen/g) || []).length, 1, 'la frase sale una sola vez');
});

test('FRENTE 1: pagar diciendo que está en Perú → Gumroad (sin pase); pagar diciendo Colombia con número de México → pase', async () => {
  const sim = await import('../ensayo/simulador.mjs');
  const a = entornoPais_(sim);
  a.enviar('Estoy en Lima y quiero pagar');
  // Arlen, 28-dic-2026: el cliente recibe lo mismo (sin pase), pero Arlen se entera de que quiere pagar (antes: 0 avisos).
  assert.equal(a.avisos(), 1, 'fuera de Colombia va el enlace de Gumroad y Arlen recibe un aviso');
  assert.ok(!/Le paso su caso a Arlen/.test(a.alCliente()[0]));
  const b = entornoPais_(sim);
  sim.postear(b.ent, sim.texto(b.ent, '525512345678', 'Cliente', 'Estoy en Bogotá y quiero pagar'));
  assert.equal(b.ent.estado.enviados.filter((m) => m.to === '573003208557').length, 1, 'quiere pagar en Colombia: pasa a Arlen');
  // Pide una persona o factura sigue pasando aunque diga otro país.
  const c = entornoPais_(sim);
  c.enviar('Estoy en Lima, quiero hablar con una persona');
  assert.equal(c.avisos(), 1);
});

test('v47 (Gerente, 19-dic): Gumroad en dólares; PYME y White Label "con la misma licencia", sin jefe que controla técnicos', () => {
  const texto = typeof AS.cerebro === 'function' ? AS.cerebro() : AS.cerebro;
  assert.ok(texto.length > 1000, 'se encontró el cerebro de ARPA Suite');
  // Frase exacta de Gumroad (con 83 / 190 / 333) y que solo es para fuera de Colombia.
  assert.ok(texto.includes('"En el enlace de pago el valor aparece en dólares (83 USD) y su banco hace la conversión."'));
  assert.ok(/Técnico 83 USD; PYME 190 USD; White Label 333 USD/.test(texto));
  assert.ok(/Nunca la use con clientes de Colombia/.test(texto));
  assert.ok(!/No diga en qué moneda cobra Gumroad/.test(texto), 'ya no se prohíbe hablar de la moneda de Gumroad');
  // Celulares: PYME 4, White Label 8, Técnico 2; nada de "1 del jefe y 3 de los técnicos" ni roles de jefe.
  assert.ok(/hasta 4 celulares con la misma licencia/.test(texto) && /White Label hasta 8 celulares/.test(texto) && /hasta 2 celulares/.test(texto));
  assert.doesNotMatch(texto, /1 del jefe|3 de los técnicos|roles de jefe|el jefe y sus técnicos/);
  // Los tres valores de la frase pasan el filtro de precios y la regla de moneda (ARPA Suite habla en dólares).
  for (const f of ['En el enlace de pago el valor aparece en dólares (83 USD) y su banco hace la conversión.', 'En el enlace de pago el valor aparece en dólares (190 USD) y su banco hace la conversión.', 'En el enlace de pago el valor aparece en dólares (333 USD) y su banco hace la conversión.']) {
    assert.equal(gs.filtrarPrecios_(f, AS.preciosPermitidos, opAS).ok, true, f);
    assert.ok(!gs.tieneTuteo_(f), f);
  }
});

// FRENTE 10 (Gerente, 20-dic-2026): prueba real de Arlen desde un +57. Repite EXACTAMENTE la conversación de 2 pasos.
// Falló en la @65: el filtro "link de pago" bloqueaba la frase aprobada ("En el enlace de pago el valor aparece en dólares...").
function entornoLima_(sim, respuestas) {
  let n = 0;
  const claude = () => {
    const t = respuestas[Math.min(n, respuestas.length - 1)];
    n += 1;
    return { content: [{ type: 'text', text: J(t) }], stop_reason: 'end_turn' };
  };
  const ent = sim.instalar(sim.crearEntorno({ silencioso: true, claude }),
    { PHONE_ID_AUTOMATISMOS: '999', PHONE_ID_ARPASUITE: sim.PHONE_ID_PRUEBA, WHATSAPP_ARLEN: '573003208557', MODO_BORRADOR: 'NO' });
  ent.estado.reloj = Date.UTC(2026, 11, 21, 2, 22);
  const cli = '573003208557';
  const enviar = (t) => { ent.estado.reloj += 20000; sim.postear(ent, sim.texto(ent, cli, 'Arlen', t)); };
  const alCliente = () => ent.estado.enviados.filter((m) => m.to === cli).map((m) => m.texto);
  const filas = () => {
    const libro = Object.values(ent.estado.libros).find((l) => l.getSheetByName && l.getSheetByName('Conversaciones'));
    return libro ? libro.getSheetByName('Conversaciones').filas : [];
  };
  return { ent, enviar, alCliente, filas, llamadas: () => n };
}

test('FRENTE 10: "Soy técnico en Lima. Quiero pagar" → "El técnico independiente": USD en Gumroad, enlace del Técnico y sin pase a Arlen', async () => {
  const sim = await import('../ensayo/simulador.mjs');
  // Lo que escribió el modelo en la prueba real (hoja de conversaciones, 20-dic 21:22), con la frase aprobada en el paso 2.
  const paso1 = 'Para Perú, el pago es por Gumroad. Son pagos únicos, sin mensualidades:\nTécnico Independiente: S/ 307\nPYME: S/ 703\nWhite Label: S/ 1,232\n¿Cuál de los tres planes quiere pagar?';
  const paso2 = 'Perfecto. Este es el enlace del plan Técnico Independiente: https://arpatech.gumroad.com/l/arpa-suite-tecnico\nEn el enlace de pago el valor aparece en dólares (83 USD) y su banco hace la conversión.';
  const { enviar, alCliente, filas, ent } = entornoLima_(sim, [paso1, paso2]);
  enviar('#reset');
  enviar('Soy técnico en Lima. Quiero pagar');
  const r1 = alCliente().filter((t) => /Gumroad/.test(t))[0] || '';
  assert.ok(/dólares/.test(r1) && /83 USD/.test(r1) && /190 USD/.test(r1) && /333 USD/.test(r1) && /su banco/.test(r1),
    'paso 1: aclara que en Gumroad se paga en dólares (83/190/333) y el banco convierte → ' + r1);
  assert.ok(!/Le paso su caso a Arlen/.test(r1));
  enviar('El técnico independiente');
  const r2 = alCliente().filter((t) => /gumroad\.com/.test(t))[0] || '';
  assert.ok(r2.includes('https://arpatech.gumroad.com/l/arpa-suite-tecnico'), 'paso 2: enlace de Gumroad del Técnico Independiente → ' + alCliente().join(' || '));
  assert.ok(/83 USD/.test(r2) && /su banco/.test(r2), 'paso 2: USD 83');
  assert.ok(!/Le paso su caso a Arlen|7 días gratis/.test(r2), 'paso 2: sin pase y sin prueba gratis genérica');
  const notas = filas().map((f) => String(f[10] || '')).join('|');
  assert.ok(!/prohibida_link_pago|pasado_a_arlen/.test(notas), 'la nota no marca bloqueo ni pase: ' + notas);
  assert.equal(ent.estado.enviados.filter((m) => m.to === '573003208557' && /Aviso|avis/i.test(m.texto || '') && !/gumroad/.test(m.texto)).length, 0);
});

test('FRENTE 10: la frase aprobada del enlace de pago ya no la bloquea el filtro; "la app tiene link de pago" sigue bloqueado', () => {
  const frase = 'Este es el enlace del plan Técnico Independiente: https://arpatech.gumroad.com/l/arpa-suite-tecnico\nEn el enlace de pago el valor aparece en dólares (83 USD) y su banco hace la conversión.';
  assert.deepEqual([...gs.palabrasProhibidasEn_(frase, AS.palabrasProhibidas)], []);
  assert.ok(gs.palabrasProhibidasEn_('Sí, la app trae un link de pago para sus clientes.', AS.palabrasProhibidas).includes('prohibida_link_pago'));
  assert.ok(gs.palabrasProhibidasEn_('Puede mandar un enlace de pago desde la app.', AS.palabrasProhibidas).includes('prohibida_link_pago'));
});

test('28-dic: quiere pagar fuera de Colombia — recibe su enlace y Arlen se entera una sola vez; "ya pagué" avisa aparte', async () => {
  const sim = await import('../ensayo/simulador.mjs');
  let resp = J('Para México, el pago es por Gumroad. Use este enlace: https://arpatech.gumroad.com/l/arpa-suite-tecnico');
  const ent = sim.instalar(sim.crearEntorno({ silencioso: true, claude: () => ({ content: [{ type: 'text', text: resp }], stop_reason: 'end_turn' }) }),
    { PHONE_ID_AUTOMATISMOS: '999', PHONE_ID_ARPASUITE: sim.PHONE_ID_PRUEBA, WHATSAPP_ARLEN: '573003208557', MODO_BORRADOR: 'NO' });
  ent.estado.reloj = Date.UTC(2027, 0, 4, 16);
  const cli = '5215512345678';
  const enviar = (t) => { ent.estado.reloj += 60000; sim.postear(ent, sim.texto(ent, cli, 'Cliente', t)); };
  const alCliente = () => ent.estado.enviados.filter((m) => m.to === cli).map((m) => m.texto);
  const avisos = () => ent.estado.enviados.filter((m) => m.to === '573003208557').map((m) => m.texto);
  enviar('cuánto cuesta');
  assert.equal(avisos().length, 0, 'preguntar el precio no avisa');
  enviar('quiero pagar el plan técnico');
  assert.equal(avisos().length, 1, 'al querer pagar, Arlen se entera');
  assert.ok(/quiere comprar o pagar/.test(avisos()[0]), avisos()[0]);
  assert.ok(/gumroad/i.test(alCliente()[1]) && !/Le paso su caso/.test(alCliente()[1]), 'el cliente recibe su enlace, sin cambios');
  enviar('ok, lo quiero, cómo pago');
  assert.equal(avisos().length, 1, 'no se repite');
  resp = J('[ARLEN] Muchas gracias por su compra. Arlen activa su licencia.');
  enviar('ya pagué');
  assert.equal(avisos().length, 2, 'el aviso de ya pagué no queda frenado');
});

test('28-dic: quiere pagar, ya pagó, persona o molesto le llegan a Arlen aunque el caso ya se haya pasado días antes', async () => {
  const sim = await import('../ensayo/simulador.mjs');
  const casos = [['573001112233', 'quiero comprar, cómo pago'], ['5215512345678', 'ya pagué']];
  const despues = [['esto es una estafa, nadie me responde', /molesto/], ['quiero hablar con una persona', /persona/], ['ya pagué por nequi', /ya pagó/]];
  for (const [cli, primero] of casos) for (const [seg, motivo] of despues) {
    const ent = sim.instalar(sim.crearEntorno({ silencioso: true, claude: () => ({ content: [{ type: 'text', text: J('[ARLEN] Le paso su caso a Arlen.') }], stop_reason: 'end_turn' }) }),
      { PHONE_ID_AUTOMATISMOS: '999', PHONE_ID_ARPASUITE: sim.PHONE_ID_PRUEBA, WHATSAPP_ARLEN: '573003208557', MODO_BORRADOR: 'NO' });
    const avisos = () => ent.estado.enviados.filter((m) => m.to === '573003208557').map((m) => m.texto);
    ent.estado.reloj = Date.UTC(2027, 0, 4, 16);
    sim.postear(ent, sim.texto(ent, cli, 'C', primero));
    assert.equal(avisos().length, 1, primero);
    ent.estado.reloj += 2 * 86400000;
    sim.postear(ent, sim.texto(ent, cli, 'C', seg));
    assert.equal(avisos().length, 2, primero + ' → ' + seg);
    assert.ok(motivo.test(avisos()[1]), avisos()[1]);
  }
});

test('28-dic: casoImportante_ no avisa por preguntar el precio ni aplica a Automatismos', () => {
  const AS = gs.NEGOCIOS.arpasuite;
  assert.equal(gs.casoImportante_(AS, '', 'quiero pagar', 'Perú'), 'compra');
  assert.equal(gs.casoImportante_(AS, 'precios', 'cuánto cuesta', 'México'), '');
  assert.equal(gs.casoImportante_(AS, '', 'soy electricista en Lima', 'Perú'), '');
  assert.equal(gs.casoImportante_(gs.NEGOCIOS.automatismos, 'compra', 'quiero pagar', ''), '');
});

test('28-dic noche: la prueba real de Arlen — llegan los 4 avisos aunque WhatsApp rechace mensajes seguidos y el chat esté en pausa', async () => {
  const sim = await import('../ensayo/simulador.mjs');
  for (const borrador of ['SI', 'NO']) {
    const ent = sim.instalar(sim.crearEntorno({ silencioso: true, separacionMs: 6000, claude: () => ({ content: [{ type: 'text', text: J('Para México, el pago es por Gumroad.') }], stop_reason: 'end_turn' }) }),
      { PHONE_ID_AUTOMATISMOS: '999', PHONE_ID_ARPASUITE: sim.PHONE_ID_PRUEBA, WHATSAPP_ARLEN: '573003208557', MODO_BORRADOR: borrador });
    ent.estado.reloj = Date.UTC(2026, 11, 29, 1, 55);
    const enviar = (t) => { const n = ent.estado.enviados.length; ent.estado.reloj += 90000; sim.postear(ent, sim.texto(ent, '573003208557', 'Arlen', t));
      return ent.estado.enviados.slice(n).map((m) => m.texto).filter((x) => /Pasar a Arlen/.test(x)); };
    assert.equal(enviar('Hola, quiero comprar la licencia  Pyme, como hago?').length, 1);
    enviar('#reset');
    const casos = [['Estoy en México y quiero pagar el plan tecnico', /quiere comprar o pagar/], ['Quiero hablar con una persona', /persona/],
      ['Esto no funciona y estoy molesto, ya perdí dos cotizaciones', /molesto/], ['Ya pagué', /ya pagó/]];
    for (const [t, motivo] of casos) {
      const a = enviar(t);
      assert.equal(a.length, 1, 'borrador ' + borrador + ': ' + t);
      assert.ok(motivo.test(a[0]), a[0]);
    }
    assert.equal(enviar('Esto es pésimo').length, 0, 'mismo motivo: no se repite');
  }
});

test('28-dic noche: si el WhatsApp del aviso no sale, no gasta el límite y el siguiente mensaje vuelve a avisar', async () => {
  const sim = await import('../ensayo/simulador.mjs');
  let caido = true;
  const cli = '5215512345678';
  const ent = sim.instalar(sim.crearEntorno({ silencioso: true, rechazar: (b) => caido && b.to === '573003208557', claude: () => ({ content: [{ type: 'text', text: J('[ARLEN] Le paso su caso a Arlen.') }], stop_reason: 'end_turn' }) }),
    { PHONE_ID_AUTOMATISMOS: '999', PHONE_ID_ARPASUITE: sim.PHONE_ID_PRUEBA, WHATSAPP_ARLEN: '573003208557', MODO_BORRADOR: 'NO' });
  ent.estado.reloj = Date.UTC(2027, 0, 4, 16);
  const avisos = () => ent.estado.enviados.filter((m) => m.to === '573003208557').length;
  sim.postear(ent, sim.texto(ent, cli, 'C', 'esto es una estafa'));
  assert.equal(avisos(), 0);
  assert.ok(ent.estado.correos.some((c) => /Pasar a Arlen/.test(c.subject)), 'el correo sale igual');
  caido = false;
  ent.estado.reloj += 60000;
  sim.postear(ent, sim.texto(ent, cli, 'C', 'esto es una estafa, respondan'));
  assert.equal(avisos(), 1);
});

test('28-dic noche: por Gumroad el código llega solo al correo; nunca "Arlen activa su licencia" (en Colombia sí)', () => {
  const AS = gs.NEGOCIOS.arpasuite;
  const enlace = 'Para México, el pago es por Gumroad: https://arpatech.gumroad.com/l/arpa-suite-tecnico';
  const frase = 'Apenas pague, le llega su código de licencia al correo en pocos segundos. Si no le llega, escríbanos aquí.';
  for (const cola of [' Cuando pague, Arlen activa su licencia.', '', ' ' + frase]) for (const plan of [{ pagoGumroad: true }, { pagoGumroad: true, yaPasado: true }]) {
    const r = gs.revisarRespuesta_(AS, J(enlace + cola), plan, 'hoy').enviar;
    assert.equal(r.split(frase).length, 2, r);
    assert.ok(!/Arlen activa/.test(r) && r.includes('arpa-suite-tecnico') && /83 USD/.test(r), r);
  }
  const ya = gs.revisarRespuesta_(AS, J('[ARLEN] Muchas gracias por su compra. Arlen activa su licencia.'), { pagoGumroad: true }, 'hoy');
  assert.ok(/código de licencia le llega al correo/.test(ya.enviar) && !/activa/.test(ya.enviar) && ya.handoff, ya.enviar);
  const co = gs.revisarRespuesta_(AS, J('[ARLEN] Le paso su caso a Arlen, que le da los datos para pagar y activa su licencia.'), { pagoGumroad: false }, 'hoy').enviar;
  assert.ok(/activa su licencia/.test(co) && !/código de licencia/.test(co), co);
  const precio = gs.revisarRespuesta_(AS, J('El plan Técnico cuesta 83 USD, pago único.'), { pagoGumroad: true }, 'hoy').enviar;
  assert.ok(!/código de licencia/.test(precio), precio);
});

test('30-dic: pasadas 24 h sin escribir Arlen, el aviso sale con la plantilla; dentro de las 24 h, con el texto normal', async () => {
  const sim = await import('../ensayo/simulador.mjs');
  const ARLEN = '573003208557';
  const entorno = (extra) => {
    const ent = sim.instalar(sim.crearEntorno({ silencioso: true, claude: () => ({ content: [{ type: 'text', text: J('[ARLEN] Le paso su caso a Arlen.') }], stop_reason: 'end_turn' }) }),
      { PHONE_ID_AUTOMATISMOS: '999', PHONE_ID_ARPASUITE: sim.PHONE_ID_PRUEBA, WHATSAPP_ARLEN: ARLEN, MODO_BORRADOR: 'NO', ...extra });
    ent.estado.reloj = Date.UTC(2027, 0, 5, 16);
    return ent;
  };
  const avisos = (ent) => ent.estado.enviados.filter((m) => m.to === ARLEN);
  const casos = [['quiero comprar, cómo pago', /quiere comprar/], ['ya pagué por nequi', /pagar|pagó/], ['quiero hablar con una persona', /persona/], ['esto es una\nestafa', /molesto/]];
  for (const [t, motivo] of casos) {
    const ent = entorno({ PLANTILLA_AVISO_APROBADA: 'SI' });
    sim.postear(ent, sim.texto(ent, '573001112233', 'Carolina', t));
    const [a, ...mas] = avisos(ent);
    assert.equal(mas.length, 0, 'un solo aviso: ' + t);
    assert.equal(a.plantilla.name, 'aviso_pasar_a_arlen');
    const datos = a.plantilla.components[0].parameters.map((x) => x.text);
    assert.equal(datos.length, 4);
    assert.equal(datos[0], 'Carolina');
    assert.match(datos[1], motivo);
    assert.equal(datos[3], '573001112233');
    for (const d of datos) assert.ok(d && !/[\r\n\t]/.test(d), d);
  }
  // Arlen escribió hace 1 h: texto normal. Hace 25 h: plantilla.
  for (const [horas, plantilla] of [[1, false], [23, false], [25, true]]) {
    const ent = entorno({ PLANTILLA_AVISO_APROBADA: 'SI' });
    sim.postear(ent, sim.texto(ent, ARLEN, 'Arlen', '#reset'));
    const antes = avisos(ent).length;
    ent.estado.reloj += horas * 3600000;
    sim.postear(ent, sim.texto(ent, '573001112233', 'Carolina', 'quiero comprar, cómo pago'));
    const nuevos = avisos(ent).slice(antes);
    assert.equal(nuevos.length, 1);
    assert.equal(!!nuevos[0].plantilla, plantilla, horas + ' h');
  }
  // Sin aprobar la plantilla: todo igual que antes.
  const ent = entorno({});
  sim.postear(ent, sim.texto(ent, '573001112233', 'Carolina', 'quiero comprar, cómo pago'));
  assert.ok(!avisos(ent)[0].plantilla && /Pasar a Arlen/.test(avisos(ent)[0].texto));
});

test('30-dic: probarPlantillaAviso manda la plantilla solo a Arlen aunque la ventana esté abierta, y la deja como estaba', async () => {
  const sim = await import('../ensayo/simulador.mjs');
  const ent = sim.instalar(sim.crearEntorno({ silencioso: true }),
    { PHONE_ID_AUTOMATISMOS: '999', PHONE_ID_ARPASUITE: sim.PHONE_ID_PRUEBA, WHATSAPP_ARLEN: '573003208557' });
  const clave = 'ARLEN_VENTANA_' + sim.PHONE_ID_PRUEBA;
  ent.estado.props[clave] = String(ent.estado.reloj);
  const antes = ent.estado.props[clave];
  assert.equal(ent.gs.probarPlantillaAviso(), true);
  assert.equal(ent.estado.enviados.length, 1);
  assert.equal(ent.estado.enviados[0].to, '573003208557');
  assert.equal(ent.estado.enviados[0].plantilla.name, 'aviso_pasar_a_arlen');
  assert.equal(ent.estado.props[clave], antes);
});
