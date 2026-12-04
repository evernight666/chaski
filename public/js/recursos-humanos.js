let usuario;

async function cargarSolicitudes() {
  const filas = await api('/api/rrhh');
  if (!filas) return;

  const esAdministrador = usuario.rol === 'Administrador';
  document.getElementById('thAccion').style.display = esAdministrador ? '' : 'none';

  const tabla = document.getElementById('tablaRRHH');
  tabla.innerHTML = filas.length
    ? filas.map((fila) => `<tr>
        <td>${fila.id}</td>
        <td>${escaparHTML(fila.tipo)}</td>
        <td>${formatearDia(fila.fecha_inicio)}</td>
        <td>${formatearDia(fila.fecha_fin)}</td>
        <td>${escaparHTML(fila.motivo)}</td>
        <td>${escaparHTML(fila.usuario_registro)}</td>
        <td>${formatearDia(fila.fecha_registro)}</td>
        <td>${etiquetaEstado(fila.estado)}</td>
        <td style="${esAdministrador ? '' : 'display:none'}">${fila.estado === 'Pendiente'
          ? `<div class="acciones">
              <button class="boton boton-pequeno boton-verde" onclick="cambiar(${fila.id},'Aprobada')">Aprobar</button>
              <button class="boton boton-pequeno boton-rojo" onclick="cambiar(${fila.id},'Rechazada')">Rechazar</button>
            </div>`
          : '-'}</td>
      </tr>`).join('')
    : '<tr><td colspan="9">Sin solicitudes.</td></tr>';
}

async function cambiar(id, estado) {
  try {
    await api(`/api/rrhh/${id}/estado`, { method: 'PATCH', body: JSON.stringify({ estado }) });
    mostrarMensaje('Estado actualizado.');
    cargarSolicitudes();
  } catch (error) {
    mostrarMensaje(error.message, 'error');
  }
}

(async () => {
  usuario = await iniciarInterfaz('/recursos-humanos.html');
  if (!usuario) return;

  document.getElementById('formularioRRHH').addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const datos = {
      tipo: tipo.value,
      fecha_inicio: fecha_inicio.value,
      fecha_fin: fecha_fin.value,
      motivo: motivo.value.trim()
    };
    try {
      await api('/api/rrhh', { method: 'POST', body: JSON.stringify(datos) });
      evento.target.reset();
      mostrarMensaje('Solicitud registrada.');
      cargarSolicitudes();
    } catch (error) {
      mostrarMensaje(error.message, 'error');
    }
  });

  cargarSolicitudes();
})();
