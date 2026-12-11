# Alicorp - Plataforma de Gestión

Prototipo académico con Node.js, Express y SQLite para la gestión de Recursos Humanos, Proveedores y Abastecimiento.

## Requisitos

- [Node.js](https://nodejs.org/) instalado (se recomienda la versión LTS).
- Git (solo para clonar el repositorio).

## Cómo ejecutar el proyecto

```bash
npm install
npm start
```

Luego abrir en el navegador:

```
http://localhost:3000
```

El servidor escucha en el puerto `3000`. Se puede cambiar con la variable de entorno `PORT`:

```bash
# PowerShell
$env:PORT=4000; npm start

# CMD
set PORT=4000 && npm start
```

## Cuentas de demostración

| DNI | Contraseña | Rol |
|---|---|---|
| `70123456` | `admin123` | Administrador |
| `70234567` | `rrhh123` | Recursos Humanos |
| `70345678` | `proveedor123` | Proveedores |
| `70456789` | `compras123` | Compras |

## Base de datos

El archivo `alicorp.db` contiene la base SQLite con los datos del proyecto. Si no existe, el servidor la crea automáticamente al iniciar y genera las tablas y los usuarios de demostración.

Para volver a los datos guardados en el repositorio después de una demostración:

```bash
git checkout -- alicorp.db
```

## Estructura

```
public/       Páginas HTML, CSS y JavaScript del frontend
servidor/     Servidor Express y acceso a SQLite
alicorp.db    Base de datos SQLite
package.json  Dependencias y script de inicio
```

## Notas

- `node_modules/` no se sube al repositorio: se reconstruye con `npm install` en cada equipo.
- Si `npm install` falla al compilar `sqlite3`, instalar Node.js LTS y repetir la instalación.
