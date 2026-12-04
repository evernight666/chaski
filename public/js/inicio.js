(async () => {
  try {
    const usuario = await iniciarInterfaz('/inicio.html');
    if (!usuario) return;

    const datos = await api('/api/dashboard');
    if (!datos) return;

    document.getElementById('cantidadProveedores').textContent = datos.proveedores;
    document.getElementById('cantidadRRHHPendientes').textContent = datos.rrhhPendientes;
    document.getElementById('cantidadComprasPendientes').textContent = datos.compraPendientes;
    document.getElementById('cantidadOrdenes').textContent = datos.ordenes;

    const tabla = document.getElementById('tablaActividad');
    tabla.innerHTML = datos.actividad.length
      ? datos.actividad.map((actividad) => `
        <tr>
          <td>${formatearFecha(actividad.fecha)}</td>
          <td>${escaparHTML(actividad.usuario)}</td>
          <td>${escaparHTML(actividad.modulo)}</td>
          <td>${escaparHTML(actividad.accion)}</td>
          <td>${escaparHTML(actividad.detalle)}</td>
        </tr>
      `).join('')
      : '<tr><td colspan="5">Sin actividad reciente.</td></tr>';
  } catch (error) {
    console.error(error);
  }
})();
