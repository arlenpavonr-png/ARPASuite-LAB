/**
 * Onboarding de primera apertura — oficio principal, catálogo demo (Automatismos)
 * y explicador de bienvenida antes de entrar a la app.
 */
(function (global) {
  const ONBOARDING_KEY = 'arpa_onboarding';
  const RUBRO_KEY = 'arpa_rubro';
  const OFICIO_AUTOMATISMOS = 'automatismos';
  const SEEDED_KEY = 'arpa_oficios_seeded';
  const OTRO_NOMBRE_KEY = 'arpa_oficio_otro';
  let pendingFinish = null; // { oficioId, opts }

  function isOnboardingDone() {
    try {
      return localStorage.getItem(ONBOARDING_KEY) === 'true';
    } catch (e) {
      return false;
    }
  }

  function isLicenseReady() {
    return document.documentElement.classList.contains('license-ok');
  }

  function setOnboardingActive(active) {
    document.documentElement.classList.toggle('onboarding-active', active);
  }

  function showGate() {
    // Primer minuto (Arlen 24-nov): nombre → logo → ver su cotización. Si no carga, queda el selector de rubro de siempre.
    if (global.ArpaPrimerMinuto && typeof global.ArpaPrimerMinuto.open === 'function') {
      setOnboardingActive(true);
      if (global.ArpaPrimerMinuto.open(finishFromPrimerMinuto)) return;
    }
    renderRubroButtons();
    setOnboardingActive(true);
    document.getElementById('onboarding-gate')?.classList.add('open');
  }

  function closeStepModals() {
    document.getElementById('onboarding-demo-modal')?.classList.remove('open');
    document.getElementById('onboarding-otro-modal')?.classList.remove('open');
  }

  function hideGate() {
    document.getElementById('onboarding-gate')?.classList.remove('open');
    closeStepModals();
    setOnboardingActive(false);
  }

  function getAutomatismosSeedCount() {
    return global.ArpaOficios?.getSeedProductCount?.(OFICIO_AUTOMATISMOS) || 0;
  }

  function openDemoModal() {
    const count = getAutomatismosSeedCount();
    const title = document.getElementById('onboarding-demo-title');
    const text = document.getElementById('onboarding-demo-text');
    if (title) title.textContent = window.ArpaI18n.t('onboarding.demo.titulo');
    if (text) text.textContent = window.ArpaI18n.t('onboarding.demo.pregunta', { count });
    closeStepModals();
    document.getElementById('onboarding-demo-modal')?.classList.add('open');
  }

  function openExplainerModal() {
    closeStepModals();
    document.getElementById('onboarding-otro-modal')?.classList.add('open');
  }

  function loadDemoCatalog() {
    global.ArpaOficios?.importSeedCatalog?.(OFICIO_AUTOMATISMOS, { force: true });
    global.ArpaCatalogo?.invalidateListaCache?.();
    global.ArpaCotizacion?.updateCatalogHint?.();
    global.ArpaMiCatalogo?.refreshView?.();
  }

  function activateOficio(oficioId) {
    if (!oficioId) return;
    global.ArpaOficios?.saveActiveOficios?.([oficioId]);
  }

  function finishOnboarding(oficioId, opts) {
    localStorage.setItem(ONBOARDING_KEY, 'true');
    localStorage.setItem(RUBRO_KEY, oficioId);
    activateOficio(oficioId);
    hideGate();
    if (opts?.loadDemo) {
      loadDemoCatalog();
    }
    if (opts?.goToCatalog) {
      const btn = document.querySelector('[data-onboarding-oficio="' + OFICIO_AUTOMATISMOS + '"]')
        || document.querySelector('.main-menu-btn[onclick*="openCatalogoView"]');
      global.openCatalogoView?.(btn);
      global.ArpaMiCatalogo?.refreshView?.();
    }
  }

  // El servidor de licencias no guarda logos de más de 40.000 caracteres: el de la bienvenida se
  // achica igual que en Configuración (400 px) y, si aún es grande, se pasa a JPEG con fondo blanco.
  const LOGO_MAX_CHARS = 38000;
  function logoAJpeg(dataUrl, calidad, maxLado) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const lado = Math.max(img.naturalWidth || 1, img.naturalHeight || 1);
          const k = Math.min(1, (maxLado || 400) / lado);
          const c = document.createElement('canvas');
          c.width = Math.max(1, Math.round((img.naturalWidth || 1) * k));
          c.height = Math.max(1, Math.round((img.naturalHeight || 1) * k));
          const ctx = c.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, c.width, c.height);
          ctx.drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL('image/jpeg', calidad));
        } catch (e) { resolve(dataUrl); }
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  }
  async function achicarLogo(dataUrl) {
    if (!dataUrl || String(dataUrl).indexOf('data:image/') !== 0) return dataUrl || '';
    let out = dataUrl;
    try { if (global.ArpaBrand?.compressLogoDataUrl) out = await global.ArpaBrand.compressLogoDataUrl(dataUrl); } catch (e) { out = dataUrl; }
    if (out.length > LOGO_MAX_CHARS) out = await logoAJpeg(out, 0.8);
    if (out.length > LOGO_MAX_CHARS) out = await logoAJpeg(out, 0.6);
    if (out.length > LOGO_MAX_CHARS) out = await logoAJpeg(out, 0.6, 280);
    if (out.length > LOGO_MAX_CHARS) out = await logoAJpeg(out, 0.5, 200);
    return out;
  }

  async function finishFromPrimerMinuto(result) {
    const oficioId = global.ArpaOficios?.normalizeOficioId?.(result.oficioId) || result.oficioId || OFICIO_AUTOMATISMOS;
    try {
      if (result.pais) {
        // El país elegido manda para la moneda y los números de todos los documentos.
        localStorage.setItem('arpa_pais_elegido', result.pais);
      }
      if (result.oficioOtro) {
        // "Mi oficio no está aquí": catálogo vacío (se marca como ya precargado para que no entre ninguno).
        localStorage.setItem(OTRO_NOMBRE_KEY, result.oficioOtro);
        const seeded = JSON.parse(localStorage.getItem(SEEDED_KEY) || '[]');
        if (Array.isArray(seeded) && !seeded.includes(oficioId)) {
          seeded.push(oficioId);
          localStorage.setItem(SEEDED_KEY, JSON.stringify(seeded));
        }
      }
    } catch (e) { /* ignore */ }
    try {
      if (global.ArpaBrand?.SETTINGS_CONFIGURED_KEY) {
        localStorage.setItem(global.ArpaBrand.SETTINGS_CONFIGURED_KEY, 'true');
      }
      const logo = await achicarLogo(result.logo || '');
      const extra = {};
      if (result.pais) {
        extra.country = result.pais;
        const cur = global.ArpaPricing?.COUNTRY_PROFILES?.[result.pais]?.currency;
        if (cur) extra.currency = cur;
      }
      global.ArpaBrand?.saveSettings?.(Object.assign({ companyName: result.companyName, logoBase64: logo }, extra));
      if (result.pais) {
        global.ArpaPricing?.renderPriceListSettings?.();
        global.ArpaCatalogo?.invalidateListaCache?.();
        global.ArpaCotizacion?.syncTaxLabels?.();
      }
      global.ArpaBrand?.applyToUI?.();
    } catch (e) {
      console.warn('[arpa-onboarding] primer minuto', e);
    }
    // Desde aquí sigue el mismo camino de siempre (pregunta del catálogo, explicación y entrada).
    onOficioSelected(oficioId);
  }

  function onOficioSelected(oficioId) {
    const id = global.ArpaOficios?.normalizeOficioId?.(oficioId) || oficioId;
    if (id === OFICIO_AUTOMATISMOS) {
      openDemoModal();
      return;
    }
    pendingFinish = { oficioId: id, opts: null };
    openExplainerModal();
  }

  function renderRubroButtons() {
    const container = document.getElementById('onboarding-rubros');
    if (!container) return;
    const oficios = global.ArpaOficios?.getOficiosList?.() || [];
    container.innerHTML = oficios.map((o) => {
      const label = global.ArpaOficios?.getOficioLabel?.(o.id) || o.id;
      const isPrimary = o.id === OFICIO_AUTOMATISMOS;
      return (
        '<button type="button" class="btn-onboarding-rubro' + (isPrimary ? ' primary' : '') + '" ' +
        'data-onboarding-oficio="' + o.id + '" data-i18n="' + o.i18nKey + '">' +
        label +
        '</button>'
      );
    }).join('');
    container.querySelectorAll('[data-onboarding-oficio]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        onOficioSelected(btn.getAttribute('data-onboarding-oficio'));
      });
    });
    if (global.ArpaI18n && typeof global.ArpaI18n.apply === 'function') {
      global.ArpaI18n.apply(global.ArpaI18n.getLang?.() || 'es');
    }
  }

  function initOnboarding() {
    renderRubroButtons();
    document.getElementById('btn-onboarding-demo-yes')?.addEventListener('click', () => {
      pendingFinish = { oficioId: OFICIO_AUTOMATISMOS, opts: { loadDemo: true, goToCatalog: true } };
      openExplainerModal();
    });
    document.getElementById('btn-onboarding-demo-skip')?.addEventListener('click', () => {
      pendingFinish = { oficioId: OFICIO_AUTOMATISMOS, opts: null };
      openExplainerModal();
    });
    document.getElementById('btn-onboarding-otro-continue')?.addEventListener('click', () => {
      if (pendingFinish) {
        finishOnboarding(pendingFinish.oficioId, pendingFinish.opts);
        pendingFinish = null;
      }
    });
  }

  function tryShow() {
    if (!isLicenseReady() || isOnboardingDone()) return false;
    showGate();
    return true;
  }

  global.ArpaOnboarding = {
    ONBOARDING_KEY,
    RUBRO_KEY,
    isOnboardingDone,
    loadDemoCatalog,
    tryShow,
    initOnboarding,
    renderRubroButtons,
    achicarLogo
  };

  document.addEventListener('DOMContentLoaded', () => {
    initOnboarding();
    tryShow();
  });
})(window);

