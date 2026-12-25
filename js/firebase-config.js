import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-analytics.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getDatabase,
  ref,
  get
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyCOlG75exEbk1vJjx4AqWxQOKDGSL5iTTQ",
  authDomain: "tugas-kelompok-rpl.firebaseapp.com",
  databaseURL: "https://tugas-kelompok-rpl-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "tugas-kelompok-rpl",
  storageBucket: "tugas-kelompok-rpl.firebasestorage.app",
  messagingSenderId: "1004798060744",
  appId: "1:1004798060744:web:086a27d4d3bd60692a9dfd",
  measurementId: "G-0HYWB2QYXP"
};

const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
const auth = getAuth(app);
const db = getDatabase(app);

// Ubah username menjadi email fiktif otomatis
function toEmail(username) {
  return `${username.trim().toLowerCase()}@kelompokrpl.com`;
}

// Fungsi global agar bisa dipanggil dari api.js / app.js
window.firebaseAuth = auth;
window.firebaseDb = db;
window.fbLogin = (username, password) =>
  signInWithEmailAndPassword(auth, toEmail(username), password);
window.fbRegister = (username, password) =>
  createUserWithEmailAndPassword(auth, toEmail(username), password);
window.fbLogout = () => signOut(auth);
window.fbGetUserProfile = async (uid) => {
  const snapshot = await get(ref(db, `users/${uid}`));
  return snapshot.exists() ? snapshot.val() : null;
};
