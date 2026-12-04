let usuario;
let proveedores = [];

function alertaDocumento(fecha) {
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const vencimiento = new Date(fecha + 'T00:00:00');
  const dias = (vencimiento - hoy) / (1000 * 60 * 60 * 24);

  if (dias < 0) return '<span class="estado estado-vencido">Vencido</span>';
  if (dias <= 30) return '<span class="estado estado-pendiente">Por vencer</span>';
  return '<span class="estado estado-activo">Vigente</span>';
}

async function cargarProveedores() {
  proveedores = await api('/api/proveedores');
  if (!proveedores) return;

  const esAdministrador = usuario.rol === 'Administrador';
  document.getElementById('tablaProveedores').innerHTML = proveedores.length
    ? proveedores.map((proveedor) => `<tr>
        <td>${escaparHTML(proveedor.ruc)}</td>
        <td>${escaparHTML(proveedor.razon_social)}</td>
        <td>${escaparHTML(proveedor.contacto)}</td>
        <td>${escaparHTML(proveedor.telefono)}</td>
        <td>${escaparHTML(proveedor.correo)}</td>
        <td>${escaparHTML(proveedor.direccion)}</td>
        <td class="acciones">
          <button class="boton boton-pequeno" onclick="editar(${proveedor.id})">Editar</button>
          ${esAdministrador ? `<button class="boton boton-pequeno boton-rojo" onclick="eliminar(${proveedor.id})">Eliminar</button>` : ''}
        </td>
      </tr>`).join('')
    : '<tr><td colspan="7">Sin proveedores.</td></tr>';

  document.getElementById('proveedorDocumento').innerHTML = '<option value="">Seleccione...</option>' +
    proveedores.map((proveedor) => `<option value="${proveedor.id}">${escaparHTML(proveedor.razon_social)} (${escaparHTML(proveedor.ruc)})</option>`).join('');
}

async function cargarDocumentos() {
  const documentos = await api('/api/documentos');
  if (!documentos) return;

  const esAdministrador = usuario.rol === 'Administrador';
  document.getElementById('tablaDocumentos').innerHTML = documentos.length
    ? documentos.map((documento) => `<tr>
        <td>${escaparHTML(documento.razon_social)}</td>
        <td>${escaparHTML(documento.nombre_documento)}</td>
        <td>${escaparHTML(documento.tipo)}</td>
        <td>${formatearDia(documento.fecha_vencimiento)}</td>
        <td>${alertaDocumento(documento.fecha_vencimiento)}</td>
        <td>${esAdministrador ? `<button class="boton boton-pequeno boton-rojo" onclick="eliminarDocumento(${documento.id})">Eliminar</button>` : '-'}</td>
      </tr>`).join('')
    : '<tr><td colspan="6">Sin documentos.</td></tr>';
}

function editar(id) {
  const proveedor = proveedores.find((registro) => registro.id === id);
  if (!proveedor) return;

  idProveedor.value = proveedor.id;
  ruc.value = proveedor.ruc;
  razon_social.value = proveedor.razon_social;
  contacto.value = proveedor.contacto;
  telefono.value = proveedor.telefono;
  correo.value = proveedor.correo;
  direccion.value = proveedor.direccion;
  tituloFormulario.textContent = 'Editar proveedor';
  botonCancelar.style.display = 'inline-block';
}

async function eliminar(id) {
  if (!confirm('¿Eliminar proveedor?')) return;
  try {
    await api(`/api/proveedores/${id}`, { method: 'DELETE' });
    mostrarMensaje('Proveedor eliminado.');
    cargarProveedores();
    cargarDocumentos();
  } catch (error) {
    mostrarMensaje(error.message, 'error');
  }
}

async function eliminarDocumento(id) {
  if (!confirm('¿Eliminar documento?')) return;
  try {
    await api(`/api/documentos/${id}`, { method: 'DELETE' });
    mostrarMensaje('Documento eliminado.');
    cargarDocumentos();
  } catch (error) {
    mostrarMensaje(error.message, 'error');
  }
}

function limpiarFormulario() {
  formularioProveedor.reset();
  idProveedor.value = '';
  tituloFormulario.textContent = 'Registrar proveedor';
  botonCancelar.style.display = 'none';
}

(async () => {
  usuario = await iniciarInterfaz('/proveedores.html');
  if (!usuario) return;

  botonCancelar.addEventListener('click', limpiarFormulario);

  formularioProveedor.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const datos = {
      ruc: ruc.value.trim(),
      razon_social: razon_social.value.trim(),
      contacto: contacto.value.trim(),
      telefono: telefono.value.trim(),
      correo: correo.value.trim(),
      direccion: direccion.value.trim()
    };
    try {
      const id = idProveedor.value;
      if (id) await api(`/api/proveedores/${id}`, { method: 'PUT', body: JSON.stringify(datos) });
      else await api('/api/proveedores', { method: 'POST', body: JSON.stringify(datos) });

      mostrarMensaje(id ? 'Proveedor actualizado.' : 'Proveedor registrado.');
      limpiarFormulario();
      cargarProveedores();
      cargarDocumentos();
    } catch (error) {
      mostrarMensaje(error.message, 'error');
    }
  });

  formularioDocumento.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const proveedorId = proveedorDocumento.value;
    if (!proveedorId) {
      mostrarMensaje('Seleccione un proveedor.', 'error');
      return;
    }
    const datos = {
      nombre_documento: nombreDocumento.value.trim(),
      tipo: tipoDocumento.value.trim(),
      fecha_vencimiento: vencimientoDocumento.value
    };
    try {
      await api(`/api/proveedores/${proveedorId}/documentos`, { method: 'POST', body: JSON.stringify(datos) });
      formularioDocumento.reset();
      mostrarMensaje('Documento registrado.');
      cargarDocumentos();
    } catch (error) {
      mostrarMensaje(error.message, 'error');
    }
  });

  await cargarProveedores();
  await cargarDocumentos();
})();