/**
 * Primer minuto — el técnico escribe el nombre de su empresa, pone su logo
 * (foto o iniciales) y ve SU cotización de ejemplo antes de llenar nada.
 * Todo queda en el dispositivo: no llama a ningún servidor.
 */
(function (global) {
  const OVERLAY_ID = 'primer-minuto';
  const NAVY = '#0B1530';
  const NAVY_DOC = '#16284B';
  const GOLD = '#C9A84C';

  const TXT = {
    es: {
      step1_tag: 'Paso 1 de 2 · 10 segundos',
      step1_title: '¿Cómo se llama tu empresa?',
      step1_sub: 'Así va a salir en cada cotización que mandes. Si no tienes empresa, pon tu nombre.',
      name_label: 'Nombre de tu empresa',
      name_ph: 'Ej: Portones Gómez',
      oficio_label: '¿Qué haces?',
      more: 'Más oficios',
      otro: 'Mi oficio no está aquí',
      otro_label: '¿Cómo se llama tu oficio?',
      otro_ph: 'Ej: Vidriería',
      pais_label: '¿En qué país trabajas?',
      next: 'Seguir',
      step2_tag: 'Paso 2 de 2 · último',
      step2_title: 'Ponle tu sello',
      step2_sub: 'Toma una foto de tu logo, o quédate con este que hicimos para ti.',
      photo: 'Tomar foto',
      gallery: 'De la galería',
      see: 'Ver mi cotización',
      magic_tag: 'Listo en {s} segundos',
      magic_title: 'Mira, {name}.',
      magic_title2: 'Así te van a ver.',
      magic_sub: 'Tu cliente recibe esto en su WhatsApp. Con tu nombre. Sin papeles ni Excel.',
      doc: 'COTIZACIÓN',
      example: 'Ejemplo · así queda con tus productos',
      total: 'TOTAL',
      real: 'Hacer una de verdad',
      share: 'Mandármela por WhatsApp',
      made_with: 'Hecho con ARPA Suite',
      back: 'Volver'
    },
    en: {
      step1_tag: 'Step 1 of 2 · 10 seconds',
      step1_title: "What's your business called?",
      step1_sub: "It will appear on every quote you send. No company? Use your own name.",
      name_label: 'Business name',
      name_ph: "E.g. Gomez Gates",
      oficio_label: 'What do you do?',
      more: 'More trades',
      otro: 'My trade is not here',
      otro_label: 'What is your trade called?',
      otro_ph: 'E.g. Glazing',
      pais_label: 'Which country do you work in?',
      next: 'Continue',
      step2_tag: 'Step 2 of 2 · last one',
      step2_title: 'Add your stamp',
      step2_sub: 'Take a photo of your logo, or keep the one we made for you.',
      photo: 'Take photo',
      gallery: 'From gallery',
      see: 'See my quote',
      magic_tag: 'Ready in {s} seconds',
      magic_title: 'Look, {name}.',
      magic_title2: "This is how they'll see you.",
      magic_sub: 'Your client gets this on WhatsApp. With your name. No paper, no Excel.',
      doc: 'QUOTE',
      example: 'Example · this is how it looks with your products',
      total: 'TOTAL',
      real: 'Make a real one',
      share: 'Send it to my WhatsApp',
      made_with: 'Made with ARPA Suite',
      back: 'Back'
    }
  };

  // Ejemplos por oficio (solo para mostrar; no se guardan como cotización). Precios base en pesos
  // colombianos: se pasan a la moneda del país del usuario (México, Perú, Chile, EE. UU.).
  const SAMPLES = {
    automatismos: { es: [['Motor corredizo 600 kg', 2450000], ['Cremallera x 6 m', 330000], ['Instalación y puesta en marcha', 700000]],
      en: [['Sliding gate motor 600 kg', 2450000], ['Rack x 6 m', 330000], ['Installation and setup', 700000]] },
    electricidad: { es: [['Revisión de tablero eléctrico', 180000], ['Cableado y materiales', 620000], ['Mano de obra', 450000]],
      en: [['Electrical panel inspection', 180000], ['Wiring and materials', 620000], ['Labor', 450000]] },
    refrigeracion: { es: [['Mantenimiento aire 12.000 BTU', 180000], ['Recarga de gas', 250000], ['Mano de obra', 150000]],
      en: [['A/C service 12,000 BTU', 180000], ['Gas recharge', 250000], ['Labor', 150000]] },
    cctv: { es: [['Kit 4 cámaras HD', 1150000], ['Cableado y accesorios', 280000], ['Instalación y configuración', 450000]],
      en: [['4 HD camera kit', 1150000], ['Cabling and accessories', 280000], ['Installation and setup', 450000]] },
    plomeria: { es: [['Cambio de llave mezcladora', 220000], ['Tubería y accesorios', 160000], ['Mano de obra', 180000]],
      en: [['Mixer tap replacement', 220000], ['Pipes and fittings', 160000], ['Labor', 180000]] },
    gas: { es: [['Revisión de la instalación de gas', 150000], ['Cambio de regulador y manguera', 190000], ['Mano de obra', 140000]],
      en: [['Gas installation check', 150000], ['Regulator and hose replacement', 190000], ['Labor', 140000]] },
    metalmecanica: { es: [['Cerradura de seguridad', 380000], ['Cambio de guías y bisagras', 210000], ['Mano de obra', 160000]],
      en: [['Security lock', 380000], ['Rails and hinges replacement', 210000], ['Labor', 160000]] },
    solar: { es: [['Panel solar 550 W', 980000], ['Inversor y cableado', 1450000], ['Instalación y puesta en marcha', 900000]],
      en: [['550 W solar panel', 980000], ['Inverter and wiring', 1450000], ['Installation and setup', 900000]] },
    _: { es: [['Visita técnica y diagnóstico', 85000], ['Materiales', 420000], ['Mano de obra', 350000]],
      en: [['Site visit and diagnosis', 85000], ['Materials', 420000], ['Labor', 350000]] }
  };

  // Los 8 oficios más pedidos van a la vista; el resto sale con "Más oficios".
  const MAIN_OFICIOS = ['plomeria', 'electricidad', 'refrigeracion', 'metalmecanica', 'automatismos', 'cctv', 'gas', 'solar'];
  const OTRO = '__otro';
  const OTRO_OFICIO_ID = 'construccion'; // oficio de base para "Mi oficio no está aquí" (sin catálogo)
  const SEEDED_KEY = 'arpa_oficios_seeded';
  const OTRO_NOMBRE_KEY = 'arpa_oficio_otro';
  const SHORT_LABEL = {
    es: { automatismos: 'Puertas y portones', electricidad: 'Electricidad', refrigeracion: 'Aires', cctv: 'Cámaras',
      plomeria: 'Plomería', metalmecanica: 'Cerrajería', gas: 'Gas', solar: 'Energía solar' },
    en: { automatismos: 'Gates and doors', electricidad: 'Electrical', refrigeracion: 'A/C', cctv: 'Cameras',
      plomeria: 'Plumbing', metalmecanica: 'Locksmith', gas: 'Gas', solar: 'Solar' }
  };

  // País → moneda, formato de números y cuánto vale 1 unidad en pesos colombianos.
  const PAISES = {
    MX: { name: 'México', nameEn: 'Mexico', flag: '🇲🇽', locale: 'es-MX', symbol: '$', copPerUnit: 220 },
    CO: { name: 'Colombia', nameEn: 'Colombia', flag: '🇨🇴', locale: 'es-CO', symbol: '$', copPerUnit: 1 },
    PE: { name: 'Perú', nameEn: 'Peru', flag: '🇵🇪', locale: 'es-PE', symbol: 'S/', copPerUnit: 1080 },
    CL: { name: 'Chile', nameEn: 'Chile', flag: '🇨🇱', locale: 'es-CL', symbol: '$', copPerUnit: 4.2 },
    US: { name: 'EE. UU.', nameEn: 'USA', flag: '🇺🇸', locale: 'en-US', symbol: '$', copPerUnit: 4000 }
  };
  const TZ_PAIS = [
    [/^America\/(Mexico_City|Monterrey|Merida|Cancun|Chihuahua|Hermosillo|Mazatlan|Tijuana|Matamoros|Ojinaga|Bahia_Banderas|Ciudad_Juarez)$/, 'MX'],
    [/^America\/Bogota$/, 'CO'],
    [/^America\/Lima$/, 'PE'],
    [/^(America\/Santiago|Pacific\/Easter)$/, 'CL']
  ];

  /** País del usuario: el guardado en Ajustes; si no, la región del idioma (es-MX); si no, la zona horaria. */
  function detectPais() {
    try {
      const saved = global.ArpaBrand?.getSettings?.()?.country;
      if (saved && PAISES[saved] && localStorage.getItem('arpa_pais_elegido') === saved) return saved;
    } catch (e) { /* ignore */ }
    try {
      const lang = String(navigator.language || '');
      const m = lang.match(/[-_]([A-Za-z]{2})$/);
      if (m && PAISES[m[1].toUpperCase()]) return m[1].toUpperCase();
    } catch (e) { /* ignore */ }
    try {
      const tz = (Intl.DateTimeFormat().resolvedOptions() || {}).timeZone || '';
      for (let i = 0; i < TZ_PAIS.length; i += 1) if (TZ_PAIS[i][0].test(tz)) return TZ_PAIS[i][1];
    } catch (e) { /* ignore */ }
    try {
      const prof = global.ArpaPricing?.getCountryProfile?.();
      if (prof && PAISES[prof.code]) return prof.code;
    } catch (e) { /* ignore */ }
    return 'CO';
  }

  /** Precio de ejemplo en la moneda del país, redondo (no 11.136,36). */
  function priceFor(cop, pais) {
    const p = PAISES[pais] || PAISES.CO;
    const v = cop / p.copPerUnit;
    if (pais === 'CO') return Math.round(v);
    if (pais === 'US') return v < 100 ? Math.round(v / 5) * 5 : Math.round(v / 10) * 10;
    if (pais === 'CL') return Math.round(v / 1000) * 1000;
    return v < 1000 ? Math.round(v / 10) * 10 : Math.round(v / 50) * 50;
  }

  /** Dinero con el símbolo y los puntos/comas del país: CO $ 2.450.000 · MX $ 11,150 · PE S/ 2,270. */
  function formatMoney(n, pais) {
    const p = PAISES[pais] || PAISES.CO;
    let txt;
    try { txt = Math.round(n).toLocaleString(p.locale, { maximumFractionDigits: 0 }); } catch (e) { txt = String(Math.round(n)); }
    // es-CO/es-CL con 4 cifras no lleva punto en algunos motores: se pone siempre.
    if ((pais === 'CO' || pais === 'CL') && /^\d{4,}$/.test(txt)) txt = txt.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return p.symbol + ' ' + txt;
  }

  /** Líneas del ejemplo ya en la moneda del país: [[texto, precio], ...]. */
  function buildSample(oficioId, pais, lng) {
    const set = SAMPLES[oficioId] || SAMPLES._;
    const items = set[lng] || set.es;
    return items.map((it) => [it[0], priceFor(it[1], pais)]);
  }

  const state = { step: 1, name: '', oficio: '', otroNombre: '', pais: '', logo: '', logoIsPhoto: false, startedAt: 0, onDone: null, showAll: false };

  function lang() {
    const l = global.ArpaI18n?.getLang?.() || 'es';
    return l === 'en' ? 'en' : 'es';
  }
  function t(key, vars) {
    let s = (TXT[lang()] || TXT.es)[key] || TXT.es[key] || key;
    if (vars) Object.keys(vars).forEach((k) => { s = s.replace('{' + k + '}', vars[k]); });
    return s;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function money(n) {
    return formatMoney(n, state.pais || detectPais());
  }
  function initials(name) {
    const words = String(name || '').trim().split(/\s+/).filter(Boolean);
    const ini = words.slice(0, 2).map((w) => w[0]).join('') || 'AS';
    return ini.toUpperCase();
  }
  function oficioLabel(id) {
    if (id === OTRO) return state.otroNombre.trim() || t('otro');
    return (SHORT_LABEL[lang()] || {})[id] || global.ArpaOficios?.getOficioLabel?.(id) || id;
  }
  function sampleFor(id) {
    return buildSample(id === OTRO ? '_' : id, state.pais || detectPais(), lang());
  }

  function initialsLogo(name) {
    try {
      const c = document.createElement('canvas');
      c.width = 320; c.height = 320;
      const g = c.getContext('2d');
      g.fillStyle = GOLD;
      if (g.roundRect) { g.beginPath(); g.roundRect(0, 0, 320, 320, 72); g.fill(); } else { g.fillRect(0, 0, 320, 320); }
      g.fillStyle = NAVY;
      g.font = '800 132px system-ui, -apple-system, "Segoe UI", sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(initials(name), 160, 172);
      return c.toDataURL('image/png');
    } catch (e) {
      return '';
    }
  }

  function readPhoto(file) {
    return new Promise((resolve) => {
      if (!file) return resolve('');
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const max = 400;
          const k = Math.min(1, max / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
          const g = c.getContext('2d');
          g.fillStyle = '#FFFFFF';
          g.fillRect(0, 0, c.width, c.height);
          g.drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL('image/jpeg', 0.86));
        };
        img.onerror = () => resolve('');
        img.src = reader.result;
      };
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
    });
  }

  function injectStyles() {
    if (document.getElementById('primer-minuto-css')) return;
    const css = `
#primer-minuto{position:fixed;inset:0;z-index:100000;background:${NAVY};color:#fff;overflow-y:auto;-webkit-overflow-scrolling:touch;font-family:inherit}
#primer-minuto *{box-sizing:border-box}
.pm-wrap{max-width:440px;min-height:100%;margin:0 auto;padding:24px 22px 28px;display:flex;flex-direction:column;gap:26px}
.pm-bars{display:flex;gap:8px}.pm-bars span{flex:1;height:4px;border-radius:2px;background:#22335E}.pm-bars span.on{background:${GOLD}}
.pm-tag{font-size:14px;font-weight:700;color:#E2C46B;margin:0 0 10px}
.pm-title{font-size:32px;line-height:1.1;font-weight:800;letter-spacing:-.02em;margin:0 0 10px}
.pm-sub{font-size:15px;line-height:1.5;color:#B7C1D8;margin:0}
.pm-label{display:block;font-size:13px;color:#B7C1D8;font-weight:600;margin-bottom:10px}
.pm-input{width:100%;height:62px;border-radius:16px;border:2px solid #2E4370;background:#13204A;color:#fff;font-family:inherit;font-weight:800;font-size:22px;padding:0 18px;outline:none}
.pm-input:focus{border-color:${GOLD}}
.pm-chips{display:flex;flex-wrap:wrap;gap:8px}
.pm-chip{min-height:44px;padding:0 16px;border-radius:999px;border:1px solid #2E4370;background:transparent;color:#fff;font-family:inherit;font-weight:600;font-size:14px;cursor:pointer}
.pm-chip.on{background:${GOLD};border-color:${GOLD};color:${NAVY};font-weight:700}
.pm-spacer{flex:1}
.pm-foot{position:sticky;bottom:0;z-index:2;margin:auto -22px -28px;padding:18px 22px calc(20px + env(safe-area-inset-bottom,0px));background:linear-gradient(to top,${NAVY} 72%,rgba(11,21,48,0));display:flex;flex-direction:column;gap:10px}
.pm-otro{margin-top:12px}
.pm-btn{width:100%;min-height:58px;border-radius:16px;border:none;background:${GOLD};color:${NAVY};font-family:inherit;font-weight:800;font-size:16px;display:flex;align-items:center;justify-content:center;gap:10px;cursor:pointer;box-shadow:0 10px 30px rgba(201,168,76,.3)}
.pm-btn:disabled{opacity:.4;box-shadow:none;cursor:default}
.pm-btn2{width:100%;min-height:50px;border-radius:14px;border:1px solid #2E4370;background:transparent;color:#fff;font-family:inherit;font-weight:700;font-size:14px;display:flex;align-items:center;justify-content:center;gap:8px;cursor:pointer}
.pm-link{background:none;border:none;color:#B7C1D8;font-family:inherit;font-weight:600;font-size:14px;padding:10px;cursor:pointer;align-self:center}
.pm-logo{display:flex;flex-direction:column;align-items:center;gap:12px;padding:8px 0}
.pm-logo img{width:150px;height:150px;border-radius:36px;object-fit:contain;background:#fff;box-shadow:0 0 0 10px rgba(201,168,76,.14),0 24px 50px rgba(201,168,76,.28)}
.pm-logo b{font-size:20px}.pm-logo small{font-size:13px;color:#B7C1D8}
.pm-grid2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.pm-pick{min-height:88px;border-radius:16px;border:1px solid #2E4370;background:#13204A;color:#fff;font-family:inherit;font-weight:700;font-size:14px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;cursor:pointer;position:relative;overflow:hidden}
.pm-pick input{position:absolute;inset:0;opacity:0;cursor:pointer}
.pm-center{text-align:center}
.pm-doc{background:#fff;color:${NAVY_DOC};border-radius:12px;overflow:hidden;box-shadow:0 0 0 1px rgba(201,168,76,.5),0 30px 70px rgba(0,0,0,.5),0 0 60px rgba(201,168,76,.22)}
.pm-doc-h{background:${NAVY_DOC};padding:16px;display:flex;align-items:center;gap:12px}
.pm-doc-h img{width:46px;height:46px;border-radius:12px;object-fit:contain;background:#fff}
.pm-doc-h .n{flex:1;min-width:0;color:#fff;font-size:14px;font-weight:800;text-transform:uppercase;overflow-wrap:anywhere}
.pm-doc-h .k{color:#E2C46B;font-size:10px;font-weight:800;letter-spacing:.08em}
.pm-doc-b{padding:14px 16px;display:flex;flex-direction:column;gap:10px}
.pm-doc-b .ex{font-size:11px;color:#6A7489}
.pm-row{display:flex;justify-content:space-between;gap:10px;font-size:13px;padding:8px 0;border-bottom:1px solid #EEF0F4}.pm-row b{white-space:nowrap}
.pm-total{background:${NAVY_DOC};border-radius:8px;padding:11px 12px;display:flex;justify-content:space-between;align-items:center}
.pm-total span{color:#AEB8CC;font-size:11px;font-weight:800;letter-spacing:.08em}.pm-total b{color:#E2C46B;font-size:20px}
.pm-actions{display:flex;flex-direction:column;gap:10px}
`;
    const st = document.createElement('style');
    st.id = 'primer-minuto-css';
    st.textContent = css;
    document.head.appendChild(st);
  }

  const ICON_ARROW = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  const ICON_CAM = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#E2C46B" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>';
  const ICON_IMG = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#E2C46B" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1.5"/><path d="M20 15l-5-5-9 9"/></svg>';
  const ICON_SEND = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#E2C46B" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4z"/></svg>';

  function bars(n) {
    return '<div class="pm-bars" aria-hidden="true">' + [1, 2, 3].map((i) => '<span class="' + (i <= n ? 'on' : '') + '"></span>').join('') + '</div>';
  }

  function renderStep1() {
    const all = global.ArpaOficios?.getOficiosList?.() || [];
    const ids = MAIN_OFICIOS.filter((id) => all.some((o) => o.id === id));
    if (state.showAll) all.forEach((o) => { if (!ids.includes(o.id)) ids.push(o.id); });
    const chip = (id, label, extra) => '<button type="button" class="pm-chip' + (state.oficio === id ? ' on' : '') + '" data-pm-oficio="' + esc(id) + '"' + (extra || '') + '>' + esc(label) + '</button>';
    const chips = ids.map((id) => chip(id, oficioLabel(id))).join('')
      + (state.showAll ? '' : '<button type="button" class="pm-chip" data-pm-more="1">' + esc(t('more')) + '</button>')
      + chip(OTRO, t('otro'));
    const otro = state.oficio === OTRO
      ? '<div class="pm-otro"><label class="pm-label" for="pm-otro">' + esc(t('otro_label')) + '</label><input class="pm-input" id="pm-otro" type="text" maxlength="40" placeholder="' + esc(t('otro_ph')) + '" value="' + esc(state.otroNombre) + '"></div>'
      : '';
    const en = lang() === 'en';
    const paises = Object.keys(PAISES).map((c) => '<button type="button" class="pm-chip' + (state.pais === c ? ' on' : '') + '" data-pm-pais="' + c + '">' + PAISES[c].flag + ' ' + esc(en ? PAISES[c].nameEn : PAISES[c].name) + '</button>').join('');
    return bars(1)
      + '<div><p class="pm-tag">' + esc(t('step1_tag')) + '</p><h1 class="pm-title" id="pm-title">' + esc(t('step1_title')) + '</h1><p class="pm-sub">' + esc(t('step1_sub')) + '</p></div>'
      + '<div><label class="pm-label" for="pm-name">' + esc(t('name_label')) + '</label><input class="pm-input" id="pm-name" type="text" autocomplete="organization" maxlength="60" placeholder="' + esc(t('name_ph')) + '" value="' + esc(state.name) + '"></div>'
      + '<div><span class="pm-label">' + esc(t('pais_label')) + '</span><div class="pm-chips">' + paises + '</div></div>'
      + '<div><span class="pm-label">' + esc(t('oficio_label')) + '</span><div class="pm-chips">' + chips + '</div>' + otro + '</div>'
      + '<div class="pm-spacer"></div>'
      + '<div class="pm-foot"><button type="button" class="pm-btn" id="pm-next1"' + (canNext1() ? '' : ' disabled') + '>' + esc(t('next')) + ICON_ARROW + '</button></div>';
  }

  function renderStep2() {
    return bars(2)
      + '<div><p class="pm-tag">' + esc(t('step2_tag')) + '</p><h1 class="pm-title" id="pm-title">' + esc(t('step2_title')) + '</h1><p class="pm-sub">' + esc(t('step2_sub')) + '</p></div>'
      + '<div class="pm-logo"><img src="' + esc(state.logo) + '" alt=""><b>' + esc(state.name) + '</b><small>' + esc(oficioLabel(state.oficio)) + '</small></div>'
      + '<div class="pm-grid2">'
      + '<label class="pm-pick">' + ICON_CAM + esc(t('photo')) + '<input type="file" accept="image/*" capture="environment" data-pm-file="1"></label>'
      + '<label class="pm-pick">' + ICON_IMG + esc(t('gallery')) + '<input type="file" accept="image/png,image/jpeg,image/webp" data-pm-file="1"></label>'
      + '</div>'
      + '<div class="pm-spacer"></div>'
      + '<div class="pm-foot"><button type="button" class="pm-btn" id="pm-next2">' + esc(t('see')) + ICON_ARROW + '</button>'
      + '<button type="button" class="pm-link" id="pm-back">' + esc(t('back')) + '</button></div>';
  }

  function renderStep3() {
    const items = sampleFor(state.oficio);
    const total = items.reduce((a, it) => a + it[1], 0);
    const secs = Math.max(12, Math.min(59, Math.round((Date.now() - state.startedAt) / 1000)));
    return bars(3)
      + '<div class="pm-center"><p class="pm-tag">' + esc(t('magic_tag', { s: secs })) + '</p><h1 class="pm-title" id="pm-title">' + esc(t('magic_title', { name: state.name })) + '<br>' + esc(t('magic_title2')) + '</h1></div>'
      + '<div class="pm-doc"><div class="pm-doc-h"><img src="' + esc(state.logo) + '" alt=""><span class="n">' + esc(state.name) + '</span><span class="k">' + esc(t('doc')) + '</span></div>'
      + '<div class="pm-doc-b"><span class="ex">' + esc(t('example')) + '</span>'
      + items.map((it) => '<div class="pm-row"><span>' + esc(it[0]) + '</span><b>' + money(it[1]) + '</b></div>').join('')
      + '<div class="pm-total"><span>' + esc(t('total')) + '</span><b>' + money(total) + '</b></div></div></div>'
      + '<p class="pm-sub pm-center">' + esc(t('magic_sub')) + '</p>'
      + '<div class="pm-spacer"></div>'
      + '<div class="pm-foot"><button type="button" class="pm-btn" id="pm-done">' + esc(t('real')) + ICON_ARROW + '</button>'
      + '<button type="button" class="pm-btn2" id="pm-share">' + ICON_SEND + esc(t('share')) + '</button></div>';
  }

  function canNext1() {
    if (state.oficio === OTRO && state.otroNombre.trim().length < 2) return false;
    return state.name.trim().length >= 2 && Boolean(state.oficio);
  }

  function render() {
    const el = document.getElementById(OVERLAY_ID);
    if (!el) return;
    const html = state.step === 1 ? renderStep1() : state.step === 2 ? renderStep2() : renderStep3();
    el.innerHTML = '<div class="pm-wrap">' + html + '</div>';
    el.scrollTop = 0;
    bind(el);
  }

  function bind(el) {
    const name = el.querySelector('#pm-name');
    if (name) {
      name.addEventListener('input', () => {
        state.name = name.value;
        const b = el.querySelector('#pm-next1');
        if (b) b.disabled = !canNext1();
      });
      name.addEventListener('keydown', (e) => { if (e.key === 'Enter') name.blur(); });
    }
    const otroInp = el.querySelector('#pm-otro');
    if (otroInp) {
      otroInp.addEventListener('input', () => {
        state.otroNombre = otroInp.value;
        const b = el.querySelector('#pm-next1');
        if (b) b.disabled = !canNext1();
      });
      otroInp.addEventListener('keydown', (e) => { if (e.key === 'Enter') otroInp.blur(); });
    }
    el.querySelectorAll('[data-pm-oficio]').forEach((b) => b.addEventListener('click', () => {
      const antes = state.oficio;
      state.oficio = b.getAttribute('data-pm-oficio');
      if (state.oficio === OTRO || antes === OTRO) {
        // Guarda lo que ya escribió en el nombre antes de volver a dibujar.
        const nm = el.querySelector('#pm-name');
        if (nm) state.name = nm.value;
        render();
        if (state.oficio === OTRO) el.querySelector('#pm-otro')?.focus();
        return;
      }
      el.querySelectorAll('[data-pm-oficio]').forEach((x) => x.classList.toggle('on', x === b));
      const n = el.querySelector('#pm-next1');
      if (n) n.disabled = !canNext1();
    }));
    el.querySelectorAll('[data-pm-pais]').forEach((b) => b.addEventListener('click', () => {
      state.pais = b.getAttribute('data-pm-pais');
      el.querySelectorAll('[data-pm-pais]').forEach((x) => x.classList.toggle('on', x === b));
    }));
    el.querySelector('[data-pm-more]')?.addEventListener('click', () => {
      const nm = el.querySelector('#pm-name');
      if (nm) state.name = nm.value;
      state.showAll = true; render();
    });
    el.querySelector('#pm-next1')?.addEventListener('click', () => {
      if (!canNext1()) return;
      state.name = state.name.trim();
      if (!state.logoIsPhoto) state.logo = initialsLogo(state.name);
      state.step = 2; render();
    });
    el.querySelectorAll('[data-pm-file]').forEach((inp) => inp.addEventListener('change', async () => {
      const data = await readPhoto(inp.files && inp.files[0]);
      if (data) { state.logo = data; state.logoIsPhoto = true; render(); }
    }));
    el.querySelector('#pm-back')?.addEventListener('click', () => { state.step = 1; render(); });
    el.querySelector('#pm-next2')?.addEventListener('click', () => { state.step = 3; render(); });
    el.querySelector('#pm-share')?.addEventListener('click', shareImage);
    el.querySelector('#pm-done')?.addEventListener('click', done);
  }

  function loadImg(src) {
    return new Promise((resolve) => {
      if (!src) return resolve(null);
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => resolve(null);
      i.src = src;
    });
  }

  async function buildShareBlob() {
    const W = 1080, H = 1350;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    const font = (w, s) => w + ' ' + s + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    g.fillStyle = '#F3F4F8'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#FFFFFF'; g.fillRect(60, 60, W - 120, H - 120);
    g.fillStyle = NAVY_DOC; g.fillRect(60, 60, W - 120, 220);
    const logo = await loadImg(state.logo);
    if (logo) { g.fillStyle = '#FFFFFF'; g.fillRect(100, 100, 140, 140); g.drawImage(logo, 100, 100, 140, 140); }
    g.fillStyle = '#FFFFFF'; g.font = font(800, 46);
    g.fillText(String(state.name).toUpperCase().slice(0, 28), 270, 165);
    g.fillStyle = '#E2C46B'; g.font = font(800, 30);
    g.fillText(t('doc'), 270, 220);
    const items = sampleFor(state.oficio);
    let y = 380;
    g.font = font(500, 26); g.fillStyle = '#6A7489';
    g.fillText(t('example'), 110, 340);
    items.forEach((it) => {
      g.fillStyle = NAVY_DOC; g.font = font(500, 36);
      g.fillText(it[0], 110, y + 40);
      g.font = font(800, 36); g.textAlign = 'right';
      g.fillText(money(it[1]), W - 110, y + 40);
      g.textAlign = 'left';
      g.fillStyle = '#EEF0F4'; g.fillRect(110, y + 70, W - 220, 3);
      y += 110;
    });
    const total = items.reduce((a, it) => a + it[1], 0);
    g.fillStyle = NAVY_DOC; g.fillRect(110, y + 30, W - 220, 130);
    g.fillStyle = '#AEB8CC'; g.font = font(800, 30); g.fillText(t('total'), 150, y + 108);
    g.fillStyle = '#E2C46B'; g.font = font(800, 56); g.textAlign = 'right';
    g.fillText(money(total), W - 150, y + 115); g.textAlign = 'left';
    g.fillStyle = '#6A7489'; g.font = font(600, 28); g.textAlign = 'center';
    g.fillText(t('made_with'), W / 2, H - 110); g.textAlign = 'left';
    return new Promise((resolve) => c.toBlob((b) => resolve(b), 'image/png'));
  }

  async function shareImage() {
    try {
      const blob = await buildShareBlob();
      if (!blob) return;
      const fileName = 'cotizacion-' + (state.name || 'arpa').toLowerCase().replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') + '.png';
      const file = new File([blob], fileName, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: state.name });
        return;
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = fileName;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    } catch (e) {
      if (e && e.name === 'AbortError') return;
      console.warn('[primer-minuto] share', e);
    }
  }

  function close() {
    document.getElementById(OVERLAY_ID)?.remove();
  }

  function done() {
    const cb = state.onDone;
    const esOtro = state.oficio === OTRO;
    const result = {
      companyName: state.name.trim(),
      oficioId: esOtro ? OTRO_OFICIO_ID : state.oficio,
      oficioOtro: esOtro ? state.otroNombre.trim() : '',
      pais: state.pais || detectPais(),
      logo: state.logo
    };
    close();
    if (typeof cb === 'function') cb(result);
  }

  function open(onDone) {
    try {
      if (document.getElementById(OVERLAY_ID)) return true;
      injectStyles();
      state.step = 1; state.onDone = onDone; state.startedAt = Date.now();
      if (!state.pais) state.pais = detectPais();
      const el = document.createElement('div');
      el.id = OVERLAY_ID;
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-modal', 'true');
      el.setAttribute('aria-labelledby', 'pm-title');
      document.body.appendChild(el);
      render();
      return true;
    } catch (e) {
      console.warn('[primer-minuto] open', e);
      close();
      return false;
    }
  }

  global.ArpaPrimerMinuto = { open, close, _test: { buildSample, formatMoney, priceFor, detectPais, PAISES, MAIN_OFICIOS } };
})(window);

