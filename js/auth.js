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
    // Guardar rol en sessionStorage para fallback rápido en botones de regreso
    sessionStorage.setItem("rolUsuario", rol);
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
  // Limpiar sessionStorage al cerrar sesión
  sessionStorage.removeItem("rolUsuario");
  await signOut(auth);
  window.location.href = "login.html";
}

// ─── BOTÓN REGRESO/SALIR ──────────────────────────────────────────────────
// Maneja el botón de regreso en páginas secundarias
// Si hay usuario autenticado → Intenta regresar, sino cierra sesión
// Si no hay usuario → Intenta regresar, sino va a login

export function manejarBtnRegreso(btnId = "btnRegreso") {
  // Función que configura el listener
  function configurarBton() {
    const btn = document.getElementById(btnId);
    if (!btn) {
      console.warn(`⚠️ Botón "${btnId}" no encontrado en el DOM`);
      return;
    }

    btn.addEventListener("click", async (e) => {
      e.preventDefault();
      e.stopPropagation();
      
      console.log("🔙 Click en botón de regreso");
      
      // Obtener el rol guardado en sessionStorage
      const rolGuardado = sessionStorage.getItem("rolUsuario");
      console.log("💾 Rol en sessionStorage:", rolGuardado);
      
      if (rolGuardado) {
        // Redirigir directamente al dashboard del rol
        const dashboard = rolGuardado === "maestro" 
          ? "dashboard-maestro.html" 
          : "dashboard-alumno.html";
        console.log("✅ Redirigiendo a:", dashboard);
        window.location.href = dashboard;
        return;
      }
      
      // Si no hay rol en sessionStorage, obtener de Firestore
      if (auth.currentUser) {
        console.log("🔐 Obteniendo rol de Firestore...");
        try {
          const snap = await getDoc(doc(db, "usuarios", auth.currentUser.uid));
          if (snap.exists()) {
            const rol = snap.data().rol;
            sessionStorage.setItem("rolUsuario", rol);
            console.log("👤 Rol detectado:", rol);
            
            const dashboard = rol === "maestro" 
              ? "dashboard-maestro.html" 
              : "dashboard-alumno.html";
            console.log("✅ Redirigiendo a:", dashboard);
            window.location.href = dashboard;
          } else {
            console.error("❌ Usuario no encontrado en Firestore");
            window.location.href = "login.html";
          }
        } catch (error) {
          console.error("❌ Error obteniendo rol de Firestore:", error);
          window.location.href = "login.html";
        }
      } else {
        console.log("➡️ No hay usuario, yendo a login...");
        window.location.href = "login.html";
      }
    });
    
    console.log(`✅ Botón "${btnId}" configurado correctamente`);
  }
  
  // Si el DOM ya está listo, configurar inmediatamente
  if (document.readyState === "loading") {
    console.log("⏳ Esperando a DOMContentLoaded...");
    document.addEventListener("DOMContentLoaded", configurarBton, { once: true });
  } else {
    console.log("📄 DOM ya está listo, configurando botón...");
    configurarBton();
  }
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
    const password = document.getElementById("passwordInput").value.trim();

    // Validación de campos vacíos ANTES de enviar a Firebase
    if (!email) {
      mostrarError("Por favor, ingresa tu correo electrónico.");
      setBtnLoading(btn, false);
      return;
    }

    if (!password) {
      mostrarError("Por favor, ingresa tu contraseña.");
      setBtnLoading(btn, false);
      return;
    }

    try {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      const snap = await getDoc(doc(db, "usuarios", cred.user.uid));

      if (!snap.exists()) throw new Error("sin-perfil");

      const rol = snap.data().rol;
      // Guardar rol en sessionStorage para fallback rápido en botones de regreso
      sessionStorage.setItem("rolUsuario", rol);
      window.location.href = rol === "maestro"
        ? "dashboard-maestro.html"
        : "dashboard-alumno.html";

    } catch (err) {
      setBtnLoading(btn, false);
      
      // Logs detallados para debugging (ver en consola del navegador)
      console.error("Firebase Error Code:", err.code);
      console.error("Firebase Error Message:", err.message);
      console.error("Full Error:", err);

      // Traducir y mostrar error al usuario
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
    const password = document.getElementById("passwordInput").value.trim();
    const rol      = document.getElementById("rolSelect").value; // "maestro" o "alumno"

    // Validación de campos vacíos ANTES de enviar a Firebase
    if (!nombre) {
      mostrarError("Por favor, ingresa tu nombre completo.");
      setBtnLoading(btn, false);
      return;
    }

    if (!telefono) {
      mostrarError("Por favor, ingresa tu teléfono.");
      setBtnLoading(btn, false);
      return;
    }

    if (!email) {
      mostrarError("Por favor, ingresa tu correo electrónico.");
      setBtnLoading(btn, false);
      return;
    }

    if (!password || password.length < 6) {
      mostrarError("La contraseña debe tener al menos 6 caracteres.");
      setBtnLoading(btn, false);
      return;
    }

    if (!rol) {
      mostrarError("Por favor, selecciona un rol.");
      setBtnLoading(btn, false);
      return;
    }

    // Logs de lo que se enviará a Firebase
    console.log("📝 Registrando usuario:", {
      nombre,
      email,
      rol,
      passwordLength: password.length
    });

    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      
      console.log("✅ Usuario creado en Firebase:", cred.user.uid);

      // Escribir perfil en Firestore (colección "usuarios")
      await setDoc(doc(db, "usuarios", cred.user.uid), {
        uid:      cred.user.uid,
        nombre:   nombre,
        email:    email,
        telefono: telefono,
        rol:      rol
      });

      console.log("✅ Perfil guardado en Firestore");

      // Guardar rol en sessionStorage para fallback rápido en botones de regreso
      sessionStorage.setItem("rolUsuario", rol);

      window.location.href = rol === "maestro"
        ? "dashboard-maestro.html"
        : "dashboard-alumno.html";

    } catch (err) {
      setBtnLoading(btn, false);
      
      // Logs detallados para debugging
      console.error("❌ Firebase Error Code:", err.code);
      console.error("❌ Firebase Error Message:", err.message);
      console.error("❌ Full Error:", err);

      mostrarError(traducirError(err.code));
    }
  });
}