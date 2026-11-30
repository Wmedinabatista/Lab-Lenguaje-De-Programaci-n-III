/** Valida el dígito de control de una cédula dominicana mediante el algoritmo módulo 10. */
function validarCedula(input) {
  const value = String(input || '').replace(/[-\s]/g, '');
  if (!/^\d{11}$/.test(value)) return null;
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    let result = Number(value[i]) * (i % 2 === 0 ? 1 : 2);
    if (result > 9) result = Math.floor(result / 10) + (result % 10);
    sum += result;
  }
  return ((10 - (sum % 10)) % 10) === Number(value[10]);
}
module.exports = { validarCedula };
