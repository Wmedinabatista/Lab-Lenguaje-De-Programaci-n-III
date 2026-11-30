# Proyecto Integrador — Laboratorio de Lenguaje de Programación III

Aplicación web que integra los 17 ejercicios del PDF de mandatos en el mismo orden en que aparecen. Conserva los proyectos originales y adapta a una experiencia web unificada las actividades que requieren interacción con servidor o base de datos.

## Tecnologías

- HTML5, CSS3 y JavaScript para la interfaz.
- Node.js (22.5 o superior) y módulos nativos `http`, `crypto` y `node:sqlite` para el servidor, la autenticación y la base de datos.
- SQLite para usuarios, sesiones y contactos.
- JSON para cargar dinámicamente las 17 opciones del menú.
- Ollama para la generación local de respuestas del chatbot, usando el buscador y los fragmentos del Estatuto Orgánico incluidos en el proyecto.

**No hace falta ejecutar `npm install`:** el servidor principal utiliza módulos incluidos en Node.js. El proyecto conserva carpetas originales de pruebas que tienen sus propias dependencias y se pueden ejecutar por separado cuando se desee repetir esas prácticas.

## Requisitos

- Node.js 22.5 o superior. El módulo `node:sqlite` forma parte de Node.js en estas versiones.
- Visual Studio Code.
- Navegador actualizado.
- Conexión a Internet para cargar Google Fonts y los proyectos que consumen APIs públicas.
- Ollama y el modelo indicado en `.env` para que el chatbot genere respuestas mediante IA.

## Abrir y ejecutar en Visual Studio Code

1. Descomprime la carpeta del proyecto.
2. Abre Visual Studio Code.
3. Selecciona **Archivo > Abrir carpeta** y elige `ProyectoIntegradorFinal`.
4. Abre **Terminal > Nueva terminal**.
5. Comprueba Node.js:

   ```powershell
   node --version
   ```

6. Copia el archivo de configuración de ejemplo:

   ```powershell
   Copy-Item .env.example .env
   ```

7. Antes del primer inicio, edita `.env` y sustituye los valores de ejemplo de `ADMIN_PASSWORD` y `SESSION_SECRET` por valores privados. Usa una contraseña de al menos 14 caracteres y un secreto aleatorio de al menos 32 caracteres.
8. Inicia el servidor:

   ```powershell
   npm start
   ```

   También puedes ejecutar directamente `node server.js`.

9. Abre en el navegador: **http://localhost:3000**.

### Credenciales iniciales

La cuenta de acceso se crea automáticamente en el primer inicio usando los valores `ADMIN_USER` y `ADMIN_PASSWORD` del archivo `.env`. En el archivo `.env.example` se incluye un valor de sustitución: cámbialo por una contraseña privada antes de iniciar el proyecto. No utilices los valores de ejemplo en un servidor público.

Si cambias `ADMIN_USER` o `ADMIN_PASSWORD` después de que ya exista la cuenta en la base de datos, esos cambios no actualizan automáticamente la contraseña almacenada. Para reiniciar la base de datos local, detén el servidor y elimina `data/integrador.sqlite`; al iniciar de nuevo se crea la cuenta con los valores del `.env`.

## Orden de los ejercicios integrados

El menú se genera leyendo `public/data/menu.json`; la secuencia respeta el PDF:

1. Opinión sobre el material de Arquitectura de Aplicaciones Web.
2. Página Web Personal en HTML.
3. Biografía y Horario de Clases.
4. Página de 102 Etiquetas HTML.
5. Banco Horizonte Dominicano.
6. Menú Dinámico con JSON — GameZone.
7. Pruebas Automatizadas UI y API — Playwright.
8. Pruebas BDD con Gherkin — GameVault.
9. Pruebas de Performance con k6.
10. Resumen de XML y sus Usos.
11. Resumen de JSON y sus Usos.
12. Resumen de AJAX y su Funcionamiento.
13. Formulario Multipágina con Base de Datos.
14. Modelo Vista Controlador — MVC.
15. Servicio Web para Validar Cédula — Módulo 10.
16. Spring Framework.
17. Chatbot del Estatuto Orgánico UASD.

## Funcionalidades de integración

### Login

El sistema exige autenticación para abrir los ejercicios y utilizar las API. Las contraseñas se almacenan mediante derivación criptográfica `scrypt` con sal aleatoria; no se guardan en texto plano. Las sesiones usan identificadores aleatorios en una tabla SQLite y cookies `HttpOnly`.

### Menú dinámico JSON

El servidor lee `public/data/menu.json` y lo entrega mediante `GET /api/menu`. La interfaz construye el menú lateral y las tarjetas de inicio a partir de esos datos, no de opciones escritas manualmente en el HTML.

### Formulario multipágina y base de datos

El ejercicio 13 transforma el formulario de gestión de contactos original de Java Swing en un formulario web por pasos. Conserva los campos del modelo original: nombre, apellido, teléfono, correo y dirección. Incluye:

- Insertar registros.
- Consultar los registros guardados.
- Editar registros existentes.
- Borrar registros.
- Validación de campos y correo.

Los datos se almacenan en `data/integrador.sqlite`, tabla `contactos`. La ubicación puede cambiarse con la variable `DATA_DIR`, lo que permite montar un disco persistente en el proveedor de alojamiento.

### Servicio de validación de cédula

El ejercicio 15 reproduce en JavaScript el algoritmo módulo 10 del servicio original en C#. El endpoint protegido `POST /api/cedula/validar` recibe `{ "cedula": "..." }` y devuelve el resultado.

### Chatbot UASD

