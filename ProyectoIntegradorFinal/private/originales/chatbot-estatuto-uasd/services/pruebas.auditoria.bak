const assert = require("node:assert/strict");

const {
    buscarInformacion,
    identificarTema
} = require("./buscador");

const {
    validarRespuesta,
    limpiarHistorial,
    obtenerFuentes,
    MENSAJE_ABSTENCION
} = require("./generadorRespuesta");

// ======================================================
// PREGUNTAS DE PRUEBA
// ======================================================

const preguntas = [
    ["¿Qué es la UASD?", "que_es_uasd"],
    ["¿Cuál es la misión de la UASD?", "mision"],
    ["¿Cuáles son los propósitos de la Universidad?", "propositos"],
    ["¿Cuáles son las funciones fundamentales de la UASD?", "funciones"],
    ["¿Qué establece el Estatuto sobre la autonomía universitaria?", "autonomia"],
    ["¿Cuáles son los principios de la Universidad?", "principios"],
    ["¿Cómo está organizada la UASD?", "organizacion"],
    ["¿Cuáles son los organismos de gobierno universitario?", "gobierno"],
    ["¿Qué es el Claustro Mayor?", "claustro_mayor"],
    ["¿Qué es el Claustro Menor?", "claustro_menor"],
    ["¿Qué es el Consejo Universitario?", "consejo_universitario"],
    ["¿Quiénes integran el Consejo Universitario?", "consejo_universitario"],
    ["¿Cuáles son las atribuciones del Consejo Universitario?", "consejo_universitario"],
    ["¿Cuáles son las funciones del Rector?", "rector"],
    ["¿Cuáles son las funciones de los Vicerrectores?", "vicerrectores"],
    ["¿Qué son las Facultades?", "facultades"],
    ["¿Cómo se organizan las Facultades?", "organizacion_facultades"],
    ["¿Qué es el Consejo Directivo de Facultad?", "consejo_directivo_facultad"],
    ["¿Cuáles son las funciones de los Decanos?", "decanos"],
    ["¿Qué son las Escuelas universitarias?", "escuelas"],
    ["¿Cuáles son las funciones de los Directores de Escuelas?", "directores_escuela"],
    ["¿Qué establece el Estatuto sobre los Recintos, Centros y Subcentros?", "recintos"],
    ["¿Quiénes forman parte del personal docente?", "personal_docente"],
    ["¿Cuáles son los derechos del personal docente?", "derechos_personal_docente"],
    ["¿Cuáles son los deberes del personal docente?", "deberes_personal_docente"],
    ["¿Quiénes son considerados estudiantes de la UASD?", "estudiantes"],
    ["¿Cuáles son los derechos de los estudiantes?", "estudiantes_derechos"],
    ["¿Cuáles son los deberes de los estudiantes?", "estudiantes_deberes"],
    ["¿Cómo se establece la representación estudiantil?", "representacion_estudiantil"],
    ["¿Qué establece el Estatuto sobre la investigación?", "investigacion"],
    ["¿Qué establece el Estatuto sobre los estudios de posgrado?", "posgrado"],
    ["¿Qué es la extensión universitaria?", "extension"],
    ["¿Qué establece el Estatuto sobre el bienestar universitario?", "bienestar"],
    ["¿Cómo funciona el régimen disciplinario universitario?", "disciplina"],
    ["¿Qué establece el Estatuto sobre los bienes de la Universidad?", "bienes"]
];

// ======================================================
// 1. PRUEBA DE IDENTIFICACIÓN DE TEMAS
// ======================================================

function probarIdentificacionTemas() {
    for (const [pregunta, temaEsperado] of preguntas) {
        const tema = identificarTema(pregunta);

        assert.ok(
            tema,
            `No se identificó ningún tema para: ${pregunta}`
        );

        assert.equal(
            tema.id,
            temaEsperado,
            `Tema incorrecto para: ${pregunta}`
        );
    }

    console.log("✓ Identificación de las 35 preguntas sugeridas.");
}

// ======================================================
// 2. PRUEBA DE RECUPERACIÓN DOCUMENTAL
// ======================================================

