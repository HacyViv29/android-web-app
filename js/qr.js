// js/qr.js
import { updateDoc, doc, getDoc } from "https://www.gstatic.com/firebasejs/12.13.0/firebase-firestore.js";
import { auth, db } from "./firebase-config.js";
import { manejarBtnRegreso, requiereAuth } from "./auth.js";

// Verificar autenticación
requiereAuth("maestro");

// Inicializar botón de regreso
manejarBtnRegreso("btnRegreso");

// ─── ESTADO GLOBAL ─────────────────────────────────────────────────────────

let sesionActual = null;
let totalSeconds = 0;
let remainingSeconds = 0;
let timerInterval = null;
let sesionExpirada = false;

// ─── INICIALIZACIÓN ────────────────────────────────────────────────────────

document.addEventListener("DOMContentLoaded", async () => {
  // Intentar leer desde URL (?id=sesionId) primero
  const urlParams = new URLSearchParams(window.location.search);
  const sesionIdFromUrl = urlParams.get("id");

  if (sesionIdFromUrl) {
    // Buscar sesión en Firestore por ID
    try {
      const docRef = doc(db, "sesiones", sesionIdFromUrl);
      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        const firestoreData = docSnap.data();
        
        // Construir sesionActual desde Firestore
        sesionActual = {
          sesionId: sesionIdFromUrl,
          token: firestoreData.token,
          materia: firestoreData.materia,
          grupo: firestoreData.grupo,
          expira: firestoreData.expira,
          modoDemo: false, // No disponible en Firestore, asumir false
          duracion: 0 // No disponible en Firestore
        };

        console.log("✅ Sesión cargada desde Firestore por ID:", sesionIdFromUrl);
      } else {
        throw new Error("Sesión no encontrada en Firestore");
      }
    } catch (error) {
      console.warn("⚠️ No se pudo leer sesión desde Firestore:", error);
      // Fallback: intentar sessionStorage
      const sesionJSON = sessionStorage.getItem("sesionActual");
      if (!sesionJSON) {
        alert("No hay sesión activa. Redirigiendo...");
        window.location.href = "dashboard-maestro.html";
        return;
      }
      sesionActual = JSON.parse(sesionJSON);
    }
  } else {
    // Leer sesionStorage (para crear nuevas sesiones desde crear-sesion.html)
    const sesionJSON = sessionStorage.getItem("sesionActual");
    if (!sesionJSON) {
      alert("No hay sesión activa. Redirigiendo...");
      window.location.href = "dashboard-maestro.html";
      return;
    }
    sesionActual = JSON.parse(sesionJSON);
  }

  // Mostrar datos en títulos
  const materiaTitulo = document.getElementById("materiaTitulo");
  const grupoTitulo = document.getElementById("grupoTitulo");

  if (materiaTitulo) {
    materiaTitulo.textContent = sesionActual.materia || "Sin materia";
  }

  if (grupoTitulo) {
    grupoTitulo.textContent = sesionActual.grupo || "Sin grupo";
  }

  // Validar que qrcode.js está cargado
  if (typeof QRCode === "undefined") {
    alert("Error: librería QRCode no cargada.");
    return;
  }

  // ✅ Calcular segundos restantes basado en el tiempo de expiración guardado (no desde que cargaste la página)
  const ahora = Math.floor(Date.now() / 1000); // Unix seconds actual
  remainingSeconds = Math.max(0, sesionActual.expira - ahora);
  totalSeconds = remainingSeconds; // Para el progreso circular
  
  console.log(`📊 Sesión cargada:`);
  console.log(`  - Expira en (unix): ${sesionActual.expira}`);
  console.log(`  - Ahora (unix): ${ahora}`);
  console.log(`  - Tiempo restante: ${remainingSeconds}s`);

  // Generar QR
  generarQR();

  // Iniciar temporizador
  iniciarTemporizador();

  // Escuchar clic en botón "Terminar sesión"
  const btnTerminar = document.getElementById("btnTerminarSesion");
  if (btnTerminar) {
    btnTerminar.addEventListener("click", terminarSesion);
  }
});

// ─── GENERAR QR ────────────────────────────────────────────────────────────

function generarQR() {
  const container = document.getElementById("qrContainer");
  container.innerHTML = ""; // Limpiar

  // Crear QR con formato sesionId|token para compatibilidad con Android
  new QRCode(container, {
    text: `${sesionActual.sesionId}|${sesionActual.token}`,
    width: 200,
    height: 200
  });
}

// ─── TEMPORIZADOR ──────────────────────────────────────────────────────────

function iniciarTemporizador() {
  const minutesValue = document.getElementById("minutesValue");
  const progressCircle = document.getElementById("progressCircle");

  const radius = 75;
  const circumference = 471; // Ya calculado en HTML

  function actualizarTimer() {
    if (remainingSeconds < 0) return;

    console.log(`⏱️ Timer Update: ${remainingSeconds}s remaining`);

    // Mostrar minutos redondeados hacia arriba
    if (sesionActual.modoDemo) {
      minutesValue.textContent = remainingSeconds;
      console.log(`📺 Demo mode - showing seconds: ${remainingSeconds}`);
    } else {
      const minutes = Math.floor(remainingSeconds / 60);
      const seconds = remainingSeconds % 60;

      minutesValue.textContent =
        `${minutes}:${seconds.toString().padStart(2, "0")}`;
      console.log(`📺 Normal mode - showing minutes: ${minutes}`);
    }

    // Actualizar progreso circular
    const progress = remainingSeconds / totalSeconds;
    const offset = circumference * (1 - progress);
    progressCircle.style.strokeDashoffset = offset;

    // Sesión expirada
    if (remainingSeconds === 0 && !sesionExpirada) {
      sesionExpirada = true;
      clearInterval(timerInterval);
      console.log("⏰ Session expired!");
      marcarSesionExpirada();
      return;
    }

    remainingSeconds--;
  }

  console.log(`🚀 Starting timer: ${totalSeconds}s total, modoDemo: ${sesionActual.modoDemo}`);
  actualizarTimer();
  timerInterval = setInterval(actualizarTimer, 1000);
}

// ─── MARCAR SESIÓN COMO EXPIRADA ──────────────────────────────────────────

async function marcarSesionExpirada() {
  try {
    await updateDoc(doc(db, "sesiones", sesionActual.sesionId), {
      activa: false
    });

    // Mostrar mensaje
    const container = document.getElementById("qrContainer");
    container.innerHTML = '<div class="alert alert-warning text-center">Sesión expirada</div>';

    const minutesValue = document.getElementById("minutesValue");
    minutesValue.textContent = "0";

    console.log("Sesión marcada como expirada en Firestore");
  } catch (error) {
    console.error("Error al marcar sesión como expirada:", error);
  }
}

// ─── TERMINAR SESIÓN ──────────────────────────────────────────────────────

async function terminarSesion() {
  if (!sesionActual) return;

  try {
    // Marcar como inactiva en Firestore
    await updateDoc(doc(db, "sesiones", sesionActual.sesionId), {
      activa: false
    });

    // Limpiar sessionStorage
    sessionStorage.removeItem("sesionActual");

    // Detener temporizador
    if (timerInterval) clearInterval(timerInterval);

    // Redirigir
    window.location.href = "dashboard-maestro.html";
  } catch (error) {
    console.error("Error al terminar sesión:", error);
    alert("Error al terminar la sesión. Por favor, intenta de nuevo.");
  }
}
