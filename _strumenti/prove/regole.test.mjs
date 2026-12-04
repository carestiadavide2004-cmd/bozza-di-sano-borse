// Prova delle regole Firestore con l'emulatore (utenti finti, nessun dato vero).
// Uso, dalla cartella del sito:
//   PATH="/opt/homebrew/opt/openjdk@21/bin:$PATH" firebase emulators:exec --only firestore --project demo-di-sano-borse \
//     "node --test _strumenti/prove/regole.test.mjs"
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, deleteField, collection, getDocs, query, where, writeBatch } from 'firebase/firestore';

const CLIENTE = 'ZvKBLhFAacduUbdJpwlMJ5piBdg2';
const DAVIDE = 'ZishnnWpR0gzSOD8LVZXB2V58XO2';
const WEBP = n => 'data:image/webp;base64,' + 'A'.repeat(n);

let env;
before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-di-sano-borse',
    firestore: { rules: readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8'), host: '127.0.0.1', port: 8080 }
  });
});
after(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async c => {
    const db = c.firestore();
    await setDoc(doc(db, 'tipi/clutch'), { nome: 'Clutch', ordine: 1 });
    await setDoc(doc(db, 'borse/visibile'), borsa());
    await setDoc(doc(db, 'borse/nascosta'), borsa({ nascosta: true }));
    await setDoc(doc(db, 'foto/f1'), { borsa: 'visibile', dati: WEBP(100), larga: 1600, alta: 1200 });
    await setDoc(doc(db, 'ritagli/visibile'), { dati: WEBP(100), larga: 700, alta: 600 });
    await setDoc(doc(db, 'impostazioni/contatti'), { whatsapp: '393331234567', instagram: '' });
    await setDoc(doc(db, 'segreti/x'), { a: 1 });
  });
});

function borsa(extra = {}) {
  return {
    nome: 'Clutch di prova', tipo: 'clutch', colore: 'nero', descrizione: '', prezzo: null,
    stato: 'disponibile', nascosta: false, ordine: 1,
    foto: [{ id: 'f1', larga: 1600, alta: 1200 }], miniatura: WEBP(200),
    inScena: false, ordineScena: 0, didascalie: [], ...extra
  };
}
const anonimo = () => env.unauthenticatedContext().firestore();
const estraneo = () => env.authenticatedContext('qualcuno-altro').firestore();
const cliente = () => env.authenticatedContext(CLIENTE).firestore();
const davide = () => env.authenticatedContext(DAVIDE).firestore();

/* ---------------- LETTURA PUBBLICA ---------------- */
test('il sito legge borse visibili, foto, ritagli, tipi, contatti', async () => {
  const db = anonimo();
  await assertSucceeds(getDoc(doc(db, 'borse/visibile')));
  await assertSucceeds(getDocs(query(collection(db, 'borse'), where('nascosta', '==', false))));
  await assertSucceeds(getDoc(doc(db, 'foto/f1')));
  await assertSucceeds(getDoc(doc(db, 'ritagli/visibile')));
  await assertSucceeds(getDocs(collection(db, 'tipi')));
  await assertSucceeds(getDoc(doc(db, 'impostazioni/contatti')));
});

test('il sito non legge le borse nascoste né il resto', async () => {
  const db = anonimo();
  await assertFails(getDoc(doc(db, 'borse/nascosta')));
  await assertFails(getDocs(collection(db, 'borse')));          // elenco senza filtro: comprenderebbe le nascoste
  await assertFails(getDoc(doc(db, 'impostazioni/altro')));
  await assertFails(getDoc(doc(db, 'segreti/x')));
  await assertFails(getDocs(collection(db, 'segreti')));
});

test('le proprietarie vedono anche le borse nascoste', async () => {
  await assertSucceeds(getDoc(doc(cliente(), 'borse/nascosta')));
  await assertSucceeds(getDocs(collection(davide(), 'borse')));
});