/**
 * Primera experiencia — la cotización se hace sin estorbos:
 *  1) "Guardar PDF" y "Enviar por WhatsApp" quedan fijos abajo, siempre a la vista.
 *  2) Datos bancarios, observaciones, garantía y firmas salen plegados (opcionales) en pantalla;
 *     al sacar el PDF siempre se ven completos.
 *  3) Mide cuánto tarda cada técnico en llegar a su primer documento (evento arpa_trial_doc_saved).
 * Todo se hace desde aquí para no tocar los archivos protegidos (index.html, arpa-cotizacion.js...).
 */
(function (global) {
  'use strict';

  const T0_KEY = 'arpa_pe_t0';
  const PRIMER_PDF_KEY = 'arpa_pe_primer_pdf';
  const STYLE_ID = 'primera-experiencia-css';

  const FOLDS = [
    { id: 'cot-obs-section', es: 'Observaciones', en: 'Notes', open: () => Boolean(document.getElementById('cot-obs')?.value?.trim()) },
    { id: 'cot-garantia-section', es: 'Garantía', en: 'Warranty' },
    { id: 'cot-aprobacion-section', es: 'Firmas', en: 'Signatures' },
    { bankOf: 'brand-bank-block', es: 'Datos bancarios', en: 'Bank details' },
    { bankOf: 'brand-bank-block-formato', es: 'Datos bancarios', en: 'Bank details' }
  ];

  function lang() {
    return (global.ArpaI18n?.getLang?.() || 'es') === 'en' ? 'en' : 'es';
  }

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const css = `
#pdf-actions-cot,#pdf-actions-formato{min-height:150px;padding:0 !important;border-top:0 !important}
#pdf-actions-formato{min-height:70px}
#pdf-actions-cot .pdf-actions-stack,#pdf-actions-formato .pdf-actions-stack{position:fixed;left:50%;transform:translateX(-50%);bottom:var(--pe-nav,57px);width:100%;max-width:760px;z-index:60;box-sizing:border-box;background:var(--bg,#fff);padding:10px 16px 10px;box-shadow:0 -8px 20px rgba(0,0,0,.16);display:grid;grid-template-columns:1fr 1fr;gap:8px}
#pdf-actions-cot .pdf-actions-stack>button,#pdf-actions-formato .pdf-actions-stack>button{margin:0;min-height:50px}
#pdf-actions-cot .pdf-actions-stack>button:nth-child(n+3){grid-column:1/-1;min-height:38px;font-size:13px}
#pdf-actions-formato .pdf-actions-stack>button:only-child{grid-column:1/-1}
.pe-fold-toggle{width:100%;min-height:46px;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:0 14px;border-radius:10px;border:1px dashed var(--border,#c9cfdd);background:transparent;color:inherit;font:inherit;font-weight:700;font-size:14px;cursor:pointer;text-align:left}
.pe-fold-toggle small{font-weight:500;opacity:.65;font-size:12px}
.pe-fold-toggle .pe-chev{font-size:18px;line-height:1}
@media screen{
  body:not(.is-printing):not(.cot-pdf-fixed-width) .pe-fold:not(.pe-open)>*:not(.pe-fold-toggle){display:none !important}
  body:not(.is-printing):not(.cot-pdf-fixed-width) .pe-fold>.section-title{display:none !important}
}
body.is-printing .pe-fold-toggle,body.cot-pdf-fixed-width .pe-fold-toggle{display:none !important}
@media print{.pe-fold-toggle{display:none !important}#pdf-actions-cot .pdf-actions-stack,#pdf-actions-formato .pdf-actions-stack{position:static;transform:none;box-shadow:none}}
`;
    const st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent = css;
    document.head.appendChild(st);
  }

  function labelFor(def) {
    return def[lang()] || def.es;
  }

  function setToggleState(sec, btn, def) {
    const open = sec.classList.contains('pe-open');
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    btn.innerHTML = '<span>' + labelFor(def) + ' <small>· ' + (lang() === 'en' ? 'optional' : 'opcional') + '</small></span><span class="pe-chev" aria-hidden="true">' + (open ? '−' : '+') + '</span>';
  }

  function foldSection(sec, def) {
    if (!sec || sec.classList.contains('pe-fold')) return;
    sec.classList.add('pe-fold');
    if (typeof def.open === 'function' && def.open()) sec.classList.add('pe-open');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pe-fold-toggle no-print';
    btn.addEventListener('click', () => {
      sec.classList.toggle('pe-open');
      setToggleState(sec, btn, def);
    });
    sec.insertBefore(btn, sec.firstChild);
    setToggleState(sec, btn, def);
  }

  function initFolds() {
    FOLDS.forEach((def) => {
      const el = document.getElementById(def.id || def.bankOf);
      if (!el) return;
      foldSection(def.id ? el : el.closest('.section'), def);
    });
  }

  function readT0() {
    try {
      const v = Number(localStorage.getItem(T0_KEY));
      if (v > 0) return v;
      // Respaldo: el id de la prueba lleva la hora de inicio (t-<milisegundos>-xxxxxx).
      const m = String(localStorage.getItem('arpa_trial_id') || '').match(/^t-(\d{12,})-/);
      return m ? Number(m[1]) : 0;
    } catch (e) {
      return 0;
    }
  }

  /** Marca la hora en que el técnico abrió la app por primera vez (una sola vez). */
  function markStart() {
    try {
      if (!localStorage.getItem(T0_KEY)) localStorage.setItem(T0_KEY, String(Date.now()));
    } catch (e) { /* ignore */ }
  }

  /** Guarda en cuántos minutos llegó al primer documento. Solo la primera vez. */
  function recordFirstDoc(docType, now) {
    try {
      if (localStorage.getItem(PRIMER_PDF_KEY)) return null;
      // Quien ya había guardado un documento antes de esta medición no cuenta (sus minutos serían falsos).
      if (localStorage.getItem('arpa_trial_doc_saved') === 'true') return null;
      const t0 = readT0();
      const ts = now || Date.now();
      const seg = t0 ? Math.max(0, Math.round((ts - t0) / 1000)) : null;
      const rec = {
        seg,
        min: seg == null ? null : Math.round(seg / 6) / 10,
        tipo: docType || '',
        en3: seg == null ? null : seg <= 180,
        pais: localStorage.getItem('arpa_trial_pais') || localStorage.getItem('arpa_pais_elegido') || '',
        oficio: localStorage.getItem('arpa_rubro') || '',
        trialId: localStorage.getItem('arpa_trial_id') || '',
        ts
      };
      localStorage.setItem(PRIMER_PDF_KEY, JSON.stringify(rec));
      try { global.dispatchEvent(new CustomEvent('arpa-primer-pdf', { detail: rec })); } catch (e) { /* ignore */ }
      return rec;
    } catch (e) {
      return null;
    }
  }

  function getMedicion() {
    try { return JSON.parse(localStorage.getItem(PRIMER_PDF_KEY) || 'null'); } catch (e) { return null; }
  }

  function wrapTrialCapture() {
    const tc = global.ArpaTrialCapture;
    if (!tc || typeof tc.onDocumentSaved !== 'function' || tc.__peWrapped) return;
    const original = tc.onDocumentSaved;
    tc.__peWrapped = true;
    tc.onDocumentSaved = function (docType) {
      recordFirstDoc(docType);
      return original.apply(this, arguments);
    };
  }

  /** La barra de abajo de la app (OT, Cotización...) tapa lo que queda pegado al borde: se mide su alto. */
  function syncNavHeight() {
    try {
      const nav = document.querySelector('.main-menu');
      const h = nav ? Math.round(nav.getBoundingClientRect().height) : 0;
      document.documentElement.style.setProperty('--pe-nav', (h > 0 && h < 140 ? h : 57) + 'px');
    } catch (e) { /* ignore */ }
  }

  function init() {
    injectStyles();
    syncNavHeight();
    global.addEventListener('resize', syncNavHeight);
    markStart();
    wrapTrialCapture();
    initFolds();
  }

  global.ArpaPrimeraExperiencia = { init, initFolds, recordFirstDoc, getMedicion, markStart, PRIMER_PDF_KEY, T0_KEY };

  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('DOMContentLoaded', init);
  }
})(window);
