const fs = require("fs");
const path = require("path");

const rutaBase = path.join(
    __dirname,
    "..",
    "documentos",
    "fragmentos-estatuto.json"
);

// ======================================================
// 1. NORMALIZACIÓN DEL TEXTO
// ======================================================

const palabrasIgnoradas = new Set([
    "que", "cual", "cuales", "como", "quien", "quienes",
    "donde", "cuando", "por", "para", "sobre", "segun",
    "del", "las", "los", "una", "uno", "unos", "unas",
    "el", "la", "de", "en", "y", "o", "a", "al",
    "se", "es", "son", "ser", "esta", "estan", "esto",
    "estos", "estas", "ese", "esa", "aquello",
    "establece", "establecen", "establecer",
    "tiene", "tienen", "hace", "hacen",
    "puede", "pueden", "debe", "deben",
    "universidad", "uasd", "orgánico", "organico",
    "estatuto", "segun", "acerca", "respecto",
    "explica", "indica", "dice", "menciona"
]);

function normalizar(texto) {
    return String(texto || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9\s]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

function obtenerPalabras(texto) {
    return normalizar(texto)
        .split(" ")
        .filter(palabra =>
            palabra.length > 2 &&
            !palabrasIgnoradas.has(palabra)
        );
}

// ======================================================
// 2. TEMAS DEL ESTATUTO
// ======================================================

const temas = [
    {
        id: "consejo_universitario",
        detectar: [
            "consejo universitario",
            "consejo de la universidad"
        ],
        palabras: [
            "consejo universitario",
            "rector",
            "vicerrectores",
            "decanos",
            "delegados",
            "integracion",
            "miembros",
            "atribuciones",
            "funciones"
        ],
        articuloIntegracion: "ARTÍCULO 32",
        articuloFunciones: "ARTÍCULO 34"
    },

    {
        id: "claustro_mayor",
        detectar: ["claustro mayor"],
        palabras: [
            "claustro mayor",
            "integracion",
            "miembros",
            "atribuciones",
            "organismo"
        ]
    },

    {
        id: "claustro_menor",
        detectar: ["claustro menor"],
        palabras: [
            "claustro menor",
            "integracion",
            "miembros",
            "atribuciones",
            "organismo"
        ]
    },

    {
        id: "consejo_directivo_facultad",
        detectar: [
            "consejo directivo de facultad",
            "consejos directivos de facultad"
        ],
        palabras: [
            "consejo directivo",
            "facultad",
            "integracion",
            "atribuciones"
        ]
    },

    {
        id: "vicerrectores",
        detectar: [
            "vicerrector",
            "vicerrectores",
            "vicerrectora"
        ],
        palabras: [
            "vicerrectores",
            "funciones",
            "atribuciones",
            "autoridades"
        ]
    },

    {
        id: "rector",
        detectar: [
            "funciones del rector",
            "funciones de rector",
            "que hace el rector",
            "atribuciones del rector",
            "rector de la uasd"
        ],
        palabras: [
            "rector",
            "funciones",
            "atribuciones",
            "representacion"
        ]
    },

    {
        id: "decanos",
        detectar: [
            "funciones de los decanos",
            "funciones del decano",
            "atribuciones de los decanos",
            "atribuciones del decano"
        ],
        palabras: [
            "decanos",
            "decano",
            "facultad",
            "funciones",
            "atribuciones"
        ]
    },

    {
        id: "directores_escuela",
        detectar: [
            "director de escuela",
            "directores de escuela",
            "directores de las escuelas"
        ],
        palabras: [
            "director",
            "escuela",
            "funciones",
            "atribuciones",
            "designacion"
        ]
    },

    {
        id: "derechos_personal_docente",
        detectar: [
            "derechos del personal docente",
            "derechos de los docentes",
            "derechos docentes"
        ],
        palabras: [
            "docente",
            "derechos",
            "profesores",
            "personal academico"
        ]
    },

    {
        id: "deberes_personal_docente",
        detectar: [
            "deberes del personal docente",
            "deberes de los docentes",
            "obligaciones docentes"
        ],
        palabras: [
            "docente",
            "deberes",
            "obligaciones",
            "profesores"
        ]
    },

    {
        id: "estudiantes_derechos",
        detectar: [
            "derechos de los estudiantes",
            "derechos del estudiante",
            "derechos estudiantiles"
        ],
        palabras: [
            "estudiantes",
            "derechos",
            "estudiantil",
            "alumnos"
        ],
        articulo: "ARTÍCULO 100"
    },

    {
        id: "estudiantes_deberes",
        detectar: [
            "deberes de los estudiantes",
            "deberes del estudiante",
            "obligaciones estudiantiles",
            "obligaciones de los estudiantes",
            "obligaciones del estudiante"
        ],
        palabras: [
            "estudiantes",
            "deberes",
            "obligaciones",
            "estudiantil"
        ],
        articulo: "ARTÍCULO 101"
    },

    {
        id: "representacion_estudiantil",
        detectar: [
            "representacion estudiantil",
            "representacion de los estudiantes",
            "representantes estudiantiles"
        ],
        palabras: [
            "representacion",
            "estudiantil",
            "estudiantes",
            "delegados",
            "porcentaje"
        ]
    },

    {
        id: "organizacion_facultades",
        detectar: [
            "como se organizan las facultades",
            "organizacion de las facultades",
            "estructura de las facultades"
        ],
        palabras: [
            "facultades",
            "organizacion",
            "estructura",
            "escuelas",
            "departamentos"
        ]
    },

    {
        id: "facultades",
        detectar: [
            "que son las facultades",
            "que es una facultad",
            "facultades universitarias"
        ],
        palabras: [
            "facultades",
            "academicas",
            "ciencias",
            "escuelas",
            "organizacion"
        ]
    },

    {
        id: "estudiantes",
        detectar: [
            "quienes son considerados estudiantes",
            "quien es estudiante",
            "condicion de estudiante"
        ],
        palabras: [
            "estudiantes",
            "inscritos",
            "matriculados"
        ]
    },

    {
        id: "personal_docente",
        detectar: [
            "personal docente",
            "quienes forman parte del personal docente",
            "miembros del personal docente"
        ],
        palabras: [
            "docentes",
            "profesores",
            "personal",
            "academico",
            "investigadores"
        ]
    },

    {
        id: "disciplina",
        detectar: [
            "regimen disciplinario",
            "disciplina universitaria",
            "sanciones disciplinarias"
        ],
        palabras: [
            "disciplina",
            "sanciones",
            "faltas",
            "medidas",
            "reglamento"
        ]
    },

    {
        id: "organizacion",
        detectar: [
            "como esta organizada la uasd",
            "organizacion de la uasd",
            "estructura organizativa"
        ],
        palabras: [
            "organizacion",
            "estructura",
            "organismos",
            "facultades",
            "recintos"
        ]
    },

    {
        id: "gobierno",
        detectar: [
            "organismos de gobierno",
            "organos de gobierno",
            "gobierno universitario"
        ],
        palabras: [
            "gobierno",
            "organismos",
            "organos",
            "claustro",
            "consejo",
            "rector"
        ]
    },

    {
        id: "escuelas",
        detectar: [
            "que son las escuelas",
            "escuelas universitarias",
            "que es una escuela universitaria"
        ],
        palabras: [
            "escuelas",
            "academicas",
            "catedras",
            "facultades",
            "departamentos"
        ]
    },

    {
        id: "recintos",
        detectar: [
            "recintos centros y subcentros",
            "recintos universitarios",
            "centros y subcentros"
        ],
        palabras: [
            "recintos",
            "centros",
            "subcentros",
            "regional"
        ]
    },

    {
        id: "investigacion",
        detectar: [
            "investigacion",
            "funcion investigativa",
            "investigacion universitaria"
        ],
        palabras: [
            "investigacion",
            "cientifica",
            "conocimiento",
            "ciencia",
            "investigadores"
        ]
    },

    {
        id: "posgrado",
        detectar: [
            "estudios de posgrado",
            "programas de posgrado",
            "educacion de posgrado"
        ],
        palabras: [
            "posgrado",
            "maestria",
            "doctorado",
            "especialidad",
            "graduados"
        ]
    },

    {
        id: "extension",
        detectar: [
            "extension universitaria",
            "que es la extension",
            "funcion de extension"
        ],
        palabras: [
            "extension",
            "comunidad",
            "cultura",
            "sociedad",
            "servicios"
        ]
    },

    {
        id: "bienestar",
        detectar: [
            "bienestar universitario",
            "bienestar de los estudiantes",
            "servicios de bienestar"
        ],
        palabras: [
            "bienestar",
            "servicios",
            "estudiantes",
            "asistencia"
        ]
    },

    {
        id: "bienes",
        detectar: [
            "bienes de la universidad",
            "patrimonio universitario",
            "patrimonio de la uasd"
        ],
        palabras: [
            "bienes",
            "patrimonio",
            "propiedades",
            "recursos"
        ]
    },

    {
        id: "autonomia",
        detectar: [
            "autonomia universitaria",
            "autonomia de la uasd",
            "autonomia de la universidad"
        ],
        palabras: [
            "autonomia",
            "gobierno",
            "libertad",
            "universitaria"
        ]
    },

    {
        id: "principios",
        detectar: [
            "principios de la universidad",
            "principios de la uasd",
            "valores institucionales"
        ],
        palabras: [
            "principios",
            "democracia",
            "pluralismo",
            "valores",
            "libertad"
        ]
    },

    {
        id: "funciones",
        detectar: [
            "funciones fundamentales",
            "funciones de la uasd",
            "funciones de la universidad"
        ],
        palabras: [
            "docencia",
            "investigacion",
            "extension",
            "funciones"
        ]
    },

    {
    id: "propositos",
    detectar: [
        "propositos de la universidad",
        "propositos de la uasd",
        "propositos de la universidad autonoma",
        "objetivos de la universidad",
        "objetivos de la uasd",
        "objetivos institucionales",
        "fines de la universidad",
        "fines de la uasd"
    ],
    palabras: [
        "propositos",
        "objetivos",
        "fines"
    ]
},

    {
    id: "mision",
    detectar: [
        "mision de la uasd",
        "mision de la universidad",
        "mision institucional",
        "cual es la mision",
        "mision universitaria"
    ],
    palabras: [
        "mision",
        "formacion",
        "profesionales",
        "conocimiento",
        "sociedad"
    ]
},

{
    id: "vision",
    detectar: [
        "vision de la uasd",
        "vision de la universidad",
        "vision institucional",
        "cual es la vision",
        "vision universitaria"
    ],
    palabras: [
        "vision",
        "excelencia",
        "liderazgo",
        "academico",
        "universidad"
    ]
},

{
    id: "valores",
    detectar: [
        "valores de la uasd",
        "valores de la universidad",
        "valores institucionales",
        "cuales son los valores",
        "principios y valores"
    ],
    palabras: [
        "valores",
        "solidaridad",
        "transparencia",
        "igualdad",
        "equidad"
    ]
},

    {
        id: "que_es_uasd",
        detectar: [
            "que es la uasd",
            "que es uasd",
            "definicion de la uasd",
            "que significa uasd"
        ],
        palabras: [
            "autonoma",
            "santo",
            "domingo",
            "institucion"
        ]
    }
];

// ======================================================
// 3. IDENTIFICACIÓN DE TEMAS
// ======================================================

function identificarTema(pregunta) {
    const texto = normalizar(pregunta);

    if (!texto) {
        return null;
    }

        // --------------------------------------------------
    // PRIORIDAD: MISIÓN, VISIÓN, VALORES Y PROPÓSITOS
    // --------------------------------------------------

    if (
        /\b(vision|visualiza|aspira)\b/.test(texto) &&
        /\b(uasd|universidad|institucional|universitaria)\b/.test(texto)
    ) {
        return temas.find(t => t.id === "vision");
    }

    if (
    /\bvalores\b/.test(texto) &&
    /\b(uasd|universidad|institucional|universitaria)\b/.test(texto)
) {
    return temas.find(t => t.id === "valores");
}

    if (
        /\b(mision)\b/.test(texto) &&
        /\b(uasd|universidad|institucional|universitaria)\b/.test(texto)
    ) {
        return temas.find(t => t.id === "mision");
    }

    if (
        /\b(propositos|objetivos|fines)\b/.test(texto) &&
        /\b(uasd|universidad|institucional|universitaria)\b/.test(texto)
    ) {
        return temas.find(t => t.id === "propositos");
    }

    // --------------------------------------------------
    // 1. PRIORIDAD: DERECHOS Y DEBERES DEL PERSONAL DOCENTE
    // --------------------------------------------------

    if (
        /\b(derechos|derecho)\b/.test(texto) &&
        /\b(personal docente|docentes|profesores|profesoras)\b/.test(texto)
    ) {
        return temas.find(
            tema => tema.id === "derechos_personal_docente"
        ) || null;
    }

    if (
        /\b(deberes|deber|obligaciones|obligacion)\b/.test(texto) &&
        /\b(personal docente|docentes|profesores|profesoras)\b/.test(texto)
    ) {
        return temas.find(
            tema => tema.id === "deberes_personal_docente"
        ) || null;
    }

    // --------------------------------------------------
    // 2. PRIORIDAD: DERECHOS Y DEBERES DE LOS ESTUDIANTES
    // --------------------------------------------------

    if (
        /\b(derechos|derecho)\b/.test(texto) &&
        /\b(estudiantes|estudiante|alumnos|alumnas)\b/.test(texto)
    ) {
        return temas.find(
            tema => tema.id === "estudiantes_derechos"
        ) || null;
    }

    if (
        /\b(deberes|deber|obligaciones|obligacion)\b/.test(texto) &&
        /\b(estudiantes|estudiante|alumnos|alumnas)\b/.test(texto)
    ) {
        return temas.find(
            tema => tema.id === "estudiantes_deberes"
        ) || null;
    }

    // --------------------------------------------------
    // 3. PRIORIDAD: AUTORIDADES UNIVERSITARIAS
    // --------------------------------------------------

    if (
        /\b(funciones|atribuciones|responsabilidades)\b/.test(texto) &&
        /\b(rector)\b/.test(texto)
    ) {
        return temas.find(
            tema => tema.id === "rector"
        ) || null;
    }

    if (
        /\b(funciones|atribuciones|responsabilidades)\b/.test(texto) &&
        /\b(vicerrectores|vicerrector|vicerrectoras)\b/.test(texto)
    ) {
        return temas.find(
            tema => tema.id === "vicerrectores"
        ) || null;
    }

    if (
        /\b(funciones|atribuciones|responsabilidades)\b/.test(texto) &&
        /\b(decanos|decano|decanas|decana)\b/.test(texto)
    ) {
        return temas.find(
            tema => tema.id === "decanos"
        ) || null;
    }

    if (
        /\b(funciones|atribuciones|responsabilidades)\b/.test(texto) &&
        /\b(directores de escuela|director de escuela|directoras de escuela)\b/.test(texto)
    ) {
        return temas.find(
            tema => tema.id === "directores_escuela"
        ) || null;
    }

    // --------------------------------------------------
    // 4. PRIORIDAD: CONSEJO UNIVERSITARIO
    // --------------------------------------------------

    if (
        /\b(consejo universitario)\b/.test(texto) &&
        /\b(funciones|atribuciones|responsabilidades|integran|miembros|componen|conforman)\b/.test(texto)
    ) {
        return temas.find(
            tema => tema.id === "consejo_universitario"
        ) || null;
    }

    // --------------------------------------------------
    // 5. DETECCIÓN GENERAL POR FRASES MÁS ESPECÍFICAS
    // --------------------------------------------------

    const temasOrdenados = [...temas].sort((a, b) => {
        const longitudA = Math.max(
            ...a.detectar.map(frase => normalizar(frase).length)
        );

        const longitudB = Math.max(
            ...b.detectar.map(frase => normalizar(frase).length)
        );

        return longitudB - longitudA;
    });

    for (const tema of temasOrdenados) {
        const coincide = tema.detectar.some(frase =>
            texto.includes(normalizar(frase))
        );

        if (coincide) {
            return tema;
        }
    }

    return null;
}

// ======================================================
// 4. CARGAR BASE DE CONOCIMIENTO
// ======================================================

function cargarBaseConocimiento() {
    if (!fs.existsSync(rutaBase)) {
        throw new Error(
            "No se encontró la base de conocimiento. Ejecuta npm run generar-base."
        );
    }

    let base;

    try {
        base = JSON.parse(
            fs.readFileSync(rutaBase, "utf8")
        );
    } catch (error) {
        throw new Error(
            "La base de conocimiento no contiene un JSON válido."
        );
    }

    if (
        !base ||
        !Array.isArray(base.fragmentos)
    ) {
        throw new Error(
            "La base de conocimiento no tiene una lista válida de fragmentos."
        );
    }

    return base;
}

// ======================================================
// 5. DETECTAR TIPO DE CONSULTA
// ======================================================

function detectarIntencion(pregunta) {
    const texto = normalizar(pregunta);

    if (
        /\b(integran|compone|miembros|conforman|quienes forman)\b/
        .test(texto)
    ) {
        return "integracion";
    }

    if (
        /\b(funciones|atribuciones|responsabilidades|facultades)\b/
        .test(texto)
    ) {
        return "funciones";
    }

    if (
        /\b(articulo|articulos|numero de articulo)\b/
        .test(texto)
    ) {
        return "articulo";
    }

    if (
        /\b(que es|definicion|significa|concepto)\b/
        .test(texto)
    ) {
        return "definicion";
    }

    return "general";
}

// ======================================================
// 6. PUNTUAR RELEVANCIA
// ======================================================

function contarCoincidencias(texto, palabra) {
    if (!palabra) {
        return 0;
    }

    const expresion = new RegExp(
        `\\b${palabra}\\b`,
        "g"
    );

    return (texto.match(expresion) || []).length;
}

function calcularPuntuacion(
    fragmento,
    pregunta,
    tema,
    intencion
) {
    const contenido = normalizar(fragmento.contenido || "");
    const articulo = normalizar(fragmento.articulo || "");

    const palabrasPregunta = [
        ...new Set(obtenerPalabras(pregunta))
    ];

    let puntuacion = 0;

    // --------------------------------------------------
    // Coincidencia de palabras de la pregunta
    // --------------------------------------------------

    for (const palabra of palabrasPregunta) {
        const coincidencias = contarCoincidencias(
            contenido,
            palabra
        );

        if (coincidencias > 0) {
            puntuacion += Math.min(coincidencias, 3) * 2.5;
        }
    }

    // --------------------------------------------------
    // Coincidencia de frases completas
    // --------------------------------------------------

    const preguntaNormalizada = normalizar(pregunta);

    if (
        preguntaNormalizada.length > 4 &&
        contenido.includes(preguntaNormalizada)
    ) {
        puntuacion += 12;
    }

    // --------------------------------------------------
    // Relevancia del tema
    // --------------------------------------------------

    if (tema) {
        for (const palabraTema of tema.palabras) {
            const palabra = normalizar(palabraTema);

            if (!palabra) {
                continue;
            }

            if (contenido.includes(palabra)) {
                puntuacion += 2;
            }
        }

        const coincidenciasTema = tema.palabras.filter(
            palabra => contenido.includes(normalizar(palabra))
        ).length;

        if (coincidenciasTema >= 3) {
            puntuacion += 5;
        }

        if (coincidenciasTema >= 5) {
            puntuacion += 3;
        }

        // Priorizar artículos específicos del tema.
        if (
            tema.articulo &&
            articulo === normalizar(tema.articulo)
        ) {
            puntuacion += 35;
        }
    }

    // --------------------------------------------------
    // Priorizar artículos 32 y 34 del Consejo Universitario
    // --------------------------------------------------

    if (tema && tema.id === "consejo_universitario") {
        if (
            intencion === "integracion" &&
            articulo === normalizar("ARTÍCULO 32")
        ) {
            puntuacion += 60;
        }

        if (
            intencion === "funciones" &&
            articulo === normalizar("ARTÍCULO 34")
        ) {
            puntuacion += 60;
        }

        if (
            intencion === "articulo" &&
            (
                articulo === normalizar("ARTÍCULO 32") ||
                articulo === normalizar("ARTÍCULO 34")
            )
        ) {
            puntuacion += 35;
        }

        if (
            contenido.includes("consejo universitario")
        ) {
            puntuacion += 12;
        }
    }

    // --------------------------------------------------
    // Penalizar fragmentos que solo coinciden
    // con palabras muy generales
    // --------------------------------------------------

    const palabrasEspecificas = palabrasPregunta.filter(
        palabra =>
            palabra.length >= 5 &&
            ![
                "funciones",
                "atribuciones",
                "integracion",
                "miembros",
                "universidad"
            ].includes(palabra)
    );

    const coincidenciasEspecificas =
        palabrasEspecificas.filter(palabra =>
            contenido.includes(palabra)
        ).length;

    if (
        palabrasEspecificas.length > 0 &&
        coincidenciasEspecificas === 0
    ) {
        puntuacion -= 5;
    }

    // --------------------------------------------------
    // Preferir fragmentos con estructura de artículo
    // --------------------------------------------------

    if (fragmento.articulo) {
        puntuacion += 2;
    }

    if (
        contenido.includes("son atribuciones") ||
        contenido.includes("corresponde") ||
        contenido.includes("le corresponde")
    ) {
        if (intencion === "funciones") {
            puntuacion += 4;
        }
    }

    if (
        contenido.includes("lo componen") ||
        contenido.includes("estara integrado") ||
        contenido.includes("estará integrado") ||
        contenido.includes("integrado por")
    ) {
        if (intencion === "integracion") {
            puntuacion += 4;
        }
    }

    return puntuacion;
}

// ======================================================
// 7. BUSCAR INFORMACIÓN
// ======================================================

function buscarInformacion(pregunta, cantidad = 7) {
    if (
        typeof pregunta !== "string" ||
        !pregunta.trim()
    ) {
        return [];
    }

    const limite =
        Number.isInteger(cantidad) && cantidad > 0
            ? Math.min(cantidad, 20)
            : 7;

    const textoPregunta = normalizar(pregunta);
    const tema = identificarTema(textoPregunta);
    const intencion = detectarIntencion(textoPregunta);

    // Se mantiene el comportamiento anterior para bienestar.
    if (tema && tema.id === "bienestar") {
        return [];
    }

    const base = cargarBaseConocimiento();

        // --------------------------------------------------
    // BÚSQUEDA PRIORITARIA: MISIÓN, VISIÓN Y VALORES
    // --------------------------------------------------

    const articulosPrioritarios = {
        propositos: "ARTÍCULO 7",
        mision: "ARTÍCULO 7",
        vision: "ARTÍCULO 8",
        valores: "ARTÍCULO 9"
    };

    if (tema && articulosPrioritarios[tema.id]) {
        const articuloObjetivo = normalizar(
            articulosPrioritarios[tema.id]
        );

        const fragmentosPrioritarios = base.fragmentos
            .filter(fragmento =>
                fragmento &&
                typeof fragmento.contenido === "string" &&
                fragmento.contenido.trim() &&
                normalizar(fragmento.articulo || "") ===
                    articuloObjetivo
            )
            .sort((a, b) =>
                Number(a.pagina) - Number(b.pagina)
            )
            .map(fragmento => ({
                ...fragmento,
                puntuacion: 100
            }));

        if (fragmentosPrioritarios.length > 0) {
            return fragmentosPrioritarios;
        }
    }

    // --------------------------------------------------
    // Búsqueda directa para derechos y deberes
    // --------------------------------------------------

    if (
        tema &&
        (
            tema.id === "estudiantes_derechos" ||
            tema.id === "estudiantes_deberes"
        )
    ) {
        return base.fragmentos
            .filter(fragmento =>
                fragmento &&
                typeof fragmento.contenido === "string" &&
                normalizar(fragmento.articulo) ===
                    normalizar(tema.articulo)
            )
            .sort((a, b) =>
                Number(a.pagina) - Number(b.pagina)
            )
            .map(fragmento => ({
                ...fragmento,
                puntuacion: 100
            }))
            .slice(0, limite);
    }

    // --------------------------------------------------
    // Búsqueda general con puntuación mejorada
    // --------------------------------------------------

    const resultados = base.fragmentos
        .filter(fragmento =>
            fragmento &&
            typeof fragmento.contenido === "string" &&
            fragmento.contenido.trim() &&
            Number.isInteger(Number(fragmento.pagina))
        )
        .map(fragmento => ({
            ...fragmento,
            puntuacion: calcularPuntuacion(
                fragmento,
                textoPregunta,
                tema,
                intencion
            )
        }))
        .filter(fragmento =>
            fragmento.puntuacion >= (tema ? 4 : 5)
        )
        .sort((a, b) =>
            b.puntuacion - a.puntuacion ||
            Number(a.pagina) - Number(b.pagina)
        );

    // --------------------------------------------------
    // Evitar demasiados fragmentos de la misma página
    // --------------------------------------------------

    const seleccionados = [];
    const paginasIncluidas = new Map();

    for (const fragmento of resultados) {
        if (seleccionados.length >= limite) {
            break;
        }

        const pagina = Number(fragmento.pagina);
        const cantidadPagina =
            paginasIncluidas.get(pagina) || 0;

        // Primera pasada: máximo 2 fragmentos por página.
        if (cantidadPagina >= 2) {
            continue;
        }

        seleccionados.push(fragmento);

        paginasIncluidas.set(
            pagina,
            cantidadPagina + 1
        );
    }

    // --------------------------------------------------
    // Si faltan resultados, completar con los siguientes
    // --------------------------------------------------

    if (seleccionados.length < limite) {
        for (const fragmento of resultados) {
            if (seleccionados.length >= limite) {
                break;
            }

            const yaIncluido = seleccionados.some(
                item => item.id === fragmento.id
            );

            if (!yaIncluido) {
                seleccionados.push(fragmento);
            }
        }
    }

    return seleccionados;
}

// ======================================================
// 8. EXPORTAR FUNCIONES
// ======================================================

module.exports = {
    buscarInformacion,
    cargarBaseConocimiento,
    normalizar,
    identificarTema,
    detectarIntencion,
    calcularPuntuacion
};