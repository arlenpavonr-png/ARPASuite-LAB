/**
 * Lógica pura del contestador (sin llamadas a Google, Meta ni Claude).
 * Todo lo de este archivo se prueba en Node (agente-whatsapp/tests y agente-whatsapp/ensayo).
 */

var DIAS_ES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
var MESES_ES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
  'septiembre', 'octubre', 'noviembre', 'diciembre'];

// Festivos de Colombia (Ley Emiliani). Actualizar cada año o usar FESTIVOS_EXTRA.
var FESTIVOS_CO = [
  '2026-01-01', '2026-01-12', '2026-03-23', '2026-04-02', '2026-04-03', '2026-05-01',
  '2026-05-18', '2026-06-08', '2026-06-15', '2026-06-29', '2026-07-20', '2026-08-07',
  '2026-08-17', '2026-10-12', '2026-11-02', '2026-11-16', '2026-12-08', '2026-12-25',
  '2027-01-01', '2027-01-11', '2027-03-22', '2027-03-25', '2027-03-26', '2027-05-01',
  '2027-05-10', '2027-05-31', '2027-06-07', '2027-07-05', '2027-07-20', '2027-08-07',
  '2027-08-16', '2027-10-18', '2027-11-01', '2027-11-15', '2027-12-08', '2027-12-25'
];

var TIPOS_MEDIA = ['image', 'video', 'audio', 'document', 'location', 'contacts'];
var TIPOS_IGNORADOS = ['reaction', 'sticker', 'unsupported', 'system', 'ephemeral', 'request_welcome', 'order'];

/** Deja solo dígitos ("+57 300 568 3914" → "573005683914"). */
function soloDigitos_(s) {
  return String(s == null ? '' : s).replace(/\D/g, '');
}

function listaNumeros_(texto) {
  return String(texto || '').split(/[,;\n]+/).map(soloDigitos_).filter(Boolean);
}

/** Minúsculas y sin tildes, para comparar palabras. */
function normalizar_(s) {
  return String(s || '').toLowerCase()
    .replace(/[áàä]/g, 'a').replace(/[éèë]/g, 'e').replace(/[íìï]/g, 'i')
    .replace(/[óòö]/g, 'o').replace(/[úùü]/g, 'u');
}

/**
 * Convierte el JSON que manda Meta en una lista simple de eventos.
 * Ignora estados (enviado/entregado/leído) y los webhooks de sincronización.
 */
function parsearWebhook_(payload) {
  var eventos = [];
  var entradas = (payload && payload.entry) || [];
  entradas.forEach(function (entrada) {
    (entrada.changes || []).forEach(function (cambio) {
      var v = cambio.value || {};
      var pnid = String((v.metadata && v.metadata.phone_number_id) || '');
      if (cambio.field === 'messages') {
        var nombres = {};
        (v.contacts || []).forEach(function (c) {
          nombres[soloDigitos_(c.wa_id)] = (c.profile && c.profile.name) || '';
        });
        (v.messages || []).forEach(function (m) {
          var from = soloDigitos_(m.from);
          eventos.push({
            tipo: 'mensaje',
            phoneNumberId: pnid,
            cliente: from,
            nombre: nombres[from] || '',
            wamid: String(m.id || ''),
            timestampMs: parseInt(m.timestamp, 10) * 1000 || 0,
            msgTipo: String(m.type || ''),
            texto: textoDeMensaje_(m),
            mediaId: mediaId_(m)
          });
        });
        // v.statuses se ignora a propósito.
      } else if (cambio.field === 'smb_message_echoes') {
        // Coexistencia: mensajes que Arlen escribe desde la app WhatsApp Business.
        (v.message_echoes || []).forEach(function (m) {
          eventos.push({
            tipo: 'eco',
            phoneNumberId: pnid,
            cliente: soloDigitos_(m.to),
            nombre: '',
            wamid: String(m.id || ''),
            timestampMs: parseInt(m.timestamp, 10) * 1000 || 0,
            msgTipo: String(m.type || ''),
            texto: textoDeMensaje_(m),
            mediaId: '',
            // Nombre del PDF que manda Arlen (cotización o cuenta de cobro de ARPA Suite): lo usa el contador.
            archivo: String((m.document && m.document.filename) || '')
          });
        });
      }
    });
  });
  return eventos;
}

/**
 * Mensajes que Meta aceptó pero después NO pudo entregar (estado "failed"), con el motivo (4-dic-2026).
 * Sirve para saber por qué no llegó un aviso a Arlen o una respuesta a un cliente.
 */
function estadosFallidos_(payload) {
  var fallidos = [];
  ((payload && payload.entry) || []).forEach(function (entrada) {
    (entrada.changes || []).forEach(function (cambio) {
      var v = cambio.value || {};
      if (cambio.field !== 'messages') return;
      (v.statuses || []).forEach(function (s) {
        if (s.status !== 'failed') return;
        var errores = (s.errors || []).map(function (e) {
          return e.code + ' ' + (e.title || '') + ((e.error_data && e.error_data.details) ? ' — ' + e.error_data.details : '');
        });
        fallidos.push({
          phoneNumberId: String((v.metadata && v.metadata.phone_number_id) || ''),
          destino: soloDigitos_(s.recipient_id),
          wamid: String(s.id || ''),
          motivo: errores.join(' | ') || 'sin detalle'
        });
      });
    });
  });
  return fallidos;
}

function textoDeMensaje_(m) {
  switch (m.type) {
    case 'text': return (m.text && m.text.body) || '';
    case 'button': return (m.button && m.button.text) || '';
    case 'interactive':
      var i = m.interactive || {};
      return (i.button_reply && i.button_reply.title) || (i.list_reply && i.list_reply.title) || '';
    case 'image': case 'video': case 'document':
      return (m[m.type] && m[m.type].caption) || '';
    case 'location':
      var l = m.location || {};
      return [l.name, l.address].filter(Boolean).join(' - ');
    default: return '';
  }
}

function mediaId_(m) {
  var bloque = m && m[m.type];
  return (bloque && bloque.id) ? String(bloque.id) : '';
}

/** Hora de Colombia (UTC-5, sin horario de verano) a partir de milisegundos UTC. */
function horaColombia_(ms) {
  var d = new Date(ms - 5 * 3600 * 1000);
  return {
    anio: d.getUTCFullYear(), mes: d.getUTCMonth(), dia: d.getUTCDate(),
    diaSemana: d.getUTCDay(), hora: d.getUTCHours(), minuto: d.getUTCMinutes(),
    ymd: d.toISOString().slice(0, 10)
  };
}

function esDiaHabil_(ms, horario, festivosExtra) {
  var h = horaColombia_(ms);
  if (horario.dias.indexOf(h.diaSemana) === -1) return false;
  if (FESTIVOS_CO.indexOf(h.ymd) !== -1) return false;
  if ((festivosExtra || []).indexOf(h.ymd) !== -1) return false;
  return true;
}

/**
 * ¿Cuándo le responde Arlen a un caso que se le pasa ahora?
 * Devuelve { enHorario, cuando } con frases como "lo antes posible", "mañana a primera hora",
 * "el lunes a primera hora". En horario no se promete "hoy mismo" (Gerente General, 4-dic-2026).
 */
function cuandoResponde_(ms, horario, festivosExtra) {
  var h = horaColombia_(ms);
  var habilHoy = esDiaHabil_(ms, horario, festivosExtra);
  var enHorario = habilHoy && h.hora >= horario.desde && h.hora < horario.hasta;
  // Gerente General, 5-dic-2026: prohibido inventar días u horas de respuesta ("el lunes a primera hora").
  // Siempre se dice "lo antes posible", sea la hora o el día que sea; enHorario solo informa a Claude.
  return { enHorario: enHorario, cuando: 'lo antes posible' };
}

function fechaLegible_(ms) {
  var h = horaColombia_(ms);
  var hora12 = h.hora % 12 === 0 ? 12 : h.hora % 12;
  var mm = (h.minuto < 10 ? '0' : '') + h.minuto;
  return DIAS_ES[h.diaSemana] + ' ' + h.dia + ' de ' + MESES_ES[h.mes] + ' de ' + h.anio +
    ', ' + hora12 + ':' + mm + (h.hora < 12 ? ' a. m.' : ' p. m.');
}

/**
 * ¿Este mensaje del cliente se le pasa a Arlen? Reglas fijas, aparte de lo que decida Claude.
 * ctx.tieneFotos: el cliente ya mandó fotos en este chat.
 */
