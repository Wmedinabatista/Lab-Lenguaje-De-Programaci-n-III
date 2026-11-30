
const {
    buscarInformacion,
    identificarTema
} = require("./buscador");

const OLLAMA_URL =
    process.env.OLLAMA_URL || "http://localhost:11434/api/chat";

const OLLAMA_MODEL =
    process.env.OLLAMA_MODEL || "qwen2.5:1.5b";

const MENSAJE_ABSTENCION =
    "No he localizado información suficiente en el Estatuto Orgánico de la UASD para responder con seguridad a esa pregunta.";

function limpiarHistorial(historial) {
    if (!Array.isArray(historial)) return [];

    return historial
        .filter(mensaje =>
            mensaje &&
            ["user", "assistant"].includes(mensaje.role) &&
            typeof mensaje.content === "string"
        )
        .slice(-6)
        .map(mensaje => ({
            role: mensaje.role,
            content: mensaje.content
                .replace(/\s+/g, " ")
                .trim()
                .slice(0, 700)
        }))
        .filter(mensaje => mensaje.content);
}

function obtenerPreguntaContextual(preguntaActual, historial) {
    const historialLimpio = limpiarHistorial(historial);

    const normalizarPregunta = texto =>
        String(texto || "")
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/[¿?¡!.,;:]/g, " ")
            .replace(/\s+/g, " ")
            .trim();

    const textoActual = normalizarPregunta(preguntaActual);

    const esSeguimiento =
        /^(y |y entonces |y cuales |y cual |y que |y como |y donde |y cuando |y quien |tambien |ademas |en ese caso |sobre eso )/.test(textoActual) ||
        /^(cuales son sus |cual es su |que funciones tiene |que derechos tiene |que deberes tiene )/.test(textoActual);

    if (!esSeguimiento) {
        return preguntaActual;
    }

    let preguntaAnterior = "";

    for (let i = historialLimpio.length - 1; i >= 0; i--) {
        const mensaje = historialLimpio[i];

        if (mensaje.role !== "user") {
            continue;
        }

        const tieneRespuestaPosterior = historialLimpio
            .slice(i + 1)
            .some(item => item.role === "assistant");

        if (tieneRespuestaPosterior) {
            preguntaAnterior = mensaje.content;
            break;
        }
    }

    if (!preguntaAnterior) {
        return preguntaActual;
    }

    const antecedente = normalizarPregunta(preguntaAnterior);

    // Seguimiento sobre deberes estudiantiles.
    if (
        /\b(deberes|obligaciones)\b/.test(textoActual) &&
        /\b(estudiantes|estudiante|alumnos|alumnas)\b/.test(antecedente)
    ) {
        return "deberes de los estudiantes";
    }

    // Seguimiento sobre derechos estudiantiles.
    if (
        /\b(derechos)\b/.test(textoActual) &&
        /\b(estudiantes|estudiante|alumnos|alumnas)\b/.test(antecedente)
    ) {
        return "derechos de los estudiantes";
    }

    // Seguimiento sobre deberes del personal docente.
    if (
        /\b(deberes|obligaciones)\b/.test(textoActual) &&
        /\b(docentes|profesores|personal docente)\b/.test(antecedente)
    ) {
        return "deberes del personal docente";
    }

    // Seguimiento sobre derechos del personal docente.
    if (
        /\b(derechos)\b/.test(textoActual) &&
        /\b(docentes|profesores|personal docente)\b/.test(antecedente)
    ) {
        return "derechos del personal docente";
    }

    // Seguimiento sobre objetivos institucionales.
    if (
        /\b(objetivos|propositos|fines)\b/.test(textoActual) &&
        /\b(mision|uasd|universidad)\b/.test(antecedente)
    ) {
        return "objetivos institucionales de la UASD";
    }

    // Seguimiento sobre la visión institucional.
    if (
        /\b(vision)\b/.test(textoActual) &&
        /\b(mision|uasd|universidad)\b/.test(antecedente)
    ) {
        return "vision de la UASD";
    }

    // Seguimiento sobre las funciones del rector.
    if (
        /\b(funciones|atribuciones|responsabilidades)\b/.test(textoActual) &&
        /\b(rector)\b/.test(antecedente)
    ) {
        return "funciones del rector";
    }

    // Seguimiento sobre vicerrectores.
    if (
        /\b(funciones|atribuciones|responsabilidades)\b/.test(textoActual) &&
        /\b(vicerrector)\b/.test(antecedente)
    ) {
        return "funciones de los vicerrectores";
    }

    // Seguimiento sobre decanos.
    if (
        /\b(funciones|atribuciones|responsabilidades)\b/.test(textoActual) &&
        /\b(decano|decanos)\b/.test(antecedente)
    ) {
        return "funciones de los decanos";
    }

    // Contexto general cuando no existe una regla específica.
    return `${preguntaAnterior}. ${preguntaActual}`;
}
   
