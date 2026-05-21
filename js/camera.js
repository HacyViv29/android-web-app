import { manejarBtnRegreso } from "./auth.js";
import { procesarToken } from "./attendance.js";

// Inicializar botón de regreso
manejarBtnRegreso("btnRegreso");

const video = document.getElementById("video");
let html5Qrcode = null;

async function iniciarCamara() {
  try {
    // Validar que html5Qrcode está disponible
    if (typeof Html5Qrcode === "undefined") {
      throw new Error("html5-qrcode no está cargado");
    }

    // Crear instancia de Html5Qrcode usando el elemento video existente
    html5Qrcode = new Html5Qrcode("video");

    // Callback de éxito (QR decodificado)
    const onScanSuccess = (decodedText, decodedResult) => {
      console.log("QR decodificado:", decodedText);
      procesarToken(decodedText);
    };

    // Callback de error (silenciado para escaneo continuo)
    const onScanError = (errorMessage) => {
      // Silenciar errores de lectura continua
    };

    // Intentar primero con cámara trasera, si falla usar frontal
    let camaraIniciada = false;

    try {
      console.log("Intentando iniciar cámara trasera (environment)...");
      await html5Qrcode.start(
        { facingMode: "environment" },
        {
          fps: 10,
          qrbox: { width: 250, height: 250 },
          rememberLastUsedCamera: true
        },
        onScanSuccess,
        onScanError
      );
      console.log("✅ Cámara trasera iniciada");
      camaraIniciada = true;
    } catch (errorTrasera) {
      console.warn("⚠️ Cámara trasera no disponible, intentando frontal...", errorTrasera);
      try {
        await html5Qrcode.start(
          { facingMode: "user" },
          {
            fps: 10,
            qrbox: { width: 250, height: 250 },
            rememberLastUsedCamera: true
          },
          onScanSuccess,
          onScanError
        );
        console.log("✅ Cámara frontal iniciada (fallback)");
        camaraIniciada = true;
      } catch (errorFrontal) {
        console.error("❌ Ambas cámaras fallaron:", errorFrontal);
        throw errorFrontal;
      }
    }

  } catch (error) {
    console.error("Error al acceder a la cámara:", error);

    let mensaje = "No se pudo acceder a la cámara.";

    if (error.name === "NotAllowedError") {
      mensaje = "Debes permitir el acceso a la cámara.";
    } else if (error.name === "NotFoundError") {
      mensaje = "No se encontró ninguna cámara disponible.";
    } else if (error.name === "NotSupportedError") {
      mensaje = "Tu navegador no soporta acceso a la cámara.";
    }

    alert(mensaje);
  }
}

// Iniciar la cámara al cargar la página
document.addEventListener("DOMContentLoaded", iniciarCamara);

// Detener la cámara al salir de la página
window.addEventListener("beforeunload", () => {
  if (html5Qrcode) {
    html5Qrcode.stop().then(() => {
      html5Qrcode = null;
    }).catch((err) => {
      console.log("Error al detener scanner:", err);
    });
  }
});