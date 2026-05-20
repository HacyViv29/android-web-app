(function () {
  function applyTheme(theme) {
    const html = document.documentElement;

    // Quitar clases anteriores
    html.classList.remove("light", "dark");

    // Aplicar clase según selección
    if (theme === "light") {
      html.classList.add("light");
    } else if (theme === "dark") {
      html.classList.add("dark");
    }

    // Guardar preferencia
    localStorage.setItem("theme", theme);
  }

  // Al cargar la página
  document.addEventListener("DOMContentLoaded", function () {
    const savedTheme = localStorage.getItem("theme") || "system";
    const themeSelect = document.getElementById("themeSelect");

    // Aplicar tema guardado
    applyTheme(savedTheme);

    // Si existe el select, actualizar valor y escuchar cambios
    if (themeSelect) {
      themeSelect.value = savedTheme;

      themeSelect.addEventListener("change", function () {
        applyTheme(this.value);
      });
    }
  });
})();