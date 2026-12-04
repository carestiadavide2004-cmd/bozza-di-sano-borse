/* =========================================================
   admin.js – pannello di Di Sano Borse
   Login (Firebase Authentication) e dati (Firestore). Campi spiegati in DATI.md.
   ========================================================= */
import { initializeApp } from './lib/firebase-app.js';
import {
  initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, connectAuthEmulator,
  onAuthStateChanged, signInWithEmailAndPassword, signOut, sendPasswordResetEmail
} from './lib/firebase-auth.js';
import {
  getFirestore, connectFirestoreEmulator, collection, doc, getDoc, onSnapshot, writeBatch, serverTimestamp, deleteField
} from './lib/firebase-firestore.js';
import { CONFIG, PROPRIETARI, EMULATORE } from './firebase-config.js';
import { apri, preparaFoto, miniatura, preparaRitaglio, conCornice } from './foto.js';
import { preparaTesti } from './testi.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const h = (tag, attr = {}, ...figli) => {
  const n = document.createElement(tag);
  for (const k in attr) {
    const v = attr[k];
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k in n && typeof v !== 'string') n[k] = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...figli.flat().filter(x => x != null && x !== false));
  return n;
};

export const STATI = { 'disponibile': 'Disponibile', 'pezzo-unico': 'Pezzo unico', 'venduta': 'Venduta', 'su-ordinazione': 'Su ordinazione', 'altro': 'Altro' };
const nomeStato = b => (b.stato === 'altro' ? b.statoTesto || 'Altro' : STATI[b.stato] || b.stato);
export const MAX_SCENA = 5;
const perOrdine = campo => (a, b) => ((a[campo] || 0) - (b[campo] || 0)) || String(a.nome).localeCompare(String(b.nome), 'it');
export const slug = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'borsa';
const casuale = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ---------- FIREBASE ---------- */
const app = initializeApp(EMULATORE ? { ...CONFIG, projectId: 'demo-di-sano-borse' } : CONFIG);
const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
const db = getFirestore(app);
if (EMULATORE) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  $('[data-emulatore]').hidden = false;
}
const rif = (...p) => doc(db, ...p);

/* ---------- MESSAGGI ---------- */
const avviso = $('[data-avviso]');
const sopra = 'showPopover' in avviso;               // cosi' l'avviso si vede anche sopra le finestre aperte
if (sopra) avviso.setAttribute('popover', 'manual');
let tAvviso;
export function avvisa(testo, errore = false) {
  if (sopra) { try { avviso.hidePopover(); } catch { /* gia' nascosto */ } avviso.showPopover(); }
  avviso.textContent = testo;
  avviso.classList.toggle('avviso--errore', errore);
  avviso.classList.add('su');
  clearTimeout(tAvviso);
  tAvviso = setTimeout(() => avviso.classList.remove('su'), errore ? 6000 : 3200);
}
const ERRORI = {
  'auth/invalid-credential': 'Email o password non corretti.',
  'auth/wrong-password': 'Email o password non corretti.',
  'auth/user-not-found': 'Email o password non corretti.',
  'auth/invalid-email': "L'email non è scritta bene.",
  'auth/missing-password': 'Scrivi la password.',
  'auth/too-many-requests': 'Troppi tentativi. Riprova tra qualche minuto.',
  'auth/network-request-failed': 'Manca la connessione. Controlla la rete e riprova.',
  'auth/user-disabled': 'Questo account è stato disattivato.',
  'permission-denied': 'Permesso negato. Le regole di Firestore sono state pubblicate?',
  'unavailable': 'Database non raggiungibile. Controlla la connessione.',
  'invalid-argument': 'Dati non validi: controlla i campi.',
  'tempo': 'Il database non ha confermato. Controlla la connessione e riprova.',
  'foto/non-immagine': 'Il file scelto non è una foto.',
  'foto/troppo-grande': 'La foto è troppo grande (oltre 50 MB).',
  'foto/illeggibile': 'Questa foto non si apre. Prova a sceglierne un\'altra o a scattarla di nuovo.',
  'foto/piccola': 'La foto è troppo piccola: serve almeno 200 pixel per lato.',
  'foto/pesante': 'La foto resta troppo pesante anche dopo la compressione. Scegline un\'altra.',
  'foto/webp': 'Non riesco a preparare la foto su questo telefono.',
  'scontorno/download': 'Non riesco a scaricare lo scontorno. Controlla la connessione.',
  'scontorno/vuoto': 'Non ho trovato la borsa nella foto. Prova un\'altra foto o usa la foto con la cornice.'
};
export const spiega = e => ERRORI[(e && e.code) || ''] || 'Qualcosa non ha funzionato' + (e && e.code ? ` (${e.code})` : '') + '. Riprova.';
function sbaglio(dove, e) {
  console.error('[pannello]', dove, e);
  avvisa(spiega(e), true);
}
/* una scrittura vale solo quando il server risponde: se non risponde entro 20 secondi lo diciamo */
export function confermato(promessa, ms = 20000) {
  let t;
  return Promise.race([promessa, new Promise((_, no) => { t = setTimeout(() => no({ code: 'tempo' }), ms); })]).finally(() => clearTimeout(t));
}

