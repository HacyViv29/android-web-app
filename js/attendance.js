// js/attendance.js
import {
  collection,
  query,
  where,
  getDocs,
  getDoc,
  doc,
  setDoc
} from "https://www.gstatic.com/firebasejs/12.13.0/firebase-firestore.js";
import { auth, db } from "./firebase-config.js";
import { manejarBtnRegreso, requiereAuth } from "./auth.js";
import { detenerCamara } from "./camera.js";

// Verificar autenticación
requiereAuth("alumno");

// Inicializar botón de regreso
manejarBtnRegreso("btnRegreso");

// ─── PROCESAR TOKEN (desde escáner QR o entrada manual) ──────────────────

export async function procesarToken(qrContent) {
  // Limpiar espacios en blanco
  qrContent = qrContent.trim();

  // Validar autenticación
  if (!auth.currentUser) {
    alert("No estás autenticado. Por favor, inicia sesión.");
    return;
  }

  try {
    // Parsear formato sesionId|token (compatible con Android)
    let sesionId = null;
    let token = null;

    if (qrContent.includes("|")) {
      // Formato nuevo: sesionId|token
      const parts = qrContent.split("|");
      if (parts.length === 2) {
        sesionId = parts[0].trim();
        token = parts[1].trim();
      }
    } else {
      // Fallback: solo token (formato antiguo o entrada manual)
      token = qrContent;
    }

    if (!token) {
      alert("❌ Formato de código QR no válido.");
      return;
    }

    // Buscar sesión activa con este token
    let querySnapshot = null;
    const sesionesRef = collection(db, "sesiones");

    if (sesionId) {
      // Búsqueda optimizada: si tenemos sesionId, obtener documento directo
      const docRef = doc(db, "sesiones", sesionId);
      const docSnap = await getDoc(docRef);
      querySnapshot = {
        empty: !docSnap.exists(),
        docs: docSnap.exists() ? [{ id: sesionId, data: () => docSnap.data() }] : []
      };
    } else {
      // Búsqueda por token (fallback)
      const q = query(
        sesionesRef,
        where("token", "==", token),
        where("activa", "==", true)
      );
      querySnapshot = await getDocs(q);
    }

    if (querySnapshot.empty) {
      alert("❌ Código QR no válido o sesión expirada.");
      return;
    }

    const sesionDoc = querySnapshot.docs[0];
    const sesionData = sesionDoc.data();
    const actualSesionId = sesionDoc.id;

    // Validar que el token coincida (protección adicional cuando se parsea sesionId|token)
    if (token !== sesionData.token) {
      alert("❌ Token no coincide con la sesión.");
      return;
    }

    // Validar que no ha expirado
    const ahora = Math.floor(Date.now() / 1000);
    if (sesionData.expira <= ahora) {
      alert("❌ La sesión QR ha expirado.");
      return;
    }

    // Obtener datos del alumno desde Firestore
    const usuarioRef = doc(db, "usuarios", auth.currentUser.uid);
    const usuarioSnap = await getDoc(usuarioRef);

    let alumnoNombre = "Alumno";
    let alumnoEmail = auth.currentUser.email || "";

    if (usuarioSnap.exists()) {
      alumnoNombre = usuarioSnap.data().nombre || "Alumno";
    }

    // Crear documento de asistencia
    // ID: sesionId_alumnoId (previene duplicados, idempotente)
    const asistenciaId = `${actualSesionId}_${auth.currentUser.uid}`;

    const asistenciaData = {
      alumnoId: auth.currentUser.uid,
      sesionId: actualSesionId,
      timestamp: Date.now(),
      alumnoNombre: alumnoNombre,
      alumnoEmail: alumnoEmail
    };

    // Escribir en Firestore
    await setDoc(doc(db, "asistencias", asistenciaId), asistenciaData);

    // Mostrar modal de éxito con datos de la sesión
    mostrarModalExito(sesionData.materia, sesionData.grupo);

    console.log("✅ Asistencia registrada exitosamente");

  } catch (error) {
    console.error("Error al procesar token:", error);
    alert("❌ Ocurrió un error. Intenta de nuevo.");
  }
}

// ─── MOSTRAR MODAL DE ÉXITO ────────────────────────────────────────────────

async function mostrarModalExito(materia, grupo) {
  // Actualizar datos del modal
  const modalMateria = document.getElementById("modalMateria");
  const modalGrupo = document.getElementById("modalGrupo");

  if (modalMateria) {
    modalMateria.textContent = materia;
  }

  if (modalGrupo) {
    modalGrupo.textContent = grupo;
  }

  // Mostrar modal (Bootstrap 5)
  const successModalElement = document.getElementById("successModal");
  if (!successModalElement) {
    console.error("Modal #successModal no encontrado");
    return;
  }

  const successModal = new bootstrap.Modal(successModalElement, {});
  successModal.show();

  // Limpiar input si existe
  const qrInput = document.getElementById("qrCodeInput");
  if (qrInput) {
    qrInput.value = "";
  }

  // Detener cámara después de un pequeño delay para que sea visible la transición
  setTimeout(async () => {
    await detenerCamara();
  }, 300);
}

// ─── ESCUCHAR FORMULARIO MANUAL ────────────────────────────────────────────

document.addEventListener("DOMContentLoaded", () => {
  const attendanceForm = document.getElementById("attendanceForm");
  if (!attendanceForm) return;

  attendanceForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const qrCodeInput = document.getElementById("qrCodeInput");
    const token = qrCodeInput.value;

    if (!token) {
      alert("Por favor, ingresa el código QR.");
      return;
    }

    await procesarToken(token);
  });
});
