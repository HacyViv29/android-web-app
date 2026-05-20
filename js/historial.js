// js/historial.js
import {
  collection,
  query,
  where,
  getDocs,
  orderBy,
  deleteDoc,
  doc
} from "https://www.gstatic.com/firebasejs/12.13.0/firebase-firestore.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.13.0/firebase-auth.js";
import { auth, db } from "./firebase-config.js";

// ─── CARGAR HISTORIAL DE SESIONES (MAESTRO) ───────────────────────────────

async function cargarSesiones() {
  const tbody = document.getElementById("tablaSesiones");
  if (!tbody) {
    console.error("Elemento #tablaSesiones no encontrado");
    return;
  }

  // Limpiar tabla
  tbody.innerHTML = "";

  // Validar autenticación
  if (!auth.currentUser) {
    tbody.innerHTML = '<tr><td colspan="6" class="text-center p-4">No autenticado</td></tr>';
    return;
  }

  try {
    // Query: sesiones del maestro actual, ordenadas por expira descendente
    const sesionesRef = collection(db, "sesiones");
    const q = query(
      sesionesRef,
      where("maestroId", "==", auth.currentUser.uid),
      orderBy("expira", "desc")
    );

    const sesionesSnap = await getDocs(q);

    if (sesionesSnap.empty) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-center p-4 text-muted">No hay sesiones registradas</td></tr>';
      return;
    }

    // Renderizar cada sesión
    for (const sesionDoc of sesionesSnap.docs) {
      const sesionData = sesionDoc.data();
      const sesionId = sesionDoc.id;

      // Contar presentes
      const presentes = await contarAsistentes(sesionId);

      // Formatear fecha
      const fechaMs = sesionData.createdAt * 1000;
      const fecha = new Date(fechaMs).toLocaleDateString("es-ES");

      // Calcular duración en minutos
      const duracionSeg = sesionData.expira - sesionData.createdAt;
      const duracionMin = Math.floor(duracionSeg / 60);

      // Crear filas
      const rowSesion = crearFilaSesion(sesionId, fecha, sesionData, presentes, duracionMin);
      const rowDetalle = crearFilaDetalle(sesionId);

      tbody.appendChild(rowSesion);
      tbody.appendChild(rowDetalle);
    }

  } catch (error) {
    console.error("Error al cargar sesiones:", error);
    tbody.innerHTML = '<tr><td colspan="6" class="text-center p-4 text-danger">Error al cargar datos</td></tr>';
  }
}

// ─── CONTAR ASISTENTES POR SESIÓN ─────────────────────────────────────────

async function contarAsistentes(sesionId) {
  try {
    const asistenciasRef = collection(db, "asistencias");
    const q = query(asistenciasRef, where("sesionId", "==", sesionId));
    const snap = await getDocs(q);
    return snap.size;
  } catch (error) {
    console.error("Error contando asistentes:", error);
    return 0;
  }
}

// ─── CREAR FILA PRINCIPAL DE SESIÓN ───────────────────────────────────────

function crearFilaSesion(sesionId, fecha, sesionData, presentes, duracionMin) {
  const tr = document.createElement("tr");
  tr.dataset.sesionId = sesionId;

  const collapseId = `session_${sesionId}`;

  tr.innerHTML = `
    <td class="px-4 py-3">${fecha}</td>
    <td class="px-4 py-3 fw-semibold">${sesionData.materia}</td>
    <td class="px-4 py-3">${sesionData.grupo}</td>
    <td class="px-4 py-3">${duracionMin} min</td>
    <td class="px-4 py-3">
      <span class="badge rounded-pill text-bg-success">${presentes}</span>
    </td>
    <td class="px-4 py-3">
      <button
        class="btn btn-sm btn-outline-primary rounded-pill px-3 btn-ver-asistentes"
        type="button"
        data-bs-toggle="collapse"
        data-bs-target="#${collapseId}">
        Ver asistentes
      </button>
      <button
        class="btn btn-sm btn-outline-danger rounded-pill px-2 btn-eliminar"
        type="button"
        title="Eliminar sesión">
        🗑️
      </button>
    </td>
  `;

  // Escuchar click en botón eliminar
  tr.querySelector(".btn-eliminar").addEventListener("click", async (e) => {
    e.stopPropagation();
    await eliminarSesion(sesionId);
  });

  return tr;
}