function probarRecuperacionDocumental() {
    for (const [pregunta, temaEsperado] of preguntas) {
        const tema = identificarTema(pregunta);
        const resultados = buscarInformacion(pregunta, 8);

        // Bienestar debe abstenerse si no existe evidencia.
        if (temaEsperado === "bienestar") {
            assert.equal(
                resultados.length,
                0,
                "Bienestar debe abstenerse si no hay evidencia específica."
            );

            continue;
        }

        assert.ok(
            resultados.length > 0,
            `No se recuperaron fragmentos para: ${pregunta}`
        );

        for (const fragmento of resultados) {
            assert.ok(
                typeof fragmento.contenido === "string" &&
                fragmento.contenido.trim().length > 0,
                `Fragmento sin contenido para: ${pregunta}`
            );

            assert.ok(
                Number.isInteger(Number(fragmento.pagina)) &&
                Number(fragmento.pagina) > 0,
                `Página inválida para: ${pregunta}`
            );

            assert.ok(
                typeof fragmento.puntuacion === "number",
                `El fragmento no tiene puntuación para: ${pregunta}`
            );
        }

        assert.ok(
            tema,
            `No se encontró el tema para: ${pregunta}`
        );
    }

    console.log("✓ Recuperación documental para las preguntas sugeridas.");
}

// ======================================================
// 3. PRUEBA DE EXTRACCIÓN DE FUENTES
// ======================================================

function probarFuentes() {
    const fragmentos = [
        { pagina: 13, contenido: "Texto de prueba." },
        { pagina: 14, contenido: "Otro texto." },
        { pagina: 13, contenido: "Texto repetido de la página." },
        { pagina: "20", contenido: "Página válida." },
        { pagina: 0, contenido: "Página inválida." },
        { pagina: "incorrecta", contenido: "Página inválida." }
    ];

    const fuentes = obtenerFuentes(fragmentos);

    assert.deepEqual(
        fuentes,
        [13, 14, 20],
        "Las fuentes deben ser únicas y estar ordenadas."
    );

    console.log("✓ Extracción y ordenamiento de fuentes.");
}

// ======================================================
// 4. PRUEBA DE VALIDACIÓN DE RESPUESTAS
// ======================================================

function probarValidacionRespuesta() {
    const fuentes = [13, 14];

    assert.equal(
        validarRespuesta("La UASD es una universidad.", fuentes),
        "La UASD es una universidad."
    );

    assert.equal(
        validarRespuesta("", fuentes),
        MENSAJE_ABSTENCION
    );

    assert.equal(
        validarRespuesta("   ", fuentes),
        MENSAJE_ABSTENCION
    );

    assert.equal(
        validarRespuesta("La respuesta no está respaldada.", []),
        MENSAJE_ABSTENCION
    );

    assert.equal(
        validarRespuesta(
            "No he localizado información suficiente en el documento.",
            fuentes
        ),
        MENSAJE_ABSTENCION
    );

    console.log("✓ Validación de respuestas y abstención.");
}

// ======================================================
// 5. PRUEBA DE LIMPIEZA DEL HISTORIAL
// ======================================================

function probarHistorial() {
    const historial = [
        { role: "user", content: "Pregunta anterior." },
        { role: "assistant", content: "Respuesta anterior." },
        { role: "system", content: "Mensaje no permitido." },
        { role: "user", content: "   " },
        { role: "user", content: "Pregunta reciente." }
    ];

    const limpio = limpiarHistorial(historial);

    assert.equal(
        limpio.some(mensaje => mensaje.role === "system"),
        false,
        "El historial no debe conservar mensajes system."
    );

    assert.equal(
        limpio.some(mensaje => !mensaje.content),
        false,
        "El historial no debe conservar mensajes vacíos."
    );

    assert.ok(
        limpio.every(
            mensaje => ["user", "assistant"].includes(mensaje.role)
        ),
        "El historial solo debe contener mensajes user y assistant."
    );

    console.log("✓ Limpieza y validación del historial.");
}

// ======================================================
// 6. EJECUCIÓN DE TODAS LAS PRUEBAS
// ======================================================

function ejecutarPruebas() {
    console.log("\n======================================");
    console.log("   PRUEBAS DEL CHATBOT ESTATUTO UASD");
    console.log("======================================\n");

    try {
        probarIdentificacionTemas();
        probarRecuperacionDocumental();
        probarFuentes();
        probarValidacionRespuesta();
        probarHistorial();

        console.log("\n======================================");
        console.log("   TODAS LAS PRUEBAS FUERON APROBADAS");
        console.log("======================================");

        console.log(`\nPreguntas sugeridas comprobadas: ${preguntas.length}`);
        console.log("Resultado: ÉXITO\n");

    } catch (error) {
        console.error("\n======================================");
        console.error("       PRUEBA FALLIDA");
        console.error("======================================");

        console.error("\nMotivo:", error.message);
        console.error("\nDetalle técnico:");
        console.error(error.stack);

        process.exitCode = 1;
    }
}

// Ejecutar pruebas al iniciar este archivo.
ejecutarPruebas();