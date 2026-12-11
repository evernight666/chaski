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

let modalDetalleTabla = null;

function obtenerModalDetalle() {
  if (modalDetalleTabla) return modalDetalleTabla;

  const overlay = document.createElement('div');
  overlay.className = 'modal-detalle';
  overlay.hidden = true;
  overlay.innerHTML = `
    <div class="modal-caja" role="dialog" aria-modal="true" aria-labelledby="tituloDetalleTabla">
      <div class="modal-cabecera">
        <h2 id="tituloDetalleTabla">Detalle del registro</h2>
        <button type="button" class="boton boton-pequeno" data-cerrar-detalle>Cerrar</button>
      </div>
      <dl id="contenidoDetalleTabla"></dl>
    </div>`;

  overlay.addEventListener('click', (evento) => {
    if (evento.target === overlay || evento.target.closest('[data-cerrar-detalle]')) {
      overlay.hidden = true;
    }
  });

  document.addEventListener('keydown', (evento) => {
    if (evento.key === 'Escape') overlay.hidden = true;
  });

  document.body.appendChild(overlay);
  modalDetalleTabla = overlay;
  return overlay;
}

function mostrarDetalle(titulo, pares) {
  const modal = obtenerModalDetalle();
  modal.querySelector('#tituloDetalleTabla').textContent = titulo;
  modal.querySelector('#contenidoDetalleTabla').innerHTML = pares
    .map(([nombre, valor]) => `<dt>${escaparHTML(nombre)}</dt><dd>${escaparHTML(valor || '-')}</dd>`)
    .join('');
  modal.hidden = false;
}

// ---------- Exportación de tablas ----------
function limpiarTablaParaExportar(tabla) {
  const copia = tabla.cloneNode(true);
  copia.querySelectorAll('button').forEach((boton) => {
    boton.replaceWith(document.createTextNode(boton.textContent.trim()));
  });

  const encabezados = Array.from(tabla.querySelectorAll('thead th')).map((th) => th.textContent.trim().toLowerCase());
  const indiceAcciones = encabezados.indexOf('acciones');
  if (indiceAcciones !== -1) {
    copia.querySelectorAll('tr').forEach((fila) => {
      if (fila.children[indiceAcciones]) fila.children[indiceAcciones].remove();
    });
  }

  copia.querySelectorAll('tr').forEach((fila) => {
    Array.from(fila.children).forEach((celda) => {
      celda.removeAttribute('class');
      celda.removeAttribute('style');
    });
  });

  return copia;
}

function nombreArchivoExportacion(titulo) {
  const limpio = String(titulo || 'tabla')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase();
  return `${limpio || 'tabla'}_${new Date().toISOString().slice(0, 10)}`;
}

function exportarTablaExcel(tabla, titulo) {
  const copia = limpiarTablaParaExportar(tabla);
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8">
    <style>table{border-collapse:collapse;font-family:Arial,sans-serif;font-size:12px}
    th,td{border:1px solid #999;padding:6px;text-align:left}th{background:#eee}</style>
    </head><body><h3>${escaparHTML(titulo)}</h3>${copia.outerHTML}</body></html>`;

  const blob = new Blob(['\ufeff', html], { type: 'application/vnd.ms-excel' });
  const enlace = document.createElement('a');
  const url = URL.createObjectURL(blob);
  enlace.href = url;
  enlace.download = `${nombreArchivoExportacion(titulo)}.xls`;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  mostrarMensaje('Tabla exportada a Excel.');
}

function exportarTablaPDF(tabla, titulo) {
  const copia = limpiarTablaParaExportar(tabla);
  const ventana = window.open('', '_blank');
  if (!ventana) {
    mostrarMensaje('Permita las ventanas emergentes para exportar a PDF.', 'error');
    return;
  }

  const generado = new Date().toLocaleString('es-PE');
  ventana.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">
    <title>${escaparHTML(titulo)}</title>
    <style>
      body{font-family:Arial,Helvetica,sans-serif;margin:28px;color:#1f2937}
      h1{font-size:18px;margin:0 0 4px;color:#c8102e}
      h2{font-size:15px;margin:0 0 2px}
      p{font-size:11px;color:#6b7280;margin:0 0 16px}
      table{border-collapse:collapse;width:100%;font-size:11px}
      th,td{border:1px solid #9ca3af;padding:5px 6px;text-align:left;vertical-align:top}
      th{background:#f3f4f6}
    </style></head>
    <body>
      <h1>Alicorp</h1>
      <h2>${escaparHTML(titulo)}</h2>
      <p>Generado el ${escaparHTML(generado)}</p>
      ${copia.outerHTML}
    </body></html>`);
  ventana.document.close();
  ventana.focus();
  setTimeout(() => ventana.print(), 400);
}

function agregarExportacionTablas() {
  document.querySelectorAll('.contenido .panel').forEach((panel) => {
    const tabla = panel.querySelector('table');
    const cabecera = panel.querySelector('.panel-cabecera');
    if (!tabla || !cabecera || cabecera.querySelector('.herramientas-exportar')) return;

    const titulo = (cabecera.querySelector('h2')?.textContent || 'Tabla').replace(/\s+/g, ' ').trim();
    const herramientas = document.createElement('div');
    herramientas.className = 'herramientas-exportar';
    herramientas.innerHTML = `
      <button type="button" class="boton boton-pequeno" data-exportar="excel">Excel</button>
      <button type="button" class="boton boton-pequeno" data-exportar="pdf">PDF</button>`;

    herramientas.addEventListener('click', (evento) => {
      const boton = evento.target.closest('[data-exportar]');
      if (!boton) return;
      if (boton.dataset.exportar === 'excel') exportarTablaExcel(tabla, titulo);
      else exportarTablaPDF(tabla, titulo);
    });

    cabecera.appendChild(herramientas);
  });
}

function configurarMenu(usuario, rutaActiva) {
  const enlaces = document.querySelectorAll('#menuNavegacion a');
  enlaces.forEach((enlace) => {
    const rolesPermitidos = (enlace.dataset.roles || '').split(',');
    const permitido = rolesPermitidos.includes(usuario.rol);
    enlace.hidden = !permitido;
    enlace.classList.toggle('activo', enlace.getAttribute('href') === rutaActiva);
  });

  document.querySelectorAll('.acceso[data-roles]').forEach((acceso) => {
    const rolesPermitidos = (acceso.dataset.roles || '').split(',');
    acceso.hidden = !rolesPermitidos.includes(usuario.rol);
  });
}

async function iniciarInterfaz(rutaActiva) {
  const sesion = await api('/api/sesion');
  if (!sesion) return null;

  const usuario = sesion.usuario;
  document.getElementById('informacionUsuario').textContent = `${usuario.nombre} (${usuario.rol})`;
  configurarMenu(usuario, rutaActiva);
  agregarExportacionTablas();

  const botonSalir = document.getElementById('botonSalir');
  if (botonSalir) {
    botonSalir.addEventListener('click', async () => {
      await fetch('/api/logout', { method: 'POST' });
      window.location.href = '/login.html';
    });
  }

  return usuario;
}
