// Interfaz de la cartelera de EntradaEC.
const contenedor = document.getElementById('eventos');
const mensaje = document.getElementById('mensaje');

function mostrarMensaje(texto, tipo) {
  mensaje.textContent = texto;
  mensaje.className = tipo;
}

function nuevaClave() {
  if (window.crypto && typeof window.crypto.randomUUID === 'function') {
    return window.crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function crearTarjeta(evento) {
  const tarjeta = document.createElement('article');
  tarjeta.className = 'evento';

  const titulo = document.createElement('h2');
  titulo.textContent = evento.nombre;

  const ciudad = document.createElement('p');
  ciudad.className = 'dato';
  ciudad.textContent = `Ciudad: ${evento.ciudad}`;

  const precio = document.createElement('p');
  precio.className = 'dato';
  precio.textContent = `Precio: $${Number(evento.precio).toFixed(2)}`;

  const cupo = document.createElement('p');
  if (evento.cupo > 0) {
    cupo.className = 'cupo';
    cupo.textContent = `Cupo disponible: ${evento.cupo}`;
  } else {
    cupo.className = 'agotado';
    cupo.textContent = 'Agotado';
  }

  const boton = document.createElement('button');
  boton.type = 'button';
  boton.textContent = evento.cupo > 0 ? 'Comprar una entrada' : 'Agotado';
  boton.disabled = evento.cupo <= 0;
  boton.addEventListener('click', () => comprar(evento, boton));

  tarjeta.append(titulo, ciudad, precio, cupo, boton);
  return tarjeta;
}

async function cargarEventos() {
  try {
    const respuesta = await fetch('/api/eventos');
    if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
    const eventos = await respuesta.json();
    contenedor.replaceChildren(...eventos.map(crearTarjeta));
  } catch (error) {
    contenedor.textContent = 'No se pudo cargar la cartelera.';
    console.error(error);
  }
}

async function comprar(evento, boton) {
  boton.disabled = true;
  // La misma clave identifica esta compra: si se reenvía, no se cobra dos veces.
  const clave = nuevaClave();
  try {
    const respuesta = await fetch('/api/compras', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventoId: evento.id, clave }),
    });
    const datos = await respuesta.json();
    if (respuesta.status === 201 || respuesta.status === 200) {
      mostrarMensaje(`Compra confirmada para ${evento.nombre}. Comprobante: ${datos.comprobante}`, 'ok');
    } else {
      mostrarMensaje(`${evento.nombre}: ${datos.error || 'no se pudo comprar'}`, 'error');
    }
  } catch (error) {
    mostrarMensaje('Error de conexión con el servidor.', 'error');
    console.error(error);
  }
  await cargarEventos();
}

cargarEventos();
