(async () => {
  const usuario = await iniciarInterfaz('/reportes.html');
  if (!usuario) return;

  const datos = await api('/api/reportes');
  if (!datos) return;

  const valores = {
    cantidadProveedoresReporte: datos.totalProveedores,
    cantidadRRHHReporte: datos.totalRRHH,
    cantidadComprasReporte: datos.totalCompras,
    cantidadOrdenesReporte: datos.totalOrdenes,
    cantidadProveedoresReporteTabla: datos.totalProveedores,
    cantidadRRHHReporteTabla: datos.totalRRHH,
    cantidadRRHHPendientesReporteTabla: datos.rrhhPendientes,
    cantidadRRHHAprobadasReporteTabla: datos.rrhhAprobadas,
    cantidadComprasReporteTabla: datos.totalCompras,
    cantidadOrdenesReporteTabla: datos.totalOrdenes
  };

  Object.entries(valores).forEach(([id, valor]) => {
    document.getElementById(id).textContent = valor;
  });

  document.getElementById('botonCSV').addEventListener('click', () => {
    const filas = [...document.querySelectorAll('#tablaReportes tr')].map((fila) => [
      fila.cells[0].textContent.trim(),
      fila.cells[1].textContent.trim()
    ]);

    const csv = [['Indicador', 'Valor'], ...filas]
      .map((fila) => fila.map((valor) => `"${String(valor).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const archivo = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    const enlace = document.createElement('a');
    enlace.href = URL.createObjectURL(archivo);
    enlace.download = 'reporte_alicorp.csv';
    enlace.click();
  });
})();