function obtenerFuentes(fragmentos) {
    return [...new Set(
        fragmentos
            .map(fragmento => Number(fragmento.pagina))
            .filter(pagina => Number.isInteger(pagina) && pagina > 0)
    )].sort((a, b) => a - b);
}

function prepararContexto(fragmentos) {
    return fragmentos.map((fragmento, indice) => {
        return [
            `EVIDENCIA ${indice + 1}`,
            `Página del Estatuto: ${fragmento.pagina}`,
            fragmento.contenido.trim()
        ].join("\n");
    }).join("\n\n--------------------\n\n");
}

function pareceAbstencion(texto) {
    return /no he localizado|no se encuentra información|no hay información suficiente|no puedo determinarlo con seguridad|no aparece en los fragmentos/i
        .test(texto);
}

function limpiarRespuesta(texto) {
    return String(texto || "")
        .replace(/<think>[\s\S]*?<\/think>/gi, "")
        .replace(/^\s*(respuesta|contestación)\s*:\s*/i, "")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}

function validarRespuesta(texto, fuentes) {
    const respuesta = limpiarRespuesta(texto);

    if (!respuesta) {
        return MENSAJE_ABSTENCION;
    }

    if (pareceAbstencion(respuesta)) {
        return MENSAJE_ABSTENCION;
    }

    if (!Array.isArray(fuentes) || fuentes.length === 0) {
        return MENSAJE_ABSTENCION;
    }

    return respuesta;
}

// Construye una respuesta directa desde un artículo del Estatuto.
function generarRespuestaDesdeArticulo(fragmentos, configuracion) {
    const evidencia = fragmentos.filter(fragmento =>
    fragmento &&
    String(fragmento.articulo).match(/\d+/)?.[0] === String(configuracion.articulo).match(/\d+/)?.[0] &&
    typeof fragmento.contenido === "string" &&
    fragmento.contenido.trim() &&
    !/^Aprobado por el Claustro Mayor\s*\d*$/i.test(fragmento.contenido.trim())
);

    if (evidencia.length === 0) {
        return {
            respuesta: MENSAJE_ABSTENCION,
            fuentes: []
        };
    }

    const textoCompleto = evidencia
    .sort((a, b) => Number(a.pagina) - Number(b.pagina))
    .map(fragmento => fragmento.contenido)
    .join(" ")
    .replace(/Aprobado por el Claustro Mayor\s*\d*/gi, " ")
    .replace(/\b\d+\s*Estatuto Orgánico\b/gi, " ")
    .replace(/\bEstatuto Orgánico\b/gi, " ")
    .replace(/([a-záéíóúñ])\s*-\s+([a-záéíóúñ])/gi, "$1$2")
    .replace(/\s+/g, " ")
    .trim();

    const inicioLista = textoCompleto.search(configuracion.inicio);

    if (inicioLista === -1) {
        return {
            respuesta: MENSAJE_ABSTENCION,
            fuentes: []
        };
    }

    const textoLista = textoCompleto.slice(inicioLista);

    const coincidencias = [
        ...textoLista.matchAll(configuracion.expresionIncisos)
    ];

    const incisosEsperados = configuracion.incisos;

    if (
        coincidencias.length !== incisosEsperados.length ||
        coincidencias.some(
            (coincidencia, indice) =>
                coincidencia[1].toLowerCase() !== incisosEsperados[indice]
        )
    ) {
        return {
            respuesta: MENSAJE_ABSTENCION,
            fuentes: []
        };
    }

    const incisos = [];

    for (let i = 0; i < coincidencias.length; i++) {
        const inicio =
            coincidencias[i].index + coincidencias[i][0].length;

        const fin = i + 1 < coincidencias.length
            ? coincidencias[i + 1].index
            : textoLista.length;

        const contenido = textoLista
            .slice(inicio, fin)
            .replace(/[;\s]+$/g, "")
            .trim();

        if (!contenido) {
            return {
                respuesta: MENSAJE_ABSTENCION,
                fuentes: []
            };
        }

        incisos.push(`${incisosEsperados[i]}) ${contenido}`);
    }

    const respuesta = [
        configuracion.presentacion,
        "",
        ...incisos,
        "",
        configuracion.cierre
    ].join("\n");

    return {
        respuesta,
        fuentes: obtenerFuentes(evidencia)
    };
}

