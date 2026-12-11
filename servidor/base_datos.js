const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');

const RUTA_BD = path.join(__dirname, '..', 'alicorp.db');

const bd = new sqlite3.Database(RUTA_BD, (error) => {
  if (error) {
    console.error('Error al abrir la base de datos:', error.message);
  }
});

function ejecutar(sql, parametros = []) {
  return new Promise((resolve, reject) => {
    bd.run(sql, parametros, function (error) {
      if (error) {
        reject(error);
      } else {
        resolve({ id: this.lastID, cambios: this.changes });
      }
    });
  });
}

function obtener(sql, parametros = []) {
  return new Promise((resolve, reject) => {
    bd.get(sql, parametros, (error, fila) => {
      if (error) {
        reject(error);
      } else {
        resolve(fila);
      }
    });
  });
}

function consultar(sql, parametros = []) {
  return new Promise((resolve, reject) => {
    bd.all(sql, parametros, (error, filas) => {
      if (error) {
        reject(error);
      } else {
        resolve(filas);
      }
    });
  });
}

async function crearTablas() {
  await ejecutar('PRAGMA foreign_keys = ON');

  await ejecutar(`
    CREATE TABLE IF NOT EXISTS usuarios (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      usuario TEXT NOT NULL UNIQUE,
      contrasena TEXT NOT NULL,
      rol TEXT NOT NULL,
      estado TEXT NOT NULL DEFAULT 'Activo',
      fecha_creacion TEXT NOT NULL
    )
  `);

  await ejecutar(`
    CREATE TABLE IF NOT EXISTS proveedores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ruc TEXT NOT NULL,
      razon_social TEXT NOT NULL,
      contacto TEXT NOT NULL,
      telefono TEXT NOT NULL,
      correo TEXT NOT NULL,
      direccion TEXT NOT NULL,
      usuario_registro TEXT NOT NULL,
      fecha_registro TEXT NOT NULL
    )
  `);

  await ejecutar(`
    CREATE TABLE IF NOT EXISTS documentos_proveedores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      proveedor_id INTEGER NOT NULL,
      nombre_documento TEXT NOT NULL,
      tipo TEXT NOT NULL,
      fecha_vencimiento TEXT NOT NULL,
      fecha_registro TEXT NOT NULL,
      FOREIGN KEY (proveedor_id) REFERENCES proveedores(id) ON DELETE CASCADE
    )
  `);

  await ejecutar(`
    CREATE TABLE IF NOT EXISTS solicitudes_rrhh (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tipo TEXT NOT NULL,
      fecha_inicio TEXT NOT NULL,
      fecha_fin TEXT NOT NULL,
      motivo TEXT NOT NULL,
      estado TEXT NOT NULL DEFAULT 'Pendiente',
      usuario_registro TEXT NOT NULL,
      fecha_registro TEXT NOT NULL
    )
  `);

  await ejecutar(`
    CREATE TABLE IF NOT EXISTS solicitudes_compra (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      producto_servicio TEXT NOT NULL,
      cantidad INTEGER NOT NULL,
      descripcion TEXT NOT NULL,
      estado TEXT NOT NULL DEFAULT 'Pendiente',
      usuario_registro TEXT NOT NULL,
      fecha_registro TEXT NOT NULL
    )
  `);

  await ejecutar(`
    CREATE TABLE IF NOT EXISTS ordenes_compra (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      solicitud_compra_id INTEGER,
      proveedor TEXT NOT NULL,
      detalle TEXT NOT NULL,
      cantidad INTEGER NOT NULL,
      fecha TEXT NOT NULL,
      estado TEXT NOT NULL DEFAULT 'En proceso',
      usuario_registro TEXT NOT NULL,
      fecha_registro TEXT NOT NULL,
      FOREIGN KEY (solicitud_compra_id) REFERENCES solicitudes_compra(id) ON DELETE SET NULL
    )
  `);

  await ejecutar(`
    CREATE TABLE IF NOT EXISTS historial_actividades (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      usuario TEXT NOT NULL,
      modulo TEXT NOT NULL,
      accion TEXT NOT NULL,
      detalle TEXT NOT NULL,
      fecha TEXT NOT NULL
    )
  `);
}

const DNIS_DEMO = {
  admin: '70123456',
  rrhh: '70234567',
  proveedor: '70345678',
  compras: '70456789'
};

async function migrarUsuariosDemo() {
  const fila = await obtener('SELECT COUNT(*) AS total FROM usuarios');
  if (!fila || fila.total === 0) return;

  for (const [usuarioAnterior, dni] of Object.entries(DNIS_DEMO)) {
    const cuenta = await obtener('SELECT id FROM usuarios WHERE usuario=?', [usuarioAnterior]);
    if (!cuenta) continue;
    const ocupado = await obtener('SELECT id FROM usuarios WHERE usuario=?', [dni]);
    if (ocupado) continue;

    await ejecutar('UPDATE usuarios SET usuario=? WHERE id=?', [dni, cuenta.id]);
    for (const tabla of ['proveedores', 'solicitudes_rrhh', 'solicitudes_compra', 'ordenes_compra']) {
      await ejecutar(`UPDATE ${tabla} SET usuario_registro=? WHERE usuario_registro=?`, [dni, usuarioAnterior]);
    }
    await ejecutar('UPDATE historial_actividades SET usuario=? WHERE usuario=?', [dni, usuarioAnterior]);
  }
}

async function crearUsuariosDemo() {
  const fila = await obtener('SELECT COUNT(*) AS total FROM usuarios');
  if (fila && fila.total > 0) {
    return;
  }

  const fecha = new Date().toISOString();
  const usuariosDemo = [
    {
      nombre: 'Administrador',
      usuario: DNIS_DEMO.admin,
      contrasena: 'admin123',
      rol: 'Administrador'
    },
    {
      nombre: 'Usuario RRHH',
      usuario: DNIS_DEMO.rrhh,
      contrasena: 'rrhh123',
      rol: 'Recursos Humanos'
    },
    {
      nombre: 'Usuario Proveedores',
      usuario: DNIS_DEMO.proveedor,
      contrasena: 'proveedor123',
      rol: 'Proveedores'
    },
    {
      nombre: 'Usuario Compras',
      usuario: DNIS_DEMO.compras,
      contrasena: 'compras123',
      rol: 'Compras'
    }
  ];

  for (const usuarioDemo of usuariosDemo) {
    const contrasenaHash = await bcrypt.hash(usuarioDemo.contrasena, 10);
    await ejecutar(
      `
        INSERT INTO usuarios (nombre, usuario, contrasena, rol, estado, fecha_creacion)
        VALUES (?, ?, ?, ?, ?, ?)
      `,
      [
        usuarioDemo.nombre,
        usuarioDemo.usuario,
        contrasenaHash,
        usuarioDemo.rol,
        'Activo',
        fecha
      ]
    );
  }

  console.log('Usuarios de demostración creados.');
}

async function registrarActividad(usuario, modulo, accion, detalle) {
  const fecha = new Date().toISOString();
  await ejecutar(
    `INSERT INTO historial_actividades (usuario, modulo, accion, detalle, fecha)
     VALUES (?, ?, ?, ?, ?)`,
    [usuario, modulo, accion, detalle, fecha]
  );
}

async function inicializarBaseDatos() {
  await crearTablas();
  await migrarUsuariosDemo();
  await crearUsuariosDemo();
  console.log('Base de datos SQLite lista:', RUTA_BD);
}

module.exports = {
  ejecutar,
  obtener,
  consultar,
  registrarActividad,
  inicializarBaseDatos
};
