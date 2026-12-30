/**
 * Contestador de WhatsApp de ARPA — configuración.
 *
 * Todas las claves y datos sensibles viven SOLO en Script Properties
 * (Proyecto de Apps Script → Configuración del proyecto → Propiedades del script).
 * Aquí no hay ninguna clave, token ni URL de despliegue.
 *
 * Propiedades que usa (ver README.md):
 *   ASISTENTE_ACTIVO        SI / NO. Interruptor general. Si no dice SI, no responde a nadie.
 *   MODO_BORRADOR           SI / NO. Con SI no envía nada al cliente: le manda a Arlen el borrador por correo.
 *   CLAUDE_API_KEY          Clave de la API de Claude (Anthropic).
 *   CLAUDE_MODELO           Opcional. Por defecto claude-haiku-5-5 (Arlen, 4-dic-2026: más barato).
 *   TABLERO_SHEET_ID        Opcional. Id del Google Sheets "Tablero de ventas – Automatismos ARPA": cada cliente
 *                           nuevo se anota en la pestaña Contactos con origen "WhatsApp robot". Sin ella, no se anota.
 *   META_TOKEN              Token permanente de Meta (usuario del sistema) para la Cloud API.
 *   META_TOKEN_<NEGOCIO>    Opcional. Token distinto para un negocio (p. ej. META_TOKEN_ARPASUITE).
 *   META_API_VERSION        Opcional. Por defecto v24.0.
 *   PROVEEDOR_POR_NUMERO    Opcional. Qué proveedor envía por cada número: "<phone_number_id>=meta,<id>=360dialog".
 *                           Sin esta propiedad (o con un número que no está en la lista) se envía por Meta directo.
 *   D360_API_KEY            Clave de API de 360dialog (encabezado D360-API-KEY). D360_API_KEY_<NEGOCIO> si cada negocio tiene la suya.
 *   VERIFY_TOKEN            Palabra secreta que se pega en Meta al registrar el webhook.
 *   RELAY_TOKEN             Palabra secreta compartida con el intermediario (Cloudflare Worker).
 *   PERMITIR_SIN_RELAY      SI / NO. Con NO (por defecto) solo acepta mensajes que traen RELAY_TOKEN.
 *   PHONE_ID_AUTOMATISMOS   phone_number_id de Meta del 300 568 3914.
 *   PHONE_ID_ARPASUITE      phone_number_id de Meta del 301 609 2542 (cuando se active).
 *   PHONE_ID_PRUEBA         phone_number_id del número de PRUEBA de Meta (+1 555 150 2074). Solo en ese número, y solo
 *                           desde WHATSAPP_ARLEN, "#arpasuite [mx|pe|co|ec|cl|usa]" hace que conteste el Asistente ARPA Suite
 *                           y "#automatismos" vuelve al de Automatismos. Nunca afecta a un número real (6-dic-2026).
 *   MODO_PRUEBA             Lo escribe el contestador (no tocar): el modo elegido con #arpasuite / #automatismos.
 *   LINK_PRUEBA_ARPASUITE  Link de la prueba gratis de la app (el ?start=1 de producción). Sin él, se manda la página principal.
 *   CORREO_ARLEN            Correo donde llegan los avisos de "pasar a Arlen".
 *   WHATSAPP_ARLEN          WhatsApp personal de Arlen con el 57 (ej. 573003208557). Los avisos y borradores le
 *                           llegan también por WhatsApp desde el número del robot (Arlen, 4-dic-2026). Sin él, solo correo.
 *   PLANTILLA_PERSONA_APROBADA SI cuando Meta apruebe la plantilla cliente_pide_persona: si el texto libre no sale
 *                           (Arlen no le ha escrito al número del robot en 24 h), se manda la plantilla.
 *   PLANTILLA_AVISO_APROBADA SI cuando Meta apruebe la plantilla aviso_pasar_a_arlen (30-dic-2026): si Arlen no le ha
 *                           escrito al número del robot en 24 h, el aviso "Pasar a Arlen" sale con la plantilla.
 *   ARLEN_VENTANA_<id>      Lo escribe el contestador (no tocar): cuándo escribió Arlen por última vez a ese número.
 *   SILENCIO_HORAS          Opcional. Horas que se calla en un chat después de que Arlen escribe. Por defecto 12.
 *   NUMEROS_EXCLUIDOS       Opcional. Números que nunca se responden, separados por coma (573001112233,...).
 *   FESTIVOS_EXTRA          Opcional. Fechas AAAA-MM-DD sin atención, separadas por coma.
 *   MAX_RESPUESTAS_DIA      Opcional. Tope de respuestas con Claude por día entre todos los chats. Por defecto 200.
 *   MAX_RESPUESTAS_CHAT_DIA Opcional. Tope por chat y por día. Por defecto 30.
 *                           Al pasar un tope, el cliente recibe el mensaje fijo de "le paso su caso a Arlen"
 *                           y a Arlen le llega un correo (una vez por día por tope).
 *   SHEET_ID_CONTESTADOR    Lo escribe configurar(). Es la hoja PROPIA del contestador.
 *   CUPO_CLAUDE             Lo escribe el contestador: conteo de respuestas del día (no tocar).
 */