function decidirHandoff_(texto, ctx) {
  var t = normalizar_(texto);
  ctx = ctx || {};
  var reglas = [
    ['precio_instalacion', function () {
      return /(cuanto|precio|valor|cobra|cuesta|vale|sale|cotiz|presupuesto)/.test(t) &&
        /(instal|mano de obra|montaje|montar|ponerl|colocar|colocarl)/.test(t);
    }],
    ['visita', function () {
      return /\bvisita|agendar|\bagenda|\bcita\b|pueden venir|puede venir|vengan|venir a (mirar|ver)|pasar a (mirar|ver)/.test(t);
    }],
    ['compra', function () {
      // ARPA Suite: fuera de Colombia el robot da el link de Gumroad; solo en Colombia pasa a Arlen.
      if (ctx.pais && ctx.pais !== 'Colombia') return false;
      return /\b(comprar|compro|(quiero|quisiera|queremos|deseo|necesito|listo para) pagar|lo quiero|la quiero|me lo llevo|quiero (el|ese|uno|un) motor|como (le )?pago|donde pago|anticipo|consign|transferencia|cuenta bancaria|nequi|daviplata|separar(lo|la)?)\b/.test(t);
    }],
    // Emergencias (Arlen, 5-dic-2026): no se prestan; respuesta fija y pasa a Arlen.
    ['emergencia', function () {
      return /(emergenc|servicio (nocturno|24)|atencion (nocturna|24)|atienden (de noche|en la noche|24|a toda hora|las 24|festivos|domingos)|de madrugada)/.test(t);
    }],
    ['persona', function () {
      return /(hablar con|una persona|un humano|asesor|alguien real|con arlen|llamame|llameme|me llaman|me puede llamar|me pueden llamar)/.test(t);
    }],
    // "¿Es un robot?": en Automatismos se pasa a Arlen; ARPA Suite responde que es un asistente.
    ['robot', function () {
      return /(eres (un )?(robot|bot)|es (un )?(robot|bot))/.test(t);
    }, 'persona'],
    ['molesto', function () {
      return /(molest|pesimo|terrible|estafa|ladron|nadie (me )?responde|no responden|no contestan|queja|reclamo|demanda|mal servicio|no me (vuelvan a )?escrib|groser|incumpl|enojad|furios|indignad|que falta de)/.test(t);
    }],
    // Descuentos (Gerente General, 6-dic-2026): ni afirmar ni negar; lo confirma Arlen.
    ['descuento', function () {
      return /(descuento|rebaj|ultimo precio|ultimo valor|mejor precio|bajarle|me lo (deja|dejan|dejas) en)/.test(t) && !/visita/.test(t);
    }],
    // "¿PayPal?" (ARPA Suite, Gerente General, 13-dic-2026): respuesta fija corta; en Colombia no aplica (lo coordina Arlen).
    ['paypal', function () {
      return /pay ?pal/.test(t);
    }],
    // ¿La app tiene link de pago? (ARPA Suite, Gerente General 6-dic-2026): respuesta fija, sin pasar a Arlen.
    ['link_pago', function () {
      return /(tiene|tienen|trae|traen|incluye|viene|hay|existe|permite|puedo|se puede|puede|manejan)[^?.]{0,30}(link|enlace|boton|liga) de pago|(link|enlace|boton|liga) de pago[^?.]{0,25}(en|dentro de) (la )?(app|aplicacion|cotizacion|cuenta de cobro)/.test(t);
    }],
    // "¿Por qué es mejor que Excel?" (ARPA Suite, Gerente General 6-dic-2026): respuesta fija probada, sin pasar a Arlen.
    ['excel', function () {
      return /(mejor|diferen|ventaja|\bvs\b|versus|en vez de|en lugar de|por que|para que)[^?.]{0,40}\bexcel\b|\bexcel\b[^?.]{0,40}(mejor|diferen|ventaja|\bvs\b|versus)/.test(t);
    }],
    // "¿Cuántos celulares / aparatos?" (Arlen, 6-dic-2026: Técnico 2, PYME 4, White Label 8): respuesta fija sin pasar a Arlen.
    // Cambio de celular (ARPA Suite, Gerente General, 13-dic-2026): texto fijo, sin aviso a Arlen.
    ['cambio_celular', function () {
      return /(cambi(ar|e|o|amos|ando)( de| el| mi| a otro| a un)? (celular|telefono|movil|equipo|aparato)|(celular|telefono|movil) nuevo|nuevo (celular|telefono|movil)|otro (celular|telefono|movil)|perdi (el|mi) (celular|telefono)|me (robaron|robaron el|hurtaron)[^?.]{0,12}(celular|telefono)|reinstal)/.test(t);
    }],
    // Si pide MÁS de 8, lo ve Arlen.
    ['aparatos', function () {
      var cosa = '(celular(es)?|dispositivos?|aparatos?|telefonos?|moviles|tablets?|computador(es)?|\\bpcs?\\b|laptops?|portatil(es)?)';
      var pregunta = new RegExp('(cuantos|cuantas)[^?.]{0,30}' + cosa + '|(usar|usarla|usarlo|activar|activarla|instalar|instalarla|tener|tenerla|abrir|abrirla|compartir|compartirla|funciona|funcionar|sirve|puedo|puede|se puede|permite)[^?.]{0,40}' + cosa).test(t);
      if (!pregunta) return false;
      if (/(\b(9|[1-9]\d+)\b|nueve|diez|once|doce|mas de (8|ocho))/.test(t)) return false;
      // Cambiar de celular o preguntar por firma/fotos/PDF/internet no es preguntar cuántos aparatos (13-dic-2026).
      if (/(cambi(ar|o|e|ando)|perd(i|io|er)|robar|robaron|nuevo celular|otro celular)/.test(t)) return false;
      if (/(firma|fotos?|pdf|internet)/.test(t) && !/(cuantos|cuantas)/.test(t)) return false;
      return true;
    }],
    // Devoluciones (ARPA Suite, Arlen 6-dic-2026): no se hacen; solo se aplica si el negocio la pide en reglasHandoff.
    ['devolucion', function () {
      return /(devoluci|devolver|devuelv|reembols|reintegr|dinero de vuelta|me regresan|me regresen|garantia de (satisfaccion|dinero)|arrepent|arrepiento|arrepenti|cancelar|cancelo|cancelacion|anular|anulo|anulacion|mi plata|la plata)/.test(t);
    }],
    // Puertas a medida o fabricación: eso lo cotiza Arlen (4-dic-2026).
    ['a_medida', function () {
      return /(a la medida|a medida|fabricar|fabrican|fabriquen|fabriques|fabricacion|hacen (la |una )?puerta|hagan (la |una )?puerta|hacer (la |una )?puerta|puerta nueva)/.test(t);
    }],
    // IVA, factura, crédito o financiación: el robot no habla de eso; Arlen confirma el valor final.
    ['iva_credito', function () {
      return /(\biva\b|\baddi\b|credito|financ|\bcuotas?\b|a plazos|impuesto|factur)/.test(t);
    }],
    // Precios (Gerente General, 13-dic-2026): plantilla fija por país, la escribe el código y no el modelo.
    ['precios', function () {
      if (/(comprar|compro|pagar|\bpago\b|lo quiero|la quiero|me lo llevo|enlace|\blink\b|ya pague)/.test(t)) return false;
      if (/(instal|mano de obra|visita|cotizacion|cotizar)/.test(t) && !/(plan|licencia|arpa)/.test(t)) return false;
      return /(cuanto (cuesta|cuestan|vale|valen|sale|cobran|es|seria|me sale)|precios?\b|\bcostos?\b|\bplanes\b|tarifas?|\bvalor\b)/.test(t);
    }],
    ['medidas_con_fotos', function () {
      return !!ctx.tieneFotos && /\d+([.,]\d+)?\s*(x|por)\s*\d+|\d+([.,]\d+)?\s*(m|mt|mts|metros|cm)\b/.test(t);
    }]
  ];
  // ctx.reglas: si el negocio la trae, solo se aplican esas reglas (por nombre).
  var permitidas = ctx.reglas || null;
  for (var i = 0; i < reglas.length; i += 1) {
    if (permitidas && permitidas.indexOf(reglas[i][0]) === -1) continue;
    if (!permitidas && ['devolucion', 'link_pago', 'excel', 'aparatos', 'precios', 'paypal', 'cambio_celular'].indexOf(reglas[i][0]) !== -1) continue; // solo ARPA Suite
    if (reglas[i][1]()) return { pasar: true, motivo: reglas[i][2] || reglas[i][0] };
  }
  return { pasar: false, motivo: '' };
}

/** Convierte "1.099.900", "80 mil", "1,5 millones" en un número entero de pesos. */
function parsearMonto_(numero, sufijo) {
  var n = String(numero || '').replace(/\s/g, '');
  var suf = normalizar_(sufijo || '');
  var mult = 1;
  if (/^(mil|miles|k|lucas)$/.test(suf)) mult = 1000;
  if (/^(millon|millones|m|palos|millon(es)?)$/.test(suf)) mult = 1000000;
  var valor;
  if (/^\d{1,3}([.,]\d{3})+([.,]\d{1,2})?$/.test(n)) {
    var sinDecimales = n.replace(/[.,]\d{1,2}$/, '');
    valor = parseInt(sinDecimales.replace(/[.,]/g, ''), 10);
  } else if (/^\d+[.,]\d{1,2}$/.test(n)) {
    valor = parseFloat(n.replace(',', '.'));
  } else {
    valor = parseInt(n.replace(/[.,]/g, ''), 10);
  }
  return Math.round(valor * mult);
}

/**
 * Regla de respaldo: busca valores en dinero en la respuesta. Si aparece uno que NO está
 * en la lista de precios permitidos (o un precio de instalación), la respuesta no se envía.
 */
function filtrarPrecios_(texto, permitidos, opciones) {
  var t = String(texto || '');
  var op = opciones || {};
  var encontrados = [];
  var re1 = /\$\s*(\d[\d.,\s]*\d|\d)(?:\s*(mil|millones|millón|millon|k|m)\b)?/gi;
  var re2 = /\b(\d[\d.,]*)\s*(mil(?:es)?|millones|millón|millon|pesos|cop|lucas|palos)\b/gi;
  var m;
  while ((m = re1.exec(t)) !== null) encontrados.push(parsearMonto_(m[1], m[2]));
  while ((m = re2.exec(t)) !== null) {
    var suf = normalizar_(m[2]);
    encontrados.push(parsearMonto_(m[1], /^(pesos|cop)$/.test(suf) ? '' : suf));
  }
  if (op.permiteUsd) {
    // "83 USD", "83 dólares", "USD 83", "US$ 190" (sin $ delante, que ya se contó arriba).
    var re3 = /(?:^|[^$\d.,])(\d[\d.,]*)\s*(?:usd|us\$|d[oó]lares)\b/gi;
    var re4 = /\b(?:usd)\s*(\d[\d.,]*)/gi;
    while ((m = re3.exec(t)) !== null) encontrados.push(parsearMonto_(m[1], ''));
    while ((m = re4.exec(t)) !== null) encontrados.push(parsearMonto_(m[1], ''));
    // Monedas de la web: "1,535 MXN", "MXN 1,535", "307 soles", "S/ 307", "S/. 1,232", "PEN 307".
    var re5 = /(?:^|[^$\d.,])(\d[\d.,]*\d|\d)\s*(?:mxn|pen|soles)\b/gi;
    var re6 = /\b(?:mxn|pen)\s*(\d[\d.,]*\d|\d)|\bS\/\.?\s*(\d[\d.,]*\d|\d)/gi;
    while ((m = re5.exec(t)) !== null) encontrados.push(parsearMonto_(m[1], ''));
    while ((m = re6.exec(t)) !== null) encontrados.push(parsearMonto_(m[1] || m[2], ''));
  }
  var prohibidos = encontrados.filter(function (v) {
    return isNaN(v) || (permitidos || []).indexOf(v) === -1;
  });
  var motivos = [];
  if (prohibidos.length) motivos.push('precio_no_permitido');
  var monedas = op.permiteUsd ? /\b(euros|clp)\b/i :/\b(usd|us\$|dolares|dólares|euros)\b/i;
  if (monedas.test(t)) motivos.push('moneda_extranjera');
  // Un valor en la misma frase que "instalación" sin aclarar que va aparte.
  var frases = op.revisaInstalacion === false ? [] : t.split(/[!?\n]|\.(?=\s|$)/);
  frases.forEach(function (f) {
    var fn = normalizar_(f);
    var tieneValor = /\$\s*\d|\d\s*(mil|millones|pesos)\b/.test(fn);
    if (tieneValor && /(instalacion|instalad|instalar|mano de obra)/.test(fn) &&
      !/(aparte|no incluye|sin instal|se cotiza|por separado|sin iva)/.test(fn)) {
      motivos.push('valor_con_instalacion');
    }
  });
  return { ok: motivos.length === 0, encontrados: encontrados, prohibidos: prohibidos, motivos: motivos };
}