/* ---------- VISTE ---------- */
const vista = nome => $$('[data-vista]').forEach(v => { v.hidden = v.dataset.vista !== nome; });
let schedaOra = 'borse';
function mostraScheda(nome) {
  schedaOra = nome;
  $$('[data-scheda]').forEach(b => (b.dataset.scheda === nome ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
  $$('[data-pagina]').forEach(p => { p.hidden = p.dataset.pagina !== nome; });
  scrollTo(0, 0);
}
$$('[data-scheda]').forEach(b => b.addEventListener('click', () => mostraScheda(b.dataset.scheda)));

/* ---------- CONFERMA ---------- */
const dConferma = $('[data-conferma]');
export function chiedi({ titolo, testo, si = 'Conferma', pericolo = true }) {
  return new Promise(ok => {
    $('[data-conferma-titolo]').textContent = titolo;
    $('[data-conferma-testo]').textContent = testo;
    const bSi = $('[data-conferma-si]'), bNo = $('[data-conferma-no]');
    bSi.textContent = si;
    bSi.className = 'btn ' + (pericolo ? 'btn--rosso' : 'btn--pieno');
    const fine = v => { bSi.onclick = bNo.onclick = null; dConferma.close(); ok(v); };
    bSi.onclick = () => fine(true);
    bNo.onclick = () => fine(false);
    dConferma.oncancel = e => { e.preventDefault(); fine(false); };
    dConferma.showModal();
    bNo.focus({ preventScroll: true });
  });
}
/* fogli (dialog) a tutto schermo: la pagina sotto sta ferma */
function apriFoglio(d) { document.documentElement.classList.add('fermo'); d.showModal(); $('.foglio-corpo', d).scrollTop = 0; }
function chiudiFoglio(d) { d.close(); if (!$$('dialog.foglio[open]').length) document.documentElement.classList.remove('fermo'); }

/* =========================================================
   LOGIN
   ========================================================= */
const fLogin = $('[data-login]'), errLogin = $('[data-login-errore]');
$('[data-mostra-pw]').addEventListener('click', e => {
  const pw = fLogin.password, vedi = pw.type === 'password';
  pw.type = vedi ? 'text' : 'password';
  e.currentTarget.textContent = vedi ? 'Nascondi' : 'Mostra';
  e.currentTarget.setAttribute('aria-pressed', String(vedi));
});
fLogin.addEventListener('submit', async e => {
  e.preventDefault();
  errLogin.textContent = '';
  const email = fLogin.email.value.trim(), pw = fLogin.password.value;
  if (!email || !pw) { errLogin.textContent = 'Scrivi email e password.'; return; }
  const b = $('[data-login-invio]');
  b.disabled = true; b.textContent = 'Entro…';
  try {
    await signInWithEmailAndPassword(auth, email, pw);
    fLogin.password.value = '';
  } catch (err) { errLogin.textContent = spiega(err); }
  finally { b.disabled = false; b.textContent = 'Entra'; }
});
$('[data-pw-dimenticata]').addEventListener('click', async () => {
  const email = fLogin.email.value.trim();
  if (!email) { errLogin.textContent = 'Scrivi prima la tua email qui sopra.'; return; }
  try {
    await sendPasswordResetEmail(auth, email);
    errLogin.textContent = '';
    avvisa('Ti ho mandato una email per cambiare la password.');
  } catch (err) { errLogin.textContent = spiega(err); }
});
$$('[data-esci]').forEach(b => b.addEventListener('click', () => signOut(auth)));

/* =========================================================
   DATI (aggiornati in tempo reale)
   ========================================================= */
export const D = { borse: [], tipi: [], contatti: {}, testi: {}, pronto: { borse: false, tipi: false, contatti: false } };
let ascolti = [];
const borsa = id => D.borse.find(b => b.id === id);
const tipo = id => D.tipi.find(t => t.id === id);
const inScena = () => D.borse.filter(b => b.inScena).sort(perOrdine('ordineScena'));

function ascolta() {
  ascolti.forEach(f => f());
  const errore = e => sbaglio('lettura', e);
  ascolti = [
    onSnapshot(collection(db, 'borse'), s => {
      D.borse = s.docs.map(d => ({ id: d.id, ...d.data() })).sort(perOrdine('ordine'));
      D.pronto.borse = true; disegna();
    }, errore),
    onSnapshot(collection(db, 'tipi'), s => {
      D.tipi = s.docs.map(d => ({ id: d.id, ...d.data() })).sort(perOrdine('ordine'));
      D.pronto.tipi = true; disegna();
    }, errore),
    onSnapshot(rif('impostazioni', 'contatti'), s => {
      D.contatti = s.exists() ? s.data() : {};
      D.pronto.contatti = true; disegnaContatti();
    }, errore),
    onSnapshot(rif('impostazioni', 'testi'), s => {
      D.testi = s.exists() ? s.data() : {};
      disegnaTesti(D.testi);
    }, errore)
  ];
}

onAuthStateChanged(auth, u => {
  if (!u) { ascolti.forEach(f => f()); ascolti = []; vista('login'); return; }
  if (!PROPRIETARI.includes(u.uid)) { vista('vietato'); return; }
  vista('app');
  ascolta();
});

/* cambia l'ordine: scambia due elementi e rinumera solo quelli che cambiano */
async function sposta(collezione, lista, i, verso, campo) {
  const j = i + verso;
  if (j < 0 || j >= lista.length) return;
  const nuova = lista.slice();
  [nuova[i], nuova[j]] = [nuova[j], nuova[i]];
  const b = writeBatch(db);
  let n = 0;
  nuova.forEach((x, k) => { if (x[campo] !== k + 1) { b.update(rif(collezione, x.id), { [campo]: k + 1 }); n++; } });
  if (!n) return;
  try { await confermato(b.commit()); } catch (e) { sbaglio('ordine', e); }
}

/* =========================================================
   ELENCO DELLE BORSE
   ========================================================= */
const prezzoTesto = p => (p == null ? 'Prezzo su richiesta' : p.toLocaleString('it-IT', { minimumFractionDigits: p % 1 ? 2 : 0, maximumFractionDigits: 2 }) + ' €');
const frecce = (lista, i, collezione, campo, nome) => h('span', { class: 'frecce' },
  h('button', { type: 'button', class: 'freccia', 'aria-label': `Sposta su ${nome}`, disabled: i === 0, onclick: () => sposta(collezione, lista, i, -1, campo) }, '↑'),
  h('button', { type: 'button', class: 'freccia', 'aria-label': `Sposta giù ${nome}`, disabled: i === lista.length - 1, onclick: () => sposta(collezione, lista, i, 1, campo) }, '↓'));

function disegna() {
  if (!D.pronto.borse || !D.pronto.tipi) return;
  disegnaBorse(); disegnaScena(); disegnaTipi();
}

function disegnaBorse() {
  const ul = $('[data-borse]');
  $('[data-borse-vuoto]').hidden = D.borse.length > 0;
  ul.replaceChildren(...D.borse.map((b, i) => h('li', { class: 'riga' + (b.nascosta ? ' riga--nascosta' : '') },
    h('button', { type: 'button', class: 'riga-apri', onclick: () => apriModulo(b.id) },
      h('img', { src: b.miniatura, alt: '', width: 64, height: 64, loading: 'lazy' }),
      h('span', { class: 'riga-testo' },
        h('strong', {}, b.nome),
        h('span', {}, [(tipo(b.tipo) || {}).nome, b.stato === 'venduta' ? null : prezzoTesto(b.prezzo)].filter(Boolean).join(' · ')),
        h('span', { class: 'etichette' },
          h('span', { class: 'etichetta etichetta--' + b.stato }, nomeStato(b)),
          b.nascosta ? h('span', { class: 'etichetta etichetta--nascosta' }, 'Nascosta') : null,
          b.inScena ? h('span', { class: 'etichetta etichetta--scena' }, 'In scena') : null))),
    frecce(D.borse, i, 'borse', 'ordine', b.nome))));
}

/* =========================================================
   SCHEDA DELLA BORSA (aggiungi / modifica)
   ========================================================= */
const dModulo = $('[data-modulo-borsa]'), fBorsa = $('[data-borsa]'), errModulo = $('[data-modulo-errore]');
const cacheFoto = new Map();                         // id foto -> data URL (gia' scaricate)
async function datiFoto(id) {
  if (!cacheFoto.has(id)) {
    const s = await getDoc(rif('foto', id));
    if (!s.exists()) throw { code: 'not-found' };
    cacheFoto.set(id, s.data().dati);
  }
  return cacheFoto.get(id);
}
let M = null;                                        // borsa in modifica
let sporco = false;

function apriModulo(id) {
  const b = id ? borsa(id) : null;
  if (!D.tipi.length) { avvisa('Prima crea almeno un tipo (scheda «Tipi»).', true); mostraScheda('tipi'); return; }
  M = {
    id: b ? b.id : null,
    originale: b,
    foto: b ? b.foto.map((f, k) => ({ ...f, src: k === 0 ? b.miniatura : null })) : [],
    lavori: 0
  };
  $('[data-modulo-titolo]').textContent = b ? b.nome : 'Nuova borsa';
  const sel = $('[data-tipo]');
  sel.replaceChildren(...D.tipi.map(t => h('option', { value: t.id }, t.nome)));
  fBorsa.nome.value = b ? b.nome : '';
  sel.value = b ? b.tipo : D.tipi[0].id;
  fBorsa.colore.value = b ? b.colore : '';
  fBorsa.descrizione.value = b ? b.descrizione : '';
  fBorsa.prezzo.value = b && b.prezzo != null ? String(b.prezzo).replace('.', ',') : '';
  $$('[name="stato"]', fBorsa).forEach(r => { r.checked = r.value === (b ? b.stato : 'disponibile'); });
  fBorsa.statoTesto.value = b && b.stato === 'altro' ? b.statoTesto || '' : '';
  mostraStatoAltro();
  fBorsa.visibile.checked = b ? !b.nascosta : true;
  $('[data-elimina-borsa]').hidden = !b;
  errModulo.textContent = '';
  sporco = false;
  disegnaFoto();
  apriFoglio(dModulo);
  /* le altre foto si scaricano adesso, una per documento */
  M.foto.forEach(async f => {
    if (f.src) return;
    try { f.src = await datiFoto(f.id); disegnaFoto(); } catch (e) { console.warn('foto', f.id, e); }
  });
}
fBorsa.addEventListener('input', () => { sporco = true; });

/* stato scritto a mano: il campo compare solo con "Altro", e sotto ci sono quelli gia' usati */
function mostraStatoAltro() {
  const altro = fBorsa.stato.value === 'altro';
  $('[data-stato-altro]').hidden = !altro;
  const usati = [...new Set(D.borse.filter(b => b.stato === 'altro' && b.statoTesto).map(b => b.statoTesto.trim()))]
    .sort((a, b) => a.localeCompare(b, 'it'));
  $('[data-stati-usati]').hidden = !altro || !usati.length;
  $('[data-stati-usati-elenco]').replaceChildren(...usati.map(t => h('button', {
    type: 'button', class: 'suggerimento', 'aria-pressed': String(fBorsa.statoTesto.value.trim() === t),
    onclick: () => { fBorsa.statoTesto.value = t; sporco = true; mostraStatoAltro(); }
  }, t)));
}
$$('[name="stato"]', fBorsa).forEach(r => r.addEventListener('change', mostraStatoAltro));
fBorsa.statoTesto.addEventListener('input', () => $$('.suggerimento', fBorsa).forEach(s => s.setAttribute('aria-pressed', String(s.textContent === fBorsa.statoTesto.value.trim()))));
$('[data-nuova-borsa]').addEventListener('click', () => apriModulo(null));

function disegnaFoto() {
  const ol = $('[data-foto]');
  ol.replaceChildren(...M.foto.map((f, i) => h('li', { class: 'foto' + (f.carica ? ' foto--carica' : '') },
    f.src ? h('img', { src: f.src, alt: `Foto ${i + 1}` }) : h('span', { class: 'rotella' }),
    i === 0 ? h('span', { class: 'foto-prima' }, 'Catalogo') : null,
    f.carica ? null : h('span', { class: 'foto-azioni' },
      h('button', { type: 'button', 'aria-label': `Sposta prima la foto ${i + 1}`, disabled: i === 0, onclick: () => { muovi(i, -1); } }, '←'),
      h('button', { type: 'button', 'aria-label': `Sposta dopo la foto ${i + 1}`, disabled: i === M.foto.length - 1, onclick: () => { muovi(i, 1); } }, '→'),
      h('button', { type: 'button', class: 'via', 'aria-label': `Togli la foto ${i + 1}`, onclick: () => { M.foto.splice(i, 1); sporco = true; disegnaFoto(); } }, '×')))));
  $('[data-carica-foto]').hidden = M.foto.length >= 4;
}
function muovi(i, v) {
  const j = i + v;
  [M.foto[i], M.foto[j]] = [M.foto[j], M.foto[i]];
  sporco = true;
  disegnaFoto();
}
$('[data-file]').addEventListener('change', async e => {
  const files = [...e.target.files].slice(0, 4 - M.foto.length);
  e.target.value = '';
  if (!files.length) return;
  sporco = true;
  const nuove = files.map(() => ({ id: 'f-' + casuale(), carica: true, src: null }));
  M.foto.push(...nuove);
  disegnaFoto();
  for (let k = 0; k < files.length; k++) {
    const f = nuove[k];
    M.lavori++;
    try {
      const { grande } = await preparaFoto(files[k]);
      Object.assign(f, { nuova: grande, larga: grande.larga, alta: grande.alta, src: grande.dati, carica: false });
      cacheFoto.set(f.id, grande.dati);
    } catch (err) {
      M.foto.splice(M.foto.indexOf(f), 1);
      sbaglio('foto', err);
    } finally { M.lavori--; }
    disegnaFoto();
  }
});

function leggiPrezzo(t) {
  t = t.replace(/€|eur(o)?/gi, '').replace(/\s/g, '');
  if (!t) return null;
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(t)) t = t.replace(/\./g, '');   // 1.200,50
  t = t.replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return NaN;
  return Number(t);
}

fBorsa.addEventListener('submit', async e => {
  e.preventDefault();
  errModulo.textContent = '';
  if (M.lavori) { errModulo.textContent = 'Aspetta: sto ancora preparando le foto.'; return; }
  const nome = fBorsa.nome.value.trim().replace(/\s+/g, ' ');
  const prezzo = leggiPrezzo(fBorsa.prezzo.value);
  if (!M.foto.length) { errModulo.textContent = 'Aggiungi almeno una foto.'; return; }
  if (!nome) { errModulo.textContent = 'Scrivi il nome della borsa.'; fBorsa.nome.focus({ preventScroll: true }); return; }
  if (fBorsa.descrizione.value.trim().length > 3000) { errModulo.textContent = 'La descrizione è troppo lunga: il massimo è 3000 caratteri.'; return; }
  const statoTesto = fBorsa.statoTesto.value.trim().replace(/\s+/g, ' ').slice(0, 30);
  if (fBorsa.stato.value === 'altro' && !statoTesto) { errModulo.textContent = 'Scrivi lo stato nel campo «Il tuo stato», oppure scegline uno dei pulsanti.'; fBorsa.statoTesto.focus({ preventScroll: true }); return; }
  if (Number.isNaN(prezzo)) { errModulo.textContent = 'Il prezzo va scritto solo con numeri, per esempio 45 oppure 45,50.'; return; }
  const bottone = $('[data-salva-borsa]');
  bottone.disabled = true; bottone.textContent = 'Salvo…';
  try {
    const o = M.originale;
    const id = o ? o.id : nuovoId(nome);
    const b = writeBatch(db);
    for (const f of M.foto) {
      if (f.nuova) b.set(rif('foto', f.id), { borsa: id, dati: f.nuova.dati, larga: f.larga, alta: f.alta, modificata: serverTimestamp() });
    }
    for (const v of (o ? o.foto : [])) if (!M.foto.some(f => f.id === v.id)) b.delete(rif('foto', v.id));
    const primaCambia = !o || o.foto[0].id !== M.foto[0].id;
    let mini = o && o.miniatura;
    if (primaCambia) {
      const img = await apri(await datiFoto(M.foto[0].id));
      mini = (await miniatura(img)).dati;
    }
    const dati = {
      nome,
      tipo: fBorsa.tipo.value,
      colore: fBorsa.colore.value.trim(),
      descrizione: fBorsa.descrizione.value.trim().replace(/\n{2,}/g, '\n'),
      prezzo,
      stato: fBorsa.stato.value,
      ...(fBorsa.stato.value === 'altro' ? { statoTesto } : {}),
      nascosta: !fBorsa.visibile.checked,
      foto: M.foto.map(f => ({ id: f.id, larga: f.larga, alta: f.alta })),
      miniatura: mini,
      modificata: serverTimestamp()
    };
    if (o) {
      if (primaCambia) Object.assign(dati, { fotoSito: deleteField(), fuoco: deleteField(), zoom: deleteField(), alt: deleteField() });
      if (dati.stato !== 'altro') dati.statoTesto = deleteField();
      b.update(rif('borse', id), dati);
    } else {
      b.set(rif('borse', id), {
        ...dati, ordine: D.borse.reduce((m, x) => Math.max(m, x.ordine || 0), 0) + 1,
        inScena: false, ordineScena: 0, didascalie: [], creata: serverTimestamp()
      });
    }
    await confermato(b.commit(), 40000);
    M.foto.forEach(f => { delete f.nuova; });
    sporco = false;
    chiudiFoglio(dModulo);
    avvisa(o ? 'Borsa salvata.' : 'Borsa aggiunta al catalogo.');
  } catch (err) {
    errModulo.textContent = spiega(err);
    console.error('[pannello] salva borsa', err);
  } finally { bottone.disabled = false; bottone.textContent = 'Salva'; }
});
function nuovoId(nome) {
  const base = slug(nome);
  let id = base, n = 2;
  while (borsa(id)) id = `${base}-${n++}`;
  return id;
}

async function chiudiModulo() {
  if (sporco && !(await chiedi({ titolo: 'Uscire senza salvare?', testo: 'Le modifiche a questa borsa andranno perse.', si: 'Esci senza salvare' }))) return;
  chiudiFoglio(dModulo);
}
$('[data-chiudi-modulo]').addEventListener('click', chiudiModulo);
dModulo.addEventListener('cancel', e => { e.preventDefault(); chiudiModulo(); });

$('[data-elimina-borsa]').addEventListener('click', async () => {
  const o = M.originale;
  const ok = await chiedi({ titolo: `Eliminare «${o.nome}»?`, testo: 'La borsa sparisce dal sito e dal pannello, con tutte le sue foto. Non si può annullare. Se vuoi solo toglierla per un po\', spegni «Mostra sul sito».', si: 'Elimina' });
  if (!ok) return;
  try {
    const b = writeBatch(db);
    b.delete(rif('borse', o.id));
    o.foto.forEach(f => b.delete(rif('foto', f.id)));
    b.delete(rif('ritagli', o.id));
    await confermato(b.commit());
    sporco = false;
    chiudiFoglio(dModulo);
    avvisa('Borsa eliminata.');
  } catch (e) { sbaglio('elimina', e); }
});

/* =========================================================
   IN SCENA
   ========================================================= */
const cacheRitagli = new Map();
async function datiRitaglio(id) {
  if (!cacheRitagli.has(id)) {
    const s = await getDoc(rif('ritagli', id));
    cacheRitagli.set(id, s.exists() ? s.data() : null);
  }
  return cacheRitagli.get(id);
}

function disegnaScena() {
  const scena = inScena(), piena = scena.length >= MAX_SCENA;
  $('[data-scena-conta]').textContent = `${scena.length} di ${MAX_SCENA} in scena`;
  $('[data-scena-piena]').hidden = !piena;
  $('[data-scena]').replaceChildren(...scena.map((b, i) => {
    const img = h('img', { alt: '', width: 120, height: 120 });
    datiRitaglio(b.id).then(r => { if (r) img.src = r.dati; }).catch(() => {});
    const n = (b.didascalie || []).length;
    return h('li', { class: 'riga riga--scena' },
      h('span', { class: 'ritaglio' + (b.ritaglio === 'cornice' ? ' ritaglio--cornice' : '') }, img, h('span', { class: 'scena-num' }, String(i + 1))),
      h('span', { class: 'riga-testo' },
        h('strong', {}, b.nome),
        h('span', {}, b.ritaglio === 'cornice' ? 'Foto con la cornice' : 'Scontornata'),
        b.nascosta ? h('span', { class: 'attenzione' }, 'È nascosta: sul sito non compare.') : null),
      frecce(scena, i, 'borse', 'ordineScena', b.nome),
      h('span', { class: 'scena-sotto' },
        h('button', { type: 'button', class: 'btn btn--chiaro btn--piccolo', onclick: () => apriScontorno(b.id) }, b.ritaglio === 'cornice' ? 'Scontorna' : 'Rifai scontorno'),
        h('button', { type: 'button', class: 'btn btn--chiaro btn--piccolo', onclick: () => apriDidascalie(b.id) }, n ? `Didascalie (${n})` : 'Aggiungi didascalie'),
        interruttore(b, true)));
  }));
  const altre = D.borse.filter(b => !b.inScena);
  $('[data-scena-altre]').replaceChildren(...altre.map(b => h('li', { class: 'riga riga--altra' },
    h('img', { src: b.miniatura, alt: '', width: 64, height: 64, loading: 'lazy' }),
    h('span', { class: 'riga-testo' }, h('strong', {}, b.nome), b.nascosta ? h('span', {}, 'Nascosta') : null),
    interruttore(b, false, piena))));
}
function interruttore(b, acceso, bloccato = false) {
  const inp = h('input', { type: 'checkbox', checked: acceso, disabled: bloccato, onchange: e => cambiaScena(b.id, e.target) });
  return h('label', { class: 'interruttore interruttore--piccolo' }, inp, h('span', { class: 'interruttore-segno', 'aria-hidden': 'true' }), h('span', {}, h('b', {}, 'In scena')));
}
async function cambiaScena(id, casella) {
  const b = borsa(id);
  if (casella.checked) {
    if (inScena().length >= MAX_SCENA) { casella.checked = false; avvisa('Ci sono già 5 borse in scena.', true); return; }
    if (!b.ritaglio) { casella.checked = false; apriScontorno(id, true); return; }   // serve prima il ritaglio
  }
  const ordineScena = casella.checked ? inScena().reduce((m, x) => Math.max(m, x.ordineScena || 0), 0) + 1 : 0;
  casella.disabled = true;
  try {
    const w = writeBatch(db);
    w.update(rif('borse', id), { inScena: casella.checked, ordineScena });
    await confermato(w.commit());
    avvisa(casella.checked ? `«${b.nome}» è in scena.` : `«${b.nome}» non è più in scena.`);
  } catch (e) { casella.checked = !casella.checked; sbaglio('scena', e); }
  finally { casella.disabled = false; }
}

/* ---------- SCONTORNO ---------- */
const dScont = $('[data-scontorno]'), imgScont = $('[data-scontorno-img]'), errScont = $('[data-scontorno-errore]');
const S = { id: null, mettiInScena: false, foto: 0, img: null, pronto: null, tipo: null, occupato: false };
function lavoro(on, testo = '', frazione = 0) {
  $('[data-lavoro]').hidden = !on;
  $('[data-lavoro-testo]').textContent = testo;
  $('[data-lavoro-barra]').style.transform = `scaleX(${frazione})`;
}
function bottoniScontorno() {
  const fatto = !!S.pronto;
  $('[data-fai-scontorno]').hidden = fatto && S.tipo === 'scontornato';
  $('[data-fai-scontorno]').textContent = S.tipo === 'cornice' ? 'Prova lo scontorno' : 'Scontorna';
  $('[data-conferma-ritaglio]').hidden = !fatto;
  $('[data-usa-cornice]').hidden = fatto && S.tipo === 'cornice';
  $$('[data-fai-scontorno], [data-usa-cornice], [data-conferma-ritaglio]').forEach(b => { b.disabled = S.occupato; });
  $('[data-palcoscenico]').classList.toggle('palcoscenico--fatto', fatto);
}
async function apriScontorno(id, mettiInScena = false) {
  const b = borsa(id);
  Object.assign(S, { id, mettiInScena, foto: 0, img: null, pronto: null, tipo: null, occupato: false });
  $('[data-scontorno-nome]').textContent = b.nome + (mettiInScena ? ': prima di metterla in scena serve la borsa senza sfondo.' : '');
  errScont.textContent = '';
  lavoro(false);
  const scelta = $('[data-scontorno-foto]');
  scelta.hidden = b.foto.length < 2;
  scelta.replaceChildren(...b.foto.map((f, i) => {
    const img = h('img', { alt: `Foto ${i + 1}` });
    datiFoto(f.id).then(src => { img.src = src; }).catch(() => {});
    return h('button', { type: 'button', class: 'scegli', 'aria-pressed': String(i === 0), onclick: () => scegliFoto(i) }, img);
  }));
  bottoniScontorno();
  apriFoglio(dScont);
  await scegliFoto(0);
}
async function scegliFoto(i) {
  if (S.occupato) return;
  const b = borsa(S.id);
  S.foto = i; S.pronto = null; S.tipo = null;
  $$('.scegli', dScont).forEach((x, k) => x.setAttribute('aria-pressed', String(k === i)));
  imgScont.removeAttribute('src');
  bottoniScontorno();
  try {
    lavoro(true, 'Apro la foto…', 0);
    S.img = await apri(await datiFoto(b.foto[i].id));
    imgScont.src = S.img.src;
    lavoro(false);
  } catch (e) { lavoro(false); errScont.textContent = spiega(e); }
}
$('[data-fai-scontorno]').addEventListener('click', async () => {
  if (!S.img || S.occupato) return;
  S.occupato = true; errScont.textContent = '';
  bottoniScontorno();
  try {
    lavoro(true, 'Preparo lo scontorno…', 0);
    const { scontorna } = await import('./scontorno.js');
    const r = await scontorna(S.img, (f, t) => lavoro(true, t, f));
    lavoro(true, 'Preparo l\'anteprima…', 1);
    S.pronto = await preparaRitaglio(r.tela);
    S.tipo = 'scontornato';
    imgScont.src = S.pronto.dati;
    $('[data-scontorno-aiuto]').textContent = 'Ecco la borsa senza sfondo. Se va bene salvala; se si è perso un pezzo o è rimasto qualcosa in più, usa la foto con la cornice.';
  } catch (e) {
    console.error('[pannello] scontorno', e);
    errScont.textContent = e && e.code ? spiega(e) : 'Lo scontorno non è riuscito su questo telefono. Puoi usare la foto con la cornice.';
  } finally { S.occupato = false; lavoro(false); bottoniScontorno(); }
});
$('[data-usa-cornice]').addEventListener('click', async () => {
  if (!S.img || S.occupato) return;
  S.occupato = true; errScont.textContent = '';
  bottoniScontorno();
  try {
    S.pronto = await preparaRitaglio(conCornice(S.img));
    S.tipo = 'cornice';
    imgScont.src = S.pronto.dati;
    $('[data-scontorno-aiuto]').textContent = 'Ecco la foto con la cornice. Se va bene salvala.';
  } catch (e) { errScont.textContent = spiega(e); }
  finally { S.occupato = false; bottoniScontorno(); }
});
$('[data-conferma-ritaglio]').addEventListener('click', async () => {
  if (!S.pronto || S.occupato) return;
  const b = borsa(S.id);
  S.occupato = true; bottoniScontorno();
  const bt = $('[data-conferma-ritaglio]');
  bt.textContent = 'Salvo…';
  try {
    const w = writeBatch(db);
    w.set(rif('ritagli', b.id), { dati: S.pronto.dati, larga: S.pronto.larga, alta: S.pronto.alta, modificata: serverTimestamp() });
    const cambi = {
      ritaglio: S.tipo, ritaglioSito: deleteField(),
      /* i punti delle didascalie restano; la posizione delle scritte torna automatica */
      didascalie: (b.didascalie || []).map(d => ({ testo: d.testo, x: d.x, y: d.y })),
      modificata: serverTimestamp()
    };
    if (S.mettiInScena && !b.inScena) {
      if (inScena().length >= MAX_SCENA) throw { code: 'piena' };
      Object.assign(cambi, { inScena: true, ordineScena: inScena().reduce((m, x) => Math.max(m, x.ordineScena || 0), 0) + 1 });
    }
    w.update(rif('borse', b.id), cambi);
    await confermato(w.commit(), 30000);
    cacheRitagli.set(b.id, { dati: S.pronto.dati, larga: S.pronto.larga, alta: S.pronto.alta });
    chiudiFoglio(dScont);
    avvisa(S.mettiInScena ? `«${b.nome}» è in scena. Ora puoi aggiungere le didascalie.` : 'Ritaglio salvato. Controlla le didascalie.');
    disegnaScena();
  } catch (e) {
    errScont.textContent = e && e.code === 'piena' ? 'Ci sono già 5 borse in scena.' : spiega(e);
  } finally { S.occupato = false; bt.textContent = 'Va bene, salva'; bottoniScontorno(); }
});
const chiudiScontorno = () => { if (!S.occupato) chiudiFoglio(dScont); };
$('[data-chiudi-scontorno]').addEventListener('click', chiudiScontorno);
dScont.addEventListener('cancel', e => { e.preventDefault(); chiudiScontorno(); });

/* ---------- DIDASCALIE ---------- */
const dDid = $('[data-didascalie]'), tocca = $('[data-tocca]'), errDid = $('[data-didascalie-errore]');
const C = { id: null, elenco: [], attiva: -1 };
async function apriDidascalie(id) {
  const b = borsa(id);
  C.id = id;
  C.elenco = (b.didascalie || []).map(d => ({ ...d, testo: d.testo.replace(/\|/g, ' ') }));
  C.attiva = C.elenco.length ? 0 : -1;
  errDid.textContent = '';
  const img = $('[data-didascalie-img]');
  img.removeAttribute('src');
  disegnaDidascalie();
  apriFoglio(dDid);
  try {
    const r = await datiRitaglio(id);
    if (r) img.src = r.dati;
  } catch (e) { errDid.textContent = spiega(e); }
}
function disegnaDidascalie() {
  $$('.punto', tocca).forEach(p => p.remove());
  C.elenco.forEach((d, i) => {
    if (d.x == null) return;
    tocca.append(h('span', { class: 'punto' + (i === C.attiva ? ' punto--attivo' : ''), style: `left:${d.x}%;top:${d.y}%` }, String(i + 1)));
  });
  $('[data-didascalie-elenco]').replaceChildren(...C.elenco.map((d, i) => {
    const input = h('input', { type: 'text', maxlength: 30, value: d.testo, placeholder: 'Esempio: Manico intrecciato', 'aria-label': `Testo della didascalia ${i + 1}`,
      oninput: e => { d.testo = e.target.value; }, onfocus: () => { if (C.attiva !== i) { C.attiva = i; segnaAttiva(); } } });
    return h('li', { class: 'didascalia' + (i === C.attiva ? ' didascalia--attiva' : ''), onclick: e => { if (e.target.tagName !== 'BUTTON' && C.attiva !== i) { C.attiva = i; segnaAttiva(); } } },
      h('span', { class: 'punto punto--elenco' }, String(i + 1)),
      h('span', { class: 'didascalia-campo' }, input,
        h('small', {}, d.x == null ? 'Tocca la foto nel punto del dettaglio.' : 'Per spostare il punto, tocca un altro punto della foto.')),
      h('button', { type: 'button', class: 'link link--rosso', onclick: () => { C.elenco.splice(i, 1); C.attiva = C.elenco.length - 1; disegnaDidascalie(); } }, 'Togli'));
  }));
  $('[data-aggiungi-didascalia]').hidden = C.elenco.length >= 2;
}
function segnaAttiva() {
  $$('.didascalia', dDid).forEach((li, k) => li.classList.toggle('didascalia--attiva', k === C.attiva));
  $$('.punto:not(.punto--elenco)', tocca).forEach(p => p.classList.toggle('punto--attivo', Number(p.textContent) - 1 === C.attiva));
}
tocca.addEventListener('click', e => {
  const img = $('img', tocca);
  if (!img.src) return;
  const r = img.getBoundingClientRect();
  const x = Math.round(Math.min(100, Math.max(0, (e.clientX - r.left) / r.width * 100)) * 10) / 10;
  const y = Math.round(Math.min(100, Math.max(0, (e.clientY - r.top) / r.height * 100)) * 10) / 10;
  if (C.attiva < 0) {
    if (C.elenco.length >= 2) return;
    C.elenco.push({ testo: '', x, y });
    C.attiva = C.elenco.length - 1;
  } else {
    const d = C.elenco[C.attiva];
    C.elenco[C.attiva] = { testo: d.testo, x, y };            // punto nuovo: la scritta si sistema da sola
  }
  disegnaDidascalie();
});
$('[data-aggiungi-didascalia]').addEventListener('click', () => {
  if (C.elenco.length >= 2) return;
  C.elenco.push({ testo: '', x: null, y: null });
  C.attiva = C.elenco.length - 1;
  disegnaDidascalie();
});
$('[data-salva-didascalie]').addEventListener('click', async () => {
  errDid.textContent = '';
  const pronte = C.elenco.filter(d => d.testo.trim() || d.x != null);
  for (const d of pronte) {
    if (!d.testo.trim()) { errDid.textContent = 'Scrivi il testo di ogni didascalia (o toglila).'; return; }
    if (d.x == null) { errDid.textContent = `Tocca la foto per scegliere il punto di «${d.testo.trim()}».`; return; }
  }
  const b = borsa(C.id), vecchie = b.didascalie || [];
  const didascalie = pronte.map(d => {
    const testo = d.testo.trim().replace(/\s+/g, ' ').slice(0, 40);
    const v = vecchie.find(x => x.x === d.x && x.y === d.y);
    /* se il punto e' lo stesso di una didascalia importata, tengo la posizione della scritta decisa a mano */
    return v && 'tx' in v ? { ...v, testo: v.testo.replace(/\|/g, ' ') === testo ? v.testo : testo } : { testo, x: d.x, y: d.y };
  });
  try {
    const w = writeBatch(db);
    w.update(rif('borse', C.id), { didascalie, modificata: serverTimestamp() });
    await confermato(w.commit());
    chiudiFoglio(dDid);
    avvisa('Didascalie salvate.');
  } catch (e) { errDid.textContent = spiega(e); }
});
$('[data-chiudi-didascalie]').addEventListener('click', () => chiudiFoglio(dDid));
dDid.addEventListener('cancel', e => { e.preventDefault(); chiudiFoglio(dDid); });

/* =========================================================
   TIPI
   ========================================================= */
function disegnaTipi() {
  const usati = id => D.borse.filter(b => b.tipo === id).length;
  $('[data-tipi]').replaceChildren(...D.tipi.map((t, i) => {
    const n = usati(t.id);
    const li = h('li', { class: 'riga riga--tipo' });
    const normale = () => li.replaceChildren(
      h('span', { class: 'riga-testo' }, h('strong', {}, t.nome), h('span', {}, n === 1 ? '1 borsa' : `${n} borse`)),
      h('span', { class: 'azioni' },
        h('button', { type: 'button', class: 'btn btn--chiaro btn--piccolo', onclick: rinomina }, 'Rinomina'),
        h('button', { type: 'button', class: 'btn btn--chiaro btn--piccolo', disabled: n > 0, title: n ? 'Prima cambia il tipo di queste borse' : null, onclick: () => eliminaTipo(t) }, 'Elimina')),
      frecce(D.tipi, i, 'tipi', 'ordine', t.nome));
    const rinomina = () => {
      const inp = h('input', { type: 'text', maxlength: 40, value: t.nome, 'aria-label': `Nuovo nome per ${t.nome}` });
      li.replaceChildren(h('form', { class: 'rinomina', onsubmit: async e => {
        e.preventDefault();
        const nome = inp.value.trim().replace(/\s+/g, ' ');
        if (!nome) return;
        if (D.tipi.some(x => x.id !== t.id && x.nome.toLowerCase() === nome.toLowerCase())) { avvisa('Esiste già un tipo con questo nome.', true); return; }
        try {
          const w = writeBatch(db);
          w.update(rif('tipi', t.id), { nome });
          await confermato(w.commit());
          avvisa('Tipo rinominato.');
        } catch (err) { sbaglio('rinomina', err); normale(); }
      } }, inp, h('button', { class: 'btn btn--pieno btn--piccolo', type: 'submit' }, 'Salva'),
        h('button', { class: 'btn btn--chiaro btn--piccolo', type: 'button', onclick: normale }, 'Annulla')));
      inp.focus({ preventScroll: true });
    };
    normale();
    return li;
  }));
}
async function eliminaTipo(t) {
  if (D.borse.some(b => b.tipo === t.id)) { avvisa('Questo tipo è usato da qualche borsa.', true); return; }
  if (!(await chiedi({ titolo: `Eliminare il tipo «${t.nome}»?`, testo: 'Sparisce anche il filtro dal catalogo.', si: 'Elimina' }))) return;
  try {
    const w = writeBatch(db);
    w.delete(rif('tipi', t.id));
    await confermato(w.commit());
    avvisa('Tipo eliminato.');
  } catch (e) { sbaglio('elimina tipo', e); }
}
$('[data-nuovo-tipo]').addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.currentTarget, nome = f.nome.value.trim().replace(/\s+/g, ' ');
  if (!nome) return;
  if (D.tipi.some(x => x.nome.toLowerCase() === nome.toLowerCase())) { avvisa('Esiste già un tipo con questo nome.', true); return; }
  let id = slug(nome), k = 2;
  while (tipo(id)) id = `${slug(nome)}-${k++}`;
  try {
    const w = writeBatch(db);
    w.set(rif('tipi', id), { nome, ordine: D.tipi.reduce((m, x) => Math.max(m, x.ordine || 0), 0) + 1 });
    await confermato(w.commit());
    f.reset();
    avvisa(`Tipo «${nome}» aggiunto.`);
  } catch (err) { sbaglio('nuovo tipo', err); }
});

