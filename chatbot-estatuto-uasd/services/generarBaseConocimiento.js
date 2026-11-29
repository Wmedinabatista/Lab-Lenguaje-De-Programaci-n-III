const fs = require("fs");
const path = require("path");

const { leerEstatuto } = require("./lectorPDF");
const { fragmentarEstatuto } = require("./fragmentador");

const RUTA_PDF = path.join(
    __dirname,
    "..",
    "documentos",
    "estatuto-organico-uasd.pdf"
);

const RUTA_SALIDA = path.join(
    __dirname,
    "..",
    "documentos",
    "fragmentos-estatuto.json"
);

async function generarBaseConocimiento() {
    console.log("Iniciando generación de la base de conocimiento...");

    if (!fs.existsSync(RUTA_PDF)) {
        throw new Error(
            `No se encontró el PDF del Estatuto: ${RUTA_PDF}`
        );
    }

    const resultadoPDF = await leerEstatuto();

    if (
        !resultadoPDF ||
        !Array.isArray(resultadoPDF.contenidoPorPagina) ||
        resultadoPDF.contenidoPorPagina.length === 0
    ) {
        throw new Error(
            "No se pudo obtener el contenido de las páginas del Estatuto."
        );
    }

    const paginas = resultadoPDF.contenidoPorPagina;

    const fragmentos = fragmentarEstatuto(
        paginas,
        1200,
        200
    );

    if (fragmentos.length === 0) {
        throw new Error(
            "No se generaron fragmentos. Verifique el contenido del PDF."
        );
    }

    const baseConocimiento = {
        informacion: {
            documento: "Estatuto Orgánico de la Universidad Autónoma de Santo Domingo",
            archivo: "estatuto-organico-uasd.pdf",
            paginas: resultadoPDF.paginas,
            totalPaginasProcesadas: paginas.length,
            totalFragmentos: fragmentos.length,
            fechaGeneracion: new Date().toISOString()
        },
        fragmentos
    };

    fs.writeFileSync(
        RUTA_SALIDA,
        JSON.stringify(baseConocimiento, null, 2),
        "utf8"
    );

    console.log("Base de conocimiento generada correctamente.");
    console.log(`Páginas procesadas: ${paginas.length}`);
    console.log(`Fragmentos generados: ${fragmentos.length}`);
    console.log(`Archivo creado: ${RUTA_SALIDA}`);

    return baseConocimiento;
}

if (require.main === module) {
    generarBaseConocimiento().catch((error) => {
        console.error(
            "Error al generar la base de conocimiento:",
            error.message
        );

        process.exitCode = 1;
    });
}

module.exports = {
    generarBaseConocimiento
};