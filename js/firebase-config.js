import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyCvVUzO2PNVG3NcpUtG7uWUmOvLl95mxLY",
  authDomain: "den-stream-hub.firebaseapp.com",
  projectId: "den-stream-hub",
  storageBucket: "den-stream-hub.firebasestorage.app",
  messagingSenderId: "60896041435",
  appId: "1:60896041435:web:d646a3754178509f812ffe"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

export { auth, db };
