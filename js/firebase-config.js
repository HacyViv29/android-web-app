// js/firebase-config.js
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.13.0/firebase-app.js";
import { getAuth }        from "https://www.gstatic.com/firebasejs/12.13.0/firebase-auth.js";
import { getFirestore }   from "https://www.gstatic.com/firebasejs/12.13.0/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyAhsCYaWAkhSdN2RL2UfwjGKZe06uTCKOo",
    authDomain: "asistencia-qr-357db.firebaseapp.com",
    databaseURL: "https://asistencia-qr-357db-default-rtdb.firebaseio.com",
    projectId: "asistencia-qr-357db",
    storageBucket: "asistencia-qr-357db.firebasestorage.app",
    messagingSenderId: "1074069659380",
    appId: "1:1074069659380:web:780bb3dac821d6075c88a1"
  };

const app  = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db   = getFirestore(app);

export { auth, db };