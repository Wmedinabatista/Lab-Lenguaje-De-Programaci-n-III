require("dotenv").config();

const express = require("express");
const path = require("path");

const chatbotRoutes = require("./routes/chatbot");

const app = express();

const PORT = process.env.PORT || 3000;

app.disable("x-powered-by");

// Permitir recibir solicitudes JSON.
app.use(express.json({
    limit: "100kb"
}));

// Servir los archivos del frontend.
app.use(
    express.static(path.join(__dirname, "public"))
);

// Ruta principal de la API del chatbot.
app.use("/api/chat", chatbotRoutes);

// Comprobar el estado del servidor.
app.get("/api/estado", (req, res) => {
    res.status(200).json({
        estado: "funcionando",
        mensaje: "Servidor del Chatbot UASD funcionando correctamente"
    });
});

// Respuesta para rutas de API inexistentes.
app.use("/api", (req, res) => {
    res.status(404).json({
        error: "La ruta solicitada no existe."
    });
});

// Manejar errores de solicitudes JSON.
app.use((error, req, res, next) => {
    if (error instanceof SyntaxError && error.status === 400 && "body" in error) {
        return res.status(400).json({
            error: "El formato JSON enviado no es válido."
        });
    }

    console.error("Error del servidor:", error.message);

    return res.status(500).json({
        error: "Ocurrió un error interno en el servidor."
    });
});

// Iniciar el servidor únicamente al ejecutar este archivo.
if (require.main === module) {
    app.listen(PORT, () => {
        console.log("----------------------------------------");
        console.log(" CHATBOT DEL ESTATUTO ORGÁNICO UASD");
        console.log("----------------------------------------");
        console.log(`Servidor iniciado en http://localhost:${PORT}`);
        console.log("Estado: funcionando");
        console.log("----------------------------------------");
    });
}

module.exports = app;