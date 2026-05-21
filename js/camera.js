import { manejarBtnRegreso } from "./auth.js";
import { procesarToken } from "./attendance.js";

// Inicializar botón de regreso
manejarBtnRegreso("btnRegreso");

const video = document.getElementById("video");
let html5Qrcode = null;
let camaraActiva = false;
let escaneoEnProceso = false; // Flag para evitar múltiples escaneos simultáneos

// ────────────────────────────────────────────────────────────────────
// 1️⃣ DETECTAR SI ESTÁ EN CORDOVA O EN NAVEGADOR
// ────────────────────────────────────────────────────────────────────
const isNativeCordova = () => {
  return typeof window.cordova !== "undefined" && typeof window.device !== "undefined";
};

// ────────────────────────────────────────────────────────────────────
// 2️⃣ SOLICITAR PERMISOS DE CORDOVA (ANDROID/iOS)
// ────────────────────────────────────────────────────────────────────
async function solicitarPermisosCordova() {
  return new Promise((resolve, reject) => {
    if (!isNativeCordova()) {
      console.log("📱 No está en Cordova, saltando permisos nativos");
      resolve(true);
      return;
    }

    // Usar cordova-plugin-android-permissions (debe estar instalado)
    if (typeof cordova !== "undefined" && cordova.plugins?.permissions) {
      const permissions = cordova.plugins.permissions;
      const targetPermissions = [
        permissions.CAMERA,
        permissions.INTERNET,
        permissions.WRITE_EXTERNAL_STORAGE
      ];

      permissions.checkPermission(permissions.CAMERA, (status) => {
        if (status.hasPermission) {
          console.log("✅ Permiso de cámara ya otorgado (Cordova)");
          resolve(true);
        } else {
          console.log("🔔 Solicitando permiso de cámara...");
          permissions.requestPermission(permissions.CAMERA, (status) => {
            if (status.hasPermission) {
              console.log("✅ Permiso de cámara otorgado");
              resolve(true);
            } else {
              console.error("❌ Permiso de cámara rechazado");
              reject(new Error("Permiso de cámara rechazado"));
            }
          }, () => reject(new Error("Error al solicitar permiso")));
        }
      });
    } else {
      console.log("⚠️ Cordova disponible pero plugin de permisos no instalado");
      resolve(true);
    }
  });
}

// ────────────────────────────────────────────────────────────────────
// 3️⃣ VERIFICAR ESTADO DE PERMISOS DEL NAVEGADOR
// ────────────────────────────────────────────────────────────────────
async function verificarPermisosCamara() {
  try {
    // Verificar si el navegador soporta navigator.permissions
    if (!navigator.permissions || !navigator.permissions.query) {
      console.log("⚠️ navigator.permissions no soportado, intentando acceso directo");
      return true; // Intentar de todas formas
    }

    const resultado = await navigator.permissions.query({ name: "camera" });
    console.log(`📊 Estado de permisos de cámara: ${resultado.state}`);

    return resultado.state !== "denied";
  } catch (error) {
    console.warn("⚠️ Error al verificar permisos:", error.message);
    return true; // Intentar de todas formas
  }
}

