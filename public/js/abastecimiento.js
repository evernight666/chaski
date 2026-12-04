let usuario;

async function cargarCompras() {
  const filas = await api('/api/compras');
  if (!filas) return;

  const esAdministrador = usuario.rol === 'Administrador';
  document.getElementById('thAccion').style.display = esAdministrador ? '' : 'none';

  document.getElementById('tablaCompras').innerHTML = filas.length
    ? filas.map((fila) => `<tr>
        <td>${fila.id}</td>
        <td>${escaparHTML(fila.producto_servicio)}</td>
        <td>${fila.cantidad}</td>
        <td>${escaparHTML(fila.descripcion)}</td>
        <td>${escaparHTML(fila.usuario_registro)}</td>
        <td>${formatearDia(fila.fecha_registro)}</td>
        <td>${etiquetaEstado(fila.estado)}</td>
        <td style="${esAdministrador ? '' : 'display:none'}">${fila.estado !== 'Aprobada' && fila.estado !== 'Rechazada'
          ? `<div class="acciones">
              <button class="boton boton-pequeno" onclick="cambiar(${fila.id},'En proceso')">En proceso</button>
              <button class="boton boton-pequeno boton-verde" onclick="cambiar(${fila.id},'Aprobada')">Aprobar</button>
              <button class="boton boton-pequeno boton-rojo" onclick="cambiar(${fila.id},'Rechazada')">Rechazar</button>
            </div>`
          : '-'}</td>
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

async function cambiar(id, estado) {
  try {
    await api(`/api/compras/${id}/estado`, { method: 'PATCH', body: JSON.stringify({ estado }) });
    mostrarMensaje('Estado actualizado.');
    cargarCompras();
  } catch (error) {
    mostrarMensaje(error.message, 'error');
  }
}

(async () => {
  usuario = await iniciarInterfaz('/abastecimiento.html');
  if (!usuario) return;

  document.getElementById('ordenFecha').value = new Date().toISOString().slice(0, 10);

  formularioCompra.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const datos = {
      producto_servicio: producto.value.trim(),
      cantidad: Number(cantidad.value),
      descripcion: descripcion.value.trim()
    };
    try {
      await api('/api/compras', { method: 'POST', body: JSON.stringify(datos) });
      evento.target.reset();
      mostrarMensaje('Solicitud registrada.');
      cargarCompras();
    } catch (error) {
      mostrarMensaje(error.message, 'error');
    }
  });

  formularioOrden.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const datos = {
      solicitud_compra_id: ordenSolicitud.value || null,
      proveedor: ordenProveedor.value.trim(),
      detalle: ordenDetalle.value.trim(),
      cantidad: Number(ordenCantidad.value),
      fecha: ordenFecha.value
    };
    try {
      await api('/api/ordenes', { method: 'POST', body: JSON.stringify(datos) });
      evento.target.reset();
      ordenFecha.value = new Date().toISOString().slice(0, 10);
      mostrarMensaje('Orden registrada.');
      cargarOrdenes();
    } catch (error) {
      mostrarMensaje(error.message, 'error');
    }
  });

  await cargarCompras();
  await cargarOrdenes();
})();
