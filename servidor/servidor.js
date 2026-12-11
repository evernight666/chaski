const path = require('path');
const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const { inicializarBaseDatos, ejecutar, obtener, consultar, registrarActividad } = require('./base_datos');

const app = express();
const PUERTO = process.env.PORT || 3000;
const RUTA_PUBLIC = path.join(__dirname, '..', 'public');

app.use(express.json());

app.use(session({
  secret: 'chaski-alicorp-secreto-academico',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', maxAge: 1000 * 60 * 60 * 8 }
}));

function requiereSesion(req, res, next) {
  if (!req.session.usuario) return res.status(401).json({ error: 'Debe iniciar sesión.' });
  next();
}

function requiereRol(...roles) {
  return (req, res, next) => {
    if (!req.session.usuario) return res.status(401).json({ error: 'Debe iniciar sesión.' });
    if (!roles.includes(req.session.usuario.rol)) return res.status(403).json({ error: 'No tiene permisos para esta acción.' });
    next();
  };
}

function protegerPagina(roles) {
  return (req, res, next) => {
    if (!req.session.usuario) return res.redirect('/login.html');
    if (roles && !roles.includes(req.session.usuario.rol)) return res.redirect('/inicio.html');
    next();
  };
}

async function contarAdministradoresActivos() {
  const fila = await obtener("SELECT COUNT(*) as total FROM usuarios WHERE rol='Administrador' AND estado='Activo'");
  return fila ? fila.total : 0;
}

// Protección de páginas HTML
app.get('/login.html', (req, res, next) => {
  if (req.session.usuario) return res.redirect('/inicio.html');
  next();
});
app.get('/inicio.html', protegerPagina());
app.get('/recursos-humanos.html', protegerPagina(['Administrador', 'Recursos Humanos']));
app.get('/proveedores.html', protegerPagina(['Administrador', 'Proveedores']));
app.get('/abastecimiento.html', protegerPagina(['Administrador', 'Compras']));
app.get('/reportes.html', protegerPagina(['Administrador']));
app.get('/administracion.html', protegerPagina(['Administrador']));

app.use(express.static(RUTA_PUBLIC));
app.get('/', (req, res) => res.redirect(req.session.usuario ? '/inicio.html' : '/login.html'));

// --- AUTENTICACIÓN ---
app.post('/api/login', async (req, res) => {
  try {
    const { dni, contrasena } = req.body;
    if (!dni || !contrasena) return res.status(400).json({ error: 'Complete DNI y contraseña.' });
    const dniLimpio = String(dni).trim();
    if (!/^\d{8}$/.test(dniLimpio)) return res.status(400).json({ error: 'El DNI debe tener 8 dígitos.' });
    const usuarioEncontrado = await obtener('SELECT * FROM usuarios WHERE usuario = ?', [dniLimpio]);
    if (!usuarioEncontrado || usuarioEncontrado.estado !== 'Activo') return res.status(401).json({ error: 'DNI o contraseña incorrectos, o cuenta inactiva.' });
    const contrasenaValida = await bcrypt.compare(contrasena, usuarioEncontrado.contrasena);
    if (!contrasenaValida) return res.status(401).json({ error: 'DNI o contraseña incorrectos, o cuenta inactiva.' });
    req.session.usuario = { id: usuarioEncontrado.id, nombre: usuarioEncontrado.nombre, usuario: usuarioEncontrado.usuario, rol: usuarioEncontrado.rol };
    await registrarActividad(usuarioEncontrado.usuario, 'Sistema', 'Inicio de sesión', 'Ingreso al sistema');
    res.json({ ok: true, usuario: req.session.usuario });
  } catch (error) { res.status(500).json({ error: 'Error interno del servidor.' }); }
});

app.post('/api/logout', requiereSesion, async (req, res) => {
  const usuario = req.session.usuario.usuario;
  await registrarActividad(usuario, 'Sistema', 'Cierre de sesión', 'Salió del sistema');
  req.session.destroy(() => res.json({ ok: true }));
});

