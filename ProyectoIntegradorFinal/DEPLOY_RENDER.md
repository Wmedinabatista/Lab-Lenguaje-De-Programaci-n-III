# Guía de publicación en Render

Esta aplicación necesita un servicio web Node.js porque ejecuta un servidor HTTP, administra sesiones y escribe en SQLite. No debe publicarse como sitio estático.

## 1. Preparar el repositorio

1. Extrae el ZIP de entrega.
2. Abre la carpeta `ProyectoIntegradorFinal`.
3. Sube el contenido de esa carpeta a un repositorio Git privado.
4. No subas `.env`, bases de datos SQLite, carpetas `.git` locales ni contraseñas.

## 2. Crear el servicio

En Render, crea un **New > Web Service** y conecta el repositorio. Configura:

| Campo | Valor |
|---|---|
| Runtime | Node |
| Build Command | `npm install` |
| Start Command | `npm start` |
| Health Check Path | `/health` |

El proyecto requiere Node.js 22.5 o superior por el uso de `node:sqlite`. El servidor escucha el puerto indicado por `PORT` y se enlaza a `0.0.0.0`.

## 3. Variables de entorno

Configura estas variables en el panel del servicio. No las escribas en el repositorio:

| Variable | Valor requerido |
|---|---|
| `NODE_ENV` | `production` |
| `ADMIN_USER` | Nombre de usuario que entregarás al profesor |
| `ADMIN_PASSWORD` | Contraseña privada de al menos 14 caracteres |
| `SESSION_SECRET` | Cadena aleatoria privada de al menos 32 caracteres |
| `DATA_DIR` | `/var/data` |
| `OLLAMA_URL` | URL del servicio Ollama accesible desde Render, si se habilita la generación del chatbot |
| `OLLAMA_MODEL` | Nombre del modelo disponible en ese servicio, si se habilita el chatbot |

No reutilices la contraseña del ejemplo ni publiques el secreto de sesión. La cuenta inicial se crea al primer arranque. Si ya existe una cuenta en la base de datos persistente, cambiar `ADMIN_USER` o `ADMIN_PASSWORD` no modifica esa cuenta automáticamente.

## 4. Persistencia de SQLite

En la configuración avanzada del servicio, agrega un disco persistente con punto de montaje `/var/data`. La aplicación guardará allí `integrador.sqlite` porque `DATA_DIR=/var/data`.

**Importante:** Render indica que su sistema de archivos predeterminado es efímero y que los discos persistentes se pueden adjuntar a servicios web de pago. Sin ese disco, los cambios de SQLite pueden perderse al reiniciar o desplegar. Comprueba los planes y precios actuales antes de crear el servicio.

## 5. Verificación después del despliegue

Cuando Render termine el despliegue:

1. Abre la URL `onrender.com` que asigna el servicio.
2. Comprueba que `/health` responda con estado `ok`.
3. Inicia sesión con `ADMIN_USER` y `ADMIN_PASSWORD`.
4. Abre cada uno de los 17 ejercicios.
5. Registra un contacto de prueba, recarga la página y confirma que siga guardado. Luego elimina ese registro de prueba.
6. Comprueba el chatbot. Si Ollama no está configurado o no es accesible desde el servidor, la generación de respuestas no estará disponible.
7. Entrega al profesor la URL pública y las credenciales que configuraste.

La URL pública y las credenciales reales solo existen después de crear y desplegar el servicio desde una cuenta de alojamiento. Esta guía no crea por sí sola el servicio.
