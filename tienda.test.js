// Pruebas de EntradaEC: se ejecutan con  npm test
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { abrir, listarEventos, contarVentas, comprar } = require('./tienda');

const FESTIVAL_ANDINO = 1; // cupo inicial 1
const CONCIERTO = 2; // cupo inicial 120

function carpetaTemporal() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'entradaec-'));
}

function cupoDe(db, eventoId) {
  return listarEventos(db).find((e) => e.id === eventoId).cupo;
}

test('un reintento con la misma clave conserva el comprobante y descuenta un solo cupo', () => {
  const carpeta = carpetaTemporal();
  const db = abrir(path.join(carpeta, 'prueba.db'));
  try {
    const cupoInicial = cupoDe(db, CONCIERTO);

    const primera = comprar(db, { eventoId: CONCIERTO, clave: 'K-101' });
    const segunda = comprar(db, { eventoId: CONCIERTO, clave: 'K-101' });

    assert.equal(primera.status, 201);
    assert.equal(segunda.status, 200);
    assert.equal(segunda.reintento, true);
    assert.equal(segunda.comprobante, primera.comprobante);
    assert.equal(cupoDe(db, CONCIERTO), cupoInicial - 1);
    assert.equal(contarVentas(db, CONCIERTO), 1);
  } finally {
    db.close();
    fs.rmSync(carpeta, { recursive: true, force: true });
  }
});

test('dos clientes con conexiones distintas compran la última entrada: solo uno la obtiene', () => {
  const carpeta = carpetaTemporal();
  const ruta = path.join(carpeta, 'prueba.db');
  const clienteA = abrir(ruta);
  const clienteB = abrir(ruta);
  try {
    assert.equal(cupoDe(clienteA, FESTIVAL_ANDINO), 1);

    const a = comprar(clienteA, { eventoId: FESTIVAL_ANDINO, clave: 'K-A' });
    const b = comprar(clienteB, { eventoId: FESTIVAL_ANDINO, clave: 'K-B' });

    // Uno recibe 201 (compra registrada) y el otro 409 (Agotado).
    assert.deepEqual([a.status, b.status].sort(), [201, 409]);
    assert.equal(cupoDe(clienteA, FESTIVAL_ANDINO), 0);
    assert.equal(cupoDe(clienteB, FESTIVAL_ANDINO), 0);
    assert.equal(contarVentas(clienteB, FESTIVAL_ANDINO), 1);
  } finally {
    clienteA.close();
    clienteB.close();
    fs.rmSync(carpeta, { recursive: true, force: true });
  }
});