app.get('/api/sesion', (req, res) => {
  if (!req.session.usuario) return res.status(401).json({ error: 'No autenticado' });
  res.json({ usuario: req.session.usuario });
});

// --- PANEL PRINCIPAL ---
app.get('/api/dashboard', requiereSesion, async (req, res) => {
  try {
    const rol = req.session.usuario.rol;
    const proveedores = await obtener('SELECT COUNT(*) as total FROM proveedores');
    const rrhhPend = await obtener("SELECT COUNT(*) as total FROM solicitudes_rrhh WHERE estado='Pendiente'");
    const compraPend = await obtener("SELECT COUNT(*) as total FROM solicitudes_compra WHERE estado='Pendiente'");
    const ordenes = await obtener('SELECT COUNT(*) as total FROM ordenes_compra');
    const totalRRHH = await obtener('SELECT COUNT(*) as total FROM solicitudes_rrhh');
    const totalCompras = await obtener('SELECT COUNT(*) as total FROM solicitudes_compra');
    const comprasPorEstado = await consultar('SELECT estado, COUNT(*) as total FROM solicitudes_compra GROUP BY estado');
    const rrhhPorEstado = await consultar('SELECT estado, COUNT(*) as total FROM solicitudes_rrhh GROUP BY estado');
    let actividad = [];
    if (rol === 'Administrador') {
      actividad = await consultar('SELECT * FROM historial_actividades ORDER BY id DESC LIMIT 8');
    } else {
      actividad = await consultar('SELECT * FROM historial_actividades WHERE usuario=? ORDER BY id DESC LIMIT 8', [req.session.usuario.usuario]);
    }
    res.json({
      proveedores: proveedores.total,
      rrhhPendientes: rrhhPend.total,
      compraPendientes: compraPend.total,
      ordenes: ordenes.total,
      totalRRHH: totalRRHH.total,
      totalCompras: totalCompras.total,
      comprasPorEstado,
      rrhhPorEstado,
      actividad
    });
  } catch (error) { res.status(500).json({ error: 'Error al cargar dashboard.' }); }
});

// --- RECURSOS HUMANOS ---
app.get('/api/rrhh', requiereRol('Administrador', 'Recursos Humanos'), async (req, res) => {
  try {
    const rol = req.session.usuario.rol;
    const filas = rol === 'Administrador'
      ? await consultar('SELECT * FROM solicitudes_rrhh ORDER BY id DESC')
      : await consultar('SELECT * FROM solicitudes_rrhh WHERE usuario_registro=? ORDER BY id DESC', [req.session.usuario.usuario]);
    res.json(filas);
  } catch (error) { res.status(500).json({ error: 'Error al listar solicitudes.' }); }
});

app.post('/api/rrhh', requiereRol('Administrador', 'Recursos Humanos'), async (req, res) => {
  try {
    const { tipo, fecha_inicio, fecha_fin, motivo } = req.body;
    if (!tipo || !fecha_inicio || !fecha_fin || !motivo) return res.status(400).json({ error: 'Todos los campos son obligatorios.' });
    if (!['Vacaciones', 'Permiso', 'Ausencia'].includes(tipo)) return res.status(400).json({ error: 'Tipo inválido.' });
    if (fecha_fin < fecha_inicio) return res.status(400).json({ error: 'La fecha fin debe ser mayor o igual a la fecha inicio.' });
    const fecha = new Date().toISOString();
    const resultado = await ejecutar(
      `INSERT INTO solicitudes_rrhh (tipo, fecha_inicio, fecha_fin, motivo, estado, usuario_registro, fecha_registro)
       VALUES (?, ?, ?, ?, 'Pendiente', ?, ?)`,
      [tipo, fecha_inicio, fecha_fin, motivo.trim(), req.session.usuario.usuario, fecha]
    );
    await registrarActividad(req.session.usuario.usuario, 'Recursos Humanos', 'Registro de solicitud', `${tipo} - ID ${resultado.id}`);
    res.json({ ok: true, id: resultado.id });
  } catch (error) { res.status(500).json({ error: 'Error al registrar solicitud.' }); }
});