El ejercicio 17 conserva los módulos de búsqueda, fragmentación y generación del chatbot entregado, así como el PDF del Estatuto Orgánico y su archivo de fragmentos. El cliente web original se sirve dentro de la plataforma. Para la generación mediante IA, el servidor debe poder conectarse a Ollama.

Configuración sugerida en `.env`:

```env
OLLAMA_URL=http://localhost:11434/api/chat
OLLAMA_MODEL=qwen2.5:1.5b
```

Instala Ollama y descarga el modelo con `ollama pull qwen2.5:1.5b`. Luego inicia Ollama antes de utilizar el chatbot. Si el servidor se publica en Internet, `localhost` se refiere a la máquina donde está alojada la aplicación, no a la computadora del profesor. En ese caso hay que configurar `OLLAMA_URL` con un servicio de inferencia accesible desde el servidor y protegerlo adecuadamente.

## API interna

| Método | Ruta | Función |
|---|---|---|
| POST | `/api/login` | Iniciar sesión |
| GET | `/api/session` | Consultar sesión actual |
| POST | `/api/logout` | Cerrar sesión |
| GET | `/api/menu` | Obtener opciones del menú JSON |
| GET | `/api/contactos` | Consultar contactos |
| POST | `/api/contactos` | Insertar contacto |
| PUT | `/api/contactos/:id` | Modificar contacto |
| DELETE | `/api/contactos/:id` | Eliminar contacto |
| POST | `/api/cedula/validar` | Validar cédula con módulo 10 |
| POST | `/api/chat` | Consultar chatbot del Estatuto |
| GET | `/health` | Comprobar disponibilidad del servidor |

Las rutas de ejercicios y API, excepto login/sesión/health, requieren una sesión iniciada.

## Estructura de carpetas

```text
ProyectoIntegradorFinal/
├── data/                         # SQLite local (se crea al iniciar)
├── private/
│   ├── originales/               # Copia de ejercicios y evidencias originales
│   └── chatbot/                  # Servicios y documentos del chatbot
├── public/
│   ├── css/styles.css
│   ├── js/app.js
│   ├── data/menu.json             # Fuente JSON del menú
│   └── index.html
├── .env.example
├── .gitignore
├── package.json
├── server.js
└── README.md
```

Los archivos originales se mantienen bajo `private/` y el servidor los entrega únicamente a usuarios autenticados. No se copiaron archivos `.env`, carpetas `node_modules`, binarios de compilación ni la base de datos local del ejercicio Java.

## Ejecutar de nuevo las pruebas originales

Los proyectos de Playwright, GameVault y k6 se conservan dentro de `private/originales/`. Sus pruebas automatizadas se ejecutan desde sus carpetas originales y requieren instalar sus dependencias propias. Por ejemplo, para Playwright:

```powershell
cd "private/originales/Pruebas Automatizadas de UI y API con Playwright o Cypress"
npm install
npx playwright install chromium
npm test
```

Para GameVault:

```powershell
cd "private/originales/Pruebas BDD con Gherkin"
npm install
npx playwright install chromium
npm start
```

En otra terminal, dentro de esa misma carpeta, ejecuta `npm test`.

La prueba k6 requiere tener k6 instalado y se ejecuta desde su carpeta con `k6 run tests/performance.js`.

## Publicación en Internet

El proyecto ya está preparado para ejecutarse como servidor Node.js, pero **la URL pública no se crea desde Visual Studio Code ni desde este archivo ZIP**. Para publicarlo se necesita una cuenta en un proveedor de alojamiento y configurar variables de entorno. Para una guía paso a paso de publicación en Render, consulta `DEPLOY_RENDER.md`. Como se utiliza SQLite, el proveedor debe permitir un disco/volumen persistente montado en la carpeta `data`; de lo contrario, la base de datos podría perderse al reiniciar o volver a desplegar el servicio.

Antes de publicar:

1. Configura `ADMIN_USER`, `ADMIN_PASSWORD` (mínimo 14 caracteres) y `SESSION_SECRET` (mínimo 32 caracteres) como variables privadas del proveedor. El servidor rechaza las contraseñas y secretos de ejemplo cuando `NODE_ENV=production`.
2. Configura un disco persistente y establece `DATA_DIR` con la ruta absoluta donde esté montado. Sin almacenamiento persistente, los cambios en SQLite pueden perderse al reiniciar o volver a desplegar el servicio.
3. Configura un servicio Ollama accesible desde el servidor, si se requiere que el chatbot genere respuestas con el modelo.
4. Comprueba el login, el CRUD de contactos, los 17 ejercicios y el chatbot desde una ventana privada.
5. Comparte con el profesor la URL pública y las credenciales que hayas establecido.

No publiques el archivo `.env`, la base de datos, carpetas `.git` locales ni contraseñas dentro del repositorio. El ZIP de entrega debe excluir esos elementos.

## Uso de Inteligencia Artificial como apoyo

Se utilizó ChatGPT como apoyo para analizar el mandato, revisar la organización de los ejercicios, diseñar la integración, proponer y revisar código, y documentar el proyecto. El chatbot del ejercicio 17 incorpora además el modelo local Ollama para generar respuestas basadas en el contenido recuperado del Estatuto Orgánico. El estudiante debe revisar el código y poder explicar su funcionamiento durante la demostración.

## Pruebas internas del integrador

Para ejecutar las pruebas de estructura, orden del menú, existencia de recursos, módulo 10 y carga del servicio del chatbot:

```powershell
npm test
```

La arquitectura se explica con más detalle en `ARQUITECTURA.md`.
