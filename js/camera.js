const video = document.getElementById("video");

  async function iniciarCamara() {
    try {
      // Solicitar acceso a la cámara trasera si existe
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" }
        },
        audio: false
      });

      // Mostrar el video en pantalla
      video.srcObject = stream;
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
    const stream = video.srcObject;
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
    }
  });