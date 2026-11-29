DOCUMENTACIÓN TÉCNICA
Chatbot del Estatuto Orgánico de la Universidad Autónoma de Santo Domingo (UASD)

1. Descripción general
El proyecto consiste en una aplicación web que permite formular preguntas en lenguaje natural sobre el Estatuto Orgánico de la UASD. Las respuestas se fundamentan en el documento incorporado al proyecto, correspondiente a la edición actualizada en 2012. La interfaz presenta la respuesta y las páginas utilizadas como referencia.

2. Tecnologías utilizadas
- Node.js: entorno de ejecución del servidor.
- Express: servidor web y API HTTP.
- HTML5, CSS3 y JavaScript: interfaz del chatbot y comportamiento del chat.
- pdf-parse: extracción del texto del archivo PDF.
- Ollama con el modelo local qwen2.5:1.5b: generación de respuestas para consultas que requieren interpretación y redacción.
- JSON: almacenamiento de los fragmentos extraídos del Estatuto.

3. Arquitectura y organización
La aplicación se organiza en tres partes:
- Interfaz: public/index.html, public/css/estilos.css y public/js/chat.js. Permite seleccionar preguntas sugeridas, escribir consultas, ver respuestas, consultar las páginas fuente y comenzar una conversación nueva.
- Servidor y API: server.js inicia Express. La ruta POST /api/chat, definida en routes/chatbot.js, recibe la pregunta y el historial reciente de la sesión.
- Servicios documentales e IA: services/lectorPDF.js extrae el PDF; services/fragmentador.js divide el texto en fragmentos por página; services/generarBaseConocimiento.js genera documentos/fragmentos-estatuto.json; services/buscador.js localiza fragmentos pertinentes; services/generadorRespuesta.js prepara el contexto y genera la respuesta.

4. Funcionamiento de la búsqueda y la IA
Primero, el buscador identifica si la consulta corresponde a uno de los temas previstos en las preguntas sugeridas. Para esos temas utiliza rutas documentales que priorizan las páginas y artículos pertinentes. Cuando no identifica una ruta temática, aplica una búsqueda léxica basada en las palabras de la consulta.

Los fragmentos recuperados se envían al generador de respuestas. Algunas consultas institucionales —misión, propósitos, funciones fundamentales, autonomía, principios y otras cuestiones contrastadas— tienen respuestas directas para mantener precisión. Para las demás consultas se utiliza Ollama local con instrucciones para responder en español, ceñirse a los fragmentos, no inventar información y reconocer cuando el Estatuto no ofrece datos suficientes.

El historial reciente se utiliza únicamente para interpretar preguntas consecutivas, por ejemplo, cuando el usuario pregunta por un órgano y luego consulta quiénes lo integran. El historial no sustituye la evidencia documental.

5. Fuente de conocimiento
La fuente principal es el archivo documentos/estatuto-organico-uasd.pdf, identificado como Estatuto Orgánico de la UASD, edición actualizada en 2012. El texto extraído se conserva en documentos/fragmentos-estatuto.json, con el número de página asociado a cada fragmento. Las respuestas muestran las páginas que respaldan la información.

6. Ejecución
Requisitos: Node.js y npm instalados; Ollama instalado; modelo qwen2.5:1.5b descargado.

Pasos:
1. Abrir una terminal en la carpeta del proyecto.
2. Ejecutar npm install.
3. Descargar el modelo con ollama pull qwen2.5:1.5b.
4. Iniciar Ollama (ollama serve, si no está activo).
5. En otra terminal ejecutar npm start.
6. Abrir http://localhost:3000 en el navegador.
7. Ejecutar npm test para comprobar las rutas de las 35 preguntas sugeridas y las respuestas directas.

7. Pruebas y limitaciones
El proyecto incluye services/pruebas.js. Las pruebas verifican la identificación de los 35 temas sugeridos, la recuperación de fragmentos para los temas documentados y las respuestas directas principales. Las preguntas que requieren generación dependen de que Ollama esté activo.

La recuperación actual utiliza rutas temáticas y coincidencias léxicas; no utiliza embeddings ni una base de datos vectorial. El historial se conserva temporalmente en el navegador y no se almacena de forma permanente. Cuando no se localiza respaldo documental suficiente, el sistema debe abstenerse de afirmar datos no verificados.