/** Acuse de recibo de una foto, audio, etc., con el trato de cada negocio. */
function textoAcuse_(negocio, tipo, cuando) {
  var base = (negocio.acuseMedia || {})[tipo] ||
    'Recibimos su mensaje, gracias.';
  return base + (negocio.acuseFinal || ' Arlen le responde ') + cuando + '.';
}

/** ¿La respuesta tutea al cliente? (Automatismos siempre habla de usted). */
function tieneTuteo_(texto) {
  return /(^|[^\wáéíóúñ])(tú|tienes|puedes|quieres|necesitas|cuéntame|cuentame|dime|escríbeme|escribeme|envíame|enviame|mándame|mandame|contigo|te (paso|ayudo|cuento|escribo|envío|envio|respondo|comparto|explico)|tu (puerta|casa|garaje|pedido|correo|número|numero|barrio|caso))(?=$|[^\wáéíóúñ])/i
    .test(String(texto || ''));
}

/**
 * Arlen siempre se nombra "Arlen", nunca "ella" ni "él" (Gerente General, 4-dic-2026). Red de seguridad si el modelo
 * se equivoca: "la cotiza ella directamente" → "la cotiza Arlen directamente".
 */
function arlenSinPronombre_(texto) {
  return String(texto || '').replace(/\b(cotiza|confirma|responde|atiende|contesta|llama|escribe|revisa|da|ve|pasa|enviará|envia|manda|define|calcula|indica|recomienda)(n?)\s+(ella|él)(?![a-záéíóúñ])/gi,
    function (m, verbo, n) { return verbo + n + ' Arlen'; });
}

