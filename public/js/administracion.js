let usuarios = [];

async function cargarUsuarios() {
  usuarios = await api('/api/usuarios');
  if (!usuarios) return;

  document.getElementById('tablaUsuarios').innerHTML = usuarios.map((usuario) => `<tr>
    <td>${escaparHTML(usuario.nombre)}</td>
    <td>${escaparHTML(usuario.usuario)}</td>
    <td>${escaparHTML(usuario.rol)}</td>
    <td>${etiquetaEstado(usuario.estado)}</td>
    <td class="acciones">
      <button class="boton boton-pequeno" onclick="editar(${usuario.id})">Editar</button>
      <button class="boton boton-pequeno ${usuario.estado === 'Activo' ? 'boton-amarillo' : 'boton-verde'}" onclick="cambiarEstado(${usuario.id},'${usuario.estado === 'Activo' ? 'Inactivo' : 'Activo'}')">${usuario.estado === 'Activo' ? 'Desactivar' : 'Activar'}</button>
    </td>
  </tr>`).join('');
}

async function cargarActividad() {
  const actividad = await api('/api/actividad');
  if (!actividad) return;

  document.getElementById('tablaActividad').innerHTML = actividad.length
    ? actividad.map((registro) => `<tr>
        <td>${formatearFecha(registro.fecha)}</td>
        <td>${escaparHTML(registro.usuario)}</td>
        <td>${escaparHTML(registro.modulo)}</td>
        <td>${escaparHTML(registro.accion)}</td>
        <td>${escaparHTML(registro.detalle)}</td>
      </tr>`).join('')
    : '<tr><td colspan="5">Sin actividad.</td></tr>';
}

function editar(id) {
  const usuarioEditado = usuarios.find((registro) => registro.id === id);
  if (!usuarioEditado) return;

  idUsuario.value = usuarioEditado.id;
  nombre.value = usuarioEditado.nombre;
  usuario.value = usuarioEditado.usuario;
  rol.value = usuarioEditado.rol;
  estado.value = usuarioEditado.estado;
  contrasena.value = '';
  tituloUsuario.textContent = 'Editar usuario';
  botonCancelar.style.display = 'inline-block';
  ayudaContrasena.textContent = '(dejar vacío para no cambiar)';
}

async function cambiarEstado(id, estadoNuevo) {
  try {
    await api(`/api/usuarios/${id}/estado`, { method: 'PATCH', body: JSON.stringify({ estado: estadoNuevo }) });
    mostrarMensaje('Estado actualizado.');
    cargarUsuarios();
    cargarActividad();
  } catch (error) {
    mostrarMensaje(error.message, 'error');
  }
}

function limpiarFormulario() {
  formularioUsuario.reset();
  idUsuario.value = '';
  tituloUsuario.textContent = 'Registrar usuario';
  botonCancelar.style.display = 'none';
  ayudaContrasena.textContent = '(obligatoria al crear)';
}

(async () => {
  const usuarioActual = await iniciarInterfaz('/administracion.html');
  if (!usuarioActual) return;

  botonCancelar.addEventListener('click', limpiarFormulario);

  formularioUsuario.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const id = idUsuario.value;
    const datos = {
      nombre: nombre.value.trim(),
      usuario: usuario.value.trim(),
      contrasena: contrasena.value,
      rol: rol.value,
      estado: estado.value
    };

    if (!id && !datos.contrasena) {
      mostrarMensaje('La contraseña es obligatoria al crear.', 'error');
      return;
    }

    try {
      if (id) await api(`/api/usuarios/${id}`, { method: 'PUT', body: JSON.stringify(datos) });
      else await api('/api/usuarios', { method: 'POST', body: JSON.stringify(datos) });

      mostrarMensaje(id ? 'Usuario actualizado.' : 'Usuario registrado.');
      limpiarFormulario();
      cargarUsuarios();
      cargarActividad();
    } catch (error) {
      mostrarMensaje(error.message, 'error');
    }
  });

  await cargarUsuarios();
  await cargarActividad();
})();