app.put('/api/rrhh/:id', requiereRol('Administrador', 'Recursos Humanos'), async (req, res) => {
  try {
    const { tipo, fecha_inicio, fecha_fin, motivo } = req.body;
    if (!tipo || !fecha_inicio || !fecha_fin || !motivo) return res.status(400).json({ error: 'Todos los campos son obligatorios.' });
    if (!['Vacaciones', 'Permiso', 'Ausencia'].includes(tipo)) return res.status(400).json({ error: 'Tipo inválido.' });
    if (fecha_fin < fecha_inicio) return res.status(400).json({ error: 'La fecha fin debe ser mayor o igual a la fecha inicio.' });
    const solicitud = await obtener('SELECT * FROM solicitudes_rrhh WHERE id=?', [req.params.id]);
    if (!solicitud) return res.status(404).json({ error: 'Solicitud no encontrada.' });
    if (solicitud.estado !== 'Pendiente') return res.status(400).json({ error: 'Solo se pueden editar solicitudes pendientes.' });
    if (req.session.usuario.rol !== 'Administrador' && solicitud.usuario_registro !== req.session.usuario.usuario) {
      return res.status(403).json({ error: 'No tiene permisos para editar esta solicitud.' });
    }
    await ejecutar(
      'UPDATE solicitudes_rrhh SET tipo=?, fecha_inicio=?, fecha_fin=?, motivo=? WHERE id=?',
      [tipo, fecha_inicio, fecha_fin, motivo.trim(), req.params.id]
    );
    await registrarActividad(req.session.usuario.usuario, 'Recursos Humanos', 'Edición de solicitud', `ID ${req.params.id}`);
    res.json({ ok: true });
  } catch (error) { res.status(500).json({ error: 'Error al actualizar la solicitud.' }); }
});

app.delete('/api/rrhh/:id', requiereRol('Administrador', 'Recursos Humanos'), async (req, res) => {
  try {
    const solicitud = await obtener('SELECT * FROM solicitudes_rrhh WHERE id=?', [req.params.id]);
    if (!solicitud) return res.status(404).json({ error: 'Solicitud no encontrada.' });
    if (solicitud.estado !== 'Pendiente') return res.status(400).json({ error: 'Solo se pueden eliminar solicitudes pendientes.' });
    if (req.session.usuario.rol !== 'Administrador' && solicitud.usuario_registro !== req.session.usuario.usuario) {
      return res.status(403).json({ error: 'No tiene permisos para eliminar esta solicitud.' });
    }
    await ejecutar('DELETE FROM solicitudes_rrhh WHERE id=?', [req.params.id]);
    await registrarActividad(req.session.usuario.usuario, 'Recursos Humanos', 'Eliminación de solicitud', `ID ${req.params.id}`);
    res.json({ ok: true });
  } catch (error) { res.status(500).json({ error: 'Error al eliminar la solicitud.' }); }
});

app.patch('/api/rrhh/:id/estado', requiereRol('Administrador'), async (req, res) => {
  try {
    const { estado } = req.body;
    if (!['Aprobada', 'Rechazada', 'Pendiente'].includes(estado)) return res.status(400).json({ error: 'Estado inválido.' });
    const resultado = await ejecutar('UPDATE solicitudes_rrhh SET estado=? WHERE id=?', [estado, req.params.id]);
    if (!resultado.cambios) return res.status(404).json({ error: 'Solicitud no encontrada.' });
    await registrarActividad(req.session.usuario.usuario, 'Recursos Humanos', 'Cambio de estado', `Solicitud ${req.params.id} -> ${estado}`);
    res.json({ ok: true });
  } catch (error) { res.status(500).json({ error: 'Error al actualizar estado.' }); }
});

// --- PROVEEDORES ---
app.get('/api/proveedores', requiereRol('Administrador', 'Proveedores'), async (req, res) => {
  try { res.json(await consultar('SELECT * FROM proveedores ORDER BY id DESC')); }
  catch (error) { res.status(500).json({ error: 'Error al listar proveedores.' }); }
});

