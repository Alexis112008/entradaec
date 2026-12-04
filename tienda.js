// Reglas de compra de EntradaEC.
// Usa SQLite incluido en Node.js 24 (node:sqlite), sin dependencias externas.
const { DatabaseSync } = require('node:sqlite');
const { randomUUID } = require('node:crypto');

const EVENTOS_INICIALES = [
  { nombre: 'Festival Andino', ciudad: 'Riobamba', precio: 25.0, cupo: 1 },
  { nombre: 'Concierto Sinfónico', ciudad: 'Quito', precio: 15.0, cupo: 120 },
  { nombre: 'Teatro en la Plaza', ciudad: 'Ambato', precio: 8.5, cupo: 40 },
  { nombre: 'Noche de Pasillo', ciudad: 'Cuenca', precio: 12.0, cupo: 0 },
];

// Abre (o crea) la base de datos y deja las tablas listas.
function abrir(ruta = 'entradas.db') {
  const db = new DatabaseSync(ruta);
  // Si otra conexión tiene el bloqueo de escritura, espera hasta 5 s.
  db.exec('PRAGMA busy_timeout = 5000');
  db.exec(`
    CREATE TABLE IF NOT EXISTS evento (
      id     INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT    NOT NULL,
      ciudad TEXT    NOT NULL,
      precio REAL    NOT NULL,
      cupo   INTEGER NOT NULL CHECK (cupo >= 0)
    );
    CREATE TABLE IF NOT EXISTS compra (
      clave       TEXT    PRIMARY KEY,
      evento_id   INTEGER NOT NULL REFERENCES evento(id),
      comprobante TEXT    NOT NULL UNIQUE,
      creada      TEXT    NOT NULL
    );
  `);

  db.exec('BEGIN IMMEDIATE');
  try {
    const { total } = db.prepare('SELECT COUNT(*) AS total FROM evento').get();
    if (total === 0) {
      const insertar = db.prepare(
        'INSERT INTO evento (nombre, ciudad, precio, cupo) VALUES (?, ?, ?, ?)'
      );
      for (const e of EVENTOS_INICIALES) {
        insertar.run(e.nombre, e.ciudad, e.precio, e.cupo);
      }
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
  return db;
}

function listarEventos(db) {
  return db
    .prepare('SELECT id, nombre, ciudad, precio, cupo FROM evento ORDER BY id')
    .all()
    .map((e) => ({ id: e.id, nombre: e.nombre, ciudad: e.ciudad, precio: e.precio, cupo: e.cupo }));
}

function contarVentas(db, eventoId) {
  return db.prepare('SELECT COUNT(*) AS total FROM compra WHERE evento_id = ?').get(eventoId).total;
}

// Compra una entrada.
// - clave: clave de idempotencia. Si la misma compra se envía dos veces con la
//   misma clave, se devuelve el comprobante original y NO se descuenta otro cupo.
// - El cupo solo baja cuando todavía queda disponibilidad (cupo > 0).
// Devuelve { status, ... } con el código HTTP que debe responder el servidor.
function comprar(db, { eventoId, clave } = {}) {
  const id = Number(eventoId);
  if (!Number.isInteger(id) || id <= 0) {
    return { status: 400, error: 'eventoId inválido' };
  }
  if (typeof clave !== 'string' || clave.trim() === '' || clave.length > 100) {
    return { status: 400, error: 'clave de compra inválida' };
  }

  // BEGIN IMMEDIATE toma el bloqueo de escritura: dos conexiones no pueden
  // descontar el mismo cupo al mismo tiempo.
  db.exec('BEGIN IMMEDIATE');
  try {
    // 1) Reintento: ¿ya existe una compra con esta clave?
    const previa = db
      .prepare('SELECT evento_id, comprobante FROM compra WHERE clave = ?')
      .get(clave);
    if (previa) {
      db.exec('ROLLBACK');
      if (previa.evento_id !== id) {
        return { status: 409, error: 'La clave ya se usó para otro evento' };
      }
      return { status: 200, reintento: true, eventoId: id, comprobante: previa.comprobante };
    }

    // 2) Descuento condicionado: solo si cupo > 0.
    const resultado = db
      .prepare('UPDATE evento SET cupo = cupo - 1 WHERE id = ? AND cupo > 0')
      .run(id);

    if (resultado.changes === 0) {
      const existe = db.prepare('SELECT 1 AS si FROM evento WHERE id = ?').get(id);
      db.exec('ROLLBACK');
      if (!existe) return { status: 404, error: 'El evento no existe' };
      return { status: 409, error: 'Agotado' };
    }

    // 3) Registrar la compra con su comprobante.
    const comprobante = `ENT-${id}-${randomUUID().slice(0, 8).toUpperCase()}`;
    db.prepare(
      'INSERT INTO compra (clave, evento_id, comprobante, creada) VALUES (?, ?, ?, ?)'
    ).run(clave, id, comprobante, new Date().toISOString());

    db.exec('COMMIT');
    return { status: 201, reintento: false, eventoId: id, comprobante };
  } catch (error) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // La transacción ya estaba cerrada.
    }
    throw error;
  }
}

module.exports = { abrir, listarEventos, contarVentas, comprar };
