# 📱 Diagnóstico y Solución: Problema de Cámara en Web + Cordova

## 🔴 PROBLEMAS IDENTIFICADOS

### 1️⃣ **User Gesture Requirement (El más crítico)**
**Problema:** Tu código llamaba `iniciarCamara()` en `DOMContentLoaded`, pero los navegadores modernos **bloquean automáticamente** `getUserMedia()` si no se inicia dentro de un evento de usuario (clic, tap).

**Por qué:** Es una medida de seguridad para evitar que webs maliciosas accedan a la cámara sin consentimiento explícito del usuario.

**Impacto:** ❌ La cámara NUNCA se abría.

```javascript
// ❌ INCORRECTO - Esto NO funciona
document.addEventListener("DOMContentLoaded", iniciarCamara);

// ✅ CORRECTO - Debe estar dentro de un clic
button.addEventListener("click", iniciarCamara);
```

---

### 2️⃣ **Falta de Validación de Permisos de Navegador**
**Problema:** No verificabas el estado actual de permisos antes de intentar acceder a la cámara.

**Impacto:** 
- Si el usuario había rechazado el permiso una vez, la app no detectaba esto
- No hay feedback sobre qué permiso está faltando

**Solución:** Usar `navigator.permissions.query({name: 'camera'})`

---

### 3️⃣ **Falta de Manejo de Permisos Cordova**
**Problema:** En la app móvil (Cordova), necesitas solicitar permisos nativos de Android/iOS, pero tu código no lo hacía.

**Impacto:** ❌ La app móvil nunca podría acceder a la cámara.

---

### 4️⃣ **CSP (Content Security Policy) Faltante**
**Problema:** Sin CSP apropiado, los navegadores pueden bloquear acceso a mediaDevices.

**Impacto:** Firefox y otros navegadores pueden rechazar la solicitud.

---

### 5️⃣ **Detección de Entorno Incorrecta**
**Problema:** Tu código no diferenciaba entre:
- Ejecución en navegador (Web API)
- Ejecución en Cordova (Permisos nativos)

**Impacto:** No podía manejar correctamente cada entorno.

---

## ✅ SOLUCIONES IMPLEMENTADAS

### 1️⃣ **Agregar CSP en HTML**
```html
<meta http-equiv="Content-Security-Policy" content="
    default-src 'self' data: gap: https://ssl.gstatic.com ...;
    media-src 'self' blob: https:;
    ...
">
```

### 2️⃣ **Agregar Permisos en config.xml**
```xml
<!-- Permisos Android -->
<permission name="android.permission.CAMERA" />
<permission name="android.permission.INTERNET" />

<!-- Feature de Cordova -->
<feature name="Camera">
    <param name="android-package" value="org.apache.cordova.camera.CameraLauncher" />
</feature>

<!-- Permisos iOS -->
<config-file parent="NSCameraUsageDescription" target="*-Info.plist">
    <string>Se requiere cámara para escanear QR</string>
</config-file>
```

### 3️⃣ **Botones de Control en HTML**
```html
<!-- Antes de nada, el usuario debe iniciar la cámara -->
<button id="btnIniciarEscaneo" class="btn btn-gradient">
  🎥 Iniciar Escaneo
</button>
<button id="btnDetenerEscaneo" class="btn btn-secondary" style="display: none;">
  ⏹️ Detener Escaneo
</button>
```

### 4️⃣ **Reescritura Completa de camera.js**

#### Función 1: Detectar si está en Cordova
```javascript
const isNativeCordova = () => {
  return typeof window.cordova !== "undefined" && typeof window.device !== "undefined";
};
```

#### Función 2: Solicitar Permisos Nativos (Cordova)
```javascript
async function solicitarPermisosCordova() {
  // Usa cordova-plugin-android-permissions
  // Solicita CAMERA, INTERNET, WRITE_EXTERNAL_STORAGE
}
```

#### Función 3: Verificar Permisos del Navegador
```javascript
async function verificarPermisosCamara() {
  const resultado = await navigator.permissions.query({ name: "camera" });
  return resultado.state !== "denied"; // 'denied', 'granted', 'prompt'
}
```

#### Función 4: Iniciar Cámara (SOLO CON CLIC)
```javascript
async function iniciarCamara() {
  // 1. Verificar permisos navegador
  // 2. Si en Cordova, solicitar permisos nativos
  // 3. Crear instancia Html5Qrcode
  // 4. Intentar cámara trasera (environment)
  // 5. Si falla, fallback a frontal (user)
  // 6. Actualizar UI
}

// ✅ CORRECTO: Botón con clic
button.addEventListener("click", iniciarCamara);
```

#### Función 5: Diagnóstico de Errores
```javascript
function mostrarError(error) {
  // Detecta qué tipo de error es:
  // - NotAllowedError → Permiso rechazado
  // - NotFoundError → No hay cámara
  // - NotSupportedError → Navegador no soporta
  // - HTTPS required → Usando HTTP en desarrollo
  
  // Proporciona mensaje útil al usuario
}
```

---

## 🧪 CÓMO PROBAR

### En Navegador (Firebase Hosting)
1. Abre `escanear-qr.html`
2. Verás dos botones:
   - 🎥 **Iniciar Escaneo** (visible)
   - ⏹️ **Detener Escaneo** (oculto)
