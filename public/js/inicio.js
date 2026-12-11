// Panel principal: indicadores reales, gráficos y actividad reciente.
const graficosPanel = {};

const COLORES_ESTADO = {
  Pendiente: '#f59e0b',
  'En proceso': '#3b82f6',
  Aprobada: '#16a34a',
  Rechazada: '#dc2626',
  Activo: '#16a34a',
  Inactivo: '#dc2626'
};

const ORDEN_ESTADOS = ['Pendiente', 'En proceso', 'Aprobada', 'Rechazada'];
const PALETA = ['#c62828', '#2563eb', '#16a34a', '#f59e0b', '#7c3aed', '#0891b2'];

function colorEstado(estado, indice) {
  return COLORES_ESTADO[estado] || PALETA[indice % PALETA.length];
}

function destruirGrafico(nombre) {
  if (graficosPanel[nombre]) {
    graficosPanel[nombre].destroy();
    delete graficosPanel[nombre];
  }
}

function alternarVacio(canvas, vacio, hayDatos) {
  const lienzo = canvas.closest('.grafico-lienzo');
  if (lienzo) lienzo.hidden = !hayDatos;
  canvas.hidden = !hayDatos;
  vacio.hidden = hayDatos;
}

function prepararFilas(filas) {
  return [...(filas || [])]
    .filter((fila) => Number(fila.total) > 0)
    .sort((a, b) => {
      const posicionA = ORDEN_ESTADOS.indexOf(a.estado);
      const posicionB = ORDEN_ESTADOS.indexOf(b.estado);
      if (posicionA === -1 && posicionB === -1) return String(a.estado).localeCompare(String(b.estado));
      if (posicionA === -1) return 1;
      if (posicionB === -1) return -1;
      return posicionA - posicionB;
    });
}

function escribirLeyenda(elemento, items) {
  elemento.innerHTML = items.length
    ? items.map((item) => `<li><span class="punto" style="background:${item.color}"></span>${escaparHTML(item.etiqueta)}<strong>${item.valor}</strong></li>`).join('')
    : '';
}

function dibujarGraficoEstados(nombre, canvasId, vacioId, leyendaId, filas) {
  const canvas = document.getElementById(canvasId);
  const vacio = document.getElementById(vacioId);
  const leyenda = document.getElementById(leyendaId);
  const datos = prepararFilas(filas);

  destruirGrafico(nombre);

  if (!datos.length) {
    alternarVacio(canvas, vacio, false);
    escribirLeyenda(leyenda, []);
    return;
  }

  alternarVacio(canvas, vacio, true);
  const colores = datos.map((fila, indice) => colorEstado(fila.estado, indice));
  escribirLeyenda(leyenda, datos.map((fila, indice) => ({
    color: colores[indice],
    etiqueta: fila.estado,
    valor: fila.total
  })));

  graficosPanel[nombre] = new Chart(canvas.getContext('2d'), {
    type: 'doughnut',
    data: {
      labels: datos.map((fila) => fila.estado),
      datasets: [{
        data: datos.map((fila) => Number(fila.total)),
        backgroundColor: colores,
        borderColor: '#ffffff',
        borderWidth: 2
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '58%',
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (contexto) => ` ${contexto.label}: ${contexto.parsed}`
          }
        }
      }
    }
  });
}

function dibujarGraficoResumen(datos) {
  const canvas = document.getElementById('graficoResumen');
  const vacio = document.getElementById('vacioResumen');
  const leyenda = document.getElementById('leyendaResumen');

  const items = [
    { etiqueta: 'Proveedores', valor: Number(datos.proveedores || 0), color: '#c62828' },
    { etiqueta: 'Solicitudes RRHH', valor: Number(datos.totalRRHH || 0), color: '#2563eb' },
    { etiqueta: 'Solicitudes de compra', valor: Number(datos.totalCompras || 0), color: '#f59e0b' },
    { etiqueta: 'Órdenes de compra', valor: Number(datos.ordenes || 0), color: '#16a34a' }
  ];

  destruirGrafico('resumen');

  const hayDatos = items.some((item) => item.valor > 0);
  if (!hayDatos) {
    alternarVacio(canvas, vacio, false);
    escribirLeyenda(leyenda, []);
    return;
  }

  alternarVacio(canvas, vacio, true);
  escribirLeyenda(leyenda, items);

  graficosPanel.resumen = new Chart(canvas.getContext('2d'), {
    type: 'bar',
    data: {
      labels: items.map((item) => item.etiqueta),
      datasets: [{
        data: items.map((item) => item.valor),
        backgroundColor: items.map((item) => item.color),
        borderRadius: 5,
        maxBarThickness: 28
      }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (contexto) => ` ${contexto.parsed.x} registro(s)`
          }
        }
      },
      scales: {
        x: {
          beginAtZero: true,
          ticks: { precision: 0 }
        },
        y: {
          grid: { display: false }
        }
      }
    }
  });
}

function pintarActividad(actividad) {
  const tabla = document.getElementById('tablaActividad');
  tabla.innerHTML = actividad.length
    ? actividad.map((registro) => `
        <tr>
          <td>${formatearFecha(registro.fecha)}</td>
          <td>${escaparHTML(registro.usuario)}</td>
          <td>${escaparHTML(registro.modulo)}</td>
          <td>${escaparHTML(registro.accion)}</td>
          <td>${escaparHTML(registro.detalle)}</td>
        </tr>
      `).join('')
    : '<tr><td colspan="5">Sin actividad reciente.</td></tr>';
}

async function cargarPanel() {
  const boton = document.getElementById('botonActualizarPanel');
  if (boton) boton.disabled = true;

  try {
    const datos = await api('/api/dashboard');
    if (!datos) return;

    document.getElementById('cantidadProveedores').textContent = datos.proveedores;
    document.getElementById('cantidadRRHHPendientes').textContent = datos.rrhhPendientes;
    document.getElementById('cantidadComprasPendientes').textContent = datos.compraPendientes;
    document.getElementById('cantidadOrdenes').textContent = datos.ordenes;

    dibujarGraficoEstados('compras', 'graficoCompras', 'vacioCompras', 'leyendaCompras', datos.comprasPorEstado);
    dibujarGraficoEstados('rrhh', 'graficoRRHH', 'vacioRRHH', 'leyendaRRHH', datos.rrhhPorEstado);
    dibujarGraficoResumen(datos);
    pintarActividad(datos.actividad || []);
  } catch (error) {
    mostrarMensaje(error.message, 'error');
  } finally {
    if (boton) boton.disabled = false;
  }
}

(async () => {
  const usuario = await iniciarInterfaz('/inicio.html');
  if (!usuario) return;

  const boton = document.getElementById('botonActualizarPanel');
  if (boton) boton.addEventListener('click', cargarPanel);

  cargarPanel();
})();
