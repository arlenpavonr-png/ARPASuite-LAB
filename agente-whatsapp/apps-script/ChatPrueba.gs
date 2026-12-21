/**
 * Chat de prueba: Arlen le escribe al robot como si fuera un cliente, desde el navegador.
 * Usa el mismo cerebro, las mismas reglas y el mismo filtro de precios que WhatsApp,
 * pero no envía WhatsApp, no guarda en la hoja y no manda correos.
 * Se abre con  <URL de la app web>?chat=<CHAT_PRUEBA_TOKEN>  (lo da linkChatPrueba()).
 */

/** Una vez, desde el editor: crea la clave del chat de prueba y muestra el link. */
function linkChatPrueba() {
  var props = PropertiesService.getScriptProperties();
  var token = props.getProperty('CHAT_PRUEBA_TOKEN');
  if (!token) {
    token = Utilities.getUuid().replace(/-/g, '');
    props.setProperty('CHAT_PRUEBA_TOKEN', token);
  }
  console.log('Chat de prueba: ' + ScriptApp.getService().getUrl() + '?chat=' + token);
}

function chatPruebaValido_(token) {
  var bueno = prop_('CHAT_PRUEBA_TOKEN');
  return !!bueno && token === bueno;
}

/** ?chat=<token>&negocio=arpasuite prueba el 301; sin "negocio" prueba Automatismos. */
function negocioPrueba_(clave) {
  return NEGOCIOS[clave] || NEGOCIOS.automatismos;
}