3. **Haz clic en "Iniciar Escaneo"**
4. El navegador pedirá permiso de cámara
5. Permite el acceso
6. La cámara debe abrir

**Si aún no funciona:**
- Abre la consola (F12) → Pestaña **Console**
- Busca logs como:
  ```
  📄 Página cargada. Esperando que el usuario inicie el escaneo...
  🎯 Usuario hizo clic en 'Iniciar escaneo'
  🔐 Verificando permisos del navegador...
  📹 Inicializando escáner QR...
  📷 Intentando iniciar cámara trasera...
  ✅ Cámara trasera iniciada correctamente
  ```

**Si ves errores:**
```
❌ HTTPS requerido
→ Usa HTTPS o localhost
→ Firebase Hosting ya usa HTTPS ✅

❌ NotAllowedError
→ Usuario rechazó permiso
→ Entra en Configuración > Permisos del navegador y permite cámara

❌ NotFoundError  
→ No hay cámara en el dispositivo

❌ NotSupportedError
→ Navegador muy antiguo (usa Chrome, Firefox o Safari)
```

---

### En Cordova (App Móvil)
1. Asegúrate de tener instalados:
   ```bash
   cordova plugin add cordova-plugin-camera
   cordova plugin add cordova-plugin-android-permissions
   ```

2. En `config.xml`, verifica que estén los permisos:
   ```xml
   <permission name="android.permission.CAMERA" />
   <permission name="android.permission.INTERNET" />
   ```

3. Compila y despliega:
   ```bash
   cordova build android
   cordova run android
   ```

4. La app pedirá permiso de cámara en el primer inicio
5. Permite el acceso
6. La cámara debe funcionar

---

## 📊 COMPARATIVA: Antes vs Después

| Aspecto | ❌ Antes | ✅ Después |
|---------|---------|-----------|
| **Inicio de cámara** | Auto en DOMContentLoaded | Manual con clic |
| **User Gesture** | ❌ No respetado | ✅ Requerido |
| **Validación permisos nav.** | ❌ Ninguna | ✅ `navigator.permissions.query()` |
| **Permisos Cordova** | ❌ No manejados | ✅ `cordova-plugin-android-permissions` |
| **Detección Cordova** | ❌ No hay | ✅ `isNativeCordova()` |
| **CSP** | ❌ Faltante | ✅ Agregado en HTML |
| **config.xml** | ❌ Vacío | ✅ Permisos completos |
| **Diagnóstico errores** | ❌ Genérico | ✅ Específico por tipo |
| **UI: Botones control** | ❌ Ninguno | ✅ Iniciar/Detener |
| **Fallback cámaras** | ✅ Ya existía | ✅ Mejorado |

---

## 🔗 DEPENDENCIAS REQUERIDAS

### Para Cordova:
```bash
# Instaladas automáticamente:
cordova plugin add cordova-plugin-camera

# Recomendado:
cordova plugin add cordova-plugin-android-permissions
```

### Para Firebase Hosting (Web):
- ✅ Ya usa HTTPS (Firebase lo proporciona)
- ✅ `html5-qrcode` v2.3.8 (ya está en CDN)

---

## 🎯 FLUJO DE EJECUCIÓN

```
1. Usuario abre escanear-qr.html
   ↓
2. Se carga camera.js en DOMContentLoaded
   → No intenta abrir cámara aún
   → Muestra botón "Iniciar Escaneo"
   ↓
3. Usuario hace clic en "Iniciar Escaneo"
   ↓
4. Se llama iniciarCamara()
   ↓
5. Verifica si está en Cordova
   ├─ SÍ → Solicita permisos nativos
   └─ NO → Salta this

6. Verifica permisos del navegador
   ├─ Estado = "denied" → Muestra error
   ├─ Estado = "prompt" → El navegador pide permiso
   └─ Estado = "granted" → Continúa
   ↓
7. Crea instancia Html5Qrcode
   ↓
8. Intenta cámara trasera (environment)
   ├─ Éxito → QR listo para escanear ✅
   └─ Falla → Intenta cámara frontal (user)
   
9. Usuario escanea QR
   ↓
10. Se procesa el token
    ↓
11. Usuario hace clic en "Detener Escaneo" (opcional)
    ↓
12. Se detiene la cámara y se libera recurso
```

---

## ✨ SIGUIENTES PASOS (Opcional)

1. **Mejora de UX:**
   - Agregar indicador de "Cámara activa" (LED rojo)
   - Mostrar fps en tiempo real
   - Animación de enfoque

2. **Mejora de Permisos:**
   - Guardar preferencia de permisos en localStorage
   - Mostrar modal educativo sobre por qué se necesita cámara

3. **Testing:**
   - Probar en múltiples navegadores (Chrome, Firefox, Safari, Edge)
   - Probar en iOS y Android
   - Probar con cámara desconectada

---

## 🆘 DEBUGGING

### Comandos útiles en consola (F12):
```javascript
// Ver si Cordova está disponible
console.log(typeof window.cordova);

// Ver estado de permisos
navigator.permissions.query({name: 'camera'})
  .then(result => console.log(result.state));

// Ver si Html5Qrcode está cargado
console.log(typeof Html5Qrcode);

// Ver dispositivos de entrada
navigator.mediaDevices.enumerateDevices()
  .then(devices => console.table(devices));
```

---

**Creado:** 21 de mayo de 2026  
**Estado:** ✅ Implementado