/* ---------------- SCRITTURA: SOLO PROPRIETARI ---------------- */
test('chi non è proprietario non scrive niente', async () => {
  for (const db of [anonimo(), estraneo()]) {
    await assertFails(setDoc(doc(db, 'borse/nuova'), borsa()));
    await assertFails(updateDoc(doc(db, 'borse/visibile'), { stato: 'venduta' }));
    await assertFails(deleteDoc(doc(db, 'borse/visibile')));
    await assertFails(setDoc(doc(db, 'foto/f2'), { borsa: 'visibile', dati: WEBP(10), larga: 100, alta: 100 }));
    await assertFails(deleteDoc(doc(db, 'foto/f1')));
    await assertFails(setDoc(doc(db, 'ritagli/visibile'), { dati: WEBP(10), larga: 100, alta: 100 }));
    await assertFails(setDoc(doc(db, 'tipi/nuovo'), { nome: 'Nuovo', ordine: 2 }));
    await assertFails(deleteDoc(doc(db, 'tipi/clutch')));
    await assertFails(setDoc(doc(db, 'impostazioni/contatti'), { whatsapp: '391111111111', instagram: '' }));
    await assertFails(setDoc(doc(db, 'segreti/y'), { a: 1 }));
  }
});

test('le proprietarie scrivono dati giusti', async () => {
  for (const db of [cliente(), davide()]) {
    await assertSucceeds(setDoc(doc(db, 'borse/nuova'), borsa({ prezzo: 45, stato: 'su-ordinazione' })));
    await assertSucceeds(updateDoc(doc(db, 'borse/nuova'), { stato: 'venduta', nascosta: true }));
    await assertSucceeds(deleteDoc(doc(db, 'borse/nuova')));
    await assertSucceeds(setDoc(doc(db, 'foto/f2'), { borsa: 'visibile', dati: WEBP(340000), larga: 1600, alta: 1200 }));
    await assertSucceeds(setDoc(doc(db, 'ritagli/visibile'), { dati: WEBP(270000), larga: 700, alta: 600 }));
    await assertSucceeds(setDoc(doc(db, 'tipi/bauletti'), { nome: 'Bauletti', ordine: 2 }));
    await assertSucceeds(setDoc(doc(db, 'impostazioni/contatti'), { whatsapp: '393516820532', instagram: 'https://www.instagram.com/prova' }));
    await assertSucceeds(setDoc(doc(db, 'impostazioni/contatti'), { whatsapp: '', instagram: '' }));
  }
});

test('stato personalizzato', async () => {
  const db = cliente();
  await assertSucceeds(setDoc(doc(db, 'borse/natale'), borsa({ stato: 'altro', statoTesto: 'Edizione Natale' })));
  await assertSucceeds(setDoc(doc(db, 'borse/natale'), borsa({ stato: 'altro', statoTesto: 'x'.repeat(30) })));
  await assertFails(setDoc(doc(db, 'borse/natale'), borsa({ stato: 'altro', statoTesto: 'x'.repeat(31) })));   // troppo lungo
  await assertFails(setDoc(doc(db, 'borse/natale'), borsa({ stato: 'altro' })));                              // manca il testo
  await assertFails(setDoc(doc(db, 'borse/natale'), borsa({ stato: 'altro', statoTesto: '   ' })));         // solo spazi
  await assertFails(setDoc(doc(db, 'borse/natale'), borsa({ stato: 'altro', statoTesto: 30 })));            // non è testo
  await assertFails(setDoc(doc(anonimo(), 'borse/natale'), borsa({ stato: 'altro', statoTesto: 'Ultimo pezzo' })));
  await assertFails(setDoc(doc(estraneo(), 'borse/natale'), borsa({ stato: 'altro', statoTesto: 'Ultimo pezzo' })));
});

test('borsa in scena con 2 didascalie e posizioni importate', async () => {
  await assertSucceeds(setDoc(doc(cliente(), 'borse/scena'), borsa({
    inScena: true, ordineScena: 3, ritaglio: 'scontornato', ritaglioSito: 'ocra-frange', fotoSito: 'ocra-frange',
    fuoco: '46% 100%', zoom: 1.1, alt: 'Borsa ocra',
    didascalie: [{ testo: 'Manico|intrecciato', x: 57, y: 5, lato: 'dx', tx: 96, ty: -4, cx: 112, cy: 4 }, { testo: 'Frange', x: 17, y: 79 }]
  })));
});