// ────────────────────────────────────────────────────────────────────
// 4️⃣ INICIAR CÁMARA (SOLO CON GESTO DE USUARIO)
// ────────────────────────────────────────────────────────────────────
async function iniciarCamara() {
  if (camaraActiva) {
    console.log("📷 Cámara ya está activa");
    return;
  }

  try {
    // Validar que html5-qrcode está disponible
    if (typeof Html5Qrcode === "undefined") {
      throw new Error("Librería html5-qrcode no cargada");
    }

    // PASO 1: Verificar permisos del navegador
    console.log("🔐 Verificando permisos del navegador...");
    const permisosNavegador = await verificarPermisosCamara();
    if (!permisosNavegador) {
      throw new Error("Permiso de cámara denegado por el navegador");
    }

    // PASO 2: Si está en Cordova, solicitar permisos nativos
    if (isNativeCordova()) {
      console.log("🔐 Solicitando permisos nativos de Cordova...");
      await solicitarPermisosCordova();
    }

    // PASO 3: Crear instancia de Html5Qrcode
    console.log("📹 Inicializando escáner QR...");
    html5Qrcode = new Html5Qrcode("video");

    // PASO 4: Definir callbacks
    const onScanSuccess = async (decodedText, decodedResult) => {
      // Evitar procesar múltiples QR simultáneamente
      if (escaneoEnProceso) {
        console.log("⚠️ Escaneo en proceso, ignorando lectura duplicada");
        return;
      }

      escaneoEnProceso = true;
      console.log("✅ QR decodificado:", decodedText);
      
      // Detener cámara INMEDIATAMENTE
      try {
        await html5Qrcode.stop();
        camaraActiva = false;
        actualizarUI(false);
        console.log("✅ Cámara detenida");
      } catch (error) {
        console.error("Error deteniendo cámara:", error);
      }

      // Procesar el token
      await procesarToken(decodedText);
      
      escaneoEnProceso = false;
    };

    const onScanError = (errorMessage) => {
      // Silenciar errores continuos de lectura
    };

    // PASO 5: Intentar con cámara trasera primero
    console.log("📷 Intentando iniciar cámara trasera...");
    await html5Qrcode.start(
      { facingMode: "environment" },
      {
        fps: 10,
        qrbox: { width: 250, height: 250 },
        rememberLastUsedCamera: true,
        aspectRatio: 1
      },
      onScanSuccess,
      onScanError
    );

    console.log("✅ Cámara trasera iniciada correctamente");
    camaraActiva = true;
    actualizarUI(true);

  } catch (errorTrasera) {
    console.warn("⚠️ Cámara trasera no disponible, intentando frontal...");

    try {
      // Fallback: intentar con cámara frontal
      html5Qrcode = new Html5Qrcode("video");

      const onScanSuccess = async (decodedText, decodedResult) => {
        // Evitar procesar múltiples QR simultáneamente
        if (escaneoEnProceso) {
          console.log("⚠️ Escaneo en proceso, ignorando lectura duplicada");
          return;
        }

        escaneoEnProceso = true;
        console.log("✅ QR decodificado:", decodedText);
        
        // Detener cámara INMEDIATAMENTE
        try {
          await html5Qrcode.stop();
          camaraActiva = false;
          actualizarUI(false);
          console.log("✅ Cámara detenida");
        } catch (error) {
          console.error("Error deteniendo cámara:", error);
        }

        // Procesar el token
        await procesarToken(decodedText);
        
        escaneoEnProceso = false;
      };

      const onScanError = (errorMessage) => {
        // Silenciar errores
      };

      await html5Qrcode.start(
        { facingMode: "user" },
        {
          fps: 10,
          qrbox: { width: 250, height: 250 },
          rememberLastUsedCamera: true,
          aspectRatio: 1
        },
        onScanSuccess,
        onScanError
      );

      console.log("✅ Cámara frontal iniciada (fallback)");
      camaraActiva = true;
      actualizarUI(true);

    } catch (errorFrontal) {
      console.error("❌ Ambas cámaras fallaron", errorFrontal);
      mostrarError(errorFrontal);
    }
  }
}

// ────────────────────────────────────────────────────────────────────
// 5️⃣ DETENER CÁMARA
// ────────────────────────────────────────────────────────────────────
export async function detenerCamara() {
  if (html5Qrcode) {
    try {
      await html5Qrcode.stop();
      html5Qrcode = null;
      camaraActiva = false;
      actualizarUI(false);
      console.log("✅ Cámara detenida");
    } catch (error) {
      console.error("Error al detener cámara:", error);
    }
  }
}

