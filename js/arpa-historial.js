/**
 * Historial de servicios (localStorage)
 */
(function (global) {
  const STORAGE_KEY = 'arpa_suite_servicio_historial';
  const CLIENTES_KEY = 'arpa_suite_clientes';
  const MAX_RECORDS = 200;
  function formatFechaLegible(fechaStr) {
    if (!fechaStr) return '—';
    var d = new Date(fechaStr);
    if (!isNaN(d.getTime())) {
      return String(d.getDate()).padStart(2,'0') + '/' +
             String(d.getMonth()+1).padStart(2,'0') + '/' +
             d.getFullYear();
    }
    return fechaStr;
  }
  const TIPO_LABEL = {
    instalacion: 'Instalación',
    mantenimiento: 'Mantenimiento',
    reparacion: 'Reparación'
  };
  const DOC_META = {
    formato: { icon: '📋', label: 'Formato de Servicio', className: 'historial-doc-formato' },
    cotizacion: { icon: '💰', label: 'Cotización', className: 'historial-doc-cotizacion' },
    'cuenta-cobro': { icon: '🧾', label: 'Cuenta de Cobro', className: 'historial-doc-cuenta-cobro' }
  };
  function getRecords() {
    try {
      const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      return Array.isArray(data) ? data : [];
    } catch (e) {
      return [];
    }
  }
  /**
   * Plan PYME: el técnico solo ve sus informes de trabajo (Formato de Servicio) y nunca montos.
   * Solo filtra lo que se muestra; no borra nada guardado en el celular.
   */
  function isTechnician() {
    return !!(global.ArpaLicense && typeof global.ArpaLicense.isTechnicianRole === 'function' && global.ArpaLicense.isTechnicianRole());
  }
  function getVisibleRecords() {
    const records = getRecords();
    if (!isTechnician()) return records;
    return records
      .filter(function (r) { return inferModulo(r) === 'formato'; })
      .map(function (r) { const c = Object.assign({}, r); delete c.total; return c; });
  }
  function isQuotaError(e) {
    return !!(e && (e.name === 'QuotaExceededError' || e.code === 22 || e.code === 1014));
  }
  function stripFotosFromSnapshot(record) {
    if (!record || !record.fullSnapshot || typeof record.fullSnapshot !== 'object') return record;
    const next = Object.assign({}, record, {
      fullSnapshot: Object.assign({}, record.fullSnapshot)
    });
    delete next.fullSnapshot.fotosAntes;
    delete next.fullSnapshot.fotosDespues;
    delete next.fullSnapshot[PLACA_KEY];
    global.ArpaChecklistNtc?.stripPhotos?.(next.fullSnapshot);
    return next;
  }
  // ── Fotos del formato en el dispositivo (IndexedDB) ──────────────────────
  // localStorage tiene ~5 MB: con varios formatos con fotos se llenaba y el
  // Historial guardaba el documento SIN fotos (AP-031, 16-nov-2026). Ahora las
  // fotos van a IndexedDB (mucho más espacio) y el registro solo guarda la marca
  // _fotosEnDispositivo. La nube nunca lleva fotos: se buscan aquí por id o por
  // número. Sin IndexedDB todo sigue como antes (fotos dentro del registro).
  // Foto de la placa del equipo (campo del formulario que pone js/arpa-informe-hoja.js, 27-nov).
  const PLACA_KEY = 'formato-foto-placa';
  const FOTOS_DB = 'arpa_suite_fotos';
  const FOTOS_STORE = 'fotos';
  let fotosDbPromise = null;
  function fotosDbDisponible() {
    try { return !!global.indexedDB; } catch (e) { return false; }
  }
  function abrirFotosDb() {
    if (!fotosDbDisponible()) return Promise.reject(new Error('sin IndexedDB'));
    if (!fotosDbPromise) {
      fotosDbPromise = new Promise((resolve, reject) => {
        let req;
        try { req = global.indexedDB.open(FOTOS_DB, 1); } catch (e) { reject(e); return; }
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(FOTOS_STORE)) db.createObjectStore(FOTOS_STORE);
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      }).catch((e) => { fotosDbPromise = null; throw e; });
    }
    return fotosDbPromise;
  }
  /** Corre fn(store) en una transacción; fn puede devolver una promesa con el resultado. */
  function fotosTx(mode, fn) {
    return abrirFotosDb().then((db) => new Promise((resolve, reject) => {
      const tx = db.transaction(FOTOS_STORE, mode);
      let result;
      Promise.resolve(fn(tx.objectStore(FOTOS_STORE))).then((r) => { result = r; });
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    }));
  }
  function fotosKeyId(id) { return 'id:' + id; }
  function fotosKeyNumero(numero) { return 'formato:' + String(numero || '').trim().toUpperCase(); }
  function esFoto(v) { return typeof v === 'string' && v.indexOf('data:image/') === 0; }
  /** Saca las fotos de un snapshot del formato: { snapshot sin fotos, fotos }, o null si no tiene. */
  function separarFotos(snapshot) {
    if (!snapshot || typeof snapshot !== 'object') return null;
    const antes = Array.isArray(snapshot.fotosAntes) ? snapshot.fotosAntes.filter(esFoto) : [];
    const despues = Array.isArray(snapshot.fotosDespues) ? snapshot.fotosDespues.filter(esFoto) : [];
    const ntc = {};
    const items = snapshot._checklistNtc && snapshot._checklistNtc.items;
    if (items && typeof items === 'object') {
      Object.keys(items).forEach((k) => { if (items[k] && esFoto(items[k].foto)) ntc[k] = items[k].foto; });
    }
    const placa = esFoto(snapshot[PLACA_KEY]) ? snapshot[PLACA_KEY] : '';
    if (!antes.length && !despues.length && !placa && !Object.keys(ntc).length) return null;
    const limpio = Object.assign({}, snapshot, { fotosAntes: [], fotosDespues: [] });
    if (placa) limpio[PLACA_KEY] = '';
    if (Object.keys(ntc).length) {
      const nuevosItems = {};
      Object.keys(items).forEach((k) => {
        nuevosItems[k] = ntc[k] ? Object.assign({}, items[k], { foto: '' }) : items[k];
      });
      limpio._checklistNtc = Object.assign({}, snapshot._checklistNtc, { items: nuevosItems });
    }
    return { snapshot: limpio, fotos: placa ? { antes, despues, ntc, placa } : { antes, despues, ntc } };
  }
  /** Devuelve las fotos a una copia del snapshot (no pisa fotos que ya tenga). */
  function unirFotos(snapshot, fotos) {
    if (!snapshot || !fotos) return snapshot;
    const tiene = (arr) => Array.isArray(arr) && arr.some(esFoto);
    const out = Object.assign({}, snapshot, {
      fotosAntes: tiene(snapshot.fotosAntes) ? snapshot.fotosAntes : (fotos.antes || []).slice(),
      fotosDespues: tiene(snapshot.fotosDespues) ? snapshot.fotosDespues : (fotos.despues || []).slice()
    });
    if (esFoto(fotos.placa) && !esFoto(snapshot[PLACA_KEY])) out[PLACA_KEY] = fotos.placa;
    const ntc = fotos.ntc || {};
    const items = snapshot._checklistNtc && snapshot._checklistNtc.items;
    if (items && Object.keys(ntc).length) {
      const nuevosItems = {};
      Object.keys(items).forEach((k) => {
        nuevosItems[k] = ntc[k] && !esFoto(items[k] && items[k].foto)
          ? Object.assign({}, items[k], { foto: ntc[k] }) : items[k];
      });
      out._checklistNtc = Object.assign({}, snapshot._checklistNtc, { items: nuevosItems });
    }
    return out;
  }
  function guardarFotosDispositivo(record, fotos) {
    return fotosTx('readwrite', (store) => {
      store.put(fotos, fotosKeyId(record.id));
      if (String(record.numero || '').trim()) store.put(fotos, fotosKeyNumero(record.numero));
    });
  }
  function leerFotosDispositivo(record) {
    if (!record || !fotosDbDisponible()) return Promise.resolve(null);
    return fotosTx('readonly', (store) => new Promise((resolve) => {
      const r1 = store.get(fotosKeyId(record.id));
      r1.onsuccess = () => {
        if (r1.result || !String(record.numero || '').trim()) { resolve(r1.result || null); return; }
        const r2 = store.get(fotosKeyNumero(record.numero));
        r2.onsuccess = () => resolve(r2.result || null);
        r2.onerror = () => resolve(null);
      };
      r1.onerror = () => resolve(null);
    })).catch(() => null);
  }
  function borrarFotosDispositivo(record) {
    if (!record || !fotosDbDisponible()) return Promise.resolve();
    const numero = String(record.numero || '').trim();
    // La copia por número solo se borra si ningún otro registro usa ese número.
    const otroConNumero = numero && getRecords().some((r) => r.id !== record.id && String(r.numero || '').trim() === numero);
    return fotosTx('readwrite', (store) => {
      store.delete(fotosKeyId(record.id));
      if (numero && !otroConNumero) store.delete(fotosKeyNumero(numero));
    }).catch(() => {});
  }
  /**
   * Antes de guardar un registro: si tiene fotos y hay IndexedDB, el registro se guarda
   * sin fotos y las fotos van al dispositivo. Si IndexedDB falla, el registro se vuelve a
   * guardar CON sus fotos (como antes): este cambio nunca hace perder fotos.
   */
  function moverFotosAlDispositivo(record) {
    if (!record || !fotosDbDisponible()) return record;
    const sep = separarFotos(record.fullSnapshot);
    if (!sep) return record;
    const liviano = Object.assign({}, record, { fullSnapshot: sep.snapshot, _fotosEnDispositivo: true });
    guardarFotosDispositivo(liviano, sep.fotos).catch((e) => {
      console.warn('[arpa-historial] fotos al dispositivo', e);
      const recs = getRecords();
      const idx = recs.findIndex((r) => r.id === record.id);
      if (idx !== -1) {
        recs[idx] = Object.assign({}, recs[idx], { fullSnapshot: unirFotos(recs[idx].fullSnapshot, sep.fotos) });
        delete recs[idx]._fotosEnDispositivo;
        saveRecords(recs);
      }
    });
    return liviano;
  }
  /** Los registros que aún tienen fotos en localStorage las pasan al dispositivo (libera espacio). */
  function migrarFotosAlDispositivo() {
    if (!fotosDbDisponible()) return Promise.resolve(0);
    const conFotos = getRecords().map((r) => ({ r, sep: separarFotos(r.fullSnapshot) })).filter((x) => x.sep);
    if (!conFotos.length) return Promise.resolve(0);
    return Promise.all(conFotos.map((x) => guardarFotosDispositivo(x.r, x.sep.fotos).then(() => x.r.id).catch(() => null)))
      .then((ids) => {
        const ok = new Set(ids.filter(Boolean));
        if (!ok.size) return 0;
        saveRecords(getRecords().map((r) => {
          if (!ok.has(r.id)) return r;
          const sep = separarFotos(r.fullSnapshot);
          return sep ? Object.assign({}, r, { fullSnapshot: sep.snapshot, _fotosEnDispositivo: true }) : r;
        }));
        return ok.size;
      });
  }
  function saveRecords(records) {
    var list = records.slice(0, MAX_RECORDS);
    while (list.length) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
        return true;
      } catch (e) {
        if (!isQuotaError(e)) {
          console.warn('[arpa-historial] saveRecords', e);
          return false;
        }
        if (list.length > 1) {
          list.pop();
          continue;
        }
        list[0] = stripFotosFromSnapshot(list[0]);
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
          return true;
        } catch (e2) {
          console.warn('[arpa-historial] saveRecords quota', e2);
          return false;
        }
      }
    }
    return false;
  }
  function newRecordId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }
  // ── Base de datos de clientes ─────────────────────────────────────────────
  function getClientes() {
    try {
      const data = JSON.parse(localStorage.getItem(CLIENTES_KEY) || '[]');
      return Array.isArray(data) ? data : [];
    } catch(e) { return []; }
  }
  function saveCliente(datos) {
    const nombre = String(datos && datos.nombre || '').trim();
    if (!nombre) return;
    const clientes = getClientes();
    const idx = clientes.findIndex(function(c) {
      return c.nombre.toLowerCase() === nombre.toLowerCase();
    });
    var base = idx >= 0 ? clientes[idx] : {};
    var entry = {
      id:        base.id || newRecordId(),
      nombre:    nombre,
      ciudad:    (datos.ciudad  && String(datos.ciudad).trim())  || base.ciudad  || '',
      nit:       (datos.nit     && String(datos.nit).trim())     || base.nit     || '',
      tel:       (datos.tel     && String(datos.tel).trim())     || base.tel     || '',
      dir:       (datos.dir     && String(datos.dir).trim())     || base.dir     || '',
      email:     (datos.email   && String(datos.email).trim())   || base.email   || '',
      updatedAt: new Date().toISOString()
    };
    if (idx >= 0) { clientes[idx] = entry; }
    else { clientes.unshift(entry); }
    try {
      localStorage.setItem(CLIENTES_KEY, JSON.stringify(clientes.slice(0, 500)));
      document.dispatchEvent(new CustomEvent('arpa:clientes-updated'));
    } catch(e) {}
  }
  function getClientesSinServicio(meses) {
    meses = meses || 6;
    var records = getRecords();
    var corte = new Date();
    corte.setMonth(corte.getMonth() - meses);
    // Paso 1: clientes que tuvieron una INSTALACIÓN en Formato
    var instalaciones = {};
    records.forEach(function(r) {
      if (r.modulo !== 'formato') return;
      if (r.subtipo !== 'Instalación' && r.tipo !== 'Instalación') return;
      var nombre = (r.cliente || '').trim().toLowerCase();
      if (!nombre) return;
      var prev = instalaciones[nombre];
      if (!prev || (r.savedAt || r.fecha || '') > (prev.ultimaInstalacion || '')) {
        instalaciones[nombre] = { nombre: r.cliente, ciudad: r.ciudad || '', ultimaInstalacion: r.savedAt || r.fecha || '' };
      }
    });
    // Paso 2: buscar teléfono en DB de clientes
    var clientes = getClientes();
    var clientesDB = {};
    clientes.forEach(function(c) { if (c.nombre) clientesDB[c.nombre.toLowerCase()] = c; });
    // Paso 3: filtrar los que llevan 6+ meses sin ningún servicio
    return Object.values(instalaciones).filter(function(ci) {
      var nombre = ci.nombre.toLowerCase();
      var matching = records.filter(function(r) {
        return r.cliente && r.cliente.toLowerCase() === nombre;
      }).sort(function(a, b) {
        return (b.savedAt || b.fecha || '') > (a.savedAt || a.fecha || '') ? 1 : -1;
      });
      if (!matching.length) return false;
      var ultimo = new Date(matching[0].savedAt || matching[0].fecha || 0);
      return ultimo < corte && !isNaN(ultimo.getTime());
    }).map(function(ci) {
      var nombre = ci.nombre.toLowerCase();
      var matching = records.filter(function(r) {
        return r.cliente && r.cliente.toLowerCase() === nombre;
      }).sort(function(a, b) {
        return (b.savedAt || b.fecha || '') > (a.savedAt || a.fecha || '') ? 1 : -1;
      });
      var ultimaFecha = matching[0] ? (matching[0].savedAt || matching[0].fecha || '') : '';
      var mesesAtras = '';
      if (ultimaFecha) {
        var d = new Date(ultimaFecha);
        if (!isNaN(d.getTime())) {
          var diff = Math.floor((Date.now() - d.getTime()) / (1000*60*60*24*30));
          mesesAtras = diff + ' mes' + (diff !== 1 ? 'es' : '');
        }
      }
      var tel = (clientesDB[nombre] || {}).tel || '';
      return { nombre: ci.nombre, ciudad: ci.ciudad, tel: tel, ultimaFecha: ultimaFecha.slice(0,10), mesesAtras: mesesAtras };
    });
  }
  function readInputLikePdf(el) {
    if (!el) return '';
    if (el.tagName === 'SELECT') {
      return (el.options[el.selectedIndex]?.text || '').trim();
    }
    const valor = (el.value || '').trim();
    return valor || (el.placeholder || '').trim();
  }
  function inferModulo(record) {
    if (!record) return 'formato';
    if (record.modulo === 'cuenta-cobro') return 'cuenta-cobro';
    if (record.modulo === 'cotizacion')   return 'cotizacion';
    if (record.modulo === 'formato')      return 'formato';
    var num = (record.numero || record.numeroServicio || '')
                .toString().toUpperCase();
    var doc = (record.documento || '').toLowerCase().trim();
    var tipo = (record.tipo || '').toLowerCase().trim();
    // CC-012 / COT-180, o con código de técnico AP-CC-012 / AP-COT-180.
    if (/(^|-)CC-/.test(num) || doc === 'cuenta de cobro'
        || tipo === 'cuenta de cobro') return 'cuenta-cobro';
    if (/(^|-)COT-/.test(num)
        || doc === 'cotización' || doc === 'cotizacion'
        || tipo === 'cotización' || tipo === 'cotizacion')
      return 'cotizacion';
    return 'formato';
  }
  function getDocumentoMeta(record) {
    const modulo = inferModulo(record);
    return DOC_META[modulo] || DOC_META.formato;
  }
  function getDocumentoLabel(record) {
    return record?.documento || getDocumentoMeta(record).label;
  }
  function getSubtipoLabel(record) {
    if (record?.subtipo) return record.subtipo;
    const modulo = inferModulo(record);
    if (modulo === 'formato') {
      const tipo = record?.tipo || '';
      if (tipo && tipo !== getDocumentoLabel(record)) return tipo;
    }
    return '';
  }
  function shouldShowTotal(record) {
    const modulo = inferModulo(record);
    return modulo === 'cotizacion' || modulo === 'cuenta-cobro';
  }
  function getSinDescripcion() { return window.ArpaI18n.t('ui.historial.sin_descripcion'); }
  function trimBrief(text, maxLen) {
    const limit = maxLen || 100;
    const s = String(text || '').trim();
    if (!s) return '';
    return s.length > limit ? s.slice(0, limit - 1) + '…' : s;
  }
  function firstNonEmpty(values) {
    for (let i = 0; i < values.length; i += 1) {
      const t = trimBrief(values[i]);
      if (t) return t;
    }
    return '';
  }
  function buildConceptoFromItemList(items) {
    const list = (items || []).map((item) => String(item || '').trim()).filter(Boolean);
    if (!list.length) return '';
    const first = list[0];
    if (list.length > 1) return `${first} + ${list.length - 1} más`;
    return first;
  }
  function truncateConcepto(text, maxLen) {
    const limit = maxLen || 60;
    const s = String(text || '').trim();
    return s.length > limit ? s.slice(0, limit) + '...' : s;
  }
  function getConceptoDisplay(record, options) {
    const partes = [];
    const subtipo = getSubtipoLabel(record);
    const concepto = (record?.concepto || '').trim();
    if (subtipo) {
      const conceptoLower = concepto.toLowerCase();
      const subtipoLower = subtipo.toLowerCase();
      if (!conceptoLower.startsWith(subtipoLower)) {
        partes.push(subtipo);
      }
    }
    if (concepto) partes.push(concepto);
    if (!partes.length) return getSinDescripcion();
    const texto = partes.join(' · ');
    return options?.full ? texto : truncateConcepto(texto);
  }
  function getFormatoBriefDetail() {
    const oficioId = global.ArpaFormatoTipo?.getDocumentFormatoOficio?.()
      || global.ArpaOficios?.getActiveFormatoOficioId?.()
      || 'automatismos';
    const equipo = global.ArpaFormatoTipo?.getFormatoEquipoValues?.(oficioId);
    const materiales = [];
    document.querySelectorAll('#view-formato .ot-mat-desc').forEach((input) => {
      const v = (input.value || '').trim();
      if (v) materiales.push(v);
    });
    if (equipo) {
      return firstNonEmpty([
        equipo.referencia,
        equipo.marca,
        ...materiales
      ]);
    }
    return firstNonEmpty([...materiales]);
  }
  function getFormatoObservaciones() {
    const lines = [];
    document.querySelectorAll('#view-formato .obs-lines input').forEach((input) => {
      const v = (input.value || '').trim();
      if (v) lines.push(v);
    });
    return firstNonEmpty(lines);
  }
  function buildFormatoConcepto() {
    const tipoEl = document.querySelector('#view-formato input[name="tipo"]:checked');
    const tipoKey = tipoEl?.value || 'instalacion';
    const tipoLabel = TIPO_LABEL[tipoKey] || 'Instalación';
    const detail = getFormatoBriefDetail();
    if (detail) return `${tipoLabel} — ${detail}`;
    const obs = getFormatoObservaciones();
    if (obs) return obs;
    return tipoLabel;
  }
  function buildCotizacionConcepto() {
    const labels = global.ArpaCotizacion?.getCotItemLabels?.() || [];
    let concepto = buildConceptoFromItemList(labels);
    if (!concepto) {
      const obs = (document.getElementById('cot-obs')?.value || '').trim();
      if (obs) concepto = trimBrief(obs, 120);
    }
    return concepto || getSinDescripcion();
  }
  function buildCuentaCobroConcepto(snap) {
    const d = snap || global.ArpaCuentaCobro?.getFormSnapshot?.();
    const items = (d?.servicios || [])
      .map((s) => (s.desc || '').trim())
      .filter(Boolean);
    let concepto = buildConceptoFromItemList(items);
    if (!concepto && d?.observaciones) concepto = trimBrief(d.observaciones, 120);
    return concepto || getSinDescripcion();
  }
  // ── Documento en edición ──────────────────────────────────────────────────
  // Guarda, por módulo, qué registro del Historial está abierto en el formulario
  // (el que se abrió con "Ver documento" o el que se acaba de guardar).
  // Solo ESE registro se actualiza al volver a guardar; un documento nuevo con
  // el mismo número nunca reemplaza a otro (así se perdió AP-COT-186).
  const EDICION_KEY = 'arpa_historial_editando';
  function getEdiciones() {
    try {
      const data = JSON.parse(localStorage.getItem(EDICION_KEY) || '{}');
      return data && typeof data === 'object' ? data : {};
    } catch (e) {
      return {};
    }
  }
  function setEdiciones(data) {
    try { localStorage.setItem(EDICION_KEY, JSON.stringify(data)); } catch (e) { /* ignore */ }
  }
  function marcarEdicion(modulo, id, numero) {
    if (!modulo || !id) return;
    const data = getEdiciones();
    data[modulo] = { id: String(id), numero: String(numero || '').trim() };
    setEdiciones(data);
  }
  function olvidarEdicion(modulo) {
    const data = getEdiciones();
    if (!data[modulo]) return;
    delete data[modulo];
    setEdiciones(data);
  }
  /** Números ya usados en ese módulo (un solo recorrido del historial). */
  function numerosUsados(modulo) {
    const set = new Set();
    getRecords().forEach((r) => {
      const n = String(r.numero || '').trim();
      if (n && inferModulo(r) === modulo) set.add(n);
    });
    return set;
  }
  function existeNumero(modulo, numero) {
    const n = String(numero || '').trim();
    return !!n && numerosUsados(modulo).has(n);
  }
  function mismoCliente(a, b) {
    const x = String(a || '').trim().toLowerCase();
    return !!x && x === String(b || '').trim().toLowerCase();
  }
  function addRecord(record) {
    const records = getRecords();
    const numero = String(record.numero || '').trim();
    const modulo = inferModulo(record);
    let finalRecord = record;
    let numeroRepetido = false;
    const edicion = numero ? getEdiciones()[modulo] : null;
    let editIdx = edicion
      ? records.findIndex((r) => r.id === edicion.id && inferModulo(r) === modulo)
      : -1;
    // El abierto solo se actualiza con su mismo número, salvo que sea uno marcado
    // "número repetido": cambiarle el número es justo lo que pide el aviso.
    if (editIdx !== -1 && edicion.numero !== numero && !records[editIdx].numeroRepetido) {
      editIdx = -1;
    }
    if (editIdx === -1 && numero) {
      // Sin marca de edición (documento guardado antes de esta versión, o la marca
      // se perdió): mismo número y mismo cliente es el mismo documento.
      editIdx = records.findIndex((r) => inferModulo(r) === modulo
        && String(r.numero || '').trim() === numero && mismoCliente(r.cliente, record.cliente));
    }
    if (editIdx !== -1) {
      // Se está editando ese mismo documento: se actualiza, no se duplica.
      const existing = records[editIdx];
      finalRecord = { ...existing, ...record, id: existing.id };
      records.splice(editIdx, 1);
      const otros = records.some((r) => inferModulo(r) === modulo && String(r.numero || '').trim() === numero);
      if (otros) {
        numeroRepetido = !existing.numeroRepetido || String(existing.numero || '').trim() !== numero;
        finalRecord.numeroRepetido = true;
      } else {
        delete finalRecord.numeroRepetido;
      }
    } else if (numero && existeNumero(modulo, numero)) {
      // Documento nuevo con un número que ya existe: se guarda aparte y se avisa.
      numeroRepetido = true;
      finalRecord = { ...record, numeroRepetido: true };
    }
    finalRecord = moverFotosAlDispositivo(finalRecord);
    records.unshift(finalRecord);
    saveRecords(records);
    if (numero) marcarEdicion(modulo, finalRecord.id, numero);
    render();
    global.ArpaCloudSync?.pushHistorialEntry?.(finalRecord);
    if (numeroRepetido) {
      alert(window.ArpaI18n.t('alert.historial.numero_repetido', { numero }));
    }
    return finalRecord;
  }
  function readFormSnapshot() {
    const tipoEl = document.querySelector('#view-formato input[name="tipo"]:checked');
    const tipoKey = tipoEl?.value || 'instalacion';
    const numeroServicio = readInputLikePdf(document.getElementById('numero-formato'));
    return {
      numero: numeroServicio,
      numeroServicio,
      cliente: readInputLikePdf(document.getElementById('formato-cliente-nombre')),
      subtipo: TIPO_LABEL[tipoKey] || 'Instalación',
      ciudad: readInputLikePdf(document.getElementById('formato-cliente-ciudad')),
      fecha: document.getElementById('formato-fecha')?.value || ''
    };
  }
  function captureFromFormato() {
    const snap = readFormSnapshot();
    var fullSnapshot = null;
    try { fullSnapshot = global.collectFormatoDraft?.() || null; } catch(e) {}
    var ot = {};
    try { ot = global.ArpaOT?.collectOtFields?.() || {}; } catch (e) { ot = {}; }
    var nit = document.getElementById('formato-cliente-nit')?.value || '';
    var tel = document.getElementById('formato-cliente-tel')?.value || '';
    var dir = document.getElementById('formato-cliente-direccion')?.value || '';
    saveCliente({ nombre: snap.cliente, ciudad: snap.ciudad, nit: nit, tel: tel, dir: dir });
    return addRecord({
      id: newRecordId(),
      modulo: 'formato',
      documento: 'Formato de Servicio',
      subtipo: snap.subtipo,
      tipo: snap.subtipo,
      numero: snap.numero,
      numeroServicio: snap.numeroServicio,
      numeroOt: snap.numero,
      cliente: snap.cliente,
      ciudad: snap.ciudad,
      fecha: snap.fecha,
      concepto: buildFormatoConcepto(),
      formatoOficio: global.ArpaFormatoTipo?.getDocumentFormatoOficio?.() || 'automatismos',
      estado: ot.estado || 'BORRADOR',
      fechaHoraProgramada: ot.fechaHoraProgramada || '',
      fechaHoraInicio: ot.fechaHoraInicio || '',
      fechaHoraFinalizacion: ot.fechaHoraFinalizacion || '',
      materiales: Array.isArray(ot.materiales) ? ot.materiales : [],
      fullSnapshot: fullSnapshot,
      savedAt: new Date().toISOString()
    });
  }
  function captureFromCotizacion(snap) {
    const d = snap || global.ArpaCotizacion?.getCotSnapshot?.();
    if (!d) return null;
    var nit   = document.getElementById('cot-nit')?.value   || '';
    var tel   = document.getElementById('cot-tel')?.value   || '';
    var email = document.getElementById('cot-email')?.value || '';
    saveCliente({ nombre: d.cliente, ciudad: d.ciudad, nit, tel, email });
    var fullSnapshot = d ? {
      ...d,
      nit,
      tel,
      email,
      filas:  global.ArpaCotizacion?.getFilas?.()  || [],
      cobros: global.ArpaCobros?.getLines?.('cot') || []
    } : null;
    return addRecord({
      id: newRecordId(),
      modulo: 'cotizacion',
      documento: 'Cotización',
      tipo: 'Cotización',
      numero: d.numero || '',
      numeroServicio: d.numero || '',
      cliente: d.cliente || '',
      ciudad: d.ciudad || '',
      fecha: d.fecha || '',
      total: d.total,
      concepto: buildCotizacionConcepto(),
      fullSnapshot,
      savedAt: new Date().toISOString()
    });
  }
  function captureFromCuentaCobro(snap) {
    const d = snap || global.ArpaCuentaCobro?.getFormSnapshot?.();
    if (!d) return null;
    saveCliente({
      nombre: d.cliente?.nombre,
      ciudad: d.ciudad,
      nit:    d.cliente?.doc,
      tel:    d.cliente?.tel,
      dir:    d.cliente?.dir
    });
    return addRecord({
      id: newRecordId(),
      modulo: 'cuenta-cobro',
      documento: 'Cuenta de Cobro',
      tipo: 'Cuenta de Cobro',
      numero: d.numero || '',
      numeroServicio: d.numero || '',
      cliente: d.cliente?.nombre || '',
      ciudad: d.ciudad || '',
      fecha: d.fechaEmision || '',
      total: d.total,
      concepto: buildCuentaCobroConcepto(d),
      fullSnapshot: d || null,
      savedAt: new Date().toISOString()
    });
  }
  function removeRecord(id) {
    const borrado = getRecords().find((r) => r.id === id);
    if (borrado) borrarFotosDispositivo(borrado);
    const data = getEdiciones();
    Object.keys(data).forEach((m) => { if (data[m] && data[m].id === id) delete data[m]; });
    setEdiciones(data);
    saveRecords(getRecords().filter((r) => r.id !== id));
    render();
    global.ArpaCloudSync?.deleteHistorialEntry?.(id);
  }
  function dedupeRecords() {
    const records = getRecords();
    if (records.length < 2) return false;
    const seen = new Set();
    const result = [];
    const removedIds = [];
    records.forEach((r) => {
      const numero = String(r.numero || '').trim();
      if (!numero) { result.push(r); return; }
      // Solo copias del mismo documento. Dos documentos distintos con el mismo
      // número (cliente o total diferente) se conservan los dos.
      const key = [inferModulo(r), numero, String(r.cliente || '').trim().toLowerCase(),
        r.total != null ? Number(r.total) : ''].join('|');
      if (seen.has(key)) {
        removedIds.push(r.id);
        return;
      }
      seen.add(key);
      result.push(r);
    });
    if (!removedIds.length) return false;
    saveRecords(result);
    removedIds.forEach((id) => global.ArpaCloudSync?.deleteHistorialEntry?.(id));
    return true;
  }
  function formatoPesos(n) {
    return global.ArpaPricing?.formatoPesos(n) || ('$ ' + (Number(n) || 0).toLocaleString('es-CO'));
  }
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/"/g, '&quot;');
  }
  function renderAvisos(r) {
    const avisos = [];
    if (global.ArpaCloudSync?.estaPendiente?.(r.id)) avisos.push(window.ArpaI18n.t('ui.historial.sin_subir'));
    if (r.numeroRepetido) avisos.push(window.ArpaI18n.t('ui.historial.numero_repetido'));
    return avisos.map((txt) =>
      `<div class="historial-aviso" role="status" style="margin:6px 0 0;padding:6px 10px;border-radius:6px;` +
      `background:rgba(224,82,82,0.15);color:#c0392b;font-weight:600;font-size:13px;">${escapeHtml(txt)}</div>`
    ).join('');
  }
  function renderCard(r) {
    const meta = getDocumentoMeta(r);
    const subtipo = getSubtipoLabel(r);
    const showTotal = shouldShowTotal(r) && r.total != null;
    return `
      <article class="historial-card" data-id="${escapeHtml(r.id)}">
        <div class="historial-card-head">
          <span class="historial-num">N° ${escapeHtml(r.numeroServicio || r.numero || '—')}</span>
          <span class="historial-tipo ${meta.className}">
            ${meta.icon} ${escapeHtml(getDocumentoLabel(r))}
            ${subtipo ? `<span class="historial-subtipo">${escapeHtml(subtipo)}</span>` : ''}
          </span>
        </div>
        <div class="historial-card-body">
          <div class="historial-row"><span>${escapeHtml(window.ArpaI18n.t('ui.historial.cliente'))}</span><strong>${escapeHtml(r.cliente || '—')}</strong></div>
          <div class="historial-row historial-row-concepto"><span>${escapeHtml(window.ArpaI18n.t('ui.historial.concepto'))}</span><strong>${escapeHtml(getConceptoDisplay(r))}</strong></div>
          <div class="historial-row"><span>${escapeHtml(window.ArpaI18n.t('ui.historial.ciudad'))}</span><strong>${escapeHtml(r.ciudad || '—')}</strong></div>
          <div class="historial-row"><span>${escapeHtml(window.ArpaI18n.t('ui.historial.fecha'))}</span><strong>${escapeHtml(formatFechaLegible(r.fecha))}</strong></div>
          ${r.estado ? `<div class="historial-row"><span>${escapeHtml(window.ArpaI18n.t('ui.historial.estado'))}</span><strong>${escapeHtml(global.ArpaOT?.estadoLabel?.(r.estado) || r.estado)}</strong></div>` : ''}
          ${showTotal ? `<div class="historial-row"><span>${escapeHtml(window.ArpaI18n.t('ui.historial.total'))}</span><strong>${escapeHtml(formatoPesos(r.total))}</strong></div>` : ''}
          ${renderAvisos(r)}
        </div>
        <button type="button" class="historial-delete" data-id="${escapeHtml(r.id)}" aria-label="${escapeHtml(window.ArpaI18n.t('aria.historial.eliminar_registro'))}">${escapeHtml(window.ArpaI18n.t('ui.historial.eliminar'))}</button>
        <button type="button" class="btn-ver-doc" onclick="ArpaHistorial.verDocumento('${escapeHtml(r.id)}')">
          ${escapeHtml(window.ArpaI18n.t('ui.historial.ver_documento'))} 📄
        </button>
      </article>`;
  }
  function verDocumento(id) {
    const records = getVisibleRecords();
    let r = records.find((rec) => rec.id === id);
    if (!r) {
      alert(window.ArpaI18n.t('alert.historial.registro_no_encontrado'));
      return;
    }
    const modulo = inferModulo(r);
    // Lo que se guarde desde este documento actualiza este mismo registro.
    marcarEdicion(modulo, r.id, r.numero);
    if (modulo === 'formato') {
      document.querySelector('.main-menu-btn[onclick*="scrollToTopMenu"]')?.click();
      // Las fotos viven en el dispositivo (IndexedDB): se traen antes de abrir el documento.
      const fotosListas = r.fullSnapshot ? leerFotosDispositivo(r) : Promise.resolve(null);
      setTimeout(() => fotosListas.then((fotos) => {
        if (fotos && r.fullSnapshot) r = Object.assign({}, r, { fullSnapshot: unirFotos(r.fullSnapshot, fotos) });
        if (r.fullSnapshot && global.applyFormatoDraft) {
          try {
            var draftKey = global.ArpaBrand?.FORMATO_DRAFT_KEY || 'arpa_formato_borrador';
            localStorage.setItem(draftKey, JSON.stringify(r.fullSnapshot));
            global.applyFormatoDraft();
            global.ArpaOT?.restoreFromDraft?.({
              ...(r.fullSnapshot || {}),
              _estado: (r.fullSnapshot && r.fullSnapshot._estado) || r.estado,
              _fechaHoraProgramada: (r.fullSnapshot && r.fullSnapshot._fechaHoraProgramada) || r.fechaHoraProgramada,
              _fechaHoraInicio: (r.fullSnapshot && r.fullSnapshot._fechaHoraInicio) || r.fechaHoraInicio,
              _fechaHoraFinalizacion: (r.fullSnapshot && r.fullSnapshot._fechaHoraFinalizacion) || r.fechaHoraFinalizacion,
              _materiales: (r.fullSnapshot && r.fullSnapshot._materiales) || r.materiales
            });
          } catch(e) {
            if (r.cliente) { var el = document.getElementById('formato-cliente-nombre'); if (el) el.value = r.cliente; }
            if (r.ciudad)  { var el2 = document.getElementById('formato-cliente-ciudad'); if (el2) el2.value = r.ciudad; }
            if (r.fecha)   { var el3 = document.getElementById('formato-fecha'); if (el3) el3.value = r.fecha; }
          }
        } else {
          if (r.cliente) { const el = document.getElementById('formato-cliente-nombre'); if (el) el.value = r.cliente; }
          if (r.ciudad)  { const el = document.getElementById('formato-cliente-ciudad'); if (el) el.value = r.ciudad; }
          if (r.fecha)   { const el = document.getElementById('formato-fecha'); if (el) el.value = r.fecha; }
          global.ArpaOT?.restoreFromDraft?.({
            _estado: r.estado,
            _fechaHoraProgramada: r.fechaHoraProgramada,
            _fechaHoraInicio: r.fechaHoraInicio,
            _fechaHoraFinalizacion: r.fechaHoraFinalizacion,
            _materiales: r.materiales
          });
        }
        window.scrollTo(0, 0);
        alert(window.ArpaI18n.t('alert.historial.documento_restaurado'));
      }), 400);
    } else if (modulo === 'cotizacion') {
      document.querySelector('.main-menu-btn[onclick*="openCotizacionView"]')?.click();
      setTimeout(() => {
        var fs = r.fullSnapshot;
        if (fs && global.ArpaCotizacion?.loadCotizacion) {
          global.ArpaCotizacion.loadCotizacion({
            numero:  fs.numero  || r.numero  || '',
            cliente: fs.cliente || r.cliente || '',
            ciudad:  fs.ciudad  || r.ciudad  || '',
            fecha:   fs.fecha   || r.fecha   || '',
            nit:     fs.nit   || '',
            tel:     fs.tel   || '',
            email:   fs.email || '',
            filas:   fs.filas  || [],
            cobros:  fs.cobros || []
          });
        } else {
          var cliente = (fs && fs.cliente) || r.cliente || '';
          var ciudad  = (fs && fs.ciudad)  || r.ciudad  || '';
          var fecha   = (fs && fs.fecha)   || r.fecha   || '';
          var numero  = (fs && fs.numero)  || r.numero  || '';
          if (numero)  { const el = document.getElementById('numero-cot');  if (el) el.value = numero; }
          if (cliente) { const el = document.getElementById('cot-nombre');  if (el) el.value = cliente; }
          if (ciudad)  { const el = document.getElementById('cot-ciudad');  if (el) el.value = ciudad; }
          if (fecha)   { const el = document.getElementById('cot-fecha');   if (el) el.value = fecha; }
        }
        window.scrollTo(0, 0);
        alert(window.ArpaI18n.t('alert.historial.documento_restaurado'));
      }, 400);
    } else {
      document.querySelector('.main-menu-btn[onclick*="openCuentaCobroView"]')?.click();
      setTimeout(() => {
        var fs = r.fullSnapshot;
        if (fs && global.ArpaCuentaCobro?.applyCcDraft) {
          try {
            var draft = {
              numero:           fs.numero           || r.numero  || '',
              ciudad:           fs.ciudad           || r.ciudad  || '',
              fechaEmision:     fs.fechaEmision     || r.fecha   || '',
              fechaVencimiento: fs.fechaVencimiento || '',
              clienteNombre:    (fs.cliente && fs.cliente.nombre) || r.cliente || '',
              clienteDoc:       (fs.cliente && fs.cliente.doc)    || '',
              clienteDir:       (fs.cliente && fs.cliente.dir)    || '',
              clienteTel:       (fs.cliente && fs.cliente.tel)    || '',
              obs:              fs.obs    || '',
              conIva:           !!fs.iva,
              conRet:           !!fs.retencion,
              retPct:           fs.retPct || '11',
              pago:             fs.pago   || null,
              servicios: (fs.servicios || []).map(function(s) {
                return { desc: s.desc || '', cant: s.cant || 1, unit: s.unit || 0 };
              }),
              firmaCobrador: '',
              firmaCliente:  ''
            };
            localStorage.setItem('arpa_cuenta_cobro_draft', JSON.stringify(draft));
            global.ArpaCuentaCobro.applyCcDraft();
          } catch(e) {
            if (r.cliente) { const el = document.getElementById('cc-cliente-nombre'); if (el) el.value = r.cliente; }
            if (r.ciudad)  { const el = document.getElementById('cc-ciudad');          if (el) el.value = r.ciudad; }
          }
        } else {
          var clienteNombre = (fs && fs.cliente && fs.cliente.nombre) || r.cliente || '';
          var clienteDoc    = (fs && fs.cliente && fs.cliente.doc)    || '';
          var clienteDir    = (fs && fs.cliente && fs.cliente.dir)    || '';
          var clienteTel    = (fs && fs.cliente && fs.cliente.tel)    || '';
          var ciudad  = (fs && fs.ciudad)        || r.ciudad || '';
          var fecha   = (fs && fs.fechaEmision)  || r.fecha  || '';
          var numero  = (fs && fs.numero)        || r.numero || '';
          if (numero)       { const el = document.getElementById('cc-numero');         if (el) el.value = numero; }
          if (clienteNombre){ const el = document.getElementById('cc-cliente-nombre'); if (el) el.value = clienteNombre; }
          if (clienteDoc)   { const el = document.getElementById('cc-cliente-doc');    if (el) el.value = clienteDoc; }
          if (clienteDir)   { const el = document.getElementById('cc-cliente-dir');    if (el) el.value = clienteDir; }
          if (clienteTel)   { const el = document.getElementById('cc-cliente-tel');    if (el) el.value = clienteTel; }
          if (ciudad)       { const el = document.getElementById('cc-ciudad');         if (el) el.value = ciudad; }
          if (fecha)        { const el = document.getElementById('cc-fecha-emision');  if (el) el.value = fecha; }
        }
        window.scrollTo(0, 0);
        alert(window.ArpaI18n.t('alert.historial.documento_restaurado'));
      }, 400);
    }
  }
  let filtroActivo = 'todos';
  let textoBusqueda = '';
  function renderStats() {
    function toYM(str) {
      if (!str) return '';
      if (/^\d{4}-\d{2}/.test(str)) return str.slice(0, 7);
      var d = new Date(str);
      if (!isNaN(d.getTime())) return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
      return '';
    }
    var records = getVisibleRecords();
    var ahora = new Date();
    var mesActual = ahora.getFullYear() + '-' + String(ahora.getMonth() + 1).padStart(2, '0');
    // Mes del documento (su fecha). La fecha de guardado solo cuenta si no tiene fecha:
    // antes, cada sincronización le ponía "hoy" a todo lo bajado de la nube y lo sumaba al mes.
    var esteMes = records.filter(function(r) {
      return (toYM(r.fecha) || toYM(r.savedAt)) === mesActual;
    });
    var totalCotMes = esteMes
      .filter(function(r) { return inferModulo(r) === 'cotizacion' && r.total; })
      .reduce(function(s, r) { return s + (Number(r.total) || 0); }, 0);
    var elTotal = document.getElementById('hist-stat-total-n');
    var elMes   = document.getElementById('hist-stat-mes-n');
    var elCot   = document.getElementById('hist-stat-cot-mes');
    if (elTotal) elTotal.textContent = records.length;
    if (elMes)   elMes.textContent   = esteMes.length;
    if (elCot)   elCot.textContent   = formatoPesos(totalCotMes);
  }
  function render() {
    renderStats();
    const list = document.getElementById('historial-list');
    const empty = document.getElementById('historial-empty');
    if (!list) return;
    let records = getVisibleRecords();
    const hayRegistros = records.length > 0;
    if (filtroActivo !== 'todos') {
      records = records.filter(function(r) { return inferModulo(r) === filtroActivo; });
    }
    if (textoBusqueda.trim()) {
      const q = textoBusqueda.trim().toLowerCase();
      records = records.filter(function(r) {
        return (r.cliente || '').toLowerCase().includes(q)
          || (r.ciudad  || '').toLowerCase().includes(q)
          || (r.numero  || '').toLowerCase().includes(q)
          || (r.numeroServicio || '').toLowerCase().includes(q);
      });
    }
    if (!records.length) {
      list.innerHTML = '';
      if (empty) {
        // Con registros guardados, lista vacía = la búsqueda o el filtro no encontró nada.
        const clave = hayRegistros ? 'hist.no_results' : 'hist.empty';
        const texto = window.ArpaI18n.t(clave);
        if (texto && texto !== clave) empty.innerHTML = texto;
        empty.hidden = false;
      }
      return;
    }
    if (empty) empty.hidden = true;
    list.innerHTML = records.map(function(r) { return renderCard(r); }).join('');
    list.querySelectorAll('.historial-delete').forEach(function(btn) {
      btn.addEventListener('click', function() {
        if (confirm(window.ArpaI18n.t('confirm.historial.eliminar_registro'))) {
          removeRecord(btn.dataset.id);
        }
      });
    });
  }
  function exportCSV() {
    const records = getVisibleRecords();
    if (!records.length) {
      alert(window.ArpaI18n.t('alert.historial.no_hay_registros'));
      return;
    }
    const header = ['Documento', 'Subtipo', 'Numero', 'Cliente', 'Concepto', 'Ciudad', 'Fecha', 'Total', 'Guardado', 'Estado', 'FechaProgramada', 'Inicio', 'Finalizacion', 'Materiales'];
    const rows = records.map((r) => [
      getDocumentoLabel(r),
      getSubtipoLabel(r),
      r.numeroServicio || r.numero || r.numeroOt,
      r.cliente,
      getConceptoDisplay(r, { full: true }),
      r.ciudad,
      r.fecha,
      shouldShowTotal(r) && r.total != null ? r.total : '',
      r.savedAt,
      r.estado || '',
      r.fechaHoraProgramada || '',
      r.fechaHoraInicio || '',
      r.fechaHoraFinalizacion || '',
      Array.isArray(r.materiales)
        ? r.materiales.map(function (m) {
            return [m.desc, m.cant, m.unidad, m.obs].filter(Boolean).join(' ');
          }).join('; ')
        : ''
    ]);
    const csv = [header, ...rows]
      .map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\r\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `historial-servicios-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
  function guardarPDFYHistorial() {
    if (typeof global.guardarPDF === 'function') global.guardarPDF();
  }
  function patchCloseSettingsForHistorial() {
    const orig = global.closeSettingsModal;
    if (typeof orig !== 'function' || orig.__historialPatch) return;
    global.closeSettingsModal = function patchedCloseSettings() {
      orig();
      if (global.ArpaViews?.getCurrentView?.() === 'historial') {
        document.querySelectorAll('.main-menu-btn').forEach((b) => b.classList.remove('active'));
        document.querySelector('.main-menu-btn[onclick*="openHistorialView"]')?.classList.add('active');
      }
    };
    global.closeSettingsModal.__historialPatch = true;
  }
  function initFiltros() {
    const buscar = document.getElementById('historial-buscar');
    if (buscar) {
      buscar.addEventListener('input', function() {
        textoBusqueda = buscar.value;
        render();
      });
    }
    document.querySelectorAll('.historial-tab').forEach(function(btn) {
      btn.addEventListener('click', function() {
        filtroActivo = btn.dataset.filtro;
        textoBusqueda = '';
        const buscarEl = document.getElementById('historial-buscar');
        if (buscarEl) buscarEl.value = '';
        document.querySelectorAll('.historial-tab').forEach(function(b) {
          b.style.background = '#fff';
          b.style.color = 'var(--navy)';
          b.classList.remove('active');
        });
        btn.style.background = 'var(--navy)';
        btn.style.color = '#fff';
        btn.classList.add('active');
        render();
      });
    });
  }
  global.ArpaHistorial = {
    STORAGE_KEY,
    CLIENTES_KEY,
    getClientes,
    saveCliente,
    getClientesSinServicio,
    getRecords,
    readInputLikePdf,
    readFormSnapshot,
    buildFormatoConcepto,
    buildCotizacionConcepto,
    buildCuentaCobroConcepto,
    getConceptoDisplay,
    captureFromFormato,
    captureFromCotizacion,
    captureFromCuentaCobro,
    dedupeRecords,
    existeNumero,
    numerosUsados,
    marcarEdicion,
    olvidarEdicion,
    render,
    exportCSV,
    removeRecord,
    verDocumento,
    separarFotos,
    unirFotos,
    leerFotosDispositivo,
    migrarFotosAlDispositivo,
    initFiltros
  };
  global.guardarPDFYHistorial = guardarPDFYHistorial;
  global.exportarHistorialCSV = exportCSV;
  document.addEventListener('DOMContentLoaded', () => {
    patchCloseSettingsForHistorial();
    dedupeRecords();
    // Fotos de registros viejos: de localStorage (5 MB) a IndexedDB, para que no se llene.
    migrarFotosAlDispositivo().catch((e) => console.warn('[arpa-historial] migrar fotos', e));
    initFiltros();
    (function migrarModulos() {
      try {
        var raw = localStorage.getItem('arpa_suite_servicio_historial');
        if (!raw) return;
        var recs = JSON.parse(raw);
        if (!Array.isArray(recs)) return;
        var dirty = false;
        recs.forEach(function(r) {
          var m = inferModulo(r);
          if (r.modulo !== m) { r.modulo = m; dirty = true; }
        });
        if (dirty) localStorage.setItem(
          'arpa_suite_servicio_historial', JSON.stringify(recs));
      } catch(e) {}
    })();
    render();
    document.getElementById('btn-exportar-historial')?.addEventListener('click', exportCSV);
  });
})(window);

/**
 * Directorio de clientes siempre completo (Arlen, 1-dic-2026).
 * Lo hecho en otro aparato llega de la nube sin NIT, teléfono ni correo, y el cliente no
 * entraba al directorio: al escribirlo solo se cargaba el nombre. Ahora:
 *  - Al abrir la app y cada vez que el historial cambia (también al llegar de la nube), los
 *    clientes del historial que faltan pasan al directorio con los datos de sus documentos
 *    (cotización, informe o cuenta de cobro). Nunca pisa un dato que ya esté lleno.
 *  - Un link con #importar-clientes=<datos> agrega clientes de una sola vez (los datos van en
 *    la parte del link que no sale del celular), con confirmación.
 */
(function (global) {
  'use strict';
  if (typeof document === 'undefined') return;
  const CLIENTES_KEY = 'arpa_suite_clientes';
  const HISTORIAL_KEY = 'arpa_suite_servicio_historial';
  const IMPORT_HASH = '#importar-clientes=';
  const CAMPOS = ['ciudad', 'nit', 'tel', 'email', 'dir'];

  const txt = (v) => String(v == null ? '' : v).trim();
  const vacio = (v) => { const t = txt(v); return !t || /^n\.?\s?a\.?$/i.test(t); };
  function leer(k) {
    try { const v = JSON.parse(localStorage.getItem(k) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; }
  }

  /** Datos del cliente que trae un registro del historial (cada módulo los guarda distinto). */
  function datosDeRegistro(r) {
    const s = r && r.fullSnapshot && typeof r.fullSnapshot === 'object' ? r.fullSnapshot : {};
    const cc = s.cliente && typeof s.cliente === 'object' ? s.cliente : {};
    return {
      nombre: txt(r && r.cliente),
      ciudad: txt(r && r.ciudad) || txt(s.ciudad) || txt(s['formato-cliente-ciudad']),
      nit: txt(s.nit) || txt(s['formato-cliente-nit']) || txt(cc.doc),
      tel: txt(s.tel) || txt(s['formato-cliente-tel']) || txt(cc.tel),
      email: txt(s.email),
      dir: txt(s['formato-cliente-direccion']) || txt(cc.dir)
    };
  }

  /** Une clientes al directorio: agrega los que faltan y llena solo los campos vacíos. */
  function unirAlDirectorio(lista) {
    const clientes = leer(CLIENTES_KEY);
    const idx = new Map(clientes.map((c, i) => [txt(c && c.nombre).toLowerCase(), i]));
    let cambios = 0;
    (lista || []).forEach((d) => {
      const nombre = txt(d && d.nombre);
      if (!nombre) return;
      const k = nombre.toLowerCase();
      if (!idx.has(k)) {
        const nuevo = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), nombre: nombre };
        CAMPOS.forEach((f) => { nuevo[f] = vacio(d[f]) ? '' : txt(d[f]); });
        nuevo.updatedAt = new Date().toISOString();
        clientes.push(nuevo);
        idx.set(k, clientes.length - 1);
        cambios++;
        return;
      }
      const c = clientes[idx.get(k)];
      let tocado = false;
      CAMPOS.forEach((f) => { if (vacio(c[f]) && !vacio(d[f])) { c[f] = txt(d[f]); tocado = true; } });
      if (tocado) { c.updatedAt = new Date().toISOString(); cambios++; }
    });
    if (!cambios) return 0;
    try {
      localStorage.setItem(CLIENTES_KEY, JSON.stringify(clientes.slice(0, 500)));
      document.dispatchEvent(new CustomEvent('arpa:clientes-updated'));
    } catch (e) { return 0; }
    return cambios;
  }

  /** Clientes del historial con los datos más nuevos que tenga cada uno. */
  function clientesDelHistorial() {
    const registros = leer(HISTORIAL_KEY).slice().sort((a, b) =>
      txt(b && (b.savedAt || b.fecha)).localeCompare(txt(a && (a.savedAt || a.fecha))));
    const porNombre = new Map();
    registros.forEach((r) => {
      const d = datosDeRegistro(r);
      if (!d.nombre) return;
      const k = d.nombre.toLowerCase();
      const acc = porNombre.get(k);
      if (!acc) { porNombre.set(k, d); return; }
      CAMPOS.forEach((f) => { if (vacio(acc[f]) && !vacio(d[f])) acc[f] = d[f]; });
    });
    return Array.from(porNombre.values());
  }

  function completarDirectorio() {
    try { return unirAlDirectorio(clientesDelHistorial()); } catch (e) { return 0; }
  }

  function leerImportDelLink() {
    const h = String(global.location && global.location.hash || '');
    if (h.indexOf(IMPORT_HASH) !== 0) return null;
    try {
      let b64 = h.slice(IMPORT_HASH.length).replace(/-/g, '+').replace(/_/g, '/');
      while (b64.length % 4) b64 += '=';
      const bytes = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
      const lista = JSON.parse(new TextDecoder().decode(bytes));
      return Array.isArray(lista) ? lista : null;
    } catch (e) { return null; }
  }

  function importarDelLink() {
    const lista = leerImportDelLink();
    if (!lista) return;
    try { global.history.replaceState(null, '', global.location.pathname + global.location.search); } catch (e) { /* sin historial */ }
    const n = lista.filter((d) => txt(d && d.nombre)).length;
    if (!n) return;
    const ok = global.confirm('¿Agregar ' + n + ' clientes a tu directorio? No se borra ni se cambia nada de lo que ya tienes.');
    if (!ok) return;
    const cambios = unirAlDirectorio(lista);
    global.alert(cambios ? 'Listo: directorio actualizado (' + cambios + ' clientes).' : 'Esos clientes ya estaban completos en tu directorio.');
  }

  function engancharRender() {
    const H = global.ArpaHistorial;
    if (!H || typeof H.render !== 'function' || H.render.__directorio) return;
    const orig = H.render;
    H.render = function () {
      const r = orig.apply(this, arguments);
      completarDirectorio();
      return r;
    };
    H.render.__directorio = true;
  }

  /**
   * Una sola vez por aparato (1-dic-2026): sube a la nube el detalle de los documentos que
   * este aparato tiene completos, para que lleguen a los demás aparatos (PC, celular y tablet).
   * El servidor (v45) ya guarda el detalle; antes lo descartaba. Va de a uno y en calma.
   */
  const DETALLE_FLAG = 'arpa_detalle_nube_subido_v1';
  function subirDetalleUnaVez() {
    const C = global.ArpaCloudSync;
    if (!C || typeof C.pushHistorialEntry !== 'function') return;
    try { if (localStorage.getItem(DETALLE_FLAG)) return; } catch (e) { return; }
    const con = leer(HISTORIAL_KEY).filter((r) => r && r.id && r.fullSnapshot && typeof r.fullSnapshot === 'object');
    let i = 0;
    let fallos = 0;
    const siguiente = () => {
      if (i >= con.length) {
        // Si alguno no subió (sin señal), se vuelve a intentar la próxima vez que se abra la app.
        if (!fallos) { try { localStorage.setItem(DETALLE_FLAG, new Date().toISOString()); } catch (e) { /* sin almacenamiento */ } }
        return;
      }
      const r = con[i++];
      Promise.resolve(C.pushHistorialEntry(r)).catch(() => false).then((ok) => { if (!ok) fallos++; setTimeout(siguiente, 800); });
    };
    setTimeout(siguiente, 15000);
  }

  function init() {
    engancharRender();
    completarDirectorio();
    importarDelLink();
    subirDetalleUnaVez();
    global.addEventListener('storage', (e) => { if (e.key === HISTORIAL_KEY) completarDirectorio(); });
  }

  global.ArpaDirectorioClientes = { datosDeRegistro, unirAlDirectorio, clientesDelHistorial, completarDirectorio, leerImportDelLink, subirDetalleUnaVez };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(init, 0));
  else setTimeout(init, 0);
})(typeof window !== 'undefined' ? window : globalThis);