function chatPrueba_(token, clave, tel) {
  if (!chatPruebaValido_(token)) return ContentService.createTextOutput('ARPA contestador');
  var negocio = negocioPrueba_(clave);
  var html = HTML_CHAT_PRUEBA.replace('__TOKEN__', token).replace('__NEGOCIO__', negocio.clave).replace('__TEL__', String(tel || '').replace(/\D/g, '').slice(0, 15))
    .split('__NOMBRE__').join(negocio.nombre);
  return HtmlService.createHtmlOutput(html)
    .setTitle('Prueba del robot · ' + negocio.nombre)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/**
 * Lo llama la página. historial: [{ rol: 'cliente'|'asistente', tipo, texto }], ya con el
 * último mensaje del cliente al final. Devuelve { texto, nota }.
 */
function responderPrueba(token, historial, clave, telPrueba) {
  if (!chatPruebaValido_(token)) throw new Error('Link de prueba no válido');
  var config = leerConfig_();
  var negocio = negocioPrueba_(clave);
  var ahora = Date.now();
  var horario = cuandoResponde_(ahora, negocio.horario, config.festivosExtra);
  var ultimo = historial[historial.length - 1] || {};

  if (TIPOS_MEDIA.indexOf(ultimo.tipo) !== -1) {
    return {
      texto: textoAcuse_(negocio, ultimo.tipo, horario.cuando),
      nota: 'A Arlen le llegaría un correo con la foto.'
    };
  }

  var tieneFotos = historial.some(function (f) { return f.rol === 'cliente' && f.tipo === 'image'; });
  // País de prueba: por defecto México (52...); se puede probar otro con el 4.º dato (teléfono de prueba).
  var pais = negocio.usaPais ? paisPorNumero_(telPrueba || '528110000000') : '';
  var h = decidirHandoff_(ultimo.texto, { tieneFotos: tieneFotos, reglas: negocio.reglasHandoff, pais: pais });
  var plan = { handoff: h.pasar ? h.motivo : '' };
  // Igual que en el robot real: una sola vez por conversación (pedir una persona sí avisa siempre).
  var yaPasado = yaSePasoEnTextos_(historial);
  if (yaPasado) plan.yaPasado = true;
  if (yaPreguntoCotizacion_(historial)) plan.yaPreguntoCotiza = true;
  if (plan.handoff === 'molesto' || historial.some(function (f) { return f.rol === 'cliente' && decidirHandoff_(f.texto, { reglas: negocio.reglasHandoff, pais: pais }).motivo === 'molesto'; })) plan.molesto = true;
  var paisDicho = negocio.usaPais
    ? paisDichoDistinto_(historial.filter(function (f) { return f.rol === 'cliente'; }).map(function (f) { return f.texto; }), pais) : '';
  var paisEf = paisDicho || pais;
  plan.pagoGumroad = !!negocio.usaPais && paisEf !== 'Colombia';
  if (paisDicho) {
    var hPais = decidirHandoff_(ultimo.texto, { tieneFotos: tieneFotos, reglas: negocio.reglasHandoff, pais: paisEf });
    plan.handoff = hPais.pasar ? hPais.motivo : '';
  }
  if (plan.handoff === 'paypal' && paisEf === 'Colombia') plan.handoff = '';
  var yaPagoCli = plan.handoff === 'devolucion' && clienteYaPago_(historial.filter(function (f) { return f.rol === 'cliente'; }).map(function (f) { return f.texto; }));
  var fija = respuestaFija_(negocio, plan.handoff, paisEf, { yaPago: yaPagoCli, plan: planMencionado_(historial.filter(function (f) { return f.rol === 'cliente'; }).map(function (f) { return f.texto; })) });
  if (fija && (plan.handoff === 'persona' || plan.handoff === 'devolucion') && yaPasado && negocio.usaPais) fija = 'Entendido: Arlen ya tiene su caso y le responde lo antes posible.';
  if (fija) return { texto: fija, nota: (negocio.sinAvisoFija || []).indexOf(plan.handoff) !== -1 || yaPasado ? 'Respuesta fija. No avisa a Arlen.' : 'Respuesta fija. A Arlen le llegaría el aviso para que tome el caso.' };
  var saludo = !plan.handoff && esSaludoInicial_(ultimo.texto, historial.slice(0, -1));
  if (saludo) plan.sinHandoff = true;
  var sistema = construirSistema_(negocio, {
    yaPasado: yaPasado, saludo: saludo,
    fecha: fechaLegible_(ahora), enHorario: horario.enHorario, cuando: horario.cuando, handoff: plan.handoff,
    tipoPuerta: tipoPuertaEn_(ultimo.texto), pais: pais, paisDistinto: paisDicho
  });
  var resp = responderConReintento_(config, negocio, sistema, construirMensajes_(historial, CONTESTADOR_DEFAULTS.HISTORIAL_MENSAJES), plan, horario.cuando);
  var claude = resp.claude;
  var revision = resp.revision;
  var notas = [];
  if (resp.reintento) notas.push('La respuesta de Claude vino con formato dañado y se reintentó una vez.');
  if (paisDicho) notas.push('El cliente dice estar en ' + paisDicho + ' (su número es de ' + (pais || 'país desconocido') + '): se le dan los precios y la forma de pago de ese país, sin pasar a Arlen.');
  if (revision.bloqueada) notas.push('El filtro frenó un precio no permitido; se envió el mensaje de respaldo.');
  if (revision.handoff) notas.push('A Arlen le llegaría un correo para que tome el caso.');
  if (revision.nota) notas.push('Nota para Arlen (el cliente NO la ve): ' + revision.nota);
  if (revision.motivos && revision.motivos.indexOf('formato_danado') !== -1) notas.push('La respuesta de Claude llegó con el formato dañado; no se envió.');
  if (claude.error) notas.push('No hubo respuesta de Claude (revise la hoja Registro).');
  return { texto: revision.enviar, nota: notas.join(' ') };
}

var HTML_CHAT_PRUEBA = [
  '<!doctype html><html><head><meta charset="utf-8"><style>',
  ':root{--fondo:#efeae2;--yo:#d9fdd3;--el:#fff;--texto:#111b21;--gris:#667781;--verde:#008069}',
  '*{box-sizing:border-box}body{margin:0;font-family:Segoe UI,Helvetica,Arial,sans-serif;background:var(--fondo);color:var(--texto);height:100vh;display:flex;flex-direction:column}',
  'header{background:var(--verde);color:#fff;padding:12px 16px}header b{display:block;font-size:17px}header span{font-size:13px;opacity:.85}',
  '#chat{flex:1;overflow-y:auto;padding:12px 16px;display:flex;flex-direction:column;gap:6px}',
  '.m{max-width:80%;padding:7px 10px;border-radius:8px;white-space:pre-wrap;line-height:1.35;font-size:15px;box-shadow:0 1px .5px rgba(0,0,0,.13)}',
  '.yo{align-self:flex-end;background:var(--yo)}.el{align-self:flex-start;background:var(--el)}',
  '.nota{align-self:center;background:#fff3c4;color:#5c4a00;font-size:12.5px;padding:5px 10px;border-radius:8px;max-width:90%;text-align:center}',
  'form{display:flex;gap:8px;padding:10px 12px;background:#f0f2f5}',
  'textarea{flex:1;resize:none;border:0;border-radius:20px;padding:10px 14px;font:inherit;font-size:15px;height:44px}',
  'button{border:0;border-radius:22px;background:var(--verde);color:#fff;font-size:15px;padding:0 16px;cursor:pointer}',
  'button.sec{background:#fff;color:var(--verde);border:1px solid var(--verde)}button:disabled{opacity:.5}',
  '</style></head><body>',
  '<header><b>Prueba del robot · __NOMBRE__</b><span>Escriba como si fuera un cliente. No se envía nada por WhatsApp.</span></header>',
  '<div id="chat"><div class="nota">Mismas reglas y precios que tendrá en WhatsApp. Para empezar de cero, recargue la página.</div></div>',
  '<form id="f"><button type="button" class="sec" id="foto" title="Simular que el cliente manda una foto">📷</button>',
  '<textarea id="t" placeholder="Escriba un mensaje"></textarea><button id="b">Enviar</button></form>',
  '<script>',
  'var TOKEN="__TOKEN__",NEGOCIO="__NEGOCIO__",TEL="__TEL__",hist=[],chat=document.getElementById("chat"),t=document.getElementById("t"),b=document.getElementById("b"),fb=document.getElementById("foto");',
  'function burbuja(cls,txt){var d=document.createElement("div");d.className=cls;d.textContent=txt;chat.appendChild(d);chat.scrollTop=chat.scrollHeight;return d;}',
  'function ocupado(s){b.disabled=fb.disabled=s;}',
  'function mandar(tipo,txt){hist.push({rol:"cliente",tipo:tipo,texto:txt});burbuja("m yo",tipo==="image"?"📷 (foto de la puerta)":txt);',
  ' var esp=burbuja("m el","escribiendo…");ocupado(true);',
  ' google.script.run.withSuccessHandler(function(r){esp.textContent=r.texto;hist.push({rol:"asistente",tipo:"text",texto:r.texto});if(r.nota)burbuja("nota",r.nota);ocupado(false);t.focus();})',
  ' .withFailureHandler(function(e){esp.textContent="(Error: "+e.message+")";ocupado(false);}).responderPrueba(TOKEN,hist,NEGOCIO,TEL||undefined);}',
  'document.getElementById("f").addEventListener("submit",function(e){e.preventDefault();var x=t.value.trim();if(!x||b.disabled)return;t.value="";mandar("text",x);});',
  't.addEventListener("keydown",function(e){if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();document.getElementById("f").requestSubmit();}});',
  'fb.addEventListener("click",function(){if(!fb.disabled)mandar("image","");});',
  '</script></body></html>'
].join('\n');
