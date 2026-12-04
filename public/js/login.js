document.getElementById('formularioIngreso').addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const mensaje = document.getElementById('mensaje');
  mensaje.innerHTML = '';
  const usuario = document.getElementById('usuario').value.trim();
  const contrasena = document.getElementById('contrasena').value;
  try {
    const respuesta = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usuario, contrasena })
    });
    const datos = await respuesta.json();
    if (!respuesta.ok) {
      mensaje.innerHTML = `<div class="alerta alerta-error">${datos.error || 'Error al iniciar sesión'}</div>`;
      return;
    }
    window.location.href = '/inicio.html';
  } catch (error) {
    mensaje.innerHTML = '<div class="alerta alerta-error">No se pudo conectar con el servidor.</div>';
  }
});
