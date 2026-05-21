import {
  collection,
  query,
  where,
  onSnapshot
} from "https://www.gstatic.com/firebasejs/12.13.0/firebase-firestore.js";

import { db } from "./firebase-config.js";

const section = document.getElementById("sesionesActivasSection");
const contenedor = document.getElementById("listaSesionesActivas");

const q = query(
  collection(db, "sesiones"),
  where("activa", "==", true)
);

onSnapshot(q, (snap) => {

  const ahora = Math.floor(Date.now() / 1000);

  let sesionesValidas = [];

  snap.forEach(doc => {
    const data = doc.data();

    // 🔥 FILTRO REAL DE EXPIRACIÓN
    if (data.expira > ahora) {
      sesionesValidas.push({ id: doc.id, ...data });
    }
  });

  // si no hay sesiones válidas
  if (sesionesValidas.length === 0) {
    section.classList.add("d-none");
    contenedor.innerHTML = "";
    return;
  }

  section.classList.remove("d-none");
  contenedor.innerHTML = "";

  sesionesValidas.forEach(s => {
    contenedor.innerHTML += `
      <div class="card border-0 mb-3" style="background: rgba(13,110,253,0.06);">
        <div class="card-body">

          <div class="row align-items-center g-3">

            <div class="col-lg-6">
              <h5 class="fw-bold mb-1">${s.materia}</h5>
              <p class="description mb-1">Grupo ${s.grupo}</p>
              <small class="description">Expira en: ${new Date(s.expira * 1000).toLocaleTimeString()}</small>
            </div>

            <div class="col-lg-3 text-lg-center">
              <h4 class="fw-bold mb-0">—</h4>
              <small class="description">Asistencias</small>
            </div>

            <div class="col-lg-3">
              <div class="d-grid gap-2">
                <a href="mostrar-qr.html?id=${s.id}" class="btn btn-sm btn-outline-primary rounded-pill">
                  Ver QR
                </a>
                <a href="asistencia.html?id=${s.id}" class="btn btn-sm btn-enter rounded-pill">
                  Ver Asistencia
                </a>
              </div>
            </div>

          </div>

        </div>
      </div>
    `;
  });

});