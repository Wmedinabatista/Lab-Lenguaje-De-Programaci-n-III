# Chatbot del Estatuto Orgánico de la UASD

Aplicación web local para consultar el **Estatuto Orgánico de la Universidad Autónoma de Santo Domingo**, edición actualizada en 2012.

## Tecnologías

- Node.js y Express para el servidor y la API.
- HTML, CSS y JavaScript para la interfaz adaptable.
- `pdf-parse` para extraer el texto del documento fuente.
- Recuperación documental híbrida: rutas temáticas por artículos/páginas y búsqueda léxica por términos.
- Ollama con `qwen2.5:1.5b` para redactar respuestas a partir de los fragmentos recuperados.
- Respuestas deterministas para las consultas institucionales que ya cuentan con una respuesta contrastada.

## Requisitos

- Node.js 20 o superior.
- npm.
- Ollama instalado y en ejecución.
- Modelo local `qwen2.5:1.5b`.

## Instalación

Desde la carpeta del proyecto:

```powershell
npm install
ollama pull qwen2.5:1.5b
```

En una terminal, inicia Ollama si no está ejecutándose:

```powershell
ollama serve
```

En otra terminal, inicia la aplicación:

```powershell
npm start
```

Abre en el navegador:

`http://localhost:3000`

## Pruebas

Ejecuta:

```powershell
npm test
```

Las pruebas verifican las rutas documentales de las 35 preguntas sugeridas y las respuestas directas que no necesitan invocar el modelo.

## Regenerar la base documental

El PDF fuente está en `documentos/estatuto-organico-uasd.pdf`. Para volver a extraerlo y regenerar los fragmentos:

```powershell
npm run generar-base
```

Esto sobrescribe `documentos/fragmentos-estatuto.json`.

## Estructura principal

```text
chatbot-estatuto-uasd/
├── documentos/
│   ├── estatuto-organico-uasd.pdf
│   └── fragmentos-estatuto.json
├── public/
│   ├── css/estilos.css
│   ├── js/chat.js
│   └── index.html
├── routes/chatbot.js
├── services/
│   ├── buscador.js
│   ├── fragmentador.js
│   ├── generadorRespuesta.js
│   ├── generarBaseConocimiento.js
│   ├── lectorPDF.js
│   └── pruebas.js
├── server.js
├── package.json
└── DOCUMENTACION_TECNICA.md
```

## Funcionamiento

1. El usuario escribe una pregunta o selecciona una de las 35 sugeridas.
2. La API recibe la pregunta y un historial breve de la sesión.
3. El buscador identifica el tema y prioriza las páginas del Estatuto que lo desarrollan; si no reconoce una ruta temática, utiliza coincidencias léxicas.
4. El generador prepara los fragmentos como contexto.
5. Las preguntas con respuestas institucionales ya verificadas se contestan directamente. Para las demás, Ollama redacta una respuesta con instrucciones de ceñirse al contenido documental.
6. La interfaz muestra la respuesta y las páginas utilizadas.

## Alcance y limitaciones

- La base documental corresponde a la edición actualizada en 2012 incluida en el proyecto.
- Ollama debe estar activo para las preguntas que requieren generación con el modelo. Las respuestas directas probadas funcionan sin consultar Ollama.
- El historial es temporal y se mantiene en el navegador durante la sesión; no se almacena en una base de datos.
- El sistema no utiliza embeddings ni un motor vectorial. La recuperación se basa en rutas temáticas y coincidencias léxicas, seguida de generación local con IA.
- Si el Estatuto no contiene información suficiente, el asistente debe abstenerse de inventar una respuesta.
