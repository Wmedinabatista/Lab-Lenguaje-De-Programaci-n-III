# Arquitectura técnica del proyecto integrador

## Vista general

La solución se organiza como una aplicación web cliente-servidor. El navegador presenta la interfaz, construye el menú desde un archivo JSON y solicita operaciones al servidor mediante HTTP. El servidor controla la sesión, valida los datos y realiza las operaciones sobre SQLite.

```text
Navegador
  ├── Interfaz HTML / CSS / JavaScript
  ├── Menú dinámico: public/data/menu.json
  └── Solicitudes HTTP / JSON
          │
          ▼
Servidor Node.js (server.js)
  ├── Login y sesiones
  ├── API CRUD de contactos
  ├── API de validación de cédula
  ├── Router lógico del chatbot
  └── Entrega protegida de ejercicios y documentos
          │
          ├── SQLite: data/integrador.sqlite
          └── Servicios chatbot + fragmentos del Estatuto + Ollama
```

## Organización por capas

- **Presentación:** `public/index.html`, `public/css/styles.css` y `public/js/app.js`. La interfaz de login y el espacio autenticado comparten una identidad visual.
- **Datos de navegación:** `public/data/menu.json`. Es la fuente que define el título, número, tipo y recurso de los 17 ejercicios. El cliente solicita el menú a `GET /api/menu` y genera los elementos de navegación.
- **Aplicación y lógica de negocio:** `server.js`. Gestiona autenticación, sesiones, operaciones CRUD, validación de cédula y llamadas al chatbot.
- **Persistencia:** SQLite. Las tablas `usuarios`, `sesiones` y `contactos` se crean automáticamente al iniciar el servidor. La ruta de almacenamiento se define con `DATA_DIR`; si no se establece, se utiliza `data/` dentro del proyecto.
- **Módulos originales:** `private/originales/` contiene los archivos fuente, PDFs, imágenes, reportes y prácticas recibidas en el ZIP. Se sirven solo después de iniciar sesión.
- **Chatbot:** `private/chatbot/` conserva el buscador y generador de respuestas, fragmentos documentales y Estatuto Orgánico. La generación de texto se comunica con Ollama usando `fetch` nativo de Node.js.

## Autenticación y protección

1. El usuario envía sus credenciales a `POST /api/login`.
2. El servidor compara la contraseña con un hash `scrypt` que utiliza una sal aleatoria.
3. Si coincide, se genera un token de sesión aleatorio y se guarda su vencimiento en SQLite.
4. El navegador recibe una cookie `HttpOnly` y `SameSite=Lax`.
5. Las rutas de los ejercicios y las API de datos requieren una sesión vigente.
6. En producción se exige una contraseña de administrador distinta de la de demostración y un secreto de sesión de al menos 32 caracteres.

## Formulario multipágina

El formulario web se divide en tres pasos: identificación, contacto y confirmación. Al confirmar, se envía el registro al servidor. La API valida los campos y ejecuta `INSERT` o `UPDATE` sobre la tabla `contactos`. La tabla de registros permite consultar, editar y borrar información mediante `GET`, `PUT` y `DELETE`.

## Servicio módulo 10

La función `lib/cedula.js` replica el algoritmo del servicio original de C#: verifica once dígitos, multiplica alternadamente los primeros diez por 1 y 2, suma las cifras de los productos de dos dígitos, calcula el dígito de control y lo compara con el último dígito. La comprobación matemática no confirma que el documento exista en los registros oficiales de la JCE.

## Inteligencia Artificial

Se utilizó ChatGPT como apoyo de análisis, diseño, implementación y revisión. El ejercicio 17 conserva la recuperación documental del Estatuto y se integra con Ollama para generación de respuestas. El modelo no debe responder fuera del contenido recuperado; cuando no encuentra evidencia suficiente, el servicio contempla abstenerse.
