// js/historial-alumno.js
import {
  collection,
  query,
  where,
  getDocs,
  orderBy,
  getDoc,
  doc
} from "https://www.gstatic.com/firebasejs/12.13.0/firebase-firestore.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.13.0/firebase-auth.js";
import { auth, db } from "./firebase-config.js";

// ─── CARGAR HISTORIAL DE ASISTENCIAS (ALUMNO) ─────────────────────────────

async function cargarHistorial() {
  const tbody = document.getElementById("tablaHistorialAlumno");
  if (!tbody) {
    console.error("Elemento #tablaHistorialAlumno no encontrado");
    return;
  }

  // Limpiar tabla
  tbody.innerHTML = "";

  // Validar autenticación
  if (!auth.currentUser) {
    tbody.innerHTML = '<tr><td colspan="5" class="text-center p-4">No autenticado</td></tr>';
    return;
  }

  try {
    // Query: asistencias del alumno actual, ordenadas por timestamp descendente
    const asistenciasRef = collection(db, "asistencias");
    const q = query(
      asistenciasRef,
      where("alumnoId", "==", auth.currentUser.uid),
      orderBy("timestamp", "desc")
    );

    const asistenciasSnap = await getDocs(q);

    if (asistenciasSnap.empty) {
      tbody.innerHTML = '<tr><td colspan="5" class="text-center p-4 text-muted">No hay registros de asistencia</td></tr>';
      return;
    }

    // Renderizar cada asistencia
    for (const asistenciaDoc of asistenciasSnap.docs) {
      const asistenciaData = asistenciaDoc.data();

      // Obtener datos de la sesión (materia y grupo)
      const sesionData = await obtenerSesion(asistenciaData.sesionId);

      if (!sesionData) {
        console.warn("Sesión no encontrada:", asistenciaData.sesionId);
        continue;
      }

      // Formatear fecha y hora
      const fecha = new Date(asistenciaData.timestamp).toLocaleDateString("es-ES");
      const hora = new Date(asistenciaData.timestamp).toLocaleTimeString("es-ES", {
        hour: "2-digit",
        minute: "2-digit"
      });

      // Crear fila
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td class="px-4 py-3">${fecha}</td>
        <td class="px-4 py-3 fw-semibold">${sesionData.materia}</td>
        <td class="px-4 py-3">${sesionData.grupo}</td>
        <td class="px-4 py-3">${hora}</td>
        <td class="px-4 py-3">
          <span class="badge rounded-pill text-bg-success">
            Presente
          </span>
        </td>
      `;

      tbody.appendChild(tr);
    }

  } catch (error) {
    console.error("Error al cargar historial:", error);
    tbody.innerHTML = '<tr><td colspan="5" class="text-center p-4 text-danger">Error al cargar datos</td></tr>';
  }
}

// ─── OBTENER DATOS DE LA SESIÓN ───────────────────────────────────────────

async function obtenerSesion(sesionId) {
  try {
    const sesionRef = doc(db, "sesiones", sesionId);
    const sesionSnap = await getDoc(sesionRef);

    if (sesionSnap.exists()) {
      return sesionSnap.data();
    }
    return null;
  } catch (error) {
    console.error("Error al obtener sesión:", error);
    return null;
  }
}

// ─── INICIALIZAR AL CARGAR PÁGINA ────────────────────────────────────────

// Esperar a que el usuario esté autenticado ANTES de cargar historial
onAuthStateChanged(auth, (user) => {
  if (user) {
    cargarHistorial();
  }
});