/* Firestore valuta al massimo 1000 espressioni per salvataggio: queste sono le operazioni piu' pesanti del pannello */
const conPosizioni = (testo, x, y) => ({ testo, x, y, lato: 'dx', tx: 104, ty: 20, cx: 112, cy: 30 });
const quattroFoto = [1, 2, 3, 4].map(i => ({ id: 'piena-' + i, larga: 1600, alta: 1200 }));
const importata = () => borsa({
  nome: 'Borsa importata', colore: 'Bordeaux', descrizione: 'Manico rivestito\nFodera interna', prezzo: 45.5,
  miniatura: WEBP(121000), inScena: true, ordineScena: 1, ritaglio: 'scontornato',
  fotoSito: 'importata', ritaglioSito: 'importata', fuoco: '50% 60%', zoom: 1.2, alt: 'Una borsa'
});

test('importazione: borsa con foto e ritaglio veri, poi le didascalie con le posizioni', async () => {
  const db = cliente(), w = writeBatch(db);
  w.set(doc(db, 'foto/importata-1'), { borsa: 'importata', dati: WEBP(340000), larga: 1600, alta: 1200 });
  w.set(doc(db, 'ritagli/importata'), { dati: WEBP(272000), larga: 800, alta: 700 });
  w.set(doc(db, 'borse/importata'), importata());
  await assertSucceeds(w.commit());
  await assertSucceeds(updateDoc(doc(db, 'borse/importata'), { didascalie: [conPosizioni('Filo dorato', 22, 30), conPosizioni('Bordo intrecciato', 80, 14)] }));
});

test('borsa importata con 2 didascalie: si modifica senza superare il limite', async () => {
  await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'borse/importata'),
    { ...importata(), didascalie: [conPosizioni('Filo dorato', 22, 30), conPosizioni('Bordo intrecciato', 80, 14)] }));
  const db = cliente(), r = doc(db, 'borse/importata');
  await assertSucceeds(updateDoc(r, { stato: 'altro', statoTesto: 'Ultimo pezzo' }));
  await assertSucceeds(updateDoc(r, { stato: 'venduta', statoTesto: deleteField() }));
  await assertSucceeds(updateDoc(r, { foto: quattroFoto, miniatura: WEBP(121000), nome: 'Nuovo nome', prezzo: 50, fotoSito: deleteField(), fuoco: deleteField(), zoom: deleteField(), alt: deleteField() }));
  await assertSucceeds(updateDoc(r, { didascalie: [conPosizioni('Filo', 20, 30), { testo: 'Bordo', x: 80, y: 14 }] }));
  await assertSucceeds(updateDoc(r, { ritaglio: 'cornice', ritaglioSito: deleteField(), didascalie: [{ testo: 'Filo', x: 20, y: 30 }], inScena: false }));
  await assertSucceeds(updateDoc(r, { nascosta: true }));
  // anche nelle modifiche i valori cambiati restano controllati
  await assertFails(updateDoc(r, { statoTesto: 'x'.repeat(31), stato: 'altro' }));
  await assertFails(updateDoc(r, { foto: [...quattroFoto, { id: 'quinta', larga: 1600, alta: 1200 }] }));
  await assertFails(updateDoc(r, { didascalie: [conPosizioni('Filo', 20, 30), conPosizioni('Bordo', 80, 14), conPosizioni('Terza', 50, 50)] }));
  await assertFails(updateDoc(r, { didascalie: [{ ...conPosizioni('Filo', 20, 30), tx: 999 }] }));
  await assertFails(updateDoc(r, { didascalie: [{ testo: 'Filo', x: 20, y: 30, lato: 'dx' }] }));      // posizioni a metà
  await assertFails(updateDoc(r, { fuoco: 'in alto' }));
  await assertFails(updateDoc(r, { tipo: 'inesistente' }));
  await assertFails(updateDoc(r, { prezzo: -1 }));
  await assertFails(updateDoc(r, { campoNuovo: 1 }));
  await assertFails(updateDoc(doc(estraneo(), 'borse/importata'), { stato: 'disponibile' }));
});

