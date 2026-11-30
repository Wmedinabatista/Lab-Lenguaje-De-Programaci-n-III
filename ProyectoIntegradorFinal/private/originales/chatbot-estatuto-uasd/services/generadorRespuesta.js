
const axios = require("axios");

const {
    buscarInformacion,
    identificarTema
} = require("./buscador");

const OLLAMA_URL =
    process.env.OLLAMA_URL || "http://localhost:11434/api/chat";

const OLLAMA_MODEL =
    process.env.OLLAMA_MODEL || "qwen2.5:1.5b";

const MENSAJE_ABSTENCION =
    "No he localizado informaciÃ³n suficiente en el Estatuto OrgÃ¡nico de la UASD para responder con seguridad a esa pregunta.";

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
            .replace(/[Â¿?Â¡!.,;:]/g, " ")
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

    // Seguimiento sobre la visiÃ³n institucional.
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

    // Contexto general cuando no existe una regla especÃ­fica.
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
            `PÃ¡gina del Estatuto: ${fragmento.pagina}`,
            fragmento.contenido.trim()
        ].join("\n");
    }).join("\n\n--------------------\n\n");
}

function pareceAbstencion(texto) {
    return /no he localizado|no se encuentra informaciÃ³n|no hay informaciÃ³n suficiente|no puedo determinarlo con seguridad|no aparece en los fragmentos/i
        .test(texto);
}

function limpiarRespuesta(texto) {
    return String(texto || "")
        .replace(/<think>[\s\S]*?<\/think>/gi, "")
        .replace(/^\s*(respuesta|contestaciÃ³n)\s*:\s*/i, "")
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

// Construye una respuesta directa desde un artÃ­culo del Estatuto.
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
    .replace(/\b\d+\s*Estatuto OrgÃ¡nico\b/gi, " ")
    .replace(/\bEstatuto OrgÃ¡nico\b/gi, " ")
    .replace(/([a-zÃ¡Ã©Ã­Ã³ÃºÃ±])\s*-\s+([a-zÃ¡Ã©Ã­Ã³ÃºÃ±])/gi, "$1$2")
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

// Respuesta directa desde el artÃ­culo 100.
function generarRespuestaDerechosEstudiantes(fragmentos) {
    return generarRespuestaDesdeArticulo(fragmentos, {
        articulo: "ARTÃCULO 100",
        inicio: /los siguientes derechos\s*:/i,
        expresionIncisos: /\b([a-f])\)\s*/gi,
        incisos: ["a", "b", "c", "d", "e", "f"],
        presentacion:
            "SegÃºn el artÃ­culo 100 del Estatuto OrgÃ¡nico de la UASD, los estudiantes disfrutan de los siguientes derechos:",
        cierre:
            "Estos derechos corresponden a los incisos a) al f) del artÃ­culo 100."
    });
}

// Respuesta directa desde el artÃ­culo 101.
function generarRespuestaDeberesEstudiantes(fragmentos) {
    return generarRespuestaDesdeArticulo(fragmentos, {
        articulo: "ARTÃCULO 101",
        inicio: /Son deberes de los estudiantes\s*:/i,
        expresionIncisos: /\b([a-h])\)\s*/gi,
        incisos: ["a", "b", "c", "d", "e", "f", "g", "h"],
        presentacion:
            "SegÃºn el artÃ­culo 101 del Estatuto OrgÃ¡nico de la UASD, son deberes de los estudiantes:",
        cierre:
            "Estos deberes corresponden a los incisos a) al h) del artÃ­culo 101."
    });
}

// ======================================================
// RESPUESTAS DIRECTAS: MISIÃ“N, VISIÃ“N Y VALORES
// ======================================================

// Respuesta directa desde el artÃ­culo 7: misiÃ³n.
function generarRespuestaMision(fragmentos) {
    return generarRespuestaDesdeArticulo(fragmentos, {
        articulo: "ARTÃCULO 7",
        inicio: /Es misiÃ³n de la Universidad\s*:/i,
        expresionIncisos: /\b([a-j])\)\s*/gi,
        incisos: ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"],
        presentacion:
            "SegÃºn el artÃ­culo 7 del Estatuto OrgÃ¡nico de la UASD, la misiÃ³n de la Universidad comprende:",
        cierre:
            "La misiÃ³n estÃ¡ contenida en los incisos a) al j) del artÃ­culo 7."
    });
}

// Respuesta directa desde el artÃ­culo 8: visiÃ³n.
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
        .replace(/\bEstatuto OrgÃ¡nico\b/gi, " ")
        .replace(/([a-zÃ¡Ã©Ã­Ã³ÃºÃ±])\s*-\s+([a-zÃ¡Ã©Ã­Ã³ÃºÃ±])/gi, "$1$2")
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
            "SegÃºn el artÃ­culo 8 del Estatuto OrgÃ¡nico de la UASD, su visiÃ³n es:\n\n" +
            textoVision,
        fuentes: obtenerFuentes(evidencia)
    };
}

// Respuesta directa desde el artÃ­culo 9: valores.
function generarRespuestaValores(fragmentos) {
    return generarRespuestaDesdeArticulo(fragmentos, {
        articulo: "ARTÃCULO 9",
        inicio: /los siguientes valores\s*:/i,
        expresionIncisos: /\b([a-j])\)\s*/gi,
        incisos: ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"],
        presentacion:
            "SegÃºn el artÃ­culo 9 del Estatuto OrgÃ¡nico de la UASD, la Universidad se sustenta en los siguientes valores:",
        cierre:
            "Estos valores corresponden a los incisos a) al j) del artÃ­culo 9."
    });
}

