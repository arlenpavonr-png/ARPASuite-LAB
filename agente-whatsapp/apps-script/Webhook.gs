/**
 * Webhook del contestador: recibe de Meta (directo o a través del intermediario),
 * guarda la conversación, le pregunta a Claude y responde por la Cloud API.
 */

var CLAUDE_URL = 'https://api.anthropic.com/v1/messages';
var CLAUDE_VERSION = '2023-06-01';
var CLAUDE_BETAS = 'server-side-fallback-2026-07-01';
var HOJA_CONVERSACIONES = 'Conversaciones';
var HOJA_TABLERO = 'Contactos'; // pestaña del Tablero de ventas
var HOJA_REGISTRO = 'Registro';
var MOTIVOS_IMPORTANTES = ['persona', 'molesto', 'ya_pago', 'compra'];
// WhatsApp rechaza (429) dos mensajes muy seguidos al mismo número: se espera y se reintenta (28-dic-2026).
var ESPERAS_429_MS = [6000, 9000];
var COLUMNAS = ['fecha', 'ms', 'negocio', 'phone_number_id', 'cliente', 'nombre', 'rol', 'tipo', 'texto', 'wamid', 'nota'];

/** Verificación del webhook (Meta llama con hub.mode, hub.verify_token y hub.challenge). */
function doGet(e) {
  var p = (e && e.parameter) || {};
  var token = prop_('VERIFY_TOKEN');
  if (p['hub.mode'] === 'subscribe' && token && p['hub.verify_token'] === token) {
    return ContentService.createTextOutput(String(p['hub.challenge'] || ''));
  }
  if (p.chat) return chatPrueba_(p.chat, p.negocio, p.tel);
  return ContentService.createTextOutput('ARPA contestador');
}