// Respuesta directa desde el artículo 100.
function generarRespuestaDerechosEstudiantes(fragmentos) {
    return generarRespuestaDesdeArticulo(fragmentos, {
        articulo: "ARTÍCULO 100",
        inicio: /los siguientes derechos\s*:/i,
        expresionIncisos: /\b([a-f])\)\s*/gi,
        incisos: ["a", "b", "c", "d", "e", "f"],
        presentacion:
            "Según el artículo 100 del Estatuto Orgánico de la UASD, los estudiantes disfrutan de los siguientes derechos:",
        cierre:
            "Estos derechos corresponden a los incisos a) al f) del artículo 100."
    });
}

// Respuesta directa desde el artículo 101.
function generarRespuestaDeberesEstudiantes(fragmentos) {
    return generarRespuestaDesdeArticulo(fragmentos, {
        articulo: "ARTÍCULO 101",
        inicio: /Son deberes de los estudiantes\s*:/i,
        expresionIncisos: /\b([a-h])\)\s*/gi,
        incisos: ["a", "b", "c", "d", "e", "f", "g", "h"],
        presentacion:
            "Según el artículo 101 del Estatuto Orgánico de la UASD, son deberes de los estudiantes:",
        cierre:
            "Estos deberes corresponden a los incisos a) al h) del artículo 101."
    });
}

// ======================================================
// RESPUESTAS DIRECTAS: MISIÓN, VISIÓN Y VALORES
// ======================================================

// Respuesta directa desde el artículo 7: misión.
function generarRespuestaMision(fragmentos) {
    return generarRespuestaDesdeArticulo(fragmentos, {
        articulo: "ARTÍCULO 7",
        inicio: /Es misión de la Universidad\s*:/i,
        expresionIncisos: /\b([a-j])\)\s*/gi,
        incisos: ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"],
        presentacion:
            "Según el artículo 7 del Estatuto Orgánico de la UASD, la misión de la Universidad comprende:",
        cierre:
            "La misión está contenida en los incisos a) al j) del artículo 7."
    });
}

// Respuesta directa desde el artículo 8: visión.
function generarRespuestaVision(fragmentos) {
    const evidencia = fragmentos.filter(fragmento =>
        fragmento &&
        String(fragmento.articulo).match(/\d+/)?.[0] === "8" &&
        typeof fragmento.contenido === "string"
    );

    if (evidencia.length === 0) {
        return {
            respuesta: MENSAJE_ABSTENCION,
            fuentes: []
        };
    }

    const textoCompleto = evidencia
        .sort((a, b) => Number(a.pagina) - Number(b.pagina))
        .map(fragmento => fragmento.contenido)
        .join(" ")
        .replace(/Aprobado por el Claustro Mayor\s*\d*/gi, " ")
        .replace(/\bEstatuto Orgánico\b/gi, " ")
        .replace(/([a-záéíóúñ])\s*-\s+([a-záéíóúñ])/gi, "$1$2")
        .replace(/\s+/g, " ")
        .trim();

    const inicio = textoCompleto.search(
        /La Universidad tiene como[^:]{0,40}:/i
    );

    if (inicio === -1) {
        return {
            respuesta: MENSAJE_ABSTENCION,
            fuentes: []
        };
    }

    const coincidencia = textoCompleto.match(
        /La Universidad tiene como[^:]{0,40}:/i
    );

    const textoVision = textoCompleto
        .slice(inicio + coincidencia[0].length)
        .trim();

    if (!textoVision) {
        return {
            respuesta: MENSAJE_ABSTENCION,
            fuentes: []
        };
    }

    return {
        respuesta:
            "Según el artículo 8 del Estatuto Orgánico de la UASD, su visión es:\n\n" +
            textoVision,
        fuentes: obtenerFuentes(evidencia)
    };
}

