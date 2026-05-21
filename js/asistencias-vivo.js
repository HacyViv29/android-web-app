// js/asistencias-vivo.js
import {
  collection,
  query,
  where,
  onSnapshot,
  getDocs
} from "https://www.gstatic.com/firebasejs/12.13.0/firebase-firestore.js";
import { auth, db } from "./firebase-config.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.13.0/firebase-auth.js";
import { manejarBtnRegreso, requiereAuth } from "./auth.js";

// Verificar autenticación
requiereAuth("maestro");

const tbody = document.getElementById("tablaVivo");

// Inicializar botón de regreso
manejarBtnRegreso("btnRegreso");

function tiempoRestante(expira) {
  const seg = expira - Math.floor(Date.now() / 1000);
  if (seg <= 0) return "Expirada";
  const m = Math.floor(seg / 60);
  const s = seg % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

async function contarAsistencias(sesionId) {
  const q = query(collection(db, "asistencias"), where("sesionId", "==", sesionId));
  const snap = await getDocs(q);
  return snap.size;
}

function iniciarVivo(maestroId) {
  const q = query(
    collection(db, "sesiones"),
    where("maestroId", "==", maestroId),
    where("activa", "==", true)
  );

  onSnapshot(q, async (snap) => {
    const sesionesValidas = snap.docs.filter(
      d => d.data().expira > Math.floor(Date.now() / 1000)
    );

    if (sesionesValidas.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="6" class="text-center p-4 text-muted">
            No hay sesiones activas en este momento.
          </td>
        </tr>`;
      return;
    }

    tbody.innerHTML = "";

    for (const docSnap of sesionesValidas) {
      const d = docSnap.data();
      const sid = docSnap.id;
      const asistencias = await contarAsistencias(sid);

      const tr = document.createElement("tr");
      tr.id = `vivo-row-${sid}`;
      tr.innerHTML = `
        <td class="px-4 py-3 fw-semibold">${d.materia}</td>
        <td class="px-4 py-3">${d.grupo}</td>
        <td class="px-4 py-3" id="timer-${sid}">${tiempoRestante(d.expira)}</td>
        <td class="px-4 py-3">
          <span class="badge rounded-pill text-bg-success" id="count-${sid}">
            ${asistencias}
          </span>
        </td>
        <td class="px-4 py-3">
          <span class="badge rounded-pill text-bg-success">Activa</span>
        </td>
        <td class="px-4 py-3">
          <a href="mostrar-qr.html?id=${sid}" class="btn btn-sm btn-outline-primary rounded-pill px-3">
            Ver QR
          </a>
        </td>
      `;
      tbody.appendChild(tr);
    }

    setInterval(() => {
      sesionesValidas.forEach(docSnap => {
        const el = document.getElementById(`timer-${docSnap.id}`);
        if (el) el.textContent = tiempoRestante(docSnap.data().expira);
      });
    }, 1000);
  });
}

onAuthStateChanged(auth, (user) => {
  if (!user) {
    window.location.href = "login.html";
    return;
  }
  iniciarVivo(user.uid);
});