/* =========================================================
   CONTATTI
   ========================================================= */
const fCont = $('[data-contatti]'), errCont = $('[data-contatti-errore]');
let contattiToccati = false;
fCont.addEventListener('input', () => { contattiToccati = true; });
function disegnaContatti() {
  if (contattiToccati) return;
  const w = D.contatti.whatsapp || '';
  fCont.whatsapp.value = w.startsWith('39') && w.length > 10 ? w.slice(2).replace(/^(\d{3})(\d{3})(\d+)$/, '$1 $2 $3') : w;
  fCont.instagram.value = D.contatti.instagram || '';
}
export function leggiWhatsapp(t) {
  let n = String(t).replace(/[^\d+]/g, '');
  if (!n) return '';
  if (n.startsWith('+')) n = n.slice(1);
  else if (n.startsWith('00')) n = n.slice(2);
  else if (!(n.startsWith('39') && n.length >= 11)) n = '39' + n;
  return /^\d{8,15}$/.test(n) ? n : null;
}
export function leggiInstagram(t) {
  t = String(t).trim();
  if (!t) return '';
  const m = /^(?:https?:\/\/)?(?:www\.)?instagram\.com\/([A-Za-z0-9._]{1,30})\/?/i.exec(t) || /^@?([A-Za-z0-9._]{1,30})$/.exec(t);
  return m ? `https://www.instagram.com/${m[1]}` : null;
}
fCont.addEventListener('submit', async e => {
  e.preventDefault();
  errCont.textContent = '';
  const whatsapp = leggiWhatsapp(fCont.whatsapp.value), instagram = leggiInstagram(fCont.instagram.value);
  if (whatsapp === null) { errCont.textContent = 'Il numero WhatsApp non sembra giusto: scrivi solo le cifre, per esempio 351 234 5678.'; return; }
  if (instagram === null) { errCont.textContent = 'Instagram: scrivi il nome del profilo (per esempio @nomeprofilo) o il suo link.'; return; }
  try {
    const w = writeBatch(db);
    w.set(rif('impostazioni', 'contatti'), { whatsapp, instagram, modificata: serverTimestamp() });
    await confermato(w.commit());
    contattiToccati = false;
    disegnaContatti();
    avvisa('Contatti salvati.');
  } catch (err) { errCont.textContent = spiega(err); }
});

