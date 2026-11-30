
document.addEventListener("DOMContentLoaded", () => {
    const formulario = document.getElementById("chat-form");
    const entrada = document.getElementById("user-input");
    const contenedorMensajes = document.getElementById("chat-messages");
    const botonEnviar = document.getElementById("send-button");
    const botonesSugeridos = document.querySelectorAll(".suggested-question");
    const botonLimpiar = document.getElementById("clear-chat");

    const historial = [];

    if (!formulario || !entrada || !contenedorMensajes || !botonEnviar) {
        console.error(
            "No se encontraron todos los elementos necesarios del chat."
        );
        return;
    }

    const MENSAJE_BIENVENIDA =
        "¡Hola! Soy el asistente del Estatuto Orgánico de la UASD. " +
        "Puedes preguntarme sobre la organización, autoridades, estudiantes, " +
        "docentes y demás disposiciones establecidas en el Estatuto.";

    function desplazarAlFinal() {
        contenedorMensajes.scrollTop = contenedorMensajes.scrollHeight;
    }

    function crearElementoMensaje(texto, tipo) {
        const elemento = document.createElement("div");
        elemento.className = `message ${tipo}`;

        const lineas = String(texto || "").replace(/\r\n/g, "\n").split("\n");

        lineas.forEach((linea) => {
            const contenido = document.createElement("p");
            contenido.textContent = linea || "\u00A0";
            elemento.appendChild(contenido);
        });

        contenedorMensajes.appendChild(elemento);
        desplazarAlFinal();

        return elemento;
    }

    function mostrarFuentes(elemento, fuentes) {
        if (!Array.isArray(fuentes) || fuentes.length === 0) {
            return;
        }

        const paginas = [...new Set(
            fuentes.filter(
                (pagina) => Number.isInteger(pagina) && pagina > 0
            )
        )].sort((a, b) => a - b);

        if (paginas.length === 0) {
            return;
        }

        const contenedorFuentes = document.createElement("div");
        contenedorFuentes.className = "message-sources";

        const titulo = document.createElement("strong");
        titulo.textContent = "Fuentes del Estatuto: ";

        const textoPaginas = document.createElement("span");
        textoPaginas.textContent = paginas
            .map((pagina) => `p. ${pagina}`)
            .join(", ");

        contenedorFuentes.appendChild(titulo);
        contenedorFuentes.appendChild(textoPaginas);
        elemento.appendChild(contenedorFuentes);

        desplazarAlFinal();
    }

    function establecerEstadoCarga(cargando) {
        botonEnviar.disabled = cargando;
        entrada.disabled = cargando;

        botonEnviar.textContent = cargando
            ? "Consultando..."
            : "Enviar";
    }

    function agregarAlHistorial(rol, contenido) {
        historial.push({
            rol,
            contenido
        });

        while (historial.length > 8) {
            historial.shift();
        }
    }

    async function enviarPregunta(pregunta) {
        const preguntaLimpia = pregunta.trim();

        if (!preguntaLimpia || botonEnviar.disabled) {
            return;
        }

        crearElementoMensaje(preguntaLimpia, "user-message");
        agregarAlHistorial("user", preguntaLimpia);

        entrada.value = "";
        establecerEstadoCarga(true);

        const indicador = crearElementoMensaje(
            "Estoy consultando el Estatuto Orgánico...",
            "bot-message loading-message"
        );

        try {
            const respuestaHTTP = await fetch("/api/chat", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    pregunta: preguntaLimpia,
                    historial: historial.slice(0, -1)
                })
            });

            const datos = await respuestaHTTP.json();

            indicador.remove();

            if (!respuestaHTTP.ok) {
                throw new Error(
                    datos.error || "No se pudo procesar la pregunta."
                );
            }

            if (typeof datos.respuesta !== "string") {
                throw new Error(
                    "El servidor devolvió una respuesta inválida."
                );
            }

            const mensajeRespuesta = crearElementoMensaje(
                datos.respuesta,
                "bot-message"
            );

            mostrarFuentes(mensajeRespuesta, datos.fuentes);

            agregarAlHistorial("assistant", datos.respuesta);
        } catch (error) {
            indicador.remove();

            crearElementoMensaje(
                error.message ||
                "Ocurrió un error al comunicarse con el servidor.",
                "bot-message error-message"
            );

            console.error("Error al enviar la pregunta:", error);
        } finally {
            establecerEstadoCarga(false);
            entrada.focus();
        }
    }

    formulario.addEventListener("submit", (evento) => {
        evento.preventDefault();
        enviarPregunta(entrada.value);
    });

    botonesSugeridos.forEach((boton) => {
        boton.addEventListener("click", () => {
            const pregunta =
                boton.dataset.question ||
                boton.textContent.trim();

            enviarPregunta(pregunta);
        });
    });

    if (botonLimpiar) {
        botonLimpiar.addEventListener("click", () => {
            historial.length = 0;
            contenedorMensajes.replaceChildren();

            crearElementoMensaje(
                MENSAJE_BIENVENIDA,
                "bot-message"
            );

            entrada.value = "";
            entrada.focus();
        });
    }

    crearElementoMensaje(
        MENSAJE_BIENVENIDA,
        "bot-message"
    );
});
