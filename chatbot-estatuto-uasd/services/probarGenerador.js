const { generarRespuesta } = require("./generadorRespuesta");

async function probar() {
try {
const pregunta = "¿Cuál es la misión de la Universidad Autónoma de Santo Domingo?";

console.log("Pregunta:", pregunta);
console.log("\nGenerando respuesta...\n");

const resultado = await generarRespuesta(pregunta);

console.log("RESPUESTA DEL CHATBOT:");
console.log(resultado.respuesta);

console.log("\nPÁGINAS CONSULTADAS:");
console.log(resultado.fuentes);

} catch (error) {
console.error("Error en la prueba:", error.message);
    
}

}

probar();