// ────────────────────────────────────────────────────────────────────
// 6️⃣ MOSTRAR ERRORES CON DIAGNÓSTICO
// ────────────────────────────────────────────────────────────────────
function mostrarError(error) {
  let mensaje = "No se pudo acceder a la cámara.";
  let diagnostico = "";

  console.error("🔍 DIAGNÓSTICO DE ERROR:");
  console.error("Nombre del error:", error.name);
  console.error("Mensaje:", error.message);

  if (error.name === "NotAllowedError" || error.message.includes("NotAllowedError")) {
    mensaje = "❌ Permiso de cámara denegado\n\nDebes permitir el acceso a la cámara en los permisos de la aplicación.";
    diagnostico = "Permission denied by user";
  } else if (error.name === "NotFoundError" || error.message.includes("NotFoundError")) {
    mensaje = "❌ No se encontró cámara\n\nVerifica que tu dispositivo tenga una cámara disponible.";
    diagnostico = "No camera device found";
  } else if (error.name === "NotSupportedError" || error.message.includes("NotSupportedError")) {
    mensaje = "❌ Navegador no soportado\n\nTu navegador no soporta acceso a cámara. Usa Chrome, Firefox o Safari.";
    diagnostico = "Browser not supported";
  } else if (error.message.includes("html5-qrcode")) {
    mensaje = "❌ Error de librería\n\nLa librería html5-qrcode no se cargó correctamente.";
    diagnostico = "html5-qrcode library error";
  } else if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    mensaje = "❌ HTTPS requerido\n\nLa cámara solo funciona en conexiones seguras (HTTPS). En desarrollo, usa localhost.";
    diagnostico = "HTTPS or localhost required";
  } else {
    diagnostico = error.message;
  }

  console.error(`📋 Diagnóstico: ${diagnostico}`);
  alert(mensaje);
}

// ────────────────────────────────────────────────────────────────────
// 7️⃣ ACTUALIZAR UI
// ────────────────────────────────────────────────────────────────────
function actualizarUI(camaraActiva) {
  const btnIniciar = document.getElementById("btnIniciarEscaneo");
  const btnDetener = document.getElementById("btnDetenerEscaneo");

  if (btnIniciar) {
    btnIniciar.style.display = camaraActiva ? "none" : "block";
  }

  if (btnDetener) {
    btnDetener.style.display = camaraActiva ? "block" : "none";
  }
}

// ────────────────────────────────────────────────────────────────────
// 8️⃣ INICIALIZACIÓN AL CARGAR LA PÁGINA
// ────────────────────────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", () => {
  console.log("📄 Página cargada. Esperando que el usuario inicie el escaneo...");

  // Buscar botones de control
  const btnIniciar = document.getElementById("btnIniciarEscaneo");
  const btnDetener = document.getElementById("btnDetenerEscaneo");

  // Si existen los botones, asignar listeners
  if (btnIniciar) {
    btnIniciar.addEventListener("click", (e) => {
      e.preventDefault();
      console.log("🎯 Usuario hizo clic en 'Iniciar escaneo'");
      iniciarCamara();
    });
  } else {
    // Fallback: si no existe el botón, crear uno automáticamente
    console.warn("⚠️ Botón #btnIniciarEscaneo no encontrado. Creando fallback...");
    const fallbackBtn = document.createElement("button");
    fallbackBtn.id = "btnIniciarEscaneo";
    fallbackBtn.className = "btn btn-primary mb-3";
    fallbackBtn.textContent = "Iniciar Escaneo";
    fallbackBtn.addEventListener("click", iniciarCamara);

    const videoContainer = document.querySelector(".camera-frame");
    if (videoContainer) {
      videoContainer.parentElement.insertBefore(fallbackBtn, videoContainer);
    }
  }

  if (btnDetener) {
    btnDetener.addEventListener("click", (e) => {
      e.preventDefault();
      console.log("⏹️ Usuario hizo clic en 'Detener escaneo'");
      detenerCamara();
    });
  }

  actualizarUI(false);
});

// ────────────────────────────────────────────────────────────────────
// 9️⃣ LIMPIAR AL SALIR
// ────────────────────────────────────────────────────────────────────
window.addEventListener("beforeunload", () => {
  if (html5Qrcode) {
    detenerCamara();
  }
});