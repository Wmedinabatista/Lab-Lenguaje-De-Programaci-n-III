const express = require("express");

const router = express.Router();

const {
    generarRespuesta
} = require("../services/generadorRespuesta");

const MAX_PREGUNTA = 1000;
const MAX_HISTORIAL = 8;
const MAX_MENSAJE_HISTORIAL = 2000;

function validarPregunta(pregunta) {
    return (
        typeof pregunta === "string" &&
        pregunta.trim().length > 0 &&
        pregunta.trim().length <= MAX_PREGUNTA
    );
}

/**
 * Limpia y normaliza el historial de conversación.
 *
 * Acepta tanto:
 * { rol: "user", contenido: "..." }
 *
 * Como:
 * { role: "user", content: "..." }
 *
 * Y devuelve siempre el formato que espera Ollama:
 * { role: "user", content: "..." }
 */
function limpiarHistorial(historial) {
    if (!Array.isArray(historial)) {
        return [];
    }

    return historial
        .filter((mensaje) => {
            if (!mensaje || typeof mensaje !== "object") {
                return false;
            }

            const rol = mensaje.role || mensaje.rol;

            const contenido =
                mensaje.content !== undefined
                    ? mensaje.content
                    : mensaje.contenido;

            return (
                ["user", "assistant"].includes(rol) &&
                typeof contenido === "string"
            );
        })
        .slice(-MAX_HISTORIAL)
        .map((mensaje) => {
            const rol = mensaje.role || mensaje.rol;

            const contenido =
                mensaje.content !== undefined
                    ? mensaje.content
                    : mensaje.contenido;

            return {
                role: rol,
                content: contenido
                    .replace(/\s+/g, " ")
                    .trim()
                    .slice(0, MAX_MENSAJE_HISTORIAL)
            };
        })
        .filter((mensaje) => mensaje.content.length > 0);
}

router.post("/", async (req, res) => {
    try {
        const {
            pregunta,
            historial
        } = req.body || {};

        if (!validarPregunta(pregunta)) {
            return res.status(400).json({
                error: "La pregunta es obligatoria y debe tener entre 1 y 1000 caracteres."
            });
        }

        const preguntaActual = pregunta.trim();

        // Normalizamos el historial antes de enviarlo
        // al generador de respuestas.
        const historialLimpio = limpiarHistorial(historial);

        const resultado = await generarRespuesta(
            preguntaActual,
            historialLimpio
        );

        if (
            !resultado ||
            typeof resultado.respuesta !== "string"
        ) {
            return res.status(500).json({
                error: "No se pudo generar una respuesta."
            });
        }

        const fuentes = Array.isArray(resultado.fuentes)
            ? resultado.fuentes.filter((pagina) =>
                Number.isInteger(pagina) && pagina > 0
            )
            : [];

        return res.status(200).json({
            respuesta: resultado.respuesta,
            fuentes
        });

    } catch (error) {
        console.error(
            "Error en la ruta del chatbot:",
            error.message
        );

        return res.status(503).json({
            error: "No fue posible procesar la pregunta. Verifique que el servidor y Ollama estén funcionando."
        });
    }
});

module.exports = router;