test('borsa nuova dal pannello con 4 foto e stato scritto a mano', async () => {
  await assertSucceeds(setDoc(doc(cliente(), 'borse/nuova'), borsa({
    foto: quattroFoto, miniatura: WEBP(121000), stato: 'altro', statoTesto: 'Edizione Natale',
    prezzo: 45.5, descrizione: 'Manico rivestito\nFodera interna', colore: 'Bordeaux'
  })));
});

test('tipo nuovo e borsa nella stessa operazione', async () => {
  const db = cliente(), b = writeBatch(db);
  b.set(doc(db, 'tipi/zaini'), { nome: 'Zaini', ordine: 3 });
  b.set(doc(db, 'borse/zaino'), borsa({ tipo: 'zaini' }));
  await assertSucceeds(b.commit());
});

/* ---------------- CONTROLLO DEI CAMPI ---------------- */
test('campi sbagliati vengono rifiutati', async () => {
  const db = cliente();
  const no = extra => assertFails(setDoc(doc(db, 'borse/sbagliata'), borsa(extra)));
  await no({ stato: 'regalata' });                                  // stato non permesso
  await no({ nome: '' });                                           // nome vuoto
  await no({ nome: '   ' });
  await no({ nome: 'x'.repeat(81) });                               // nome troppo lungo
  await no({ descrizione: 'x'.repeat(3001) });
  await no({ colore: 'x'.repeat(41) });
  await no({ prezzo: '45 €' });                                     // il prezzo è un numero
  await no({ prezzo: -1 });
  await no({ tipo: 'inesistente' });                                // il tipo deve esistere
  await no({ nascosta: 'no' });
  await no({ foto: [] });                                           // almeno 1 foto
  await no({ foto: Array(5).fill({ id: 'f1', larga: 100, alta: 100 }) });   // massimo 4
  await no({ foto: [{ id: 'f1', larga: 100, alta: 100, gps: '42.6,13.7' }] });
  await no({ miniatura: 'data:image/jpeg;base64,AAAA' });           // solo WebP
  await no({ miniatura: WEBP(130000) });                            // miniatura troppo pesante
  await no({ didascalie: [{ testo: 'a', x: 1, y: 1 }, { testo: 'b', x: 1, y: 1 }, { testo: 'c', x: 1, y: 1 }] });
  await no({ didascalie: [{ testo: 'x'.repeat(41), x: 1, y: 1 }] });
  await no({ didascalie: [{ testo: 'a', x: 120, y: 1 }] });
  await no({ ritaglio: 'magico' });
  await no({ campoInventato: 1 });
  const senza = borsa(); delete senza.stato;
  await assertFails(setDoc(doc(db, 'borse/sbagliata'), senza));    // campo obbligatorio mancante
  await assertFails(setDoc(doc(db, 'borse/ID MAIUSCOLO'), borsa()));
});

test('foto e ritagli troppo pesanti o non WebP vengono rifiutati', async () => {
  const db = cliente();
  await assertFails(setDoc(doc(db, 'foto/f3'), { borsa: 'visibile', dati: WEBP(341400), larga: 1600, alta: 1200 }));
  await assertFails(setDoc(doc(db, 'foto/f3'), { borsa: 'visibile', dati: 'data:image/png;base64,AAAA', larga: 1600, alta: 1200 }));
  await assertFails(setDoc(doc(db, 'foto/f3'), { borsa: 'visibile', dati: WEBP(10), larga: 1600, alta: 1200, gps: 'x' }));
  await assertFails(setDoc(doc(db, 'ritagli/visibile'), { dati: WEBP(273100), larga: 700, alta: 600 }));
  await assertFails(setDoc(doc(db, 'ritagli/visibile'), { dati: WEBP(10), larga: 99999, alta: 600 }));
});

