let usuario;
let compras = [];

function puedeGestionarCompra(fila) {
  return usuario.rol === 'Administrador' || fila.usuario_registro === usuario.usuario;
}

function accionesCompra(fila) {
  const botones = [];
  const esAdministrador = usuario.rol === 'Administrador';

  if (puedeGestionarCompra(fila) && fila.estado === 'Pendiente') {
    botones.push(`<button class="boton boton-pequeno" onclick="editarCompra(${fila.id})">Editar</button>`);
    botones.push(`<button class="boton boton-pequeno boton-rojo" onclick="eliminarCompra(${fila.id})">Eliminar</button>`);
  }

  if (esAdministrador && fila.estado === 'Pendiente') {
    botones.push(`<button class="boton boton-pequeno" onclick="cambiar(${fila.id},'En proceso')">En proceso</button>`);
  }

  if (esAdministrador && fila.estado !== 'Aprobada' && fila.estado !== 'Rechazada') {
    botones.push(`<button class="boton boton-pequeno boton-verde" onclick="cambiar(${fila.id},'Aprobada')">Aprobar</button>`);
    botones.push(`<button class="boton boton-pequeno boton-rojo" onclick="cambiar(${fila.id},'Rechazada')">Rechazar</button>`);
  }

  return botones.length ? `<div class="acciones">${botones.join('')}</div>` : '-';
}

async function cargarCompras() {
  const filas = await api('/api/compras');
  if (!filas) return;
  compras = filas;

  document.getElementById('tablaCompras').innerHTML = filas.length
    ? filas.map((fila) => `<tr>
        <td>${fila.producto_servicio}</td>
        <td>${escaparHTML(fila.id)}</td>
        <td>${fila.cantidad}</td>
        <td>${escaparHTML(fila.descripcion)}</td>
        <td>${escaparHTML(fila.usuario_registro)}</td>
        <td>${formatearDia(fila.fecha_registro)}</td>
        <td>${etiquetaEstado(fila.estado)}</td>
        <td>${accionesCompra(fila)}</td>
      </tr>`).join('')
    : '<tr><td colspan="8">Sin solicitudes.</td></tr>';

  document.getElementById('ordenSolicitud').innerHTML = '<option value="">Ninguna</option>' +
    filas.map((fila) => `<option value="${fila.id}">#${fila.id} - ${escaparHTML(fila.producto_servicio)}</option>`).join('');
}

async function cargarOrdenes() {
  const filas = await api('/api/ordenes');
  if (!filas) return;

  document.getElementById('tablaOrdenes').innerHTML = filas.length
    ? filas.map((fila) => `<tr>
        <td>${fila.id}</td>
        <td>${fila.solicitud_compra_id || '-'}</td>
        <td>${escaparHTML(fila.proveedor)}</td>
        <td>${escaparHTML(fila.detalle)}</td>
        <td>${fila.cantidad}</td>
        <td>${formatearDia(fila.fecha)}</td>
        <td>${etiquetaEstado(fila.estado)}</td>
        <td>${escaparHTML(fila.usuario_registro)}</td>
      </tr>`).join('')
    : '<tr><td colspan="8">Sin órdenes.</td></tr>';
}

function verDetalleCompra(id) {
  const fila = compras.find((registro) => registro.id === id);
  if (!fila) return;

  mostrarDetalle(`Detalle de la solicitud #${fila.id}`, [
    ['Producto/Servicio', fila.producto_servicio],
    ['Cantidad', fila.cantidad],
    ['Descripción', fila.descripcion],
    ['ID', fila.id],
    ['Usuario', fila.usuario_registro],
    ['Fecha', formatearDia(fila.fecha_registro)],
    ['Estado', fila.estado]
  ]);
}

window.verDetalleCompra = verDetalleCompra;

async function cambiar(id, estado) {
  try {
    await api(`/api/compras/${id}/estado`, { method: 'PATCH', body: JSON.stringify({ estado }) });
    mostrarMensaje('Estado actualizado.');
    cargarCompras();
  } catch (error) {
    mostrarMensaje(error.message, 'error');
  }
}

function editarCompra(id) {
  const fila = compras.find((registro) => registro.id === id);
  if (!fila) return;

  document.getElementById('idCompra').value = fila.id;
  document.getElementById('producto').value = fila.producto_servicio;
  document.getElementById('cantidad').value = fila.cantidad;
  document.getElementById('descripcion').value = fila.descripcion;

  document.getElementById('tituloCompra').textContent = `Editar solicitud #${fila.id}`;
  document.getElementById('botonGuardarCompra').textContent = 'Guardar cambios';
  document.getElementById('botonCancelarCompra').style.display = 'inline-block';
  document.querySelector('.panel').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function eliminarCompra(id) {
  if (!window.confirm(`¿Eliminar la solicitud de compra #${id}? Esta acción no se puede deshacer.`)) return;
  try {
    await api(`/api/compras/${id}`, { method: 'DELETE' });
    mostrarMensaje('Solicitud eliminada.');
    limpiarFormularioCompra();
    cargarCompras();
  } catch (error) {
    mostrarMensaje(error.message, 'error');
  }
}

function limpiarFormularioCompra() {
  document.getElementById('formularioCompra').reset();
  document.getElementById('idCompra').value = '';
  document.getElementById('tituloCompra').textContent = 'Registrar solicitud de compra';
  document.getElementById('botonGuardarCompra').textContent = 'Registrar solicitud';
  document.getElementById('botonCancelarCompra').style.display = 'none';
}

(async () => {
  usuario = await iniciarInterfaz('/abastecimiento.html');
  if (!usuario) return;

  document.getElementById('ordenFecha').value = new Date().toISOString().slice(0, 10);
  document.getElementById('botonCancelarCompra').addEventListener('click', limpiarFormularioCompra);

  document.getElementById('formularioCompra').addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const id = document.getElementById('idCompra').value;
    const datos = {
      producto_servicio: document.getElementById('producto').value.trim(),
      cantidad: Number(document.getElementById('cantidad').value),
      descripcion: document.getElementById('descripcion').value.trim()
    };
    try {
      if (id) {
        await api(`/api/compras/${id}`, { method: 'PUT', body: JSON.stringify(datos) });
        mostrarMensaje('Solicitud actualizada.');
      } else {
        await api('/api/compras', { method: 'POST', body: JSON.stringify(datos) });
        mostrarMensaje('Solicitud registrada.');
      }
      limpiarFormularioCompra();
      cargarCompras();
    } catch (error) {
      mostrarMensaje(error.message, 'error');
    }
  });

  document.getElementById('formularioOrden').addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const datos = {
      solicitud_compra_id: document.getElementById('ordenSolicitud').value || null,
      proveedor: document.getElementById('ordenProveedor').value.trim(),
      detalle: document.getElementById('ordenDetalle').value.trim(),
      cantidad: Number(document.getElementById('ordenCantidad').value),
      fecha: document.getElementById('ordenFecha').value
    };
    try {
      await api('/api/ordenes', { method: 'POST', body: JSON.stringify(datos) });
      evento.target.reset();
      document.getElementById('ordenFecha').value = new Date().toISOString().slice(0, 10);
      mostrarMensaje('Orden registrada.');
      cargarOrdenes();
    } catch (error) {
      mostrarMensaje(error.message, 'error');
    }
  });

  await cargarCompras();
  await cargarOrdenes();
})();
