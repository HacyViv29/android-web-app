// js/session.js
import { addDoc, collection } from "https://www.gstatic.com/firebasejs/12.13.0/firebase-firestore.js";
import { auth, db } from "./firebase-config.js";
import { manejarBtnRegreso, requiereAuth } from "./auth.js";

// Verificar autenticación
requiereAuth("maestro");

// ─── UTILIDADES ────────────────────────────────────────────────────────────

function mostrarError(msg) {
  let el = document.getElementById("sessionError");
  if (!el) {
    el = document.createElement("div");
    el.id = "sessionError";
    el.className = "alert alert-danger mt-3 mb-0";
    const form = document.getElementById("crearSesionForm");
    if (form) form.appendChild(el);
  }
  el.textContent = msg;
  el.style.display = "block";
}

function ocultarError() {
  const el = document.getElementById("sessionError");
  if (el) el.style.display = "none";
}

// ─── ESCUCHADORES DE EVENTOS ───────────────────────────────────────────────

// Inicializar botón de regreso
manejarBtnRegreso("btnRegreso");

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("crearSesionForm");
  const duracionInput = document.getElementById("duracionQR");
  const modoDemo = document.getElementById("modoDemo");
  const resumenDuracion = document.getElementById("resumenDuracion");

  // Actualizar resumen en tiempo real
  const actualizarResumen = () => {
    ocultarError();
    const duracion = parseInt(duracionInput.value) || 0;
    const esDemo = modoDemo.checked;
    
    if (esDemo) {
      resumenDuracion.textContent = `El QR expirará en ${duracion} segundos.`;
    } else {
      resumenDuracion.textContent = `El QR expirará en ${duracion} minutos.`;
    }
  };

  duracionInput.addEventListener("change", actualizarResumen);
  modoDemo.addEventListener("change", actualizarResumen);

  // Enviar formulario
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    ocultarError();

    // Validar autenticación
    if (!auth.currentUser) {
      mostrarError("No estás autenticado. Por favor, inicia sesión.");
      return;
    }

    const btn = form.querySelector("button[type='submit']");
    btn.dataset.texto = btn.textContent;
    btn.disabled = true;
    btn.textContent = "Cargando...";

    try {
      // Leer inputs
      const materia = document.getElementById("materiaInput").value.trim();
      const grupo = document.getElementById("grupoInput").value.trim();
      const duracion = parseInt(document.getElementById("duracionQR").value);
      const modoDemo = document.getElementById("modoDemo").checked;

      // Validar inputs
      if (!materia || !grupo) {
        throw new Error("Por favor, completa todos los campos.");
      }

      if (duracion < 5 || duracion > 30) {
        throw new Error("La duración debe estar entre 5 y 30 minutos.");
      }

      // Generar token (UUID)
      const token = crypto.randomUUID();

      // Calcular expira (Unix en segundos)
      const ahora = Math.floor(Date.now() / 1000);
      const segundosExpira = modoDemo ? duracion : duracion * 60;
      const expira = ahora + segundosExpira;

      // Crear objeto sesión
      const sesionData = {
        maestroId: auth.currentUser.uid,
        materia,
        grupo,
        token,
        expira,
        activa: true,
        createdAt: Math.floor(Date.now() / 1000)
      };

      // Escribir en Firestore (genera auto-ID)
      const docRef = await addDoc(collection(db, "sesiones"), sesionData);
      const sesionId = docRef.id;

      // Guardar en sessionStorage (con sesionId)
      const sesionActual = {
        sesionId,
        token,
        materia,
        grupo,
        expira,
        modoDemo,
        duracion
      };
      sessionStorage.setItem("sesionActual", JSON.stringify(sesionActual));

      // Redirigir a mostrar-qr.html
      window.location.href = "mostrar-qr.html";

    } catch (error) {
      console.error("Error al crear sesión:", error);
      mostrarError(error.message || "No se pudo crear la sesión.");
      btn.disabled = false;
      btn.textContent = btn.dataset.texto;
    }
  });
});