test('tipi e contatti: campi controllati', async () => {
  const db = cliente();
  await assertFails(setDoc(doc(db, 'tipi/vuoto'), { nome: '', ordine: 1 }));
  await assertFails(setDoc(doc(db, 'tipi/lungo'), { nome: 'x'.repeat(41), ordine: 1 }));
  await assertFails(setDoc(doc(db, 'tipi/extra'), { nome: 'Ok', ordine: 1, colore: 'rosso' }));
  await assertFails(setDoc(doc(db, 'impostazioni/contatti'), { whatsapp: '+39 333 123', instagram: '' }));
  await assertFails(setDoc(doc(db, 'impostazioni/contatti'), { whatsapp: '393331234567', instagram: 'https://sito-strano.it' }));
  await assertFails(setDoc(doc(db, 'impostazioni/altro'), { whatsapp: '393331234567' }));
  await assertFails(deleteDoc(doc(db, 'impostazioni/contatti')));
});

/* ---------------- TESTI DELLE SEZIONI ---------------- */
// tetto tecnico: 150 caratteri i titoli, 3000 i testi
const TESTI_MAX = { scenaTitolo: 150, scenaCorsivo: 150, nascitaRiga1: 150, nascitaRiga2: 150, descrizione: 3000,
  catalogoTitolo: 150, catalogoTesto: 3000, chiusuraTitolo: 150, chiusuraCorsivo: 150, chiusuraTesto: 3000 };

test('testi: tutti leggono, solo le proprietarie scrivono', async () => {
  await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'impostazioni/testi'), { catalogoTitolo: 'Le borse' }));
  await assertSucceeds(getDoc(doc(anonimo(), 'impostazioni/testi')));
  await assertFails(setDoc(doc(anonimo(), 'impostazioni/testi'), { catalogoTitolo: 'X' }));
  await assertFails(setDoc(doc(estraneo(), 'impostazioni/testi'), { catalogoTitolo: 'X' }));
  await assertSucceeds(setDoc(doc(cliente(), 'impostazioni/testi'), { catalogoTitolo: 'Le borse', descrizione: '' }));
  await assertSucceeds(setDoc(doc(davide(), 'impostazioni/testi'), {}));
  await assertFails(deleteDoc(doc(cliente(), 'impostazioni/testi')));
});

test('testi: ogni campo al tetto tecnico passa, un carattere in più no', async () => {
  const db = cliente();
  const pieni = Object.fromEntries(Object.entries(TESTI_MAX).map(([k, n]) => [k, 'è'.repeat(n)]));   // lettere accentate: contano una
  await assertSucceeds(setDoc(doc(db, 'impostazioni/testi'), pieni));
  for (const [k, n] of Object.entries(TESTI_MAX)) {
    await assertFails(setDoc(doc(db, 'impostazioni/testi'), { [k]: 'a'.repeat(n + 1) }));
  }
});

test('testi: niente HTML, niente campi sconosciuti, solo testo', async () => {
  const db = cliente();
  await assertFails(setDoc(doc(db, 'impostazioni/testi'), { catalogoTesto: '<b>ciao</b>' }));
  await assertFails(setDoc(doc(db, 'impostazioni/testi'), { descrizione: 'prova <script>' }));
  await assertFails(setDoc(doc(db, 'impostazioni/testi'), { catalogoTesto: 'a > b' }));
  await assertFails(setDoc(doc(db, 'impostazioni/testi'), { nome: 'Altro nome' }));         // il nome del sito resta nel codice
  await assertFails(setDoc(doc(db, 'impostazioni/testi'), { aperturaTitolo: 'X' }));       // l'apertura resta nel codice
  await assertFails(setDoc(doc(db, 'impostazioni/testi'), { catalogoTitolo: 42 }));
  await assertSucceeds(setDoc(doc(db, 'impostazioni/testi'), { chiusuraTesto: "Scrivici: rispondiamo in giornata. Spedizioni in tutta Italia, anche all'estero!" }));
});

test('descrizione della borsa: fino a 3000 caratteri', async () => {
  await assertSucceeds(setDoc(doc(cliente(), 'borse/lunga'), borsa({ descrizione: 'è'.repeat(3000) })));
  await assertFails(setDoc(doc(cliente(), 'borse/lunga'), borsa({ descrizione: 'x'.repeat(3001) })));
});

test('stato scritto a mano: le lettere accentate contano una', async () => {
  await assertSucceeds(setDoc(doc(cliente(), 'borse/accenti'), borsa({ stato: 'altro', statoTesto: 'è'.repeat(30) })));
});