/** Llegan los mensajes. Siempre devuelve "ok" (a Meta no le sirve un error). */
function doPost(e) {
  var config = leerConfig_();
  try {
    if (!relayValido_(e, config)) {
      registrar_('aviso', 'rechazado', 'POST sin RELAY_TOKEN válido');
      return ContentService.createTextOutput('ok');
    }
    var payload = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    estadosFallidos_(payload).forEach(function (f) {
      registrar_('aviso', 'meta_no_entregado', '+' + f.destino + ' · ' + f.motivo + ' · ' + f.wamid);
    });
    var eventos = parsearWebhook_(payload);
    if (!eventos.length) return ContentService.createTextOutput('ok');
    var lock = LockService.getScriptLock();
    if (!lock.tryLock(60000)) {
      registrar_('error', 'lock', 'No se obtuvo el turno; Meta reintentará');
      return ContentService.createTextOutput('ok');
    }
    try {
      eventos.forEach(function (ev) {
        try {
          procesarEvento_(ev, config, Date.now());
        } catch (err) {
          registrar_('error', 'evento', String(err && err.stack || err));
        }
      });
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    registrar_('error', 'doPost', String(err && err.stack || err));
  }
  return ContentService.createTextOutput('ok');
}

/** Con RELAY_TOKEN puesto, solo se aceptan mensajes que trae el intermediario. */
function relayValido_(e, config) {
  var dado = (e && e.parameter && e.parameter.relay_token) || '';
  if (config.relayToken) return dado === config.relayToken;
  return config.permitirSinRelay;
}

function negocioPorPhoneId_(phoneNumberId, config) {
  var claves = Object.keys(config.phoneIds);
  for (var i = 0; i < claves.length; i += 1) {
    if (config.phoneIds[claves[i]] && config.phoneIds[claves[i]] === String(phoneNumberId)) {
      return NEGOCIOS[claves[i]] || null;
    }
  }
  return null;
}

function procesarEvento_(ev, config, ahoraMs) {
  var negocio = negocioPorPhoneId_(ev.phoneNumberId, config);
  // Número de PRUEBA de Meta: Arlen elige con #arpasuite / #automatismos quién contesta (6-dic-2026).
  var modo = null;
  if (negocio && ev.tipo !== 'eco') {
    var cambio = ordenCambiarModo_(ev, config.whatsappArlen, config.phoneIdPrueba);
    if (cambio && !cambio.paisInvalido) {
      var elegido = NEGOCIOS[cambio.negocio];
      if (elegido && elegido.activo) {
        PropertiesService.getScriptProperties().setProperty('MODO_PRUEBA',
          cambio.negocio === 'automatismos' ? '' : cambio.negocio + '|' + cambio.pais);
        modo = { negocio: cambio.negocio, pais: cambio.pais, orden: true };
      }
    } else if (cambio) {
      modo = { negocio: negocio.clave, pais: '', orden: true, paisInvalido: true };
    } else if (config.phoneIdPrueba && String(ev.phoneNumberId) === config.phoneIdPrueba &&
        config.whatsappArlen && String(ev.cliente) === config.whatsappArlen) {
      var guardado = leerModoPrueba_(prop_('MODO_PRUEBA'), NEGOCIOS);
      if (guardado) modo = { negocio: guardado.negocio, pais: guardado.pais, orden: false };
    }
    if (modo && NEGOCIOS[modo.negocio]) negocio = NEGOCIOS[modo.negocio];
  }
  var hoja = hojaConversaciones_(config);
  var historial = negocio ? leerHistorial_(hoja, negocio.clave, ev.cliente) : [];
  var cache = CacheService.getScriptCache();
  var duplicado = !!(ev.wamid && (cache.get('w_' + ev.wamid) ||
    historial.some(function (f) { return f.wamid === ev.wamid; })));
  var vigente = historialDesdeReinicio_(historial); // sin lo anterior a un reinicio (pruebas viejas)
  var plan = planificar_(ev, { negocio: negocio, config: config, historial: vigente, ahoraMs: ahoraMs, duplicado: duplicado });

  if (plan.accion === 'ignorar') {
    if (plan.motivo !== 'duplicado') registrar_('info', plan.motivo, ev.phoneNumberId);
    return plan;
  }
  if (ev.wamid) cache.put('w_' + ev.wamid, '1', 21600);
  // Cada mensaje de Arlen al número del robot abre 24 h para mandarle avisos de texto (regla de Meta).
  if (ev.tipo === 'mensaje' && config.whatsappArlen && String(ev.cliente) === config.whatsappArlen) {
    PropertiesService.getScriptProperties().setProperty('ARLEN_VENTANA_' + ev.phoneNumberId, String(ev.timestampMs || ahoraMs));
  }

  // "#arpasuite" / "#automatismos": se confirma y no se manda a Claude. La fila es del sistema (no entra al historial de Claude).
  if (modo && modo.orden) {
    var textoModo = modo.paisInvalido
      ? 'No reconocí ese país. Use #arpasuite mx, pe, co, ec, cl o usa (sin país es México).'
      : (modo.negocio === 'arpasuite'
        ? 'Modo prueba: ahora contesta el Asistente ARPA Suite (el país sale de su número). Escriba #automatismos para volver y #reset para empezar la conversación de nuevo.'
        : 'Modo prueba: vuelve a contestar el robot de Automatismos.');
    guardarFila_(hoja, negocio, ev.cliente, ev.nombre, 'sistema', 'orden', ev.texto, ev.wamid, 'orden_modo', ev.timestampMs || ahoraMs);
    if (config.borrador) {
      avisarWhatsAppArlen_(config, negocio, ev, textoModo, null);
    } else {
      enviarWhatsApp_(config, negocio, ev.phoneNumberId, ev.cliente, textoModo);
    }
    return { accion: 'registrar', motivo: 'orden_modo' };
  }

  // Arlen escribe "#robot on" desde su número: se quita la pausa de ese chat sin tocar el código (4-dic-2026).
  var orden = negocio && ev.tipo !== 'eco' ? ordenReactivar_(ev, config.whatsappArlen) : null;
  if (orden) {
    guardarFila_(hoja, negocio, ev.cliente, ev.nombre, 'cliente', ev.msgTipo, ev.texto, ev.wamid, 'orden_reactivar', ev.timestampMs || ahoraMs);
    guardarFila_(hoja, negocio, orden.numero, '', 'sistema', 'pausa', 'Chat reactivado por Arlen con #robot on.', '', 'reactivado', ahoraMs);
    avisarWhatsAppArlen_(config, negocio, ev, 'Listo: el robot vuelve a contestar en el chat +' + orden.numero + '.', null);
    return { accion: 'registrar', motivo: 'orden_reactivar' };
  }

  // "#reset" desde el número de Arlen: borra pausa e historial de ese número y confirma (6-dic-2026).
  var reset = negocio && ev.tipo !== 'eco' ? ordenReiniciar_(ev, config.whatsappArlen) : null;
  if (reset) {
    guardarFila_(hoja, negocio, ev.cliente, ev.nombre, 'cliente', ev.msgTipo, ev.texto, ev.wamid, 'orden_reset', ev.timestampMs || ahoraMs);
    guardarFila_(hoja, negocio, reset.numero, '', 'sistema', 'reinicio',
      'Historial y pausa reiniciados por Arlen con #reset.', '', 'reinicio', ahoraMs);
    // Conversación nueva = avisos nuevos: antes el límite de 6 h seguía vivo y la prueba siguiente no avisaba (28-dic-2026).
    cache.removeAll(['aviso_'].concat(MOTIVOS_IMPORTANTES.map(function (m) { return 'aviso_' + m + '_'; }))
      .map(function (pre) { return pre + negocio.clave + '_' + reset.numero; }));
    if (config.borrador) {
      avisarWhatsAppArlen_(config, negocio, ev, TEXTO_RESET, null);
    } else {
      enviarWhatsApp_(config, negocio, ev.phoneNumberId, ev.cliente, TEXTO_RESET);
    }
    return { accion: 'registrar', motivo: 'orden_reset' };
  }

  if (plan.accion === 'registrar_eco') {
    if (!negocio || duplicado) return plan;
    var notaEco = 'eco' + (ev.archivo ? ';archivo=' + String(ev.archivo).replace(/;/g, ',') : '');
    guardarFila_(hoja, negocio, ev.cliente, '', 'arlen', ev.msgTipo, ev.texto, ev.wamid, notaEco, ev.timestampMs || ahoraMs);
    return plan;
  }

  guardarFila_(hoja, negocio, ev.cliente, ev.nombre, 'cliente', ev.msgTipo, ev.texto, ev.wamid, plan.motivo, ev.timestampMs || ahoraMs);
  var esNuevo = !historial.some(function (f) { return f.rol === 'cliente'; });
  if (esNuevo && negocio.anotaTablero) anotarTablero_(config, negocio, ev, ahoraMs);
  if (plan.accion === 'registrar') {
    // Mensaje de más de 120 min: no se contesta, pero Arlen se entera (como mucho 1 aviso por cliente por hora y 10 por hora en total).
    if (plan.motivo === 'mensaje_viejo' && !duplicado) {
      var clVieja = 'viejo_' + ev.cliente;
      var cuentaViejos = Number(cache.get('viejos_hora') || 0);
      if (!cache.get(clVieja) && cuentaViejos < 10) {
        cache.put(clVieja, '1', 3600);
        cache.put('viejos_hora', String(cuentaViejos + 1), 3600);
        avisarWhatsAppArlen_(config, negocio, ev, textoAvisoMensajeViejo_(ev.cliente, ev.texto), null);
      }
    }
    // Chat en pausa (pidió una persona): el robot no contesta, pero si el cliente se queja, quiere pagar o ya pagó,
    // Arlen se entera (28-dic-2026: un cliente molesto en pausa no generaba ningún aviso).
    if (plan.motivo === 'pausa_persona') {
      var paisPausa = paisParaNegocio_(negocio, ev);
      var hPausa = decidirHandoff_(ev.texto, { reglas: negocio.reglasHandoff, pais: paisPausa });
      avisarCasoImportante_(config, negocio, ev, { handoff: hPausa.pasar ? hPausa.motivo : '' }, paisPausa, vigente,
        '(nada: el chat está en pausa porque pidió una persona)', false);
    }
    return plan;
  }

  var horario = cuandoResponde_(ahoraMs, negocio.horario, config.festivosExtra);

  if (plan.accion === 'acuse') {
    var claveAcuse = 'ack_' + negocio.clave + '_' + ev.cliente;
    if (cache.get(claveAcuse)) return plan; // ya acusamos recibo hace poco (varias fotos seguidas)
    cache.put(claveAcuse, '1', CONTESTADOR_DEFAULTS.AVISO_MEDIA_MIN * 60);
    var acuse = textoAcuse_(negocio, ev.msgTipo, horario.cuando);
    entregar_(config, negocio, ev, acuse, plan.motivo, hoja, ahoraMs);
    avisarArlen_(config, negocio, ev, plan.motivo, vigente, acuse, null, true);
    return plan;
  }

  // plan.accion === 'responder'
  // Aviso a Arlen y "Le paso su caso": UNA sola vez por conversación (Gerente General, 13-dic-2026). Pedir una persona sí avisa siempre.
  var yaPasado = yaSePasoAArlen_(vigente);
  if (yaPasado) plan.yaPasado = true;
  if (yaPreguntoCotizacion_(vigente)) plan.yaPreguntoCotiza = true;
  // Cliente molesto en esta conversación: nunca se le ofrece la prueba gratis (ni en mensajes siguientes).
  if (plan.handoff === 'molesto' || vigente.some(function (f) { return /handoff_molesto/.test(String(f.nota || '')); })) plan.molesto = true;
  var paisNum = paisParaNegocio_(negocio, ev);
  var paisDicho = negocio.usaPais
    ? paisDichoDistinto_(vigente.filter(function (f) { return f.rol === 'cliente'; }).map(function (f) { return f.texto; }).concat([ev.texto || '']), paisNum) : '';
  // Gerente General, 14-dic-2026: si dice estar en otro país NO se pasa a Arlen ni se niegan los precios: se usa el país que dice
  // (plantilla de precios y forma de pago de ese país). Pase a Arlen solo si quiere pagar en Colombia, pide factura, tiene un problema o pide una persona.
  var paisEf = paisDicho || paisNum;
  plan.pagoGumroad = !!negocio.usaPais && paisEf !== 'Colombia';
  if (paisDicho) {
    var hPais = decidirHandoff_(ev.texto, { tieneFotos: historial.some(function (f) { return f.rol === 'cliente' && f.tipo === 'image'; }), reglas: negocio.reglasHandoff, pais: paisEf });
    plan.handoff = hPais.pasar ? hPais.motivo : '';
    plan.motivo = hPais.pasar ? 'handoff_' + hPais.motivo : 'normal';
  }
  // Persona, IVA, crédito, precios...: respuesta fija, sin Claude (Gerente General, 4-dic-2026). Precios: plantilla del país que corresponde.
  // PayPal en Colombia: no hay respuesta fija (lo coordina Arlen).
  if (plan.handoff === 'paypal' && paisEf === 'Colombia') plan.handoff = '';
  var yaPagoCli = plan.handoff === 'devolucion' && clienteYaPago_(vigente.filter(function (f) { return f.rol === 'cliente'; }).map(function (f) { return f.texto; }).concat([ev.texto || '']));
  var fija = respuestaFija_(negocio, plan.handoff, paisEf, { yaPago: yaPagoCli, plan: planMencionado_(vigente.filter(function (f) { return f.rol === 'cliente'; }).map(function (f) { return f.texto; }).concat([ev.texto || ''])) });
  // Pide una persona y Arlen ya tiene el caso: un solo aviso (la pausa del chat sí se aplica).
  if (fija && (plan.handoff === 'persona' || plan.handoff === 'devolucion') && yaPasado && negocio.usaPais) fija = 'Entendido: Arlen ya tiene su caso y le responde lo antes posible.';
  if (fija) {
    var avisaFija = (negocio.sinAvisoFija || []).indexOf(plan.handoff) === -1 && (!yaPasado || (plan.handoff === 'persona' && !negocio.usaPais));
    entregar_(config, negocio, ev, fija, plan.motivo + ',respuesta_fija' + (avisaFija ? ',' + MARCA_PASADO_A_ARLEN : ''), hoja, ahoraMs);
    // Si pide una persona el aviso sale siempre, aunque ya se haya avisado hace poco por ese chat.
    var salioFija = false;
    if (avisaFija) {
      salioFija = avisarArlen_(config, negocio, ev, plan.motivo, vigente, fija, null, plan.handoff === 'persona');
    }
    avisarCasoImportante_(config, negocio, ev, plan, paisEf, vigente, fija, avisaFija, salioFija);
    pausarSiPidePersona_(negocio, plan, hoja, ev, ahoraMs);
    return plan;
  }
  var cupo = usarCupoClaude_(config, ev.cliente, ahoraMs);
  if (!cupo.ok) {
    var fijo = negocio.mensajeHandoff ? negocio.mensajeHandoff(horario.cuando) : mensajeHandoffFijo_(horario.cuando);
    entregar_(config, negocio, ev, marcaEmergencia_(config, ev, fijo), plan.motivo + ',' + cupo.motivo, hoja, ahoraMs);
    if (cupo.recienLlego) {
      avisarFalla_(cupo.motivo, cupo.motivo === 'tope_dia'
        ? 'El robot llegó al tope de ' + config.limites.dia + ' respuestas de hoy. Hasta mañana, a cada cliente le contesta el mensaje fijo de "le paso su caso a Arlen" y usted debe responderle. Si quiere subir el tope, cambie MAX_RESPUESTAS_DIA en las propiedades del script.'
        : 'Un chat llegó al tope de ' + config.limites.chat + ' respuestas de hoy: +' + ev.cliente + ' (https://wa.me/' + ev.cliente + '). Puede ser alguien escribiendo sin parar. Desde ahora ese chat recibe el mensaje fijo y lo atiende usted.');
    }
    avisarArlen_(config, negocio, ev, plan.motivo + ',' + cupo.motivo, vigente, fijo, null, false);
    return plan;
  }
  // Saludo inicial: solo bienvenida, prueba gratis y la pregunta del oficio; nunca "le paso su caso".
  var saludo = !plan.handoff && esSaludoInicial_(ev.texto, vigente);
  if (saludo) plan.sinHandoff = true;
  var sistema = construirSistema_(negocio, {
    yaPasado: yaPasado, saludo: saludo,
    fecha: fechaLegible_(ahoraMs), enHorario: horario.enHorario, cuando: horario.cuando,
    nombre: ev.nombre, handoff: plan.handoff, tipoPuerta: tipoPuertaEn_(ev.texto),
    pais: paisNum, paisDistinto: paisDicho
  });
  var mensajes = construirMensajes_(vigente.concat([{ rol: 'cliente', tipo: ev.msgTipo, texto: ev.texto }]),
    CONTESTADOR_DEFAULTS.HISTORIAL_MENSAJES);
  var resp = responderConReintento_(config, negocio, sistema, mensajes, plan, horario.cuando);
  var claude = resp.claude;
  var revision = resp.revision;
  var nota = [plan.motivo].concat(resp.reintento ? ['reintento_json'] : [], revision.motivos, revision.handoff ? [MARCA_PASADO_A_ARLEN] : [], claude.rechazo ? ['rechazo_claude'] : [], claude.error ? ['error_claude'] : []).join(',');
  var emergencia = revision.bloqueada || revision.motivos.indexOf('respuesta_vacia') !== -1 || revision.motivos.indexOf('formato_danado') !== -1;
  entregar_(config, negocio, ev, emergencia ? marcaEmergencia_(config, ev, revision.enviar) : revision.enviar, nota, hoja, ahoraMs);
  var salioClaude = false;
  if (revision.handoff) {
    var urgente = plan.handoff === 'molesto' || revision.bloqueada;
    salioClaude = avisarArlen_(config, negocio, ev, nota, vigente, revision.enviar, revision.bloqueada ? claude.texto : null, urgente, revision.nota);
  }
  avisarCasoImportante_(config, negocio, ev, plan, paisEf, vigente, revision.enviar, !!revision.handoff, salioClaude);
  pausarSiPidePersona_(negocio, plan, hoja, ev, ahoraMs);
  return plan;
}

/** En el número de PRUEBA, el mensaje de emergencia (respuesta bloqueada o tope) lleva la marca [EMERGENCIA] para distinguirlo. */
function marcaEmergencia_(config, ev, texto) {
  if (config.phoneIdPrueba && ev.phoneNumberId === config.phoneIdPrueba) return '[EMERGENCIA] ' + texto;
  return texto;
}

/**
 * Casos que SIEMPRE le llegan a Arlen (Arlen, 28-dic-2026): quiere pagar (en cualquier país), ya pagó, pide una persona o
 * está molesto. Aunque el caso ya se le haya pasado antes: un aviso por motivo cada AVISO_HANDOFF_HORAS. Solo avisa a
 * Arlen: no cambia lo que lee el cliente. yaAvisado = este mismo mensaje ya generó el aviso normal.
 */
function avisarCasoImportante_(config, negocio, ev, plan, pais, historial, respuesta, yaAvisado, salio) {
  var motivo = casoImportante_(negocio, plan.handoff, ev.texto, pais);
  if (!motivo) return;
  var prefijo = 'aviso_' + motivo + '_';
  if (yaAvisado) {
    if (!salio && config.whatsappArlen) return; // el WhatsApp no salió: no gasta el límite de este motivo
    CacheService.getScriptCache().put(prefijo + negocio.clave + '_' + ev.cliente, '1', CONTESTADOR_DEFAULTS.AVISO_HANDOFF_HORAS * 3600);
    return;
  }
  avisarArlen_(config, negocio, ev, 'handoff_' + motivo, historial, respuesta, null, false, '', prefijo);
}

/** El cliente pidió una persona: el robot se calla en este chat hasta que Arlen lo reactive (4-dic-2026). */
function pausarSiPidePersona_(negocio, plan, hoja, ev, ahoraMs) {
  if (negocio.pausaPersona && plan.handoff === 'persona') {
    guardarFila_(hoja, negocio, ev.cliente, '', 'sistema', 'pausa', 'Chat en pausa: el cliente pidió una persona.', '', 'pausa_persona', ahoraMs + 1);
  }
}

/**
 * Anota un cliente nuevo en la pestaña "Contactos" del Tablero de ventas (Arlen, 4-dic-2026).
 * Solo si existe la propiedad TABLERO_SHEET_ID. Si falla, se registra y el robot sigue.
 */
function anotarTablero_(config, negocio, ev, ahoraMs) {
  if (!config.tableroSheetId) return;
  try {
    var h = horaColombia_(ahoraMs);
    var fecha = (h.dia < 10 ? '0' : '') + h.dia + '/' + (h.mes < 9 ? '0' : '') + (h.mes + 1) + '/' + h.anio;
    SpreadsheetApp.openById(config.tableroSheetId).getSheetByName(HOJA_TABLERO)
      .appendRow(filaTablero_(ev, fecha, negocio.origenTablero));
  } catch (err) {
    registrar_('error', 'tablero', String(err));
  }
}

/** Envía al cliente (o, en modo borrador, le manda a Arlen el borrador) y lo guarda. */
function entregar_(config, negocio, ev, texto, nota, hoja, ahoraMs) {
  if (config.borrador) {
    enviarCorreo_(config, '[Borrador] ' + negocio.nombre + ' → ' + (ev.nombre || ev.cliente),
      'Mensaje del cliente:\n' + (ev.texto || '(' + ev.msgTipo + ')') +
      '\n\nRespuesta que se enviaría:\n' + texto + '\n\nResponder: https://wa.me/' + ev.cliente);
    avisarWhatsAppArlen_(config, negocio, ev, textoAvisoWhatsApp_('borrador', negocio, ev, nota, texto), null);
    guardarFila_(hoja, negocio, ev.cliente, '', 'sistema', 'borrador', texto, '', nota, ahoraMs);
    return;
  }
  var wamid = enviarWhatsApp_(config, negocio, ev.phoneNumberId, ev.cliente, texto);
  guardarFila_(hoja, negocio, ev.cliente, '', 'asistente', 'text', texto, wamid, nota + (wamid ? '' : ',envio_fallido'), ahoraMs);
}

/**
 * Llama a Claude y revisa la respuesta. Si el negocio responde en JSON y el formato llega dañado, reintenta UNA vez
 * pidiéndole solo el JSON válido; si sigue dañado, sale el mensaje fijo (Gerente General, 6-dic-2026).
 */
function responderConReintento_(config, negocio, sistema, mensajes, plan, cuando) {
  var claude = llamarClaude_(config, sistema, mensajes);
  var revision = revisarRespuesta_(negocio, claude.texto, plan, cuando);
  var reintento = false;
  if (negocio.respuestaJson && !claude.error && revision.motivos.indexOf('formato_danado') !== -1) {
    reintento = true;
    registrar_('aviso', 'formato_danado', String(claude.texto || '').slice(0, 400));
    var extra = { type: 'text', text: 'AVISO: su respuesta anterior no tenía el formato correcto. Responda ahora SOLO con el JSON {"para_cliente":"...","nota_para_arlen":"..."}: JSON válido, comillas dobles y los saltos de línea escritos como \\n. Nada de texto fuera del JSON.' };
    var segundo = llamarClaude_(config, sistema.concat([extra]), mensajes);
    var rev2 = revisarRespuesta_(negocio, segundo.texto, plan, cuando);
    if (rev2.motivos.indexOf('formato_danado') !== -1) registrar_('aviso', 'formato_danado_2', String(segundo.texto || '').slice(0, 400));
    claude = segundo;
    revision = rev2;
  }
  return { claude: claude, revision: revision, reintento: reintento };
}

function llamarClaude_(config, sistema, mensajes) {
  if (!config.claudeKey) {
    registrar_('error', 'claude', 'Falta CLAUDE_API_KEY');
    return { texto: '', rechazo: false, error: true };
  }
  var opciones = {
    method: 'post',
    contentType: 'application/json',
    headers: cabecerasClaude_(config),
    payload: JSON.stringify(cuerpoClaude_(config.modelo, sistema, mensajes)),
    muteHttpExceptions: true
  };
  for (var intento = 1; intento <= 2; intento += 1) {
    try {
      var r = UrlFetchApp.fetch(CLAUDE_URL, opciones);
      var codigo = r.getResponseCode();
      if (codigo === 200) return leerRespuestaClaude_(JSON.parse(r.getContentText()));
      registrar_('error', 'claude_' + codigo, r.getContentText().slice(0, 500));
      if (codigo !== 429 && codigo < 500) break;
    } catch (err) {
      registrar_('error', 'claude_red', String(err));
    }
    if (intento === 1) Utilities.sleep(2000);
  }
  return { texto: '', rechazo: false, error: true };
}

function enviarWhatsApp_(config, negocio, phoneNumberId, cliente, texto) {
  var pedido = pedidoParaNumero_(config, negocio, phoneNumberId);
  if (pedido.falta) {
    registrar_('error', pedido.etiqueta, 'Falta ' + pedido.falta);
    return '';
  }
  try {
    var r = UrlFetchApp.fetch(pedido.url, {
      method: 'post',
      contentType: 'application/json',
      headers: pedido.headers,
      payload: JSON.stringify({
        messaging_product: 'whatsapp', recipient_type: 'individual', to: cliente,
        type: 'text', text: { preview_url: false, body: texto }
      }),
      muteHttpExceptions: true
    });
    var cuerpo = JSON.parse(r.getContentText() || '{}');
    if (r.getResponseCode() === 200 && cuerpo.messages && cuerpo.messages[0]) return cuerpo.messages[0].id;
    registrar_('error', pedido.etiqueta + '_' + r.getResponseCode(), r.getContentText().slice(0, 500));
  } catch (err) {
    registrar_('error', pedido.etiqueta + '_red', String(err));
  }
  return '';
}

/**
 * Correo a Arlen con el caso. Para no llenarle el buzón, un aviso por chat cada
 * AVISO_HANDOFF_HORAS, salvo si es urgente (cliente molesto o respuesta bloqueada).
 */
function avisarArlen_(config, negocio, ev, motivo, historial, respuesta, bloqueada, urgente, notaClaude, prefijoClave) {
  var cache = CacheService.getScriptCache();
  var clave = (prefijoClave || 'aviso_') + negocio.clave + '_' + ev.cliente;
  if (!urgente && cache.get(clave)) return;
  cache.put(clave, '1', CONTESTADOR_DEFAULTS.AVISO_HANDOFF_HORAS * 3600);
  var textosCliente = historial.filter(function (f) { return f.rol === 'cliente'; })
    .map(function (f) { return f.texto; }).concat([ev.texto || '']);
  var lead = resumenLead_(textosCliente);
  // Nota SOLO para Arlen: si el cliente dice estar en otro país que el de su número (el cliente nunca la ve).
  var codigoPais = negocio.usaPais ? codigoPaisDistinto_(textosCliente, paisPorNumero_(ev.cliente)) : '';
  if (codigoPais) motivo = motivo + ',' + codigoPais;
  var ultimos = historial.slice(-8).map(function (f) {
    return '  ' + ({ cliente: 'Cliente', asistente: 'Asistente', arlen: 'Arlen', sistema: 'Sistema' }[f.rol] || f.rol) +
      ': ' + (f.texto || '(' + f.tipo + ')');
  });
  var cuerpo = [
    'Negocio: ' + negocio.nombre + ' (' + negocio.numeroVisible + ')',
    'Cliente: ' + (ev.nombre || '(sin nombre)') + ' — +' + ev.cliente,
    'Motivo: ' + motivoLegible_(motivo),
    'Responder por WhatsApp: https://wa.me/' + ev.cliente,
    '',
    'Para priorizar (pista sacada de lo que escribió el cliente):',
    '  Urgencia: ' + lead.urgencia,
    '  Ciudad: ' + lead.ciudad,
    '  Motor actual: ' + lead.motor,
    '',
    'Último mensaje del cliente: ' + (ev.texto || '(' + ev.msgTipo + ')'),
    'Lo que respondió el asistente: ' + respuesta,
    notaClaude ? 'Nota del asistente para usted (el cliente NO la vio): ' + notaClaude : '',
    bloqueada ? '\nOJO: el filtro frenó la respuesta de Claude y NO se envió (el motivo va arriba). Decía:\n' + bloqueada : '',
    '',
    'Conversación reciente:',
    ultimos.join('\n') || '  (primer mensaje)',
    '',
    'Si usted le escribe desde su celular, el asistente se calla en ese chat por ' + config.silencioHoras + ' horas.',
    negocio.pausaPersona && /persona/.test(motivo) ? 'El cliente pidió una persona: el robot NO vuelve a contestar en ese chat hasta que usted escriba ' + CLAVE_REACTIVAR + ' en ese chat o corra reactivarChat en Apps Script.' : ''
  ].join('\n');
  var prioridad = lead.urgencia === 'ALTA' ? '[PRIORIDAD ALTA] ' : '';
  enviarCorreo_(config, (urgente ? '[URGENTE] ' : '') + prioridad + 'Pasar a Arlen: ' + (ev.nombre || '+' + ev.cliente) + ' (' + negocio.nombre + ')', cuerpo);
  var salio = avisarWhatsAppArlen_(config, negocio, ev, (urgente ? '[URGENTE] ' : '') + prioridad +
    textoAvisoWhatsApp_('pasar', negocio, ev, motivo, respuesta),
    config.plantillaAviso ? plantillaAviso_(ev, motivo) : (/persona/.test(motivo) ? plantillaPersona_(ev) : null));
  // Si el WhatsApp no salió, el aviso no cuenta: el próximo mensaje de ese cliente vuelve a avisar (el correo sí salió).
  if (!salio && config.whatsappArlen) cache.remove(clave);
  return salio;
}

/**
 * Aviso a Arlen por WhatsApp desde el número del robot (Arlen, 4-dic-2026). Primero texto libre (Meta lo deja si
 * Arlen le escribió a ese número en las últimas 24 h); si no sale y la plantilla está aprobada
 * (PLANTILLA_PERSONA_APROBADA=SI), manda la plantilla. Si nada sale, queda el correo y una nota en el Registro.
 */
function avisarWhatsAppArlen_(config, negocio, ev, texto, plantilla) {
  if (!config.whatsappArlen) return false; // sin WHATSAPP_ARLEN, solo correo (a propósito)
  if (!ev.phoneNumberId) {
    registrar_('aviso', 'whatsapp_arlen_omitido', 'El mensaje no trae phone_number_id');
    return false;
  }
  var pedido = pedidoParaNumero_(config, negocio, ev.phoneNumberId);
  if (pedido.falta) {
    registrar_('aviso', 'whatsapp_arlen_omitido', 'Falta ' + pedido.falta);
    return false;
  }
  var intentos = [{ type: 'text', text: { preview_url: false, body: texto } }];
  if (plantilla && plantilla.name === 'aviso_pasar_a_arlen') {
    // Fuera de las 24 h Meta acepta el texto (200) y después no lo entrega: por eso la plantilla va PRIMERO.
    var abierta = ventanaAbierta_(prop_('ARLEN_VENTANA_' + ev.phoneNumberId), Date.now());
    intentos[abierta ? 'push' : 'unshift']({ type: 'template', template: plantilla });
  } else if (plantilla && config.plantillaPersona) {
    intentos.push({ type: 'template', template: plantilla });
  }
  for (var i = 0; i < intentos.length; i++) {
    var cuerpo = { messaging_product: 'whatsapp', recipient_type: 'individual', to: config.whatsappArlen };
    for (var k in intentos[i]) cuerpo[k] = intentos[i][k];
    try {
      var r = null;
      for (var vez = 0; vez <= ESPERAS_429_MS.length; vez++) {
        if (vez) Utilities.sleep(ESPERAS_429_MS[vez - 1]);
        r = UrlFetchApp.fetch(pedido.url, {
          method: 'post', contentType: 'application/json', headers: pedido.headers,
          payload: JSON.stringify(cuerpo), muteHttpExceptions: true
        });
        if (r.getResponseCode() !== 429) break;
      }
      if (r.getResponseCode() === 200) {
        var ok = JSON.parse(r.getContentText() || '{}');
        registrar_('info', 'whatsapp_arlen_ok', intentos[i].type + ' · ' + ((ok.messages && ok.messages[0] && ok.messages[0].id) || ''));
        return true;
      }
      registrar_('aviso', 'whatsapp_arlen_' + intentos[i].type + '_' + r.getResponseCode(), r.getContentText().slice(0, 300));
    } catch (err) {
      registrar_('aviso', 'whatsapp_arlen_red', String(err));
    }
  }
  return false;
}

/** Cuenta una respuesta con Claude contra los topes del día (se guarda en CUPO_CLAUDE). */
function usarCupoClaude_(config, cliente, ahoraMs) {
  var props = PropertiesService.getScriptProperties();
  var guardado = null;
  try { guardado = JSON.parse(props.getProperty('CUPO_CLAUDE') || 'null'); } catch (err) { guardado = null; }
  var r = decidirCupo_(guardado, horaColombia_(ahoraMs).ymd, cliente, config.limites, !!config.whatsappArlen && cliente === config.whatsappArlen);
  props.setProperty('CUPO_CLAUDE', JSON.stringify(r.estado));
  return r;
}

/**
 * Aviso a Arlen cuando algo falla (Arlen, 19-nov-2026): correo "[FALLA] Robot de WhatsApp".
 * Como mucho uno por tipo de falla cada AVISO_FALLA_MIN minutos, para no llenarle el buzón.
 */
function avisarFalla_(tipo, detalle) {
  try {
    var correo = prop_('CORREO_ARLEN');
    if (!correo) return;
    var cache = CacheService.getScriptCache();
    var clave = 'falla_' + String(tipo).replace(/[^\w]/g, '_').slice(0, 60);
    if (cache.get(clave)) return;
    cache.put(clave, '1', CONTESTADOR_DEFAULTS.AVISO_FALLA_MIN * 60);
    MailApp.sendEmail({
      to: correo,
      subject: '[FALLA] Robot de WhatsApp: ' + tipo,
      body: 'El robot de WhatsApp tuvo un problema.\n\nTipo: ' + tipo + '\nDetalle: ' + String(detalle || '').slice(0, 1500) +
        '\n\nMientras tanto, revise los chats nuevos desde su celular. Si la falla sigue, avísele al PC.' +
        '\nPara apagar el robot: corra apagarAsistente() en Apps Script.'
    });
  } catch (err) {
    console.log('aviso de falla no enviado', tipo, err);
  }
}

function enviarCorreo_(config, asunto, cuerpo) {
  if (!config.correoArlen) {
    registrar_('aviso', 'correo', 'Falta CORREO_ARLEN: ' + asunto);
    return;
  }
  try {
    MailApp.sendEmail({ to: config.correoArlen, subject: asunto, body: cuerpo });
  } catch (err) {
    registrar_('error', 'correo', String(err));
  }
}

/* ---------- Hoja propia del contestador ---------- */

function hojaConversaciones_(config) {
  if (!config.sheetId) throw new Error('Falta SHEET_ID_CONTESTADOR: corra configurar() una vez.');
  return SpreadsheetApp.openById(config.sheetId).getSheetByName(HOJA_CONVERSACIONES);
}

function guardarFila_(hoja, negocio, cliente, nombre, rol, tipo, texto, wamid, nota, ms) {
  hoja.appendRow([new Date(ms), ms, negocio.clave, '', cliente, nombre || '', rol, tipo || '', texto || '', wamid || '', nota || '']);
}

/** Últimas filas de ese chat (se leen como mucho las últimas 3000 filas de la hoja). */
function leerHistorial_(hoja, negocioClave, cliente) {
  var ultima = hoja.getLastRow();
  if (ultima < 2) return [];
  var desde = Math.max(2, ultima - 2999);
  var valores = hoja.getRange(desde, 1, ultima - desde + 1, COLUMNAS.length).getValues();
  return valores.filter(function (f) {
    return f[2] === negocioClave && String(f[4]) === String(cliente);
  }).map(function (f) {
    return { ms: Number(f[1]), rol: f[6], tipo: f[7], texto: String(f[8] || ''), wamid: String(f[9] || ''), nota: String(f[10] || '') };
  });
}

function registrar_(nivel, evento, detalle) {
  // Toda falla (Claude, Meta, hoja, doPost) le llega a Arlen por correo. La del correo no, para no dar vueltas.
  if (nivel === 'error' && evento !== 'correo') avisarFalla_(evento, detalle);
  try {
    var id = prop_('SHEET_ID_CONTESTADOR');
    if (!id) { console.log(nivel, evento, detalle); return; }
    SpreadsheetApp.openById(id).getSheetByName(HOJA_REGISTRO)
      .appendRow([new Date(), nivel, evento, String(detalle || '').slice(0, 1000)]);
  } catch (err) {
    console.log('registro falló', nivel, evento, detalle, err);
  }
}

/** Cabeceras para la API de Claude; la beta de reintento solo va con los modelos que la tienen. */
function cabecerasClaude_(config) {
  var h = { 'x-api-key': config.claudeKey, 'anthropic-version': CLAUDE_VERSION };
  if (usaFallbacks_(config.modelo)) h['anthropic-beta'] = CLAUDE_BETAS;
  return h;
}