function construirInstrucciones(pregunta, contexto) {
    return `
Eres un asistente acadÃ©mico especializado exclusivamente en el Estatuto OrgÃ¡nico de la Universidad AutÃ³noma de Santo Domingo (UASD), ediciÃ³n actualizada en 2012.

Tu tarea es responder la pregunta del usuario usando Ãºnicamente la evidencia documental proporcionada.

REGLAS OBLIGATORIAS:

1. Responde exactamente lo que pregunta el usuario. No agregues informaciÃ³n que no solicitÃ³.
2. No inventes hechos, artÃ­culos, nÃºmeros, nombres, fechas, requisitos, funciones ni disposiciones.
3. No uses conocimientos generales ni informaciÃ³n externa al Estatuto.
4. Si la evidencia no permite responder con seguridad, responde exactamente:
"${MENSAJE_ABSTENCION}"
5. Si preguntan por una lista de derechos, deberes, funciones, atribuciones, integrantes o requisitos, incluye todos los puntos que estÃ©n claramente presentes en la evidencia. No inventes puntos faltantes.
6. No repitas puntos ni combines disposiciones distintas como si fueran una sola.
7. Conserva el sentido jurÃ­dico del texto. No cambies una obligaciÃ³n por una recomendaciÃ³n ni una facultad por una obligaciÃ³n.
8. Si la pregunta solicita un artÃ­culo especÃ­fico, indica el nÃºmero solo si aparece claramente en la evidencia.
9. No afirmes que una disposiciÃ³n estÃ¡ en un artÃ­culo si la evidencia no permite comprobarlo.
10. Escribe en espaÃ±ol claro, directo y formal.
11. No menciones que eres un modelo de lenguaje.
12. No uses el historial para agregar hechos. El historial sirve Ãºnicamente para entender referencias de seguimiento.
13. No escribas una lista de fuentes al final. Las pÃ¡ginas se devolverÃ¡n por separado desde el sistema.

PREGUNTA ACTUAL:
${pregunta}

EVIDENCIA EXTRAÃDA DEL ESTATUTO:
${contexto}

Responde ahora siguiendo estrictamente estas reglas.
`.trim();
}

async function generarRespuesta(pregunta, historial = []) {
    if (typeof pregunta !== "string" || !pregunta.trim()) {
        throw new Error("Debes escribir una pregunta vÃ¡lida.");
    }

    const preguntaActual = pregunta.trim();

const preguntaContextual = obtenerPreguntaContextual(
    preguntaActual,
    historial
);

const temaActual = identificarTema(preguntaActual);

const tema = temaActual || identificarTema(preguntaContextual);

// La misiÃ³n se responde directamente desde el artÃ­culo 7.
if (tema && tema.id === "mision") {
    const fragmentos = buscarInformacion(preguntaContextual, 20);

    return generarRespuestaMision(fragmentos);
}

// Los objetivos y propÃ³sitos institucionales no tienen
// una lista independiente identificada en la evidencia revisada.
if (tema && tema.id === "propositos") {
    return {
        respuesta:
            "El Estatuto OrgÃ¡nico de la UASD no presenta en la documentaciÃ³n revisada una lista independiente de objetivos institucionales. Por tanto, no es posible enumerarlos sin atribuir al Estatuto informaciÃ³n que no establece.",
        fuentes: []
    };
}

    // La visiÃ³n se responde directamente desde el artÃ­culo 8.
    if (tema && tema.id === "vision") {
        const fragmentos = buscarInformacion(preguntaContextual, 20);

        return generarRespuestaVision(fragmentos);
    }

    // Los valores se responden directamente desde el artÃ­culo 9.
    if (tema && tema.id === "valores") {
        const fragmentos = buscarInformacion(preguntaContextual, 20);

        return generarRespuestaValores(fragmentos);
    }

    // Los derechos estudiantiles se responden desde el artÃ­culo 100.
    if (tema && tema.id === "estudiantes_derechos") {
        const fragmentos = buscarInformacion(preguntaContextual, 20);

        return generarRespuestaDerechosEstudiantes(fragmentos);
    }

    // Los deberes estudiantiles se responden desde el artÃ­culo 101.
    if (tema && tema.id === "estudiantes_deberes") {
        const fragmentos = buscarInformacion(preguntaContextual, 20);

        return generarRespuestaDeberesEstudiantes(fragmentos);
    }

    // La consulta de bienestar se abstiene cuando no existe evidencia especÃ­fica.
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
        const respuestaOllama = await axios.post(
            OLLAMA_URL,
            {
                model: OLLAMA_MODEL,
                messages: mensajes,
                stream: false,
                options: {
                    temperature: 0,
                    top_p: 0.5,
                    num_predict: 900,
                    num_ctx: 8192
                }
            },
            {
                timeout: 240000,
                headers: {
                    "Content-Type": "application/json"
                }
            }
        );

        const contenido =
            respuestaOllama.data &&
            respuestaOllama.data.message &&
            respuestaOllama.data.message.content;

        const respuesta = validarRespuesta(contenido, fuentes);

        return {
            respuesta,
            fuentes: respuesta === MENSAJE_ABSTENCION ? [] : fuentes
        };
    } catch (error) {
        if (error.code === "ECONNABORTED") {
            throw new Error(
                "El modelo tardÃ³ demasiado en responder. IntÃ©ntalo nuevamente."
            );
        }

        if (error.response) {
            throw new Error(
                `Ollama respondiÃ³ con un error (${error.response.status}).`
            );
        }

        if (error.request) {
            throw new Error(
                "No se pudo conectar con Ollama. Comprueba que Ollama estÃ© iniciado y que el modelo estÃ© disponible."
            );
        }

        throw new Error(
            error.message || "OcurriÃ³ un error al generar la respuesta."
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

