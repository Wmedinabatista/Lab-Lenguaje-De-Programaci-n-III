
function normalizarTexto(texto) {
    return texto.replace(/\s+/g, " ").trim();
}

function obtenerNumeroArticulo(texto) {
    const coincidencia = texto.match(
        /^ART[IÍ]CULO\s+\d+[A-Z]?/i
    );

    return coincidencia ? coincidencia[0].toUpperCase() : null;
}

function dividirTexto(texto, tamano) {
    const fragmentos = [];
    let restante = texto;

    while (restante.length > tamano) {
        const limite = restante.slice(0, tamano);
        let corte = limite.lastIndexOf(". ");

        if (corte < tamano * 0.5) {
            corte = limite.lastIndexOf("; ");
        }

        if (corte < tamano * 0.5) {
            corte = limite.lastIndexOf(" ");
        }

        if (corte <= 0) {
            corte = tamano;
        } else {
            corte += 1;
        }

        fragmentos.push(restante.slice(0, corte).trim());
        restante = restante.slice(corte).trim();
    }

    if (restante) {
        fragmentos.push(restante);
    }

    return fragmentos;
}

function extraerPartes(texto, articuloAnterior) {
    const patron = /\bART[IÍ]CULO\s+\d+[A-Z]?\b/g;
    const coincidencias = [...texto.matchAll(patron)];
    const partes = [];

    if (coincidencias.length === 0) {
        if (texto) {
            partes.push({
                articulo: articuloAnterior,
                contenido: texto
            });
        }

        return partes;
    }

    const inicioPrimerArticulo = coincidencias[0].index;
    const introduccion = texto.slice(0, inicioPrimerArticulo).trim();

    if (introduccion) {
        const contieneCapitulo = /\bCAP[IÍ]TULO\b/i.test(introduccion);

        partes.push({
            articulo: contieneCapitulo ? null : articuloAnterior,
            contenido: introduccion
        });
    }

    for (let i = 0; i < coincidencias.length; i++) {
        const inicio = coincidencias[i].index;
        const fin = i + 1 < coincidencias.length
            ? coincidencias[i + 1].index
            : texto.length;

        const contenido = texto.slice(inicio, fin).trim();

        if (contenido) {
            partes.push({
                articulo: obtenerNumeroArticulo(contenido),
                contenido
            });
        }
    }

    return partes;
}

function fragmentarEstatuto(paginas, tamano = 1200) {
    if (!Array.isArray(paginas)) {
        throw new Error("Se esperaba una lista de páginas.");
    }

    if (!Number.isInteger(tamano) || tamano <= 0) {
        throw new Error(
            "El tamaño del fragmento debe ser un entero positivo."
        );
    }

    const fragmentos = [];
    let articuloActual = null;

    paginas
        .filter(pagina =>
            pagina &&
            typeof pagina.texto === "string" &&
            Number.isInteger(pagina.pagina) &&
            pagina.pagina > 0
        )
        .sort((a, b) => a.pagina - b.pagina)
        .forEach(pagina => {
            const texto = normalizarTexto(pagina.texto);

            if (!texto) {
                return;
            }

            const partes = extraerPartes(texto, articuloActual);
            let numeroFragmento = 1;

            partes.forEach(parte => {
                const divisiones = dividirTexto(
                    parte.contenido,
                    tamano
                );

                divisiones.forEach((contenido, indice) => {
                    fragmentos.push({
                        id: `${pagina.pagina}-${numeroFragmento}`,
                        pagina: pagina.pagina,
                        articulo: parte.articulo,
                        parteArticulo: indice + 1,
                        contenido
                    });

                    numeroFragmento++;
                });

                if (parte.articulo) {
                    articuloActual = parte.articulo;
                }
            });
        });

    return fragmentos;
}

module.exports = {
    fragmentarEstatuto
};