// Respuesta directa desde el artículo 9: valores.
function generarRespuestaValores(fragmentos) {
    return generarRespuestaDesdeArticulo(fragmentos, {
        articulo: "ARTÍCULO 9",
        inicio: /los siguientes valores\s*:/i,
        expresionIncisos: /\b([a-j])\)\s*/gi,
        incisos: ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"],
        presentacion:
            "Según el artículo 9 del Estatuto Orgánico de la UASD, la Universidad se sustenta en los siguientes valores:",
        cierre:
            "Estos valores corresponden a los incisos a) al j) del artículo 9."
    });
}

function construirInstrucciones(pregunta, contexto) {
    return `
Eres un asistente académico especializado exclusivamente en el Estatuto Orgánico de la Universidad Autónoma de Santo Domingo (UASD), edición actualizada en 2012.

Tu tarea es responder la pregunta del usuario usando únicamente la evidencia documental proporcionada.

REGLAS OBLIGATORIAS:

1. Responde exactamente lo que pregunta el usuario. No agregues información que no solicitó.
2. No inventes hechos, artículos, números, nombres, fechas, requisitos, funciones ni disposiciones.
3. No uses conocimientos generales ni información externa al Estatuto.
4. Si la evidencia no permite responder con seguridad, responde exactamente:
"${MENSAJE_ABSTENCION}"
5. Si preguntan por una lista de derechos, deberes, funciones, atribuciones, integrantes o requisitos, incluye todos los puntos que estén claramente presentes en la evidencia. No inventes puntos faltantes.
6. No repitas puntos ni combines disposiciones distintas como si fueran una sola.
7. Conserva el sentido jurídico del texto. No cambies una obligación por una recomendación ni una facultad por una obligación.
8. Si la pregunta solicita un artículo específico, indica el número solo si aparece claramente en la evidencia.
9. No afirmes que una disposición está en un artículo si la evidencia no permite comprobarlo.
10. Escribe en español claro, directo y formal.
11. No menciones que eres un modelo de lenguaje.
12. No uses el historial para agregar hechos. El historial sirve únicamente para entender referencias de seguimiento.
13. No escribas una lista de fuentes al final. Las páginas se devolverán por separado desde el sistema.

PREGUNTA ACTUAL:
${pregunta}

EVIDENCIA EXTRAÍDA DEL ESTATUTO:
${contexto}

Responde ahora siguiendo estrictamente estas reglas.
`.trim();
}

