let usuario;
let solicitudes = [];

function fechaParaInput(valor) {
  return valor ? String(valor).slice(0, 10) : '';
}

function puedeGestionar(fila) {
  return usuario.rol === 'Administrador' || fila.usuario_registro === usuario.usuario;
}

function accionesSolicitud(fila) {
  if (!puedeGestionar(fila)) return '-';
  const botones = [];
  if (fila.estado === 'Pendiente') {
    botones.push(`<button class="boton boton-pequeno" onclick="editarSolicitud(${fila.id})">Editar</button>`);
    botones.push(`<button class="boton boton-pequeno boton-rojo" onclick="eliminarSolicitud(${fila.id})">Eliminar</button>`);
    if (usuario.rol === 'Administrador') {
      botones.push(`<button class="boton boton-pequeno boton-verde" onclick="cambiar(${fila.id},'Aprobada')">Aprobar</button>`);
      botones.push(`<button class="boton boton-pequeno boton-rojo" onclick="cambiar(${fila.id},'Rechazada')">Rechazar</button>`);
    }
  }
  return botones.length ? `<div class="acciones">${botones.join('')}</div>` : '-';
}

async function cargarSolicitudes() {
  const filas = await api('/api/rrhh');
  if (!filas) return;
  solicitudes = filas;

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
        <td>${accionesSolicitud(fila)}</td>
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

function editarSolicitud(id) {
  const fila = solicitudes.find((registro) => registro.id === id);
  if (!fila) return;

  document.getElementById('idSolicitud').value = fila.id;
  document.getElementById('tipo').value = fila.tipo;
  document.getElementById('fecha_inicio').value = fechaParaInput(fila.fecha_inicio);
  document.getElementById('fecha_fin').value = fechaParaInput(fila.fecha_fin);
  document.getElementById('motivo').value = fila.motivo;

  document.getElementById('tituloRRHH').textContent = `Editar solicitud #${fila.id}`;
  document.getElementById('botonGuardarRRHH').textContent = 'Guardar cambios';
  document.getElementById('botonCancelarRRHH').style.display = 'inline-block';
  document.querySelector('.panel').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function eliminarSolicitud(id) {
  if (!window.confirm(`¿Eliminar la solicitud #${id}? Esta acción no se puede deshacer.`)) return;
  try {
    await api(`/api/rrhh/${id}`, { method: 'DELETE' });
    mostrarMensaje('Solicitud eliminada.');
    limpiarFormulario();
    cargarSolicitudes();
  } catch (error) {
    mostrarMensaje(error.message, 'error');
  }
}

function limpiarFormulario() {
  document.getElementById('formularioRRHH').reset();
  document.getElementById('idSolicitud').value = '';
  document.getElementById('tituloRRHH').textContent = 'Registrar solicitud';
  document.getElementById('botonGuardarRRHH').textContent = 'Registrar solicitud';
  document.getElementById('botonCancelarRRHH').style.display = 'none';
}

(async () => {
  usuario = await iniciarInterfaz('/recursos-humanos.html');
  if (!usuario) return;

  document.getElementById('botonCancelarRRHH').addEventListener('click', limpiarFormulario);

  document.getElementById('formularioRRHH').addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const id = document.getElementById('idSolicitud').value;
    const datos = {
      tipo: document.getElementById('tipo').value,
      fecha_inicio: document.getElementById('fecha_inicio').value,
      fecha_fin: document.getElementById('fecha_fin').value,
      motivo: document.getElementById('motivo').value.trim()
    };
    try {
      if (id) {
        await api(`/api/rrhh/${id}`, { method: 'PUT', body: JSON.stringify(datos) });
        mostrarMensaje('Solicitud actualizada.');
      } else {
        await api('/api/rrhh', { method: 'POST', body: JSON.stringify(datos) });
        mostrarMensaje('Solicitud registrada.');
      }
      limpiarFormulario();
      cargarSolicitudes();
    } catch (error) {
      mostrarMensaje(error.message, 'error');
    }
  });

  cargarSolicitudes();
})();
