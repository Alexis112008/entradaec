# Instrucciones de Copilot para EntradaEC

EntradaEC es una boletería de eventos de práctica (CTT–FISEI, UTA).

## Estructura del proyecto

- `public/index.html` y `public/app.js`: interfaz de la cartelera.
- `server.js`: servidor HTTP local. Expone `GET /api/eventos` y `POST /api/compras`.
- `tienda.js`: reglas de compra. La función `comprar()` descuenta cupos y maneja reintentos.
- `tienda.test.js`: pruebas con `node:test`. Se ejecutan con `npm test`.
- `.github/workflows/entrega.yml`: GitHub Actions (jobs `pruebas` y `entrega`).

## Reglas de negocio

- Nunca se vende una entrada si el cupo es 0. El descuento usa
  `UPDATE evento SET cupo = cupo - 1 WHERE id = ? AND cupo > 0`.
- Cada compra tiene una clave de idempotencia. Si la misma compra se envía dos veces
  con la misma clave y evento, se devuelve el comprobante original y no se descuenta
  otro cupo.
- Estados HTTP: 201 compra nueva, 200 reintento, 409 agotado o clave usada en otro
  evento, 404 evento inexistente, 400 datos inválidos.

## Pautas

- Responde en español y con lenguaje sencillo.
- Fundamenta cada afirmación en archivos y funciones concretas del repositorio.
- No inventes ejecuciones de pruebas: distingue entre pruebas escritas y pruebas ejecutadas.
- La base `entradas.db` es local y no se publica (está en `.gitignore`).
