/* =========================================================
   Firebase del pannello – progetto "di-sano-borse"
   Queste chiavi NON sono segrete: dicono solo quale progetto usare.
   La protezione vera sta nelle regole (firestore.rules) e nel login.
   ========================================================= */
export const CONFIG = {
  apiKey: "AIzaSyCfif7y9hFUnO-PUd4lei4StEh1m3PGMKo",
  authDomain: "di-sano-borse.firebaseapp.com",
  projectId: "di-sano-borse",
  storageBucket: "di-sano-borse.firebasestorage.app",
  messagingSenderId: "601842870534",
  appId: "1:601842870534:web:1941c98f88e4ce2ed45687"
};

/* UID di chi può usare il pannello: gli stessi di isOwner() in firestore.rules.
   Questo elenco serve solo a mostrare subito un messaggio chiaro: la sicurezza vera è nelle regole. */
export const PROPRIETARI = [
  "ZvKBLhFAacduUbdJpwlMJ5piBdg2", // cliente
  "ZishnnWpR0gzSOD8LVZXB2V58XO2"  // Davide
];

/* Solo per le prove sul computer: http://localhost…/admin/?emulatore usa l'emulatore Firebase, mai il database vero */
export const EMULATORE = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).has('emulatore');
