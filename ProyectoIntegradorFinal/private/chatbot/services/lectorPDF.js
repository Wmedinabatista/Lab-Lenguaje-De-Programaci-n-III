
const fs = require("fs");
const path = require("path");
const pdfParse = require("pdf-parse");

const rutaPDF = path.join(
    __dirname,
    "..",
    "documentos",
    "estatuto-organico-uasd.pdf"
);

async function leerEstatuto() {
    try {
        if (!fs.existsSync(rutaPDF)) {
            throw new Error("No se encontró el archivo del Estatuto.");
        }

        const archivo = fs.readFileSync(rutaPDF);
        const paginasTexto = [];

        const opciones = {
            pagerender: async pagina => {
                const contenido = await pagina.getTextContent();

                const textoPagina = contenido.items
                    .map(elemento => elemento.str)
                    .join(" ")
                    .replace(/\s+/g, " ")
                    .trim();

                // Guardar por número de página para conservar el orden.
                paginasTexto[pagina.pageNumber - 1] = {
                    pagina: pagina.pageNumber,
                    texto: textoPagina
                };

                return textoPagina;
            }
        };

        const datos = await pdfParse(archivo, opciones);

        if (!datos.text || !datos.text.trim()) {
            throw new Error(
                "No se pudo extraer texto del documento."
            );
        }

        const contenidoPorPagina = paginasTexto
            .filter(Boolean)
            .sort((a, b) => a.pagina - b.pagina);

        if (contenidoPorPagina.length !== datos.numpages) {
            throw new Error(
                `La extracción de páginas está incompleta. ` +
                `Esperadas: ${datos.numpages}. ` +
                `Extraídas: ${contenidoPorPagina.length}.`
            );
        }

        const paginasVacias = contenidoPorPagina
            .filter(pagina => !pagina.texto)
            .map(pagina => pagina.pagina);

        if (paginasVacias.length > 0) {
            console.warn(
                "Advertencia: páginas sin texto extraído:",
                paginasVacias.join(", ")
            );
        }

        return {
            texto: datos.text,
            paginas: datos.numpages,
            contenidoPorPagina,
            informacion: datos.info
        };
    } catch (error) {
        console.error(
            "Error al leer el Estatuto:",
            error.message
        );

        throw error;
    }
}

module.exports = { leerEstatuto };