// ─── CREAR FILA DE DETALLE (ASISTENTES) ──────────────────────────────────

function crearFilaDetalle(sesionId) {
  const tr = document.createElement("tr");
  tr.classList.add("collapse");
  tr.id = `session_${sesionId}`;

  tr.innerHTML = `
    <td colspan="6" class="p-0">
      <div class="p-4 border-top">
        <h5 class="fw-bold mb-3">Lista de Asistentes</h5>
        <div class="detalle-asistentes">
          <p class="description mb-0">Cargando...</p>
        </div>
      </div>
    </td>
  `;

  // Cargar asistentes cuando se abre el collapse
  setTimeout(() => {
    cargarAsistentes(sesionId, tr);
  }, 100);

  return tr;
}

// ─── CARGAR ASISTENTES DE UNA SESIÓN ──────────────────────────────────────

async function cargarAsistentes(sesionId, filaDetalle) {
  const contenedor = filaDetalle.querySelector(".detalle-asistentes");

  try {
    const asistenciasRef = collection(db, "asistencias");
    const q = query(
      asistenciasRef,
      where("sesionId", "==", sesionId),
      orderBy("timestamp", "desc")
    );

    const asistenciasSnap = await getDocs(q);

    if (asistenciasSnap.empty) {
      contenedor.innerHTML = '<p class="description mb-0">No hay registros de asistencia.</p>';
      return;
    }

    // Crear tabla de asistentes
    let html = `
      <div class="table-responsive">
        <table class="table table-sm align-middle mb-0">
          <thead>
            <tr>
              <th>Alumno</th>
              <th>Email</th>
              <th>Hora</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
    `;

    for (const asistenciaDoc of asistenciasSnap.docs) {
      const asistenciaData = asistenciaDoc.data();
      const hora = new Date(asistenciaData.timestamp).toLocaleTimeString("es-ES", {
        hour: "2-digit",
        minute: "2-digit"
      });

      html += `
        <tr>
          <td>${asistenciaData.alumnoNombre}</td>
          <td><small>${asistenciaData.alumnoEmail}</small></td>
          <td>${hora}</td>
          <td>
            <span class="badge rounded-pill text-bg-success">
              Presente
            </span>
          </td>
        </tr>
      `;
    }

    html += `
          </tbody>
        </table>
      </div>
    `;

    contenedor.innerHTML = html;

  } catch (error) {
    console.error("Error al cargar asistentes:", error);
    contenedor.innerHTML = '<p class="description mb-0 text-danger">Error al cargar asistentes.</p>';
  }
}

// ─── ELIMINAR SESIÓN ──────────────────────────────────────────────────────

async function eliminarSesion(sesionId) {
  if (!confirm("¿Estás seguro de que deseas eliminar esta sesión? Esta acción no se puede deshacer.")) {
    return;
  }

  try {
    // Usar deleteDoc para eliminar completamente
    await deleteDoc(doc(db, "sesiones", sesionId));

    console.log("✅ Sesión eliminada");

    // Recargar tabla
    await cargarSesiones();

  } catch (error) {
    console.error("Error al eliminar sesión:", error);
    alert("❌ Error al eliminar la sesión");
  }
}

// ─── INICIALIZAR AL CARGAR PÁGINA ────────────────────────────────────────

// Esperar a que el usuario esté autenticado ANTES de cargar sesiones
onAuthStateChanged(auth, (user) => {
  if (user) {
    cargarSesiones();
  }
});
