// Misura il margine sotto il limite di Firestore (1000 espressioni per salvataggio).
// Aggiunge N controlli finti a isBorsa e cerca il N piu' grande con cui il salvataggio passa ancora.
// Una regola vuota da' circa 93: ogni unita' vale circa 10 espressioni. Piu' alto = piu' margine.
// Uso (dalla cartella del sito):
//   firebase emulators:exec --only firestore --project demo-di-sano-borse "node _strumenti/prove/misura-limite.mjs firestore.rules"
// Ultima misura (4/12/2026): nuova minima 42, nuova con 4 foto 18, importata con 2 didascalie 2 (per questo
// importa.js salva le didascalie a parte), modifiche delle borse importate da 18 a 62.
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc, updateDoc } from 'firebase/firestore';
const P = 'demo-di-sano-borse';
const WEBP = n => 'data:image/webp;base64,' + 'A'.repeat(n);
const env = await initializeTestEnvironment({ projectId: P, firestore: { rules: readFileSync(process.argv[2], 'utf8'), host: '127.0.0.1', port: 8080 } });
await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'tipi/clutch'), { nome: 'Clutch', ordine: 1 }));
const db = env.authenticatedContext('ZvKBLhFAacduUbdJpwlMJ5piBdg2').firestore();
const d = (testo, x, y) => ({ testo, x, y, lato: 'dx', tx: 104, ty: 20, cx: 112, cy: 30 });
const base = { nome: 'Borsa', tipo: 'clutch', colore: 'nero', descrizione: '', prezzo: null, stato: 'disponibile', nascosta: false, ordine: 1,
  foto: [{ id: 'f1', larga: 1600, alta: 1200 }], miniatura: WEBP(200), inScena: false, ordineScena: 0, didascalie: [] };
const s = (testo, x, y) => ({ testo, x, y });
const quattro = [1, 2, 3, 4].map(i => ({ id: 'f' + i, larga: 1600, alta: 1200 }));
const importata = { ...base, prezzo: 45.5, inScena: true, ordineScena: 1, didascalie: [d('Filo dorato', 22, 30), d('Bordo intrecciato', 80, 14)],
  ritaglio: 'scontornato', fotoSito: 'x', ritaglioSito: 'x', fuoco: '50% 60%', zoom: 1.2, alt: 'Una borsa' };
const CASI = {
  'NUOVA minima': { dati: base },
  'NUOVA dal pannello: 4 foto, stato scritto': { dati: { ...base, foto: quattro, stato: 'altro', statoTesto: 'Edizione Natale', prezzo: 45.5, descrizione: 'Manico\nFodera' } },
  'NUOVA importata: 2 didascalie con posizioni': { dati: importata },
  'NUOVA tutto al massimo (non succede mai dal pannello)': { dati: { ...importata, foto: quattro, stato: 'altro', statoTesto: 'Edizione Natale' } },
  'MODIFICA importata: stato scritto': { prima: importata, cambia: { stato: 'altro', statoTesto: 'Ultimo pezzo' } },
  'MODIFICA importata: 4 foto + scheda': { prima: importata, cambia: { foto: quattro, miniatura: WEBP(300), nome: 'Nuovo nome', prezzo: 50, fotoSito: 'y' } },
  'MODIFICA importata: didascalie': { prima: importata, cambia: { didascalie: [d('Filo', 20, 30), s('Bordo', 80, 14)] } },
  'MODIFICA piena: tutto cambia': { prima: { ...importata, foto: quattro }, cambia: { ...importata, foto: [...quattro].reverse(), nome: 'X', didascalie: [d('A', 1, 2), d('B', 3, 4)], stato: 'altro', statoTesto: 'Natale', zoom: 1.5 } },
};
const testo = readFileSync(process.argv[2], 'utf8');
// q0 = 1 controllo, qk = due volte q(k-1): N si scrive come somma di potenze di 2
const Q = ['function q0(b) { return b.nascosta is bool; }'];
for (let k = 1; k <= 9; k++) Q.push(`function q${k}(b) { return q${k - 1}(b) && q${k - 1}(b); }`);
const carica = async n => {
  const chiamate = []; for (let k = 0; k <= 9; k++) if (n & (1 << k)) chiamate.push(`q${k}(b)`);
  let r = testo.replace('&& isOptTime(b, "creata")', (chiamate.length ? '&& ' + chiamate.join(' && ') + ' ' : '') + '&& isOptTime(b, "creata")');
  r = r.replace('    function isBorsa() {', Q.join('\n') + '\n    function isBorsa() {');
  const res = await fetch(`http://127.0.0.1:8080/emulator/v1/projects/${P}:securityRules`, { method: 'PUT', body: JSON.stringify({ rules: { files: [{ content: r }] } }) });
  if (!res.ok) throw new Error(await res.text());
};
const prova = async c => {
  if (c.prima) {
    await env.withSecurityRulesDisabled(x => setDoc(doc(x.firestore(), 'borse/prova'), c.prima));
    await updateDoc(doc(db, 'borse/prova'), c.cambia);
  } else {
    await env.withSecurityRulesDisabled(x => import('firebase/firestore').then(m => m.deleteDoc(doc(x.firestore(), 'borse/prova'))));
    await setDoc(doc(db, 'borse/prova'), c.dati);
  }
};
for (const [nome, c] of Object.entries(CASI)) {
  let lo = -1, hi = 128;
  await carica(0);
  try { await prova(c); lo = 0; } catch (e) { console.log(`${nome}: NON PASSA ${/maximum/.test(e.message) ? '(limite 1000)' : e.message.slice(0, 300)}`); continue; }
  while (hi - lo > 2) {
    const m = (lo + hi) >> 1;
    await carica(m);
    try { await prova(c); lo = m; } catch { hi = m; }
  }
  console.log(`${nome}: margine circa ${lo} (su 93 di una regola vuota)`);
}
await env.cleanup();
