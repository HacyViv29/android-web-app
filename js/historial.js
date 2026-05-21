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
import { manejarBtnRegreso, requiereAuth } from "./auth.js";

// Verificar autenticación
requiereAuth("maestro");

// Inicializar botón de regreso
manejarBtnRegreso("btnRegreso");

// ─── CARGAR HISTORIAL DE SESIONES (MAESTRO) ───────────────────────────────

async function cargarSesiones() {
  const tbody = document.getElementById("tablaSesiones");
  if (!tbody) {
    console.error("❌ Elemento #tablaSesiones no encontrado");
    return;
  }

  // Limpiar tabla
  tbody.innerHTML = "";

  // Validar autenticación
  if (!auth.currentUser) {
    console.warn("⚠️ Usuario no autenticado al intentar cargar sesiones");
    tbody.innerHTML = '<tr><td colspan="6" class="text-center p-4">No autenticado</td></tr>';
    return;
  }

  console.log(`📋 Cargando sesiones para maestro: ${auth.currentUser.uid}`);

  try {
    // Query: sesiones del maestro actual, ordenadas por expira descendente
    const sesionesRef = collection(db, "sesiones");
    const q = query(
      sesionesRef,
      where("maestroId", "==", auth.currentUser.uid),
      orderBy("expira", "desc")
    );

    const sesionesSnap = await getDocs(q);

    console.log(`📊 Sesiones encontradas: ${sesionesSnap.size}`);

    if (sesionesSnap.empty) {
      console.warn("⚠️ Este maestro no tiene sesiones registradas");
      tbody.innerHTML = '<tr><td colspan="6" class="text-center p-4 text-muted">No hay sesiones registradas</td></tr>';
      return;
    }

    // Renderizar cada sesión
    for (const sesionDoc of sesionesSnap.docs) {
      const sesionData = sesionDoc.data();
      const sesionId = sesionDoc.id;

      console.log(`🔄 Procesando sesión: ${sesionId}`, sesionData);

      // Contar presentes (sin usar orderBy para evitar índice)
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

    console.log("✅ Sesiones cargadas exitosamente");

  } catch (error) {
    console.error("❌ Error al cargar sesiones:", error);
    console.error("Error code:", error.code);
    console.error("Error message:", error.message);
    
    // Mostrar mensaje de error más específico
    if (error.code === "failed-precondition") {
      tbody.innerHTML = '<tr><td colspan="6" class="text-center p-4 text-danger">⚠️ Se necesita crear índices en Firestore. Intenta más tarde.</td></tr>';
    } else if (error.message?.includes("AbortError") || error.code === "NETWORK_ERROR") {
      tbody.innerHTML = '<tr><td colspan="6" class="text-center p-4 text-warning">⚠️ Problema de conexión. Recargando...</td></tr>';
      // Reintentar después de 2 segundos
      setTimeout(() => cargarSesiones(), 2000);
    } else {
      tbody.innerHTML = '<tr><td colspan="6" class="text-center p-4 text-danger">Error: ' + error.message + '</td></tr>';
    }
  }
}

// ─── CONTAR ASISTENTES POR SESIÓN ─────────────────────────────────────────

async function contarAsistentes(sesionId) {
  try {
    const asistenciasRef = collection(db, "asistencias");
    const q = query(asistenciasRef, where("sesionId", "==", sesionId));
    const snap = await getDocs(q);
    console.log(`  └─ Sesión ${sesionId}: ${snap.size} asistentes`);
    return snap.size;
  } catch (error) {
    console.error("❌ Error contando asistentes para sesión " + sesionId + ":", error);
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
    // 🔧 Cambio: Eliminar orderBy para evitar necesidad de índice compuesto
    // Firestore requiere índice cuando usas where + orderBy en campos diferentes
    const q = query(
      asistenciasRef,
      where("sesionId", "==", sesionId)
    );

    const asistenciasSnap = await getDocs(q);

    if (asistenciasSnap.empty) {
      contenedor.innerHTML = '<p class="description mb-0">No hay registros de asistencia.</p>';
      return;
    }

    // Ordenar en JavaScript después de obtener datos
    const asistencias = asistenciasSnap.docs.map(doc => ({
      ...doc.data(),
      id: doc.id
    }));
    
    // Ordenar por timestamp descendente
    asistencias.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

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

    for (const asistenciaData of asistencias) {
      const hora = asistenciaData.timestamp 
        ? new Date(asistenciaData.timestamp).toLocaleTimeString("es-ES", {
            hour: "2-digit",
            minute: "2-digit"
          })
        : "N/A";

      html += `
        <tr>
          <td>${asistenciaData.alumnoNombre || "Sin nombre"}</td>
          <td><small>${asistenciaData.alumnoEmail || "Sin email"}</small></td>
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
    console.log(`✅ Asistentes cargados para sesión ${sesionId}: ${asistencias.length}`);

  } catch (error) {
    console.error("❌ Error al cargar asistentes:", error);
    console.error("Código del error:", error.code);
    // Mostrar error más amigable
    contenedor.innerHTML = `<p class="description mb-0 text-warning">No se pudieron cargar los asistentes (${error.code})</p>`;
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

console.log("📄 historial.js cargado");
console.log("👤 Usuario autenticado:", auth.currentUser ? auth.currentUser.uid : "NO");

// La autenticación ya está validada por requiereAuth en dashboard-maestro.html
// Solo cargar sesiones cuando el usuario esté autenticado
if (auth.currentUser) {
  console.log("✅ Usuario autenticado, cargando sesiones...");
  cargarSesiones();
} else {
  // Si por algún motivo no hay usuario, esperar al cambio de autenticación
  console.log("⏳ Esperando autenticación...");
  const unsubscribe = onAuthStateChanged(auth, (user) => {
    if (user) {
      console.log("✅ Usuario autenticado:", user.uid);
      cargarSesiones();
      unsubscribe(); // Dejar de escuchar después de cargar
    }
  });
}