app.post('/api/proveedores', requiereRol('Administrador', 'Proveedores'), async (req, res) => {
  try {
    const { ruc, razon_social, contacto, telefono, correo, direccion } = req.body;
    if (!ruc || !razon_social || !contacto || !telefono || !correo || !direccion) return res.status(400).json({ error: 'Todos los campos son obligatorios.' });
    if (!/^\d{11}$/.test(String(ruc).trim())) return res.status(400).json({ error: 'El RUC debe tener 11 dígitos.' });
    const fecha = new Date().toISOString();
    const resultado = await ejecutar(
      `INSERT INTO proveedores (ruc, razon_social, contacto, telefono, correo, direccion, usuario_registro, fecha_registro)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [ruc.trim(), razon_social.trim(), contacto.trim(), telefono.trim(), correo.trim(), direccion.trim(), req.session.usuario.usuario, fecha]
    );
    await registrarActividad(req.session.usuario.usuario, 'Proveedores', 'Registro de proveedor', razon_social.trim());
    res.json({ ok: true, id: resultado.id });
  } catch (error) { res.status(500).json({ error: 'Error al registrar proveedor.' }); }
});

app.put('/api/proveedores/:id', requiereRol('Administrador', 'Proveedores'), async (req, res) => {
  try {
    const { ruc, razon_social, contacto, telefono, correo, direccion } = req.body;
    if (!ruc || !razon_social || !contacto || !telefono || !correo || !direccion) return res.status(400).json({ error: 'Todos los campos son obligatorios.' });
    if (!/^\d{11}$/.test(String(ruc).trim())) return res.status(400).json({ error: 'El RUC debe tener 11 dígitos.' });
    const resultado = await ejecutar(
      `UPDATE proveedores SET ruc=?, razon_social=?, contacto=?, telefono=?, correo=?, direccion=? WHERE id=?`,
      [ruc.trim(), razon_social.trim(), contacto.trim(), telefono.trim(), correo.trim(), direccion.trim(), req.params.id]
    );
    if (!resultado.cambios) return res.status(404).json({ error: 'Proveedor no encontrado.' });
    await registrarActividad(req.session.usuario.usuario, 'Proveedores', 'Edición de proveedor', `ID ${req.params.id}`);
    res.json({ ok: true });
  } catch (error) { res.status(500).json({ error: 'Error al actualizar proveedor.' }); }
});

app.delete('/api/proveedores/:id', requiereRol('Administrador'), async (req, res) => {
  try {
    const resultado = await ejecutar('DELETE FROM proveedores WHERE id=?', [req.params.id]);
    if (!resultado.cambios) return res.status(404).json({ error: 'Proveedor no encontrado.' });
    await registrarActividad(req.session.usuario.usuario, 'Proveedores', 'Eliminación de proveedor', `ID ${req.params.id}`);
    res.json({ ok: true });
  } catch (error) { res.status(500).json({ error: 'Error al eliminar proveedor.' }); }
});

// Documentos de proveedores
app.get('/api/documentos', requiereRol('Administrador', 'Proveedores'), async (req, res) => {
  try {
    const filas = await consultar(`
      SELECT d.*, p.razon_social FROM documentos_proveedores d
      JOIN proveedores p ON p.id = d.proveedor_id ORDER BY d.fecha_vencimiento ASC`);
    res.json(filas);
  } catch (error) { res.status(500).json({ error: 'Error al listar documentos.' }); }
});

app.post('/api/proveedores/:id/documentos', requiereRol('Administrador', 'Proveedores'), async (req, res) => {
  try {
    const { nombre_documento, tipo, fecha_vencimiento } = req.body;
    if (!nombre_documento || !tipo || !fecha_vencimiento) return res.status(400).json({ error: 'Todos los campos son obligatorios.' });
    const proveedorEncontrado = await obtener('SELECT id, razon_social FROM proveedores WHERE id=?', [req.params.id]);
    if (!proveedorEncontrado) return res.status(404).json({ error: 'Proveedor no encontrado.' });
    const fecha = new Date().toISOString();
    const resultado = await ejecutar(
      `INSERT INTO documentos_proveedores (proveedor_id, nombre_documento, tipo, fecha_vencimiento, fecha_registro) VALUES (?, ?, ?, ?, ?)`,
      [req.params.id, nombre_documento.trim(), tipo.trim(), fecha_vencimiento, fecha]
    );
    await registrarActividad(req.session.usuario.usuario, 'Proveedores', 'Registro de documento', `${proveedorEncontrado.razon_social} - ${nombre_documento}`);
    res.json({ ok: true, id: resultado.id });
  } catch (error) { res.status(500).json({ error: 'Error al registrar documento.' }); }
});

app.delete('/api/documentos/:id', requiereRol('Administrador', 'Proveedores'), async (req, res) => {
  try {
    const resultado = await ejecutar('DELETE FROM documentos_proveedores WHERE id=?', [req.params.id]);
    if (!resultado.cambios) return res.status(404).json({ error: 'Documento no encontrado.' });
    await registrarActividad(req.session.usuario.usuario, 'Proveedores', 'Eliminación de documento', `ID ${req.params.id}`);
    res.json({ ok: true });
  } catch (error) { res.status(500).json({ error: 'Error al eliminar documento.' }); }
});

// --- ABASTECIMIENTO ---
app.get('/api/compras', requiereRol('Administrador', 'Compras'), async (req, res) => {
  try { res.json(await consultar('SELECT * FROM solicitudes_compra ORDER BY id DESC')); }
  catch (error) { res.status(500).json({ error: 'Error al listar solicitudes de compra.' }); }
});

app.post('/api/compras', requiereRol('Administrador', 'Compras'), async (req, res) => {
  try {
    const { producto_servicio, cantidad, descripcion } = req.body;
    if (!producto_servicio || !cantidad || !descripcion) return res.status(400).json({ error: 'Todos los campos son obligatorios.' });
    const cantidadNumero = Number(cantidad);
    if (!cantidadNumero || cantidadNumero <= 0) return res.status(400).json({ error: 'Cantidad inválida.' });
    const fecha = new Date().toISOString();
    const resultado = await ejecutar(
      `INSERT INTO solicitudes_compra (producto_servicio, cantidad, descripcion, estado, usuario_registro, fecha_registro)
       VALUES (?, ?, ?, 'Pendiente', ?, ?)`,
      [producto_servicio.trim(), cantidadNumero, descripcion.trim(), req.session.usuario.usuario, fecha]
    );
    await registrarActividad(req.session.usuario.usuario, 'Abastecimiento', 'Registro de solicitud de compra', producto_servicio.trim());
    res.json({ ok: true, id: resultado.id });
  } catch (error) { res.status(500).json({ error: 'Error al registrar solicitud.' }); }
});

app.put('/api/compras/:id', requiereRol('Administrador', 'Compras'), async (req, res) => {
  try {
    const { producto_servicio, cantidad, descripcion } = req.body;
    if (!producto_servicio || !cantidad || !descripcion) return res.status(400).json({ error: 'Todos los campos son obligatorios.' });
    const cantidadNumero = Number(cantidad);
    if (!cantidadNumero || cantidadNumero <= 0) return res.status(400).json({ error: 'Cantidad inválida.' });
    const solicitud = await obtener('SELECT * FROM solicitudes_compra WHERE id=?', [req.params.id]);
    if (!solicitud) return res.status(404).json({ error: 'Solicitud no encontrada.' });
    if (solicitud.estado !== 'Pendiente') return res.status(400).json({ error: 'Solo se pueden editar solicitudes pendientes.' });
    if (req.session.usuario.rol !== 'Administrador' && solicitud.usuario_registro !== req.session.usuario.usuario) {
      return res.status(403).json({ error: 'No tiene permisos para editar esta solicitud.' });
    }
    await ejecutar(
      'UPDATE solicitudes_compra SET producto_servicio=?, cantidad=?, descripcion=? WHERE id=?',
      [producto_servicio.trim(), cantidadNumero, descripcion.trim(), req.params.id]
    );
    await registrarActividad(req.session.usuario.usuario, 'Abastecimiento', 'Edición de solicitud de compra', `ID ${req.params.id}`);
    res.json({ ok: true });
  } catch (error) { res.status(500).json({ error: 'Error al actualizar la solicitud.' }); }
});

app.delete('/api/compras/:id', requiereRol('Administrador', 'Compras'), async (req, res) => {
  try {
    const solicitud = await obtener('SELECT * FROM solicitudes_compra WHERE id=?', [req.params.id]);
    if (!solicitud) return res.status(404).json({ error: 'Solicitud no encontrada.' });
    if (solicitud.estado !== 'Pendiente') return res.status(400).json({ error: 'Solo se pueden eliminar solicitudes pendientes.' });
    if (req.session.usuario.rol !== 'Administrador' && solicitud.usuario_registro !== req.session.usuario.usuario) {
      return res.status(403).json({ error: 'No tiene permisos para eliminar esta solicitud.' });
    }
    await ejecutar('DELETE FROM solicitudes_compra WHERE id=?', [req.params.id]);
    await registrarActividad(req.session.usuario.usuario, 'Abastecimiento', 'Eliminación de solicitud de compra', `ID ${req.params.id}`);
    res.json({ ok: true });
  } catch (error) { res.status(500).json({ error: 'Error al eliminar la solicitud.' }); }
});

app.patch('/api/compras/:id/estado', requiereRol('Administrador'), async (req, res) => {
  try {
    const { estado } = req.body;
    if (!['Pendiente', 'En proceso', 'Aprobada', 'Rechazada'].includes(estado)) return res.status(400).json({ error: 'Estado inválido.' });
    const resultado = await ejecutar('UPDATE solicitudes_compra SET estado=? WHERE id=?', [estado, req.params.id]);
    if (!resultado.cambios) return res.status(404).json({ error: 'Solicitud no encontrada.' });
    await registrarActividad(req.session.usuario.usuario, 'Abastecimiento', 'Cambio de estado compra', `Solicitud ${req.params.id} -> ${estado}`);
    res.json({ ok: true });
  } catch (error) { res.status(500).json({ error: 'Error al actualizar estado.' }); }
});

app.get('/api/ordenes', requiereRol('Administrador', 'Compras'), async (req, res) => {
  try { res.json(await consultar('SELECT * FROM ordenes_compra ORDER BY id DESC')); }
  catch (error) { res.status(500).json({ error: 'Error al listar órdenes.' }); }
});

app.post('/api/ordenes', requiereRol('Administrador', 'Compras'), async (req, res) => {
  try {
    const { solicitud_compra_id, proveedor, detalle, cantidad, fecha } = req.body;
    if (!proveedor || !detalle || !cantidad || !fecha) return res.status(400).json({ error: 'Todos los campos son obligatorios.' });
    const cantidadNumero = Number(cantidad);
    if (!cantidadNumero || cantidadNumero <= 0) return res.status(400).json({ error: 'Cantidad inválida.' });
    const ahora = new Date().toISOString();
    const resultado = await ejecutar(
      `INSERT INTO ordenes_compra (solicitud_compra_id, proveedor, detalle, cantidad, fecha, estado, usuario_registro, fecha_registro)
       VALUES (?, ?, ?, ?, ?, 'En proceso', ?, ?)`,
      [solicitud_compra_id || null, proveedor.trim(), detalle.trim(), cantidadNumero, fecha, req.session.usuario.usuario, ahora]
    );
    await registrarActividad(req.session.usuario.usuario, 'Abastecimiento', 'Registro de orden de compra', proveedor.trim());
    res.json({ ok: true, id: resultado.id });
  } catch (error) { res.status(500).json({ error: 'Error al registrar orden.' }); }
});

// --- REPORTES ---
app.get('/api/reportes', requiereRol('Administrador'), async (req, res) => {
  try {
    const totalProveedores = await obtener('SELECT COUNT(*) as total FROM proveedores');
    const totalRRHH = await obtener('SELECT COUNT(*) as total FROM solicitudes_rrhh');
    const rrhhPend = await obtener("SELECT COUNT(*) as total FROM solicitudes_rrhh WHERE estado='Pendiente'");
    const rrhhAprob = await obtener("SELECT COUNT(*) as total FROM solicitudes_rrhh WHERE estado='Aprobada'");
    const totalCompras = await obtener('SELECT COUNT(*) as total FROM solicitudes_compra');
    const totalOrdenes = await obtener('SELECT COUNT(*) as total FROM ordenes_compra');
    res.json({
      totalProveedores: totalProveedores.total, totalRRHH: totalRRHH.total,
      rrhhPendientes: rrhhPend.total, rrhhAprobadas: rrhhAprob.total,
      totalCompras: totalCompras.total, totalOrdenes: totalOrdenes.total
    });
  } catch (error) { res.status(500).json({ error: 'Error al generar reportes.' }); }
});

// --- ADMINISTRACIÓN ---
app.get('/api/usuarios', requiereRol('Administrador'), async (req, res) => {
  try { res.json(await consultar('SELECT id, nombre, usuario, rol, estado, fecha_creacion FROM usuarios ORDER BY id DESC')); }
  catch (error) { res.status(500).json({ error: 'Error al listar usuarios.' }); }
});

app.post('/api/usuarios', requiereRol('Administrador'), async (req, res) => {
  try {
    const { nombre, usuario, contrasena, rol } = req.body;
    if (!nombre || !usuario || !contrasena || !rol) return res.status(400).json({ error: 'Todos los campos son obligatorios.' });
    if (!/^\d{8}$/.test(String(usuario).trim())) return res.status(400).json({ error: 'El DNI debe tener 8 dígitos.' });
    const rolesValidos = ['Administrador', 'Recursos Humanos', 'Proveedores', 'Compras'];
    if (!rolesValidos.includes(rol)) return res.status(400).json({ error: 'Rol inválido.' });
    const existe = await obtener('SELECT id FROM usuarios WHERE usuario=?', [usuario.trim()]);
    if (existe) return res.status(400).json({ error: 'El DNI ya está registrado.' });
    const hash = await bcrypt.hash(contrasena, 10);
    const fecha = new Date().toISOString();
    const resultado = await ejecutar(
      `INSERT INTO usuarios (nombre, usuario, contrasena, rol, estado, fecha_creacion) VALUES (?, ?, ?, ?, 'Activo', ?)`,
      [nombre.trim(), usuario.trim(), hash, rol, fecha]
    );
    await registrarActividad(req.session.usuario.usuario, 'Administración', 'Creación de usuario', usuario.trim());
    res.json({ ok: true, id: resultado.id });
  } catch (error) { res.status(500).json({ error: 'Error al crear usuario.' }); }
});

app.put('/api/usuarios/:id', requiereRol('Administrador'), async (req, res) => {
  try {
    const { nombre, usuario, contrasena, rol, estado } = req.body;
    if (!nombre || !usuario || !rol || !estado) return res.status(400).json({ error: 'Campos obligatorios faltantes.' });
    if (!/^\d{8}$/.test(String(usuario).trim())) return res.status(400).json({ error: 'El DNI debe tener 8 dígitos.' });
    const existe = await obtener('SELECT id FROM usuarios WHERE usuario=? AND id<>?', [usuario.trim(), req.params.id]);
    if (existe) return res.status(400).json({ error: 'El DNI ya está en uso.' });
    const objetivo = await obtener('SELECT * FROM usuarios WHERE id=?', [req.params.id]);
    if (!objetivo) return res.status(404).json({ error: 'Usuario no encontrado.' });
    const esMismoUsuario = Number(req.params.id) === req.session.usuario.id;
    if (esMismoUsuario && estado !== 'Activo') return res.status(400).json({ error: 'No puede desactivar su propia cuenta.' });
    const eraAdminActivo = objetivo.rol === 'Administrador' && objetivo.estado === 'Activo';
    const seraAdminActivo = rol === 'Administrador' && estado === 'Activo';
    if (eraAdminActivo && !seraAdminActivo && (await contarAdministradoresActivos()) <= 1) {
      return res.status(400).json({ error: 'Debe existir al menos un administrador activo.' });
    }
    if (contrasena && contrasena.trim()) {
      const hash = await bcrypt.hash(contrasena, 10);
      await ejecutar('UPDATE usuarios SET nombre=?, usuario=?, contrasena=?, rol=?, estado=? WHERE id=?',
        [nombre.trim(), usuario.trim(), hash, rol, estado, req.params.id]);
    } else {
      await ejecutar('UPDATE usuarios SET nombre=?, usuario=?, rol=?, estado=? WHERE id=?',
        [nombre.trim(), usuario.trim(), rol, estado, req.params.id]);
    }
    await registrarActividad(req.session.usuario.usuario, 'Administración', 'Edición de usuario', usuario.trim());
    res.json({ ok: true });
  } catch (error) { res.status(500).json({ error: 'Error al actualizar usuario.' }); }
});

app.patch('/api/usuarios/:id/estado', requiereRol('Administrador'), async (req, res) => {
  try {
    const { estado } = req.body;
    if (!['Activo', 'Inactivo'].includes(estado)) return res.status(400).json({ error: 'Estado inválido.' });
    const objetivo = await obtener('SELECT * FROM usuarios WHERE id=?', [req.params.id]);
    if (!objetivo) return res.status(404).json({ error: 'Usuario no encontrado.' });
    if (Number(req.params.id) === req.session.usuario.id && estado === 'Inactivo') {
      return res.status(400).json({ error: 'No puede desactivar su propia cuenta.' });
    }
    if (objetivo.rol === 'Administrador' && objetivo.estado === 'Activo' && estado === 'Inactivo' && (await contarAdministradoresActivos()) <= 1) {
      return res.status(400).json({ error: 'Debe existir al menos un administrador activo.' });
    }
    await ejecutar('UPDATE usuarios SET estado=? WHERE id=?', [estado, req.params.id]);
    await registrarActividad(req.session.usuario.usuario, 'Administración', 'Cambio estado usuario', `ID ${req.params.id} -> ${estado}`);
    res.json({ ok: true });
  } catch (error) { res.status(500).json({ error: 'Error al cambiar estado.' }); }
});

app.delete('/api/usuarios/:id', requiereRol('Administrador'), async (req, res) => {
  try {
    const objetivo = await obtener('SELECT * FROM usuarios WHERE id=?', [req.params.id]);
    if (!objetivo) return res.status(404).json({ error: 'Usuario no encontrado.' });
    if (Number(req.params.id) === req.session.usuario.id) {
      return res.status(400).json({ error: 'No puede eliminar su propia cuenta.' });
    }
    if (objetivo.rol === 'Administrador' && objetivo.estado === 'Activo' && (await contarAdministradoresActivos()) <= 1) {
      return res.status(400).json({ error: 'Debe existir al menos un administrador activo.' });
    }
    await ejecutar('DELETE FROM usuarios WHERE id=?', [req.params.id]);
    await registrarActividad(req.session.usuario.usuario, 'Administración', 'Eliminación de usuario', objetivo.usuario);
    res.json({ ok: true });
  } catch (error) { res.status(500).json({ error: 'Error al eliminar usuario.' }); }
});

app.get('/api/actividad', requiereRol('Administrador'), async (req, res) => {
  try { res.json(await consultar('SELECT * FROM historial_actividades ORDER BY id DESC LIMIT 30')); }
  catch (error) { res.status(500).json({ error: 'Error al obtener actividad.' }); }
});

async function iniciarServidor() {
  try {
    await inicializarBaseDatos();
    app.listen(PUERTO, () => console.log(`Servidor iniciado en http://localhost:${PUERTO}`));
  } catch (error) {
    console.error('Error al iniciar el servidor:', error.message);
    process.exit(1);
  }
}

iniciarServidor();
