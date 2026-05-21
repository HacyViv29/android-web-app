document.addEventListener('DOMContentLoaded', function () {
  const duracionInput = document.getElementById('duracionQR');
  const modoDemo = document.getElementById('modoDemo');
  const resumen = document.getElementById('resumenDuracion');

  function actualizarResumen() {
    let valor = parseInt(duracionInput.value) || 20;

    // Limitar entre 5 y 30
    if (valor < 5) valor = 5;
    if (valor > 30) valor = 30;

    duracionInput.value = valor;

    if (modoDemo.checked) {
      resumen.textContent =
        `El QR expirará en ${valor} segundos (Modo Demo).`;
    } else {
      resumen.textContent =
        `El QR expirará en ${valor} minutos.`;
    }
  }

  duracionInput.addEventListener('input', actualizarResumen);
  modoDemo.addEventListener('change', actualizarResumen);

  actualizarResumen();
});

const slider = document.getElementById("duracionQR");

slider.addEventListener("input", () => {
  slider.style.setProperty("--value", slider.value);
});