async function generarRespuesta(pregunta, historial = []) {
    if (typeof pregunta !== "string" || !pregunta.trim()) {
        throw new Error("Debes escribir una pregunta válida.");
    }

    const preguntaActual = pregunta.trim();

const preguntaContextual = obtenerPreguntaContextual(
    preguntaActual,
    historial
);

const temaActual = identificarTema(preguntaActual);

const tema = temaActual || identificarTema(preguntaContextual);

// La misión se responde directamente desde el artículo 7.
if (tema && tema.id === "mision") {
    const fragmentos = buscarInformacion(preguntaContextual, 20);

    return generarRespuestaMision(fragmentos);
}

// Los objetivos y propósitos institucionales no tienen
// una lista independiente identificada en la evidencia revisada.
if (tema && tema.id === "propositos") {
    return {
        respuesta:
            "El Estatuto Orgánico de la UASD no presenta en la documentación revisada una lista independiente de objetivos institucionales. Por tanto, no es posible enumerarlos sin atribuir al Estatuto información que no establece.",
        fuentes: []
    };
}

    // La visión se responde directamente desde el artículo 8.
    if (tema && tema.id === "vision") {
        const fragmentos = buscarInformacion(preguntaContextual, 20);

        return generarRespuestaVision(fragmentos);
    }

    // Los valores se responden directamente desde el artículo 9.
    if (tema && tema.id === "valores") {
        const fragmentos = buscarInformacion(preguntaContextual, 20);

        return generarRespuestaValores(fragmentos);
    }

    // Los derechos estudiantiles se responden desde el artículo 100.
    if (tema && tema.id === "estudiantes_derechos") {
        const fragmentos = buscarInformacion(preguntaContextual, 20);

        return generarRespuestaDerechosEstudiantes(fragmentos);
    }

    // Los deberes estudiantiles se responden desde el artículo 101.
    if (tema && tema.id === "estudiantes_deberes") {
        const fragmentos = buscarInformacion(preguntaContextual, 20);

        return generarRespuestaDeberesEstudiantes(fragmentos);
    }

    // La consulta de bienestar se abstiene cuando no existe evidencia específica.
    if (tema && tema.id === "bienestar") {
        return {
            respuesta: MENSAJE_ABSTENCION,
            fuentes: []
        };
    }

    const fragmentos = buscarInformacion(preguntaContextual, 8);

    if (!fragmentos || fragmentos.length === 0) {
        return {
            respuesta: MENSAJE_ABSTENCION,
            fuentes: []
        };
    }

    const fuentes = obtenerFuentes(fragmentos);

    if (fuentes.length === 0) {
        return {
            respuesta: MENSAJE_ABSTENCION,
            fuentes: []
        };
    }

    const contexto = prepararContexto(fragmentos);
    const contextoLimitado = contexto.slice(0, 12000);

    const historialLimpio = limpiarHistorial(historial);

    const mensajes = [
        {
            role: "system",
            content: construirInstrucciones(
    preguntaContextual,
    contextoLimitado
)
        },
        ...historialLimpio,
        {
            role: "user",
            content: preguntaActual
        }
    ];

    try {
        const respuestaHTTP = await fetch(OLLAMA_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: AbortSignal.timeout(240000),
            body: JSON.stringify({
                model: OLLAMA_MODEL,
                messages: mensajes,
                stream: false,
                options: {
                    temperature: 0,
                    top_p: 0.5,
                    num_predict: 900,
                    num_ctx: 8192
                }
            })
        });
        if (!respuestaHTTP.ok) {
            throw new Error(`Ollama respondió con un error (${respuestaHTTP.status}).`);
        }
        const respuestaOllama = await respuestaHTTP.json();
        const contenido = respuestaOllama?.message?.content;

        const respuesta = validarRespuesta(contenido, fuentes);

        return {
            respuesta,
            fuentes: respuesta === MENSAJE_ABSTENCION ? [] : fuentes
        };
    } catch (error) {
        if (error.code === "ECONNABORTED") {
            throw new Error(
                "El modelo tardó demasiado en responder. Inténtalo nuevamente."
            );
        }

        if (error.name === "TimeoutError" || error.name === "AbortError") {
            throw new Error("El modelo tardó demasiado en responder. Inténtalo nuevamente.");
        }
        if (error.name === "TypeError" || error.cause) {
            throw new Error("No se pudo conectar con Ollama. Comprueba que Ollama esté iniciado y que el modelo esté disponible.");
        }

        throw new Error(
            error.message || "Ocurrió un error al generar la respuesta."
        );
    }
}

module.exports = {
    generarRespuesta,
    limpiarHistorial,
    obtenerFuentes,
    validarRespuesta,
    generarRespuestaDeberesEstudiantes,
    generarRespuestaDerechosEstudiantes,
    MENSAJE_ABSTENCION
};