/* =========================================================
   TESTI DELLE SEZIONI (codice in testi.js)
   ========================================================= */
const disegnaTesti = preparaTesti({
  h, form: $('[data-testi]'), errore: $('[data-testi-errore]'),
  db, rif, writeBatch, serverTimestamp, confermato, avvisa, spiega
});

/* =========================================================
   IMPORTA LE BORSE ATTUALI (una volta sola)
   ========================================================= */
$$('[data-importa]').forEach(b => b.addEventListener('click', async () => {
  const ok = await chiedi({
    titolo: 'Importare le borse attuali?',
    testo: `Carico le borse che ci sono adesso sul sito, con foto, ritagli, didascalie e tipi.${D.borse.length ? ' Le borse importate prima vengono riscritte; quelle aggiunte da te restano.' : ''} Ci vuole circa un minuto.`,
    si: 'Importa', pericolo: false
  });
  if (!ok) return;
  $$('[data-importa]').forEach(x => { x.disabled = true; });
  try {
    const { importa } = await import('./importa.js');
    const n = await importa({ db, rif, writeBatch, serverTimestamp, confermato, slug, avanza: t => avvisa(t) });
    avvisa(`Fatto: ${n} borse importate.`);
    mostraScheda('borse');
  } catch (e) { sbaglio('importa', e); }
  finally { $$('[data-importa]').forEach(x => { x.disabled = false; }); }
}));

/* =========================================================
   AVVIO
   ========================================================= */
addEventListener('beforeunload', e => { if (sporco && dModulo.open) { e.preventDefault(); e.returnValue = ''; } });
window.PANNELLO = { D, slug, leggiWhatsapp, leggiInstagram };   // per le prove
