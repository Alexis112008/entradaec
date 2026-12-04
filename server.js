// Servidor local de EntradaEC (sin dependencias externas).
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { abrir, listarEventos, comprar } = require('./tienda');

const PUERTO = Number(process.env.PORT) || 3000;
const db = abrir(path.join(__dirname, 'entradas.db'));

const ARCHIVOS = {
  '/': { archivo: 'index.html', tipo: 'text/html; charset=utf-8' },
  '/index.html': { archivo: 'index.html', tipo: 'text/html; charset=utf-8' },
  '/app.js': { archivo: 'app.js', tipo: 'text/javascript; charset=utf-8' },
};

function responderJson(res, status, datos) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(datos));
}

function leerCuerpo(req) {
  return new Promise((resolve, reject) => {
    let texto = '';
    req.setEncoding('utf8');
    req.on('data', (parte) => {
      texto += parte;
      if (texto.length > 10_000) {
        reject(new Error('Cuerpo demasiado grande'));
        req.destroy();
      }
    });
    req.on('end', () => resolve(texto));
    req.on('error', reject);
  });
}

const servidor = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  try {
    if (req.method === 'GET' && url.pathname === '/api/eventos') {
      return responderJson(res, 200, listarEventos(db));
    }

    if (req.method === 'POST' && url.pathname === '/api/compras') {
      let datos;
      try {
        datos = JSON.parse((await leerCuerpo(req)) || '{}');
      } catch {
        return responderJson(res, 400, { error: 'JSON inválido' });
      }
      const resultado = comprar(db, { eventoId: datos.eventoId, clave: datos.clave });
      return responderJson(res, resultado.status, resultado);
    }

    const estatico = ARCHIVOS[url.pathname];
    if (req.method === 'GET' && estatico) {
      const contenido = fs.readFileSync(path.join(__dirname, 'public', estatico.archivo));
      res.writeHead(200, { 'Content-Type': estatico.tipo });
      return res.end(contenido);
    }

    responderJson(res, 404, { error: 'No encontrado' });
  } catch (error) {
    console.error(error);
    responderJson(res, 500, { error: 'Error interno' });
  }
});

servidor.listen(PUERTO, () => {
  console.log(`EntradaEC se ejecuta en http://localhost:${PUERTO}`);
});