/** Quita la marca de handoff y el markdown pesado; deja texto simple de WhatsApp. */
function limpiarRespuesta_(texto) {
  var t = String(texto || '').split(MARCA_HANDOFF).join('');
  t = t.replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/^\s*[*•]\s+/gm, '- ')
    .replace(/`+/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  t = arlenSinPronombre_(t);
  if (t.length > 900) t = t.slice(0, 900).replace(/\s+\S*$/, '') + '…';
  return t;
}

/**
 * ¿El chat está en pausa porque el cliente pidió una persona? (Arlen, 4-dic-2026)
 * La pausa la marca una fila del sistema con nota "pausa_persona". Se quita cuando Arlen escribe
 * CLAVE_REACTIVAR (#robot) en ese chat desde su celular, o con reactivarChat() en Apps Script
 * (fila del sistema con nota "reactivado"). Lo más reciente manda.
 */
function chatEnPausa_(historial, ahoraMs) {
  var ultimaArlen = 0; // mensaje más reciente de Arlen en este chat, posterior a la pausa
  for (var i = historial.length - 1; i >= 0; i -= 1) {
    var f = historial[i];
    var nota = String(f.nota || '');
    if (f.rol === 'sistema' && /(^|,)(reactivado|reinicio)(,|$)/.test(nota)) return false;
    if (f.rol === 'arlen' && normalizar_(f.texto).indexOf(CLAVE_REACTIVAR) !== -1) return false;
    if (f.rol === 'arlen' && f.ms > ultimaArlen) ultimaArlen = f.ms;
    if (f.rol === 'sistema' && /(^|,)pausa_persona(,|$)/.test(nota)) {
      // La pausa se quita sola a los PAUSA_DIAS días sin mensajes de Arlen en el chat (Arlen, 6-dic-2026);
      // si Arlen escribe, el contador vuelve a empezar. Sin ahoraMs no caduca.
      if (ahoraMs) {
        var desde = Math.max(Number(f.ms) || 0, ultimaArlen);
        if (desde && ahoraMs - desde >= PAUSA_DIAS * 24 * 3600 * 1000) return false;
      }
      return true;
    }
  }
  return false;
}

var PAUSA_DIAS = 3;

/**
 * Orden de Arlen por WhatsApp para volver a encender el robot en un chat en pausa, sin tocar el código
 * (Gerente General, 4-dic-2026). Solo vale si el mensaje viene del número de Arlen (WHATSAPP_ARLEN):
 *   "#robot on"                → reactiva el chat de Arlen mismo (el de sus pruebas)
 *   "#robot on 573001112233"   → reactiva el chat de ese cliente (con 57, también vale con espacios o +)
 * Devuelve { numero } o null si el mensaje no es una orden o no viene de Arlen.
 */
function ordenReactivar_(ev, whatsappArlen) {
  if (!whatsappArlen || String(ev.cliente) !== String(whatsappArlen)) return null;
  var m = /^\s*#robot\s+on(?:\s+(\+?[0-9\s]{10,16}))?\s*$/i.exec(String(ev.texto || ''));
  if (!m) return null;
  var numero = m[1] ? m[1].replace(/\D/g, '') : String(ev.cliente);
  if (numero.length === 10) numero = '57' + numero;
  return { numero: numero };
}

/**
 * "#reset" desde el número de Arlen (WHATSAPP_ARLEN): borra la pausa y el historial de ESE número (el de sus
 * pruebas) y el robot responde "Listo, reinicié la conversación de prueba." (Gerente General, 6-dic-2026).
 * Solo vale desde el número de Arlen. Devuelve { numero } o null.
 */
var TEXTO_RESET = 'Listo, reinicié la conversación de prueba.';
function ordenReiniciar_(ev, whatsappArlen) {
  if (!whatsappArlen || String(ev.cliente) !== String(whatsappArlen)) return null;
  if (!/^\s*#reset\s*$/i.test(String(ev.texto || ''))) return null;
  return { numero: String(ev.cliente) };
}

/**
 * Cambio de negocio en el NÚMERO DE PRUEBA de Meta (Gerente General, 6-dic-2026). Solo vale si el mensaje viene
 * del número de Arlen (WHATSAPP_ARLEN) y entró por el número de prueba (PHONE_ID_PRUEBA): nunca en un número real.
 *   "#arpasuite"        → el robot contesta como el Asistente ARPA Suite (el país sale del número real)
 *   "#automatismos"     → vuelve al robot de Automatismos
 * Devuelve { negocio, pais, paisInvalido } o null si no es una orden o no viene de Arlen por el número de prueba.
 */
function ordenCambiarModo_(ev, whatsappArlen, phoneIdPrueba) {
  if (!whatsappArlen || String(ev.cliente) !== String(whatsappArlen)) return null;
  if (!phoneIdPrueba || String(ev.phoneNumberId) !== String(phoneIdPrueba)) return null;
  var m = /^\s*#(arpasuite|automatismos)(?:\s+([a-záéíóúñ]+))?\s*$/i.exec(String(ev.texto || ''));
  if (!m) return null;
  var negocio = m[1].toLowerCase();
  // Gerente General, 6-dic-2026: el país SIEMPRE sale del indicativo del número real; ya no se simula ninguno.
  return m[2] ? null : { negocio: negocio, pais: '', paisInvalido: false };
}

/** Modo guardado en la propiedad MODO_PRUEBA ("arpasuite|México"). Solo se aceptan negocios que existen y están activos. */
function leerModoPrueba_(texto, negocios) {
  var partes = String(texto || '').split('|');
  var n = (negocios || {})[partes[0]];
  if (!n || !n.activo || partes[0] === 'automatismos') return null;
  return { negocio: partes[0], pais: partes[1] || '' };
}

/** País que se usa para cotizar: SIEMPRE el del indicativo del número real del cliente. */
function paisParaNegocio_(negocio, ev) {
  if (!negocio || !negocio.usaPais) return '';
  return paisPorNumero_(ev && ev.cliente);
}

/**
 * El cliente dice estar en un país distinto al de su número (ej. "soy electricista en Lima" con número de Colombia).
 * Devuelve el código 'pais_dice_Perú_numero_Colombia' para el aviso a Arlen (el cliente NUNCA ve esto), o ''.
 */
function paisDichoDistinto_(textos, paisNumero) {
  var lugares = [['Perú', /\b(lima|peru|arequipa|cusco|trujillo|piura|chiclayo)\b/], ['México', /\b(mexico|cdmx|monterrey|guadalajara|puebla|tijuana|cancun|merida)\b/],
    ['Chile', /\b(chile|valparaiso)\b/], ['Ecuador', /\b(ecuador|quito|guayaquil)\b/], ['Colombia', /\b(colombia|bogota|medellin|cali|barranquilla|cartagena|bucaramanga)\b/],
    ['EE. UU.', /\b(estados unidos|eeuu|ee uu|miami|houston|texas|california|nueva york)\b/]];
  // Manda lo MÁS RECIENTE que dijo el cliente (14-dic-2026): si antes dijo Lima y ahora Medellín, vale Medellín.
  var lista = textos || [];
  for (var k = lista.length - 1; k >= 0; k -= 1) {
    var t = normalizar_(lista[k]);
    var hallados = lugares.filter(function (l) { return l[1].test(t); });
    if (!hallados.length) continue;
    var otros = hallados.filter(function (l) { return l[0] !== paisNumero; });
    return otros.length ? otros[0][0] : '';
  }
  return '';
}

function codigoPaisDistinto_(textos, paisNumero) {
  var dicho = paisDichoDistinto_(textos, paisNumero);
  if (!dicho) return '';
  return 'pais_dice_' + dicho.replace(/[^A-Za-zÁÉÍÓÚáéíóúñÑ]/g, '') + '_numero_' + (paisNumero || 'desconocido').replace(/[^A-Za-zÁÉÍÓÚáéíóúñÑ]/g, '');
}

/** ¿La respuesta trae una palabra prohibida (IVA, Addi, crédito...)?Devuelve la lista de las que aparecen. */
function palabrasProhibidasEn_(texto, lista) {
  var t = String(texto || '');
  return (lista || []).filter(function (re) { return re.test(t); }).map(function (re) {
    var src = re.source;
    // Motivo real para el aviso a Arlen: cada tipo de regla tiene su código.
    if (/parcer/.test(src)) return 'prohibida_trato_informal';
    if (/de pago/.test(src)) return 'prohibida_link_pago';
    if (/seg/.test(src) && /indicativo|sistema/.test(src)) return 'prohibida_nota_interna';
    if (/solo\|sola/.test(src) && /cliente/.test(src)) return 'prohibida_escribe_solo';
    if (/internet/.test(src)) return 'prohibida_sin_internet';
    if (/fusible/.test(src)) return 'prohibida_consejo_tecnico';
    if (/distribuidor/.test(src)) return 'prohibida_distribuidor';
    return 'prohibida_' + src.replace(/\\b/g, '').replace(/[^a-z]/gi, '');
  });
}

/**
 * Fila para la pestaña "Contactos" del Tablero de ventas (Arlen, 4-dic-2026). Mismo orden de columnas:
 * Fecha, Nombre, Ciudad / municipio, Origen, Tipo de puerta, Estado, Valor venta ($), Marca, Motivo si se perdió, Notas.
 * fecha: texto dd/mm/aaaa ya formateado en hora de Colombia.
 */
function filaTablero_(ev, fecha, origen) {
  var lead = resumenLead_([ev.texto || '']);
  var ciudad = lead.ciudad === 'sin dato' ? '' : lead.ciudad.replace(/ \(.*\)$/, '');
  var t = normalizar_(ev.texto || '');
  var tipo = '';
  if (/corrediz/.test(t)) tipo = 'Corrediza';
  else if (/batient|abatibl|dos hojas|2 hojas/.test(t)) tipo = 'Batiente';
  else if (/garaje|garage|levadiz|seccional/.test(t)) tipo = 'Garaje';
  var primero = String(ev.texto || '(' + (ev.msgTipo || 'mensaje') + ')').replace(/\s+/g, ' ').slice(0, 200);
  return [fecha, ev.nombre || 'Sin nombre', ciudad, origen || 'WhatsApp robot', tipo, 'Nuevo', '', '', '',
    'Tel. +' + ev.cliente + '. Primer mensaje: "' + primero + '" (lo anotó el robot)'];
}

/** ¿Arlen escribió en este chat hace menos de `horas`? Entonces el asistente se calla. */
function enSilencio_(historial, ahoraMs, horas) {
  var limite = ahoraMs - horas * 3600 * 1000;
  for (var i = historial.length - 1; i >= 0; i -= 1) {
    if (historial[i].rol === 'arlen' && historial[i].ms >= limite) return true;
  }
  return false;
}

/* ---------- Revisión del Gerente General a las 5 pruebas de Arlen (4-dic-2026) ---------- */

/**
 * Lo que vale del historial: desde la última fila del sistema con nota "reinicio" (la pone
 * reiniciarHistorial() en Apps Script). Lo anterior queda en la hoja pero el robot no lo usa.
 */
function historialDesdeReinicio_(historial) {
  for (var i = historial.length - 1; i >= 0; i -= 1) {
    var f = historial[i];
    if (f.rol === 'sistema' && /(^|,)reinicio(,|$)/.test(String(f.nota || ''))) return historial.slice(i + 1);
  }
  return historial;
}

/** Fila del modo borrador: lo que el robot habría respondido. */
function esBorrador_(f) {
  return f.rol === 'sistema' && f.tipo === 'borrador' && !!String(f.texto || '').trim();
}

var TIPOS_PUERTA = [
  ['corrediza', /corredi|desliz/],
  ['batiente', /batiente|abatible|\b(dos|2) hojas\b|\b(una|1) hoja\b/],
  ['de garaje (levadiza o seccional)', /garaj|garage|levadiz|seccional|basculante/],
  ['cortina enrollable', /cortina|enrollable/],
  ['techo corredizo', /\btecho/],
  ['barrera vehicular', /barrera/],
  ['puerta de vidrio', /vidrio/]
];

/** Tipo(s) de puerta que nombra un mensaje del cliente ('' si no nombra ninguno). */
function tipoPuertaEn_(texto) {
  var t = normalizar_(texto);
  // "techo corredizo" es techo, no portón corredizo.
  var sinTecho = t.replace(/techo(s)? corredizo(s)?/g, 'techo');
  return TIPOS_PUERTA.filter(function (p) { return p[1].test(sinTecho); })
    .map(function (p) { return p[0]; }).join(' y ');
}

/** Respuesta fija, sin Claude, para ciertos casos (persona, IVA o crédito). '' si no aplica. */
function respuestaFija_(negocio, handoff, pais, ctx) {
  var f = handoff && (negocio.respuestasFijas || {})[handoff];
  if (typeof f === 'function') return f(pais, ctx || {}) || '';
  return f || '';
}

/**
 * Plantilla fija de precios (Gerente General, 13-dic-2026): 1 línea de introducción + 3 planes = 4 líneas.
 * Solo valores aprobados. México: MXN; Perú: soles; Colombia: COP; los demás países y si no se sabe: USD.
 */
function textoPreciosArpaSuite_(pais) {
  var v = {
    'México': ['$1,535 MXN', '$3,515 MXN', '$6,160 MXN'],
    'Perú': ['S/ 307', 'S/ 703', 'S/ 1,232'],
    'Colombia': ['$340.000 COP', '$779.000 COP', '$1.365.000 COP']
  }[pais] || ['83 USD', '190 USD', '333 USD'];
  return ['Son pagos únicos, sin mensualidades:',
    'Técnico Independiente (1 persona): ' + v[0],
    'PYME (equipos): ' + v[1],
    'White Label (distribuidores): ' + v[2]].join('\n');
}

/** Saludo inicial (hola, quiero ver ARPA Suite, prueba): primer mensaje del cliente, corto y sin compra ni queja. */
function esSaludoInicial_(texto, historial) {
  if ((historial || []).some(function (f) { return f.rol === 'cliente'; })) return false;
  var t = normalizar_(texto);
  if (!t || t.length > 70) return false;
  return /^(hola|holi|buenas|buenos dias|buen dia|buenas tardes|buenas noches|hey|quiero ver|quiero (la |mi |una )?(prueba|muestra|demo)|prueba|muestra|informacion|info\b|me interesa|ayuda)/.test(t);
}

var MOTIVOS_LEGIBLES = {
  handoff_precio_instalacion: 'preguntó el precio de la instalación',
  handoff_visita: 'pidió una visita técnica',
  handoff_compra: 'quiere comprar o pagar',
  handoff_ya_pago: 'dice que ya pagó o ya compró',
  handoff_persona: 'pidió hablar con una persona',
  handoff_descuento: 'pidió descuento o rebaja (lo confirma Arlen)',
  handoff_emergencia: 'preguntó por una emergencia (no se atienden)',
  handoff_molesto: 'está molesto o se queja',
  handoff_a_medida: 'pidió una puerta a medida',
  handoff_iva_credito: 'preguntó por IVA o crédito',
  handoff_medidas_con_fotos: 'mandó fotos y medidas',
  precio_no_permitido: 'la respuesta traía un precio no permitido (no se envió)',
  moneda_extranjera: 'la respuesta traía dólares (no se envió)',
  valor_con_instalacion: 'la respuesta daba un valor con instalación (no se envió)',
  prohibida: 'la respuesta mencionaba IVA, crédito o financiación (no se envió)',
  handoff_cambio_celular: 'preguntó por cambiar de celular (respuesta fija)',
  handoff_paypal: 'preguntó por PayPal (respuesta fija: el pago es por Gumroad)',
  handoff_link_pago: 'preguntó si la app tiene link de pago (respuesta fija)',
  handoff_excel: 'preguntó por qué es mejor que Excel (respuesta fija)',
  handoff_aparatos: 'preguntó cuántos aparatos puede usar (respuesta fija)',
  handoff_precios: 'preguntó los precios (plantilla fija por país)',
  formato_danado: 'la respuesta de Claude llegó con el formato dañado y no se envió; salió el mensaje fijo',
  prohibida_trato_informal: 'la respuesta usó un trato informal (don, doña, amigo, parcero) y no se envió',
  prohibida_precio_pais_distinto: 'la respuesta dio precios pero el cliente dice estar en otro país que el de su número (no se envió)',
  handoff_pais_distinto: 'dice estar en otro país que el de su número (ya no se pasa a Arlen por esto: se usan los precios y el pago de ese país)',
  reintento_json: 'la respuesta de Claude vino con formato dañado y se reintentó una vez',
  prohibida_nota_interna: 'la respuesta traía una nota interna ("este cliente", "según el sistema"...) y no se envió',
  prohibida_link_pago: 'la respuesta afirmaba que la app tiene link de pago (no se envió)',
  prohibida_escribe_solo: 'la respuesta decía que la app le escribe sola al cliente (no se envió)',
  prohibida_sin_internet: 'la respuesta decía que la app no funciona sin internet (no se envió)',
  prohibida_consejo_tecnico: 'la respuesta daba un consejo técnico (no se envió)',
  prohibida_distribuidor: 'la respuesta mencionaba distribuidores o proveedores (no se envió)',
  respuesta_vacia: 'Claude no respondió; salió el mensaje fijo',
  error_claude: 'Claude no respondió; salió el mensaje fijo',
  rechazo_claude: 'Claude no quiso responder; salió el mensaje fijo',
  tope_dia: 'se llegó al tope de respuestas del día',
  tope_chat: 'este chat llegó a su tope de respuestas del día (Claude NO se llamó)'
};

/** Motivo en español claro para los avisos a Arlen (la nota técnica queda en la hoja). */
function motivoLegible_(nota) {
  var partes = [];
  String(nota || '').split(',').forEach(function (c) {
    c = c.trim();
    if (!c || c === 'normal' || c === 'respuesta_fija') return;
    var frase = c.indexOf('pais_dice_') === 0 ? 'dice estar en ' + c.slice(10).replace(/_numero_/, ', pero su número es de ').replace(/_/g, ' ') : null;
    frase = frase || MOTIVOS_LEGIBLES[c] || MOTIVOS_LEGIBLES[c.indexOf('prohibida_') === 0 ? 'prohibida' : c];
    if (!frase && c.indexOf('media_') === 0) frase = 'mandó ' + descripcionTipo_(c.slice(6));
    if (!frase) frase = c.replace(/_/g, ' ');
    if (partes.indexOf(frase) === -1) partes.push(frase);
  });
  return partes.join('; ') || 'el robot le pasa el caso';
}

/**
 * Historial del chat → mensajes para la API de Claude (alternando user/assistant,
 * empezando y terminando en user). Lo que Arlen escribió va como mensaje del negocio.
 */
function construirMensajes_(historial, max) {
  var filas = historialDesdeReinicio_(historial).filter(function (f) {
    return f.rol === 'cliente' || f.rol === 'asistente' || f.rol === 'arlen' || esBorrador_(f);
  }).slice(-(max || 20));
  var mensajes = [];
  filas.forEach(function (f) {
    // En modo borrador la respuesta no se envía, pero cuenta como lo que contestó el negocio (4-dic-2026):
    // sin esto los mensajes del cliente se juntan en uno solo y el robot mezcla temas viejos.
    var role = f.rol === 'cliente' ? 'user' : 'assistant';
    var texto = String(f.texto || '').trim();
    if (f.rol === 'cliente' && f.tipo && f.tipo !== 'text') {
      texto = '(El cliente envió ' + descripcionTipo_(f.tipo) + ')' + (texto ? ' ' + texto : '');
    }
    if (f.rol === 'arlen') texto = '(Arlen escribió desde su celular) ' + texto;
    if (!texto) return;
    var ultimo = mensajes[mensajes.length - 1];
    if (ultimo && ultimo.role === role) {
      ultimo.content += '\n' + texto;
    } else {
      mensajes.push({ role: role, content: texto });
    }
  });
  while (mensajes.length && mensajes[0].role !== 'user') mensajes.shift();
  return mensajes;
}

function descripcionTipo_(tipo) {
  return ({
    image: 'una foto', video: 'un video', audio: 'un audio', document: 'un documento',
    location: 'su ubicación', contacts: 'un contacto', button: 'un botón', interactive: 'una opción'
  })[tipo] || ('un mensaje de tipo ' + tipo);
}

/** El cerebro puede ser texto o una función que lo arma (p. ej. con un link de las propiedades). */
function textoCerebro_(negocio) {
  return typeof negocio.cerebro === 'function' ? negocio.cerebro() : negocio.cerebro;
}

/** Bloques de sistema: el cerebro (fijo, cacheable) + el contexto del momento. */
var PAISES_POR_PREFIJO = {
  '52': 'México', '57': 'Colombia', '51': 'Perú', '56': 'Chile', '1': 'Estados Unidos o Canadá',
  '593': 'Ecuador', '58': 'Venezuela', '54': 'Argentina', '591': 'Bolivia', '595': 'Paraguay',
  '598': 'Uruguay', '502': 'Guatemala', '503': 'El Salvador', '504': 'Honduras', '505': 'Nicaragua',
  '506': 'Costa Rica', '507': 'Panamá', '34': 'España'
};

/** País del cliente según su número de WhatsApp ("528115551234" → "México"). '' si no se sabe. */
function paisPorNumero_(numero) {
  var d = soloDigitos_(numero);
  for (var largo = 3; largo >= 1; largo -= 1) {
    var p = PAISES_POR_PREFIJO[d.slice(0, largo)];
    if (p) return p;
  }
  return '';
}

/** Línea del contexto con el país y la moneda en que se cotiza (solo ARPA Suite). */
function lineaPais_(pais) {
  if (!pais) return '- País del cliente: no se sabe (cotice en USD y, si pregunta cómo pagar, pase el caso a Arlen).';
  var moneda = { 'México': 'pesos mexicanos (MXN)', 'Perú': 'soles (S/)', 'Colombia': 'pesos colombianos (COP)' }[pais] || 'dólares (USD)';
  return '- País del cliente (por el indicativo de su número de WhatsApp): ' + pais + '. Cotice en ' + moneda + '. Si el cliente dice que está en OTRO país, use ese país (su moneda y su forma de pago); eso NO es motivo para pasar el caso a Arlen. No le diga de qué país es su número ni hable de él en tercera persona (nada de "este cliente" ni "según el sistema"): háblele directo, de usted. ' +
    (pais === 'Colombia' ? 'Para pagar se pasa el caso a Arlen (Nequi o transferencia).' : 'Para pagar mande el enlace de Gumroad del plan.');
}

/** URL de envío de la API de 360dialog (sin versión ni phone_number_id en la ruta: el canal lo da la API key). */
var D360_URL_MENSAJES = 'https://waba-v2.360dialog.io/messages';

/** "1409117888948921=meta,5551234=360dialog" → { '1409117888948921': 'meta', '5551234': '360dialog' }. */
function parsearProveedores_(texto) {
  var mapa = {};
  String(texto || '').split(',').forEach(function (par) {
    var m = /^\s*(\d+)\s*=\s*([A-Za-z0-9_-]+)\s*$/.exec(par);
    if (m) mapa[m[1]] = m[2].toLowerCase();
  });
  return mapa;
}

/** Proveedor de un número: '360dialog' si está así en el mapa; si no, 'meta' (Meta directo). */
function proveedorDe_(mapa, phoneNumberId) {
  var p = String((mapa || {})[String(phoneNumberId || '')] || 'meta').toLowerCase();
  return p === '360dialog' || p === 'd360' ? '360dialog' : 'meta';
}

/**
 * Pedido de envío (URL y encabezados) según el proveedor del número:
 *   Meta directo:  https://graph.facebook.com/<versión>/<phone_number_id>/messages + Authorization: Bearer <token>
 *   360dialog:     https://waba-v2.360dialog.io/messages + D360-API-KEY: <clave> (sin versión ni phone_number_id)
 * El cuerpo JSON de los mensajes es el mismo de la Cloud API. Devuelve { proveedor, url, headers, etiqueta, falta }.
 * falta: nombre de la clave que no está configurada ('' si todo bien).
 */
function pedidoEnvio_(proveedor, o) {
  if (proveedor === '360dialog') {
    var h360 = {};
    if (o.d360Key) h360['D360-API-KEY'] = o.d360Key;
    return { proveedor: proveedor, url: D360_URL_MENSAJES, headers: h360, etiqueta: 'd360', falta: o.d360Key ? '' : 'D360_API_KEY' };
  }
  return {
    proveedor: 'meta',
    url: 'https://graph.facebook.com/' + o.metaVersion + '/' + o.phoneNumberId + '/messages',
    headers: o.metaToken ? { Authorization: 'Bearer ' + o.metaToken } : {},
    etiqueta: 'meta',
    falta: o.metaToken ? '' : 'META_TOKEN'
  };
}

/** Pedido de envío para un número de un negocio, leyendo la configuración. */
function pedidoParaNumero_(config, negocio, phoneNumberId) {
  var prov = proveedorDe_(config.proveedores, phoneNumberId);
  return pedidoEnvio_(prov, {
    metaVersion: config.metaVersion, phoneNumberId: phoneNumberId,
    metaToken: prov === 'meta' ? metaToken_(negocio.clave) : '',
    d360Key: prov === '360dialog' ? d360Key_(negocio.clave) : ''
  });
}

function construirSistema_(negocio, ctx) {
  var lineas = [
    'Contexto de este momento:',
    '- Fecha y hora en Colombia: ' + ctx.fecha + '.',
    '- Arlen ' + (ctx.enHorario ? 'está en horario de atención.' : 'está fuera de horario.'),
    '- Arlen responde: ' + ctx.cuando + '.'
  ];
  if (negocio.usaPais) lineas.push(lineaPais_(ctx.pais));
  if (ctx.paisDistinto) {
    lineas.push('- El cliente dijo estar en ' + ctx.paisDistinto + ', que NO es el país de su número: trátelo como cliente de ' + ctx.paisDistinto + ': cotice en ' + ({ 'México': 'pesos mexicanos (MXN)', 'Perú': 'soles (S/)', 'Colombia': 'pesos colombianos (COP)' }[ctx.paisDistinto] || 'dólares (USD)') + ' y, para pagar, ' + (ctx.paisDistinto === 'Colombia' ? 'se pasa el caso a Arlen (Nequi o transferencia)' : 'mande el enlace de Gumroad del plan') + '. NO pase el caso a Arlen por eso ni diga que Arlen le confirma el precio. Háblele directo y de usted. La nota del país va SOLO en "nota_para_arlen".');
  }
  if (ctx.nombre) lineas.push('- Nombre del cliente en WhatsApp: ' + ctx.nombre + ' (úselo con moderación).');
  if (ctx.tipoPuerta) {
    lineas.push('- En su ÚLTIMO mensaje el cliente habla de: ' + ctx.tipoPuerta + '. Responda sobre ese tipo de puerta; ' +
      'no siga con modelos ni tipos de puerta de mensajes anteriores.');
  }
  if (ctx.saludo) {
    lineas.push('- Es el PRIMER mensaje del cliente (un saludo). Responda SOLO: bienvenida breve, la prueba gratis de 7 días (con el enlace) y UNA pregunta: ¿a qué oficio se dedica? NO use la marca ' + MARCA_HANDOFF + ' ni diga "Le paso su caso a Arlen".');
  }
  if (ctx.yaPasado) {
    lineas.push('- Arlen YA tiene el caso de este cliente (se le pasó antes en esta conversación). NO haga preguntas nuevas ni pida datos otra vez. NO use la marca ' + MARCA_HANDOFF + ' ni repita "Le paso su caso a Arlen". Responda usted lo que pueda; si hace falta, diga solo que Arlen ya tiene su caso y le responde.');
  }
  if (ctx.handoff) {
    // (formato de 2 campos: ver al final)
    lineas.push('- Este mensaje SÍ se pasa a Arlen (motivo: ' + ctx.handoff + '). Empiece con ' +
      MARCA_HANDOFF + ', diga que le pasa el caso a Arlen y que le responde ' + ctx.cuando + '.');
  }
  if (negocio.respuestaJson) {
    lineas.push('FORMATO DE SU RESPUESTA (obligatorio): responda SOLO con un objeto JSON, sin texto antes ni después y sin bloques de código: ' +
      '{"para_cliente":"...","nota_para_arlen":"..."}. "para_cliente" es lo ÚNICO que ve el cliente: háblele directo y de usted, sin notas internas ni nada sobre su número o país; ' +
      'si pasa el caso a Arlen, la marca ' + MARCA_HANDOFF + ' va al inicio de "para_cliente". "nota_para_arlen" es SOLO para Arlen y el cliente nunca la ve: ' +
      'ahí va lo interno (por ejemplo "el cliente dice estar en Lima y pide precio para Perú"). Déjela "" si no hay nada que anotar. Use comillas dobles y escape los saltos de línea como \n.');
  }
  return [
    { type: 'text', text: textoCerebro_(negocio), cache_control: { type: 'ephemeral' } },
    { type: 'text', text: lineas.join('\n') }
  ];
}

/** Cuerpo de la petición a la API de Claude (Messages API). */
function cuerpoClaude_(modelo, sistema, mensajes) {
  var cuerpo = {
    model: modelo,
    max_tokens: CONTESTADOR_DEFAULTS.CLAUDE_MAX_TOKENS,
    output_config: { effort: CONTESTADOR_DEFAULTS.CLAUDE_EFFORT },
    system: sistema,
    messages: mensajes
  };
  // El reintento con otro modelo ante un rechazo por error solo existe en Sonnet 5.5, Opus y Fable; Haiku no lo tiene.
  if (usaFallbacks_(modelo)) cuerpo.fallbacks = 'default';
  return cuerpo;
}

function usaFallbacks_(modelo) {
  return /^claude-(sonnet-5-5|opus-5|fable-5)/.test(String(modelo || ''));
}

/** Saca el texto de la respuesta de Claude. Devuelve { texto, rechazo }. */
function leerRespuestaClaude_(resp) {
  if (!resp || resp.type === 'error') return { texto: '', rechazo: false, error: true };
  if (resp.stop_reason === 'refusal') return { texto: '', rechazo: true, error: false };
  var texto = (resp.content || []).filter(function (b) { return b.type === 'text'; })
    .map(function (b) { return b.text; }).join('\n').trim();
  return { texto: texto, rechazo: false, error: !texto };
}

var MARCA_PASADO_A_ARLEN = 'pasado_a_arlen';

/**
 * Motivo que siempre se le avisa a Arlen: 'persona', 'molesto', 'ya_pago', 'compra' o '' (Arlen, 28-dic-2026). Solo ARPA Suite.
 * Fuera de Colombia "quiero pagar" no es un pase (el robot da el enlace de Gumroad), pero Arlen se entera igual.
 */
function casoImportante_(negocio, handoff, texto, pais) {
  if (!negocio || !negocio.usaPais) return '';
  if (handoff === 'persona' || handoff === 'molesto') return handoff;
  if (clienteYaPago_([texto])) return 'ya_pago';
  return handoff === 'compra' || decidirHandoff_(texto, { reglas: ['compra'], pais: '' }).pasar ? 'compra' : '';
}

/** ¿Ya se le pasó (o avisó) el caso a Arlen en esta conversación? Se lee de la nota de las filas guardadas. */
function yaSePasoAArlen_(historial) {
  return (historial || []).some(function (f) { return String(f.nota || '').indexOf(MARCA_PASADO_A_ARLEN) !== -1; });
}

/** Igual que yaSePasoAArlen_, pero para el chat de prueba (sin hoja): lo deduce del texto de las respuestas del asistente. */
function yaSePasoEnTextos_(historial) {
  return (historial || []).some(function (f) {
    return f.rol === 'asistente' && /paso (su|el) caso a Arlen|Arlen ya tiene su caso/i.test(String(f.texto || ''));
  });
}

/**
 * Quita de un texto las frases completas que cumplan `patron` (RegExp sin banderas g). Los enlaces y dominios
 * (https://..., arpatechnologyglobal.com) no cuentan como fin de frase, así nunca se corta una frase a la mitad.
 */
function quitarFrases_(texto, patron) {
  var guardados = [];
  var protegido = String(texto || '').replace(/(https?:\/\/[^\s]+|\b[\w-]+(\.[\w-]+)+(\/[^\s]*)?)/g, function (m) {
    var fin = (m.match(/[.,;:!?)]+$/) || [''])[0];
    var url = fin ? m.slice(0, m.length - fin.length) : m;
    guardados.push(url);
    return '\u0001' + (guardados.length - 1) + '\u0002' + fin;
  });
  var re = new RegExp('[^.!?\\n]*(?:' + patron.source + ')[^.!?\\n]*[.!?]?[ \\t]*', 'gi');
  var sin = protegido.replace(re, ' ').replace(/[ \t]{2,}/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  return sin.replace(/\u0001(\d+)\u0002/g, function (m, i) { return guardados[Number(i)]; });
}

var PATRON_PREGUNTA_COTIZA = /c[oó]mo cotiza|c[oó]mo (hace|arma|elabora|prepara|saca)[^.!?\n]*cotiz/i;

/** ¿Ya se hizo antes la pregunta "¿Cómo hace hoy sus cotizaciones?" en esta conversación? (respuestas del robot o borradores) */
function yaPreguntoCotizacion_(historial) {
  return (historial || []).some(function (f) {
    return (f.rol === 'asistente' || f.tipo === 'borrador') && PATRON_PREGUNTA_COTIZA.test(String(f.texto || ''));
  });
}

/**
 * Pago por Gumroad (fuera de Colombia): Gumroad cobra en dólares y el banco convierte (Gerente General, 19-dic-2026, con el sí de Arlen).
 * Si la respuesta habla de Gumroad y no trae la aclaración, se agrega por código (no depende de que el modelo la escriba):
 * con enlace de un plan, el valor de ese plan; si no, los tres. Nunca para Colombia (plan.pagoGumroad lo decide el flujo).
 */
function agregarAclaracionUsd_(texto) {
  var t = String(texto || '');
  if (!/gumroad/i.test(t) || /aparece en d[oó]lares/i.test(t)) return t;
  var planes = [[typeof GUMROAD_TECNICO === 'string' ? GUMROAD_TECNICO : '', 83], [typeof GUMROAD_PYME === 'string' ? GUMROAD_PYME : '', 190],
    [typeof GUMROAD_WHITE_LABEL === 'string' ? GUMROAD_WHITE_LABEL : '', 333]];
  var con = planes.filter(function (p) { return p[0] && t.indexOf(p[0]) !== -1; });
  var frase = con.length === 1
    ? 'En el enlace de pago el valor aparece en dólares (' + con[0][1] + ' USD) y su banco hace la conversión.'
    : 'El valor aparece en dólares (Técnico 83 USD, PYME 190 USD, White Label 333 USD) y su banco hace la conversión.';
  // Si la respuesta termina en una pregunta (ej. "¿Cuál de los tres planes quiere pagar?"), la aclaración va ANTES de ella.
  var lineas = t.replace(/\s+$/, '').split('\n');
  var ult = lineas[lineas.length - 1];
  if (lineas.length > 1 && /^\s*¿[^?]*\?\s*$/.test(ult)) {
    lineas.splice(lineas.length - 1, 0, frase);
    return lineas.join('\n');
  }
  return lineas.join('\n') + '\n' + frase;
}

/**
 * En Gumroad la licencia NO la activa Arlen: el código sale solo al correo (compra de prueba del 9-jul-2026: 17 s).
 * Gerente General, 28-dic-2026. Se corrige por código, sin depender del modelo. Nunca para Colombia (plan.pagoGumroad).
 */
var LICENCIA_AL_PAGAR = 'Apenas pague, le llega su código de licencia al correo en pocos segundos. Si no le llega, escríbanos aquí.';
var LICENCIA_YA_PAGO = 'Su código de licencia le llega al correo de la compra en pocos segundos. Si no le llega, escríbanos aquí.';
function licenciaGumroad_(texto) {
  // El enlace cierra la frase: así, al quitar la siguiente, nunca se pierde el enlace.
  var t = String(texto || '').replace(/(https?:\/\/\S+)[ \t]+(?=[A-ZÁÉÍÓÚÑ¿¡])/g, '$1\n');
  var sin = quitarFrases_(t, /Arlen[^.!?\n]*\bactiv|\bactiv[^.!?\n]*licencia[^.!?\n]*Arlen/);
  if (/gumroad\.com\/l\//i.test(t)) {
    sin = quitarFrases_(sin, /c[oó]digo de licencia|si no le lleg/);
    return (sin ? sin + '\n' : '') + LICENCIA_AL_PAGAR;
  }
  if (sin === t.trim()) return t;
  return /c[oó]digo de licencia/i.test(sin) ? sin : (sin ? sin + '\n' : '') + LICENCIA_YA_PAGO;
}

/** Si "Gumroad" sale en más de una frase, deja solo la primera (los enlaces gumroad.com no cuentan). */
function unaVezGumroad_(texto) {
  var frases = String(texto || '').split(/(?<=[.!?])[ \t]+(?=[A-ZÁÉÍÓÚ¿¡])/);
  var visto = false;
  var res = frases.filter(function (f) {
    if (!/Gumroad/.test(f.replace(/https?:\/\/\S+/g, ''))) return true;
    if (visto) return false;
    visto = true;
    return true;
  });
  return res.join(' ').trim() || String(texto || '');
}

/** Plan que el cliente nombró en la conversación: { nombre, n } o null si no se sabe (o nombró varios). */
function planMencionado_(textos) {
  var t = normalizar_((textos || []).join(' \n '));
  var hallados = [];
  if (/\btecnico( independiente)?\b|\bplan pro\b/.test(t)) hallados.push({ nombre: 'Técnico Independiente', n: 2 });
  if (/\bpyme\b/.test(t)) hallados.push({ nombre: 'PYME', n: 4 });
  if (/white ?label|\bwl\b/.test(t)) hallados.push({ nombre: 'White Label', n: 8 });
  return hallados.length === 1 ? hallados[0] : null;
}

/** ¿El cliente dice que ya pagó o ya compró? (para devoluciones). */
function clienteYaPago_(textos) {
  return (textos || []).some(function (x) {
    return /(ya (pague|compre|pago|adquiri)|pague (por|el|la|mi)|compre (el|la|mi|ya)|mi (compra|pago|licencia)|me cobraron|ya tengo (el|la|mi) (plan|licencia))/.test(normalizar_(String(x || '')));
  });
}

/** Aviso a Arlen cuando el robot descarta un mensaje de más de 120 min (Gerente General, 13-dic-2026). */
function textoAvisoMensajeViejo_(cliente, texto) {
  var t = String(texto || '').replace(/\s+/g, ' ').trim();
  if (t.length > 200) t = t.slice(0, 200) + '…';
  return 'Mensaje viejo descartado de +' + soloDigitos_(cliente) + ': ' + (t || '(sin texto)');
}

/**
 * Decide qué hacer con un evento (sin efectos). Devuelve:
 *   { accion: 'ignorar' | 'registrar' | 'registrar_eco' | 'acuse' | 'responder', motivo, handoff }
 */
function planificar_(ev, ctx) {
  if (ev.tipo === 'eco') return { accion: 'registrar_eco', motivo: 'arlen_escribio' };
  if (!ctx.negocio) return { accion: 'ignorar', motivo: 'numero_no_configurado' };
  if (ctx.duplicado) return { accion: 'ignorar', motivo: 'duplicado' };
  if (TIPOS_IGNORADOS.indexOf(ev.msgTipo) !== -1) return { accion: 'registrar', motivo: 'tipo_' + ev.msgTipo };
  if (!ctx.negocio.activo) return { accion: 'registrar', motivo: 'negocio_inactivo' };
  if ((ctx.config.excluidos || []).indexOf(ev.cliente) !== -1) return { accion: 'registrar', motivo: 'numero_excluido' };
  if (!ctx.config.activo) return { accion: 'registrar', motivo: 'interruptor_apagado' };
  if (enSilencio_(ctx.historial, ctx.ahoraMs, ctx.config.silencioHoras)) {
    return { accion: 'registrar', motivo: 'arlen_en_el_chat' };
  }
  if (ctx.negocio.pausaPersona && chatEnPausa_(ctx.historial, ctx.ahoraMs)) {
    return { accion: 'registrar', motivo: 'pausa_persona' };
  }
  if (ev.timestampMs && ctx.ahoraMs - ev.timestampMs > CONTESTADOR_DEFAULTS.MAX_ANTIGUEDAD_MIN * 60000) {
    return { accion: 'registrar', motivo: 'mensaje_viejo' };
  }
  if (TIPOS_MEDIA.indexOf(ev.msgTipo) !== -1) return { accion: 'acuse', motivo: 'media_' + ev.msgTipo };
  if (!String(ev.texto || '').trim()) return { accion: 'registrar', motivo: 'sin_texto' };
  var tieneFotos = ctx.historial.some(function (f) { return f.rol === 'cliente' && f.tipo === 'image'; });
  var h = decidirHandoff_(ev.texto, {
    tieneFotos: tieneFotos, reglas: ctx.negocio.reglasHandoff,
    pais: paisParaNegocio_(ctx.negocio, ev)
  });
  return { accion: 'responder', motivo: h.pasar ? 'handoff_' + h.motivo : 'normal', handoff: h.pasar ? h.motivo : '' };
}

/**
 * Tope de gasto (Arlen, 19-nov-2026): cuántas respuestas con Claude se permiten por día en total
 * y por chat. Sin efectos: recibe el conteo guardado y devuelve el nuevo.
 *   estado: { fecha, total, chats: { cliente: n } } (o vacío)
 * Devuelve { ok, motivo: '' | 'tope_dia' | 'tope_chat', estado, recienLlego }
 * recienLlego = es la primera vez que se pasa ese tope hoy (para avisar a Arlen una sola vez).
 */
function decidirCupo_(estado, fecha, cliente, limites, exentoChat) {
  var e = estado && estado.fecha === fecha ? estado : { fecha: fecha, total: 0, chats: {}, avisos: {} };
  e.chats = e.chats || {};
  e.avisos = e.avisos || {};
  var delChat = e.chats[cliente] || 0;
  var motivo = '';
  if (e.total >= limites.dia) motivo = 'tope_dia';
  else if (!exentoChat && delChat >= limites.chat) motivo = 'tope_chat'; // el número de Arlen (pruebas) no tiene tope por chat
  if (motivo) {
    var claveAviso = motivo === 'tope_dia' ? 'dia' : 'chat_' + cliente;
    var recien = !e.avisos[claveAviso];
    e.avisos[claveAviso] = 1;
    return { ok: false, motivo: motivo, estado: e, recienLlego: recien };
  }
  e.total += 1;
  e.chats[cliente] = delChat + 1;
  return { ok: true, motivo: '', estado: e, recienLlego: false };
}

var MUNICIPIOS_ZONA = ['medellin', 'envigado', 'itagui', 'bello', 'sabaneta', 'la estrella', 'copacabana',
  'caldas', 'girardota', 'barbosa', 'rionegro'];

/**
 * Resumen para que Arlen sepa a quién atender primero (Arlen, 19-nov-2026): ciudad, urgencia y si
 * ya tiene motor, sacado de lo que escribió el cliente. Es una pista: si no se sabe, dice "sin dato".
 */
function resumenLead_(textosCliente) {
  var t = normalizar_((textosCliente || []).join(' \n ')).replace(/ñ/g, 'n');
  var ciudad = 'sin dato';
  for (var i = 0; i < MUNICIPIOS_ZONA.length; i += 1) {
    if (new RegExp('\\b' + MUNICIPIOS_ZONA[i] + '\\b').test(t)) { ciudad = MUNICIPIOS_ZONA[i] + ' (zona de instalación)'; break; }
  }
  if (ciudad === 'sin dato' && /\b(bogota|cali|barranquilla|cartagena|bucaramanga|pereira|manizales|armenia|monteria|villavicencio|pasto|neiva|ibague|cucuta|santa marta|tunja|popayan|sincelejo|valledupar)\b/.test(t)) {
    ciudad = 'fuera del Valle de Aburrá (envío)';
  }
  var urgencia = 'sin dato';
  if (/\b(urgente|urgencia|hoy|ya mismo|lo antes posible|cuanto antes|manana|esta semana|de inmediato|no abre|no cierra|se quedo (abierta|pegada))\b/.test(t)) urgencia = 'ALTA';
  else if (/\b(este mes|proximo mes|la otra semana|proxima semana|en (unos|un par de) dias|en diciembre|en enero)\b/.test(t)) urgencia = 'media';
  else if (/\b(averiguando|cotizando|solo (quiero )?(saber|preguntar)|mas adelante|para el otro ano|no tengo afan|sin afan)\b/.test(t)) urgencia = 'baja (averiguando)';
  var motor = 'sin dato';
  if (/\b(no tiene motor|sin motor|primera vez|es nueva|no tengo motor|motorizar|automatizar (mi|la) puerta)\b/.test(t)) motor = 'primera vez';
  else if (/\b(ya tiene motor|ya tengo (un )?motor|tengo un motor|el motor (se dano|no sirve|no funciona|esta malo|se quemo)|motor (viejo|danado|malo|quemado)|cambiar (el )?motor)\b/.test(t)) motor = 'ya tiene motor (cambio)';
  return { ciudad: ciudad, urgencia: urgencia, motor: motor };
}

/**
 * Revisa la respuesta de Claude antes de enviarla. Devuelve
 *   { enviar: texto, handoff: bool, bloqueada: bool, motivos: [] }
 */
function revisarRespuesta_(negocio, textoClaude, plan, cuando) {
  // Negocios con respuesta en 2 campos (ARPA Suite): al cliente SOLO le llega "para_cliente".
  // La "nota_para_arlen" va solo en el aviso a Arlen. Si el formato no se puede separar, no se envía nada de Claude.
  var nota = '';
  if (negocio.respuestaJson) {
    var sep = separarRespuesta_(textoClaude);
    if (!sep.ok) {
      var fijo = negocio.mensajeHandoff ? negocio.mensajeHandoff(cuando) : mensajeHandoffFijo_(cuando);
      return { enviar: fijo, handoff: true, bloqueada: !!String(textoClaude || '').trim(), motivos: [String(textoClaude || '').trim() ? 'formato_danado' : 'respuesta_vacia'], nota: '' };
    }
    textoClaude = sep.paraCliente;
    nota = sep.nota;
  }
  var marca = String(textoClaude || '').indexOf(MARCA_HANDOFF) !== -1;
  var limpio = limpiarRespuesta_(textoClaude).replace(/\n[ \t]*(\n[ \t]*)+/g, '\n');
  // Si ya se le pasó el caso a Arlen, se quita la frase "le paso su caso a Arlen..." por si Claude la repite (una sola vez por conversación).
  if (plan && (plan.yaPasado || plan.sinHandoff)) {
    var sinFrase = quitarFrases_(limpio, /(?<![A-Za-zÁ-ú])(paso|pase|pasé|pasare|pasaré|pasamos|traslado|trasladé|comparto|derivo|escalo|reenvio|reenvío)(?![A-Za-zÁ-ú])[^.!?\n]*\bArlen/);
    limpio = sinFrase || 'Arlen ya tiene su caso y le responde lo antes posible.';
  }
  // Cliente molesto: nada de prueba gratis ni venta (Gerente General, 13-dic-2026). Se quitan esas frases.
  if (plan && (plan.handoff === 'molesto' || plan.molesto) && negocio.usaPais) {
    var sinPrueba = quitarFrases_(limpio, /prueb[ae]|probar|gratis|7 d[ií]as/);
    if (sinPrueba) limpio = sinPrueba;
  }
  // Pago solo por Gumroad: no se deja abierta "otra forma de pago" (Gerente General, 13-dic-2026).
  if (negocio.usaPais) {
    var sinOtra = quitarFrases_(limpio, /otra forma|otro medio|otras formas/);
    if (sinOtra) limpio = sinOtra;
  }
  // Ya se le pasó el caso: no se vuelve a pedir el correo ni el plan (Gerente General, 13-dic-2026).
  if (plan && plan.yaPasado && negocio.usaPais) {
    var sinDatos = quitarFrases_(limpio, /(?<!c[oó]digo de licencia[^.!?\n]*)(correo|e-?mail)|qu[eé] plan compr/);
    if (sinDatos) limpio = sinDatos;
  }
  // "¿Cómo hace hoy sus cotizaciones?" una sola vez por conversación.
  if (plan && plan.yaPreguntoCotiza && negocio.usaPais) {
    var sinCotiza = quitarFrases_(limpio, PATRON_PREGUNTA_COTIZA);
    if (sinCotiza) limpio = sinCotiza;
  }
  // Siempre de usted: "Sube su logo" -> "Suba su logo".
  limpio = limpio.replace(/\bSube su logo/g, 'Suba su logo').replace(/\bsube su logo/g, 'suba su logo');
  // "Gumroad" una sola vez por respuesta.
  if (negocio.usaPais) limpio = unaVezGumroad_(limpio);
  if (negocio.usaPais && plan && plan.pagoGumroad) limpio = licenciaGumroad_(agregarAclaracionUsd_(limpio));
  if (negocio.usaPais) limpio = limpio.replace(/Fuera de (Colombia|México|Mexico),?\s*el pago/g, 'El pago');
  var filtro = filtrarPrecios_(limpio, negocio.preciosPermitidos,
    { permiteUsd: !!negocio.permiteUsd, revisaInstalacion: negocio.revisaInstalacion });
  var prohibidas = palabrasProhibidasEn_(limpio, negocio.palabrasProhibidas);
  if (prohibidas.length) filtro = { ok: false, motivos: filtro.motivos.concat(prohibidas) };
  // País que dice el cliente distinto al del número: regla vieja "ningún precio" (el flujo actual ya no la activa: se usa la plantilla del país que dice).
  if (plan && plan.sinPrecios) {
    var conPrecio = filtrarPrecios_(limpio, [], { permiteUsd: true, revisaInstalacion: false });
    if (conPrecio.encontrados.length) filtro = { ok: false, motivos: filtro.motivos.concat(['prohibida_precio_pais_distinto']) };
  }
  if (!limpio || !filtro.ok) {
    var respaldo = negocio.mensajeHandoff ? negocio.mensajeHandoff(cuando) : mensajeHandoffFijo_(cuando);
    return { enviar: respaldo, handoff: true, bloqueada: !!limpio, motivos: filtro.motivos.length ? filtro.motivos : ['respuesta_vacia'], nota: nota };
  }
  // Ya se le pasó el caso a Arlen en esta conversación: no se repite ni el aviso ni la frase (Gerente General, 13-dic-2026).
  var handoff = plan && (plan.yaPasado || plan.sinHandoff) ? false : (marca || !!(plan && plan.handoff));
  if (handoff && !/arlen/i.test(limpio)) {
    limpio += '\n' + (negocio.fraseHandoff || 'Le paso su caso a Arlen, que le responde ') + cuando + '.';
  }
  return { enviar: limpio, handoff: handoff, bloqueada: false, motivos: [], nota: nota };
}

/** Claude a veces escribe saltos de línea de verdad dentro de un texto del JSON (inválido): se escapan para poder leerlo. */
function repararSaltosEnJson_(t) {
  var out = '';
  var dentro = false;
  var escapado = false;
  for (var i = 0; i < t.length; i += 1) {
    var c = t.charAt(i);
    if (dentro) {
      if (escapado) { out += c; escapado = false; continue; }
      if (c === '\\') { out += c; escapado = true; continue; }
      if (c === '"') { dentro = false; out += c; continue; }
      if (c === '\n') { out += '\\n'; continue; }
      if (c === '\r') continue;
      if (c === '\t') { out += '\\t'; continue; }
      out += c;
    } else {
      if (c === '"') dentro = true;
      out += c;
    }
  }
  return out;
}

/**
 * Separa la respuesta de Claude en 2 campos: {"para_cliente": "...", "nota_para_arlen": "..."}.
 * Devuelve { ok, paraCliente, nota }. ok=false si no es un JSON limpio con "para_cliente" (texto suelto afuera,
 * llaves rotas, campo vacío o campos de más): en ese caso NADA de lo que escribió Claude llega al cliente.
 */
function separarRespuesta_(texto) {
  var t = String(texto || '').trim();
  if (!t) return { ok: false, paraCliente: '', nota: '' };
  t = t.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  if (t.charAt(0) !== '{' || t.charAt(t.length - 1) !== '}') return { ok: false, paraCliente: '', nota: '' };
  var o;
  try { o = JSON.parse(repararSaltosEnJson_(t)); } catch (err) { return { ok: false, paraCliente: '', nota: '' }; }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return { ok: false, paraCliente: '', nota: '' };
  var claves = Object.keys(o);
  for (var i = 0; i < claves.length; i += 1) {
    if (claves[i] !== 'para_cliente' && claves[i] !== 'nota_para_arlen') return { ok: false, paraCliente: '', nota: '' };
  }
  if (typeof o.para_cliente !== 'string' || !o.para_cliente.trim()) return { ok: false, paraCliente: '', nota: '' };
  if (o.nota_para_arlen != null && typeof o.nota_para_arlen !== 'string') return { ok: false, paraCliente: '', nota: '' };
  // Si "para_cliente" trae restos del formato, está mal armado.
  if (/nota_para_arlen|para_cliente|^[{\[]/.test(o.para_cliente.split(MARCA_HANDOFF).join('').trim())) return { ok: false, paraCliente: '', nota: '' };
  return { ok: true, paraCliente: o.para_cliente.trim(), nota: String(o.nota_para_arlen || '').trim() };
}

/* ---------- Avisos a Arlen por WhatsApp (Arlen, 4-dic-2026: el WhatsApp lo abre siempre, el correo no) ---------- */

/** Recorta un texto a `max` caracteres; con `unaLinea` quita saltos de línea (Meta no los acepta en plantillas). */
function textoCorto_(texto, max, unaLinea) {
  var t = String(texto || '');
  if (unaLinea) t = t.replace(/[\r\n\t]+/g, ' ').replace(/ {4,}/g, '   ');
  t = t.trim();
  return t.length > max ? t.slice(0, max - 1) + '…' : t;
}

/**
 * Texto del aviso por WhatsApp a Arlen. tipo 'borrador': lo que el robot respondería (modo borrador).
 * Cualquier otro tipo: "Pasar a Arlen" con el motivo.
 */
function textoAvisoWhatsApp_(tipo, negocio, ev, motivo, respuesta) {
  var cliente = (ev.nombre ? ev.nombre + ' ' : '') + '(+' + ev.cliente + ')';
  var ultimo = textoCorto_(ev.texto || '(' + (ev.msgTipo || 'mensaje') + ')', 300);
  if (tipo === 'borrador') {
    return '[Borrador] ' + negocio.nombre + '\nCliente ' + cliente + ' escribió: "' + ultimo + '"\n\n' +
      'El robot respondería: "' + textoCorto_(respuesta, 900) + '"\n\nResponder: wa.me/' + ev.cliente;
  }
  return 'Pasar a Arlen (' + negocio.nombre + '): ' + cliente + '\nMotivo: ' + motivoLegible_(motivo) +
    '\nÚltimo mensaje: "' + ultimo + '"\nResponder: wa.me/' + ev.cliente;
}

/** ¿Sigue abierta la ventana de 24 h de Meta? (con 10 minutos de margen). Sin dato, se toma como cerrada. */
function ventanaAbierta_(ultimoMs, ahoraMs) {
  var t = Number(ultimoMs) || 0;
  return t > 0 && ahoraMs - t < 24 * 3600000 - 10 * 60000;
}

/** Plantilla aviso_pasar_a_arlen (Utilidad, es_CO, 30-dic-2026): nombre, motivo, último mensaje y número para wa.me. */
function plantillaAviso_(ev, motivo) {
  var datos = [
    textoCorto_(ev.nombre, 60, true) || 'Sin nombre',
    textoCorto_(motivoLegible_(motivo), 200, true),
    textoCorto_(ev.texto, 200, true) || '(' + (ev.msgTipo || 'mensaje') + ')',
    String(ev.cliente)
  ];
  return {
    name: 'aviso_pasar_a_arlen',
    language: { code: 'es_CO' },
    components: [{ type: 'body', parameters: datos.map(function (t) { return { type: 'text', text: t }; }) }]
  };
}

/** Plantilla cliente_pide_persona (Utilidad, es_CO): nombre, teléfono, último mensaje y número para wa.me. */
function plantillaPersona_(ev) {
  var datos = [
    textoCorto_(ev.nombre || 'Sin nombre', 60, true),
    '+' + ev.cliente,
    textoCorto_(ev.texto || '(' + (ev.msgTipo || 'mensaje') + ')', 200, true),
    String(ev.cliente)
  ];
  return {
    name: 'cliente_pide_persona',
    language: { code: 'es_CO' },
    components: [{ type: 'body', parameters: datos.map(function (t) { return { type: 'text', text: t }; }) }]
  };
}