var CONTESTADOR_DEFAULTS = {
  CLAUDE_MODELO: 'claude-haiku-5-5',
  CLAUDE_MAX_TOKENS: 4000,
  CLAUDE_EFFORT: 'low',
  META_API_VERSION: 'v24.0',
  SILENCIO_HORAS: 12,
  HISTORIAL_MENSAJES: 20,
  MAX_ANTIGUEDAD_MIN: 120,
  AVISO_MEDIA_MIN: 15,
  AVISO_HANDOFF_HORAS: 6,
  MAX_RESPUESTAS_DIA: 200,      // tope de respuestas con Claude por día, entre todos los chats (~USD 2)
  MAX_RESPUESTAS_CHAT_DIA: 30,  // tope por chat y por día (alguien que escribe sin parar)
  AVISO_FALLA_MIN: 60,          // como mucho un correo de falla del mismo tipo cada 60 minutos
  ZONA_HORARIA: 'America/Bogota'
};

/** Lee una propiedad del script (o '' si no existe). */
function prop_(nombre) {
  var v = PropertiesService.getScriptProperties().getProperty(nombre);
  return v == null ? '' : String(v).trim();
}

function propNumero_(nombre, porDefecto) {
  var v = parseFloat(prop_(nombre));
  return isNaN(v) ? porDefecto : v;
}

function propSi_(nombre) {
  return /^(si|sí|yes|true|1)$/i.test(prop_(nombre));
}

/** Arma la configuración de ejecución leyendo Script Properties. */
function leerConfig_() {
  return {
    activo: propSi_('ASISTENTE_ACTIVO'),
    borrador: propSi_('MODO_BORRADOR'),
    claudeKey: prop_('CLAUDE_API_KEY'),
    modelo: prop_('CLAUDE_MODELO') || CONTESTADOR_DEFAULTS.CLAUDE_MODELO,
    metaVersion: prop_('META_API_VERSION') || CONTESTADOR_DEFAULTS.META_API_VERSION,
    verifyToken: prop_('VERIFY_TOKEN'),
    relayToken: prop_('RELAY_TOKEN'),
    permitirSinRelay: propSi_('PERMITIR_SIN_RELAY'),
    correoArlen: prop_('CORREO_ARLEN'),
    whatsappArlen: soloDigitos_(prop_('WHATSAPP_ARLEN')),
    plantillaPersona: propSi_('PLANTILLA_PERSONA_APROBADA'),
    plantillaAviso: propSi_('PLANTILLA_AVISO_APROBADA'),
    silencioHoras: propNumero_('SILENCIO_HORAS', CONTESTADOR_DEFAULTS.SILENCIO_HORAS),
    excluidos: listaNumeros_(prop_('NUMEROS_EXCLUIDOS')),
    festivosExtra: prop_('FESTIVOS_EXTRA').split(',').map(function (s) { return s.trim(); }).filter(Boolean),
    proveedores: parsearProveedores_(prop_('PROVEEDOR_POR_NUMERO')),
    phoneIds: {
      automatismos: prop_('PHONE_ID_AUTOMATISMOS'),
      arpasuite: prop_('PHONE_ID_ARPASUITE')
    },
    phoneIdPrueba: prop_('PHONE_ID_PRUEBA'),
    sheetId: prop_('SHEET_ID_CONTESTADOR'),
    tableroSheetId: prop_('TABLERO_SHEET_ID'),
    limites: {
      dia: propNumero_('MAX_RESPUESTAS_DIA', CONTESTADOR_DEFAULTS.MAX_RESPUESTAS_DIA),
      chat: propNumero_('MAX_RESPUESTAS_CHAT_DIA', CONTESTADOR_DEFAULTS.MAX_RESPUESTAS_CHAT_DIA)
    }
  };
}

/** Token de Meta para un negocio: META_TOKEN_<NEGOCIO> o, si no hay, META_TOKEN. */
function metaToken_(negocioClave) {
  return prop_('META_TOKEN_' + String(negocioClave || '').toUpperCase()) || prop_('META_TOKEN');
}

/** Clave de 360dialog para un negocio: D360_API_KEY_<NEGOCIO> o, si no hay, D360_API_KEY. */
function d360Key_(negocioClave) {
  return prop_('D360_API_KEY_' + String(negocioClave || '').toUpperCase()) || prop_('D360_API_KEY');
}
