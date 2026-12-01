/**
 * Directorio de clientes completo (1-dic-2026, caso del 1-dic): los clientes del historial
 * pasan al directorio con los datos de sus documentos, sin pisar lo que ya está lleno, y un
 * link #importar-clientes= agrega clientes de una sola vez.
 * node --test tests/directorio-clientes.test.js
 */
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { crearApp, esperar } = require('./helpers/historial-sandbox.js');

const historial = [
  { id: 'a', modulo: 'cotizacion', cliente: 'Constructora Prueba S.A.S', ciudad: 'Medellín', savedAt: '2026-11-17T10:00:00Z', fullSnapshot: { nit: '900000001-1', tel: '3000000001', email: '' } },
  { id: 'b', modulo: 'formato', cliente: 'constructora prueba s.a.s', ciudad: '', savedAt: '2026-11-16T10:00:00Z', fullSnapshot: { 'formato-cliente-nit': 'VIEJO', 'formato-cliente-direccion': 'Calle Falsa 123' } },
  { id: 'c', modulo: 'cuenta-cobro', cliente: 'Techos Demo S.A.S', ciudad: 'Bello', savedAt: '2026-11-15T10:00:00Z', fullSnapshot: { cliente: { nombre: 'Techos Demo S.A.S', doc: '800000002', tel: '3000000002', dir: 'Calle 1' } } },
  { id: 'd', modulo: 'cotizacion', cliente: 'Solo Nombre', ciudad: 'Envigado', savedAt: '2026-11-14T10:00:00Z' },
  { id: 'e', modulo: 'cotizacion', cliente: 'Cliente Sin NIT', savedAt: '2026-11-13T10:00:00Z', fullSnapshot: { nit: 'N.A', tel: '3000000003', email: 'N.A' } }
];

function app(clientes) {
  return crearApp({ store: {
    arpa_suite_servicio_historial: JSON.stringify(historial),
    arpa_suite_clientes: JSON.stringify(clientes || [])
  } });
}
const dir = (a) => JSON.parse(a.store.arpa_suite_clientes);
const buscar = (a, n) => dir(a).find((c) => c.nombre.toLowerCase() === n.toLowerCase());

describe('directorio de clientes', () => {
  it('al abrir, los clientes del historial que faltan quedan en el directorio con sus datos', async () => {
    const a = app([]);
    await esperar();
    const inge = buscar(a, 'Constructora Prueba S.A.S');
    assert.equal(inge.nit, '900000001-1', 'el NIT más nuevo gana');
    assert.equal(inge.tel, '3000000001');
    assert.equal(inge.dir, 'Calle Falsa 123', 'la dirección sale del informe');
    assert.equal(inge.ciudad, 'Medellín');
    const muros = buscar(a, 'Techos Demo S.A.S');
    assert.equal(muros.nit, '800000002', 'la cuenta de cobro guarda el NIT en cliente.doc');
    assert.equal(buscar(a, 'Solo Nombre').ciudad, 'Envigado', 'sin datos igual entra, para que salga en la lista');
    assert.equal(buscar(a, 'Cliente Sin NIT').nit, '', '"N.A" no cuenta como dato');
    assert.equal(dir(a).length, 4, 'un cliente con dos nombres en mayúsculas distintas no se repite');
  });

  it('nunca pisa un dato que ya está lleno; solo llena los vacíos', async () => {
    const a = app([{ id: 'x', nombre: 'Constructora Prueba S.A.S', nit: 'EL BUENO', tel: '', email: 'compras@ejemplo.com' }]);
    await esperar();
    const inge = buscar(a, 'Constructora Prueba S.A.S');
    assert.equal(inge.nit, 'EL BUENO');
    assert.equal(inge.email, 'compras@ejemplo.com');
    assert.equal(inge.tel, '3000000001', 'el vacío se llena');
    assert.equal(inge.id, 'x');
  });

  it('correrlo otra vez no cambia nada', async () => {
    const a = app([]);
    await esperar();
    const antes = a.store.arpa_suite_clientes;
    assert.equal(a.sandbox.ArpaDirectorioClientes.completarDirectorio(), 0);
    assert.equal(a.store.arpa_suite_clientes, antes);
  });

  it('el link #importar-clientes= se lee bien (con tildes)', async () => {
    const a = app([]);
    await esperar();
    const lista = [{ nombre: 'Cliente Ñandú Pérez', dir: 'El Retiro' }];
    const b64 = Buffer.from(JSON.stringify(lista), 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    Object.assign(a.sandbox, { atob, TextDecoder, Uint8Array });
    a.sandbox.location.hash = '#importar-clientes=' + b64;
    assert.deepEqual(JSON.parse(JSON.stringify(a.sandbox.ArpaDirectorioClientes.leerImportDelLink())), lista);
    assert.equal(a.sandbox.ArpaDirectorioClientes.unirAlDirectorio(lista), 1);
    assert.equal(buscar(a, 'Cliente Ñandú Pérez').dir, 'El Retiro');
  });
});

describe('detalle a la nube una sola vez', () => {
  it('sube los documentos que tienen detalle y marca el aparato solo si todos subieron', async () => {
    const a = app([]);
    const subidos = [];
    a.sandbox.ArpaCloudSync.pushHistorialEntry = (r) => { subidos.push(r.id); return Promise.resolve(true); };
    a.sandbox.setTimeout = (fn) => fn();
    a.sandbox.ArpaDirectorioClientes.subirDetalleUnaVez();
    await esperar();
    assert.deepEqual(subidos, ['a', 'b', 'c', 'e'], 'el documento sin detalle no se sube');
    assert.ok(a.store.arpa_detalle_nube_subido_v1, 'quedó marcado');
    subidos.length = 0;
    a.sandbox.ArpaDirectorioClientes.subirDetalleUnaVez();
    await esperar();
    assert.equal(subidos.length, 0, 'la segunda vez no sube nada');
  });

  it('si algo falla, no marca y lo vuelve a intentar después', async () => {
    const a = app([]);
    a.sandbox.ArpaCloudSync.pushHistorialEntry = (r) => Promise.resolve(r.id !== 'b');
    a.sandbox.setTimeout = (fn) => fn();
    a.sandbox.ArpaDirectorioClientes.subirDetalleUnaVez();
    await esperar();
    assert.equal(a.store.arpa_detalle_nube_subido_v1, undefined);
  });
});
