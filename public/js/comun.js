// Funciones comunes para todas las páginas internas.

async function api(url, opciones = {}) {
  const respuesta = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...opciones });
  if (respuesta.status === 401) {
    window.location.href = '/login.html';
    return null;
  }
  const datos = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok) throw new Error(datos.error || 'Error');
  return datos;
}

function escaparHTML(texto = '') {
  return String(texto).replace(/[&<>"']/g, (caracter) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[caracter]));
}

function mostrarMensaje(texto, tipo = 'exito') {
  const contenedor = document.getElementById('mensaje');
  if (!contenedor) return;
  contenedor.innerHTML = `<div class="alerta alerta-${tipo === 'exito' ? 'exito' : 'error'}">${escaparHTML(texto)}</div>`;
  setTimeout(() => { contenedor.innerHTML = ''; }, 3500);
}

function etiquetaEstado(estado) {
  const clase = String(estado).toLowerCase().replace(/\s+/g, '-');
  return `<span class="estado estado-${clase}">${escaparHTML(estado)}</span>`;
}

function formatearFecha(iso) {
  if (!iso) return '-';
  const fecha = new Date(iso);
  return isNaN(fecha) ? iso : fecha.toLocaleString('es-PE');
}

function formatearDia(iso) {
  if (!iso) return '-';
  const texto = String(iso);
  const fecha = new Date(texto.includes('T') ? texto : texto + 'T00:00:00');
  return isNaN(fecha) ? iso : fecha.toLocaleDateString('es-PE');
}

function configurarMenu(usuario, rutaActiva) {
  const enlaces = document.querySelectorAll('#menuNavegacion a');
  enlaces.forEach((enlace) => {
    const rolesPermitidos = (enlace.dataset.roles || '').split(',');
    const permitido = rolesPermitidos.includes(usuario.rol);
    enlace.hidden = !permitido;
    enlace.classList.toggle('activo', enlace.getAttribute('href') === rutaActiva);
  });
}

async function iniciarInterfaz(rutaActiva) {
  const sesion = await api('/api/sesion');
  if (!sesion) return null;

  const usuario = sesion.usuario;
  document.getElementById('informacionUsuario').textContent = `${usuario.nombre} (${usuario.rol})`;
  configurarMenu(usuario, rutaActiva);

  const botonSalir = document.getElementById('botonSalir');
  if (botonSalir) {
    botonSalir.addEventListener('click', async () => {
      await fetch('/api/logout', { method: 'POST' });
      window.location.href = '/login.html';
    });
  }

  return usuario;
}
