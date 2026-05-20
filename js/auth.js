import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/12.13.0/firebase-auth.js";

import {
  doc,
  setDoc,
  getDoc
} from "https://www.gstatic.com/firebasejs/12.13.0/firebase-firestore.js";

import { auth, db } from "./firebase-config.js";

// ─── UTILIDADES ────────────────────────────────────────────────────────────

function mostrarError(msg) {
  let el = document.getElementById("authError");
  if (!el) {
    el = document.createElement("div");
    el.id = "authError";
    el.className = "alert alert-danger mt-3 mb-0";
    // Insertarlo al final del card-body del formulario activo
    const form = document.querySelector("form");
    if (form) form.appendChild(el);
  }
  el.textContent = msg;
  el.style.display = "block";
}

function ocultarError() {
  const el = document.getElementById("authError");
  if (el) el.style.display = "none";
}

function traducirError(code) {
  const errores = {
    "auth/invalid-email":          "El correo no es válido.",
    "auth/user-not-found":         "No existe una cuenta con ese correo.",
    "auth/wrong-password":         "Contraseña incorrecta.",
    "auth/invalid-credential":     "Correo o contraseña incorrectos.",
    "auth/email-already-in-use":   "Ese correo ya está registrado.",
    "auth/weak-password":          "La contraseña debe tener al menos 6 caracteres.",
    "auth/too-many-requests":      "Demasiados intentos. Espera un momento.",
    "auth/network-request-failed": "Sin conexión a internet."
  };
  return errores[code] || "Ocurrió un error. Intenta de nuevo.";
}

function setBtnLoading(btn, loading) {
  btn.disabled = loading;
  btn.textContent = loading ? "Cargando..." : btn.dataset.texto;
}

// ─── GUARDIA DE RUTAS ──────────────────────────────────────────────────────
// Llama esta función en dashboard-maestro.html, dashboard-alumno.html,
// crear-sesion.html, mostrar-qr.html, escanear-qr.html, historial-asistencia.html
// pasando el rol requerido: "maestro" o "alumno"

export function requiereAuth(rolRequerido) {
  onAuthStateChanged(auth, async (user) => {
    if (!user) {
      window.location.href = "login.html";
      return;
    }
    const snap = await getDoc(doc(db, "usuarios", user.uid));
    if (!snap.exists()) {
      await signOut(auth);
      window.location.href = "login.html";
      return;
    }
    const rol = snap.data().rol;
    if (rolRequerido && rol !== rolRequerido) {
      // Rol incorrecto: manda al dashboard correcto
      window.location.href = rol === "maestro"
        ? "dashboard-maestro.html"
        : "dashboard-alumno.html";
    }
  });
}

// ─── LOGOUT ────────────────────────────────────────────────────────────────

export async function cerrarSesion() {
  await signOut(auth);
  window.location.href = "login.html";
}

// ─── LOGIN ─────────────────────────────────────────────────────────────────

const loginForm = document.getElementById("loginForm");
if (loginForm) {
  const btn = loginForm.querySelector("button[type=submit]");
  btn.dataset.texto = btn.textContent;

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    ocultarError();
    setBtnLoading(btn, true);

    const email    = document.getElementById("emailInput").value.trim();
    const password = document.getElementById("passwordInput").value;

    try {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      const snap = await getDoc(doc(db, "usuarios", cred.user.uid));

      if (!snap.exists()) throw new Error("sin-perfil");

      const rol = snap.data().rol;
      window.location.href = rol === "maestro"
        ? "dashboard-maestro.html"
        : "dashboard-alumno.html";

    } catch (err) {
      setBtnLoading(btn, false);
      mostrarError(traducirError(err.code || err.message));
    }
  });
}

// ─── REGISTRO ──────────────────────────────────────────────────────────────

const registerForm = document.getElementById("registerForm");
if (registerForm) {
  // Eliminar el listener demo que trae el HTML original
  const nuevoForm = registerForm.cloneNode(true);
  registerForm.parentNode.replaceChild(nuevoForm, registerForm);

  const btn = nuevoForm.querySelector("button[type=submit]");
  btn.dataset.texto = btn.textContent;

  nuevoForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    ocultarError();
    setBtnLoading(btn, true);

    const nombre   = document.getElementById("nombreInput").value.trim();
    const telefono = document.getElementById("telefonoInput").value.trim();
    const email    = document.getElementById("emailInput").value.trim();
    const password = document.getElementById("passwordInput").value;
    const rol      = document.getElementById("rolSelect").value; // "maestro" o "alumno"

    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);

      // Escribir perfil en Firestore (colección "usuarios")
      await setDoc(doc(db, "usuarios", cred.user.uid), {
        uid:      cred.user.uid,
        nombre:   nombre,
        email:    email,
        telefono: telefono,
        rol:      rol
      });

      window.location.href = rol === "maestro"
        ? "dashboard-maestro.html"
        : "dashboard-alumno.html";

    } catch (err) {
      setBtnLoading(btn, false);
      mostrarError(traducirError(err.code));
    }
  });
}