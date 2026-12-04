// Stato personalizzato ("Altro (scrivi tu)"): pannello e sito, a 390 px, sull'emulatore con utenti finti.
// Uso: node _strumenti/prove/prova-stato.mjs <cartella per le foto di controllo>
import { apriBrowser } from './browser.mjs';
import { UTENTI, creaUtenti, svuotaFirestore } from './utenti-finti.mjs';
import { versoEmulatore } from './emulatore-rete.mjs';
const OUT = process.argv[2], SITO = 'http://localhost:8765';
const EMU = 'http://127.0.0.1:8080/v1/projects/demo-di-sano-borse/databases/(default)/documents';
let errori = 0;
const ok = (c, t) => { console.log((c ? '  ✔ ' : '  ✘ ') + t); if (!c) errori++; };
const campi = async id => (await (await fetch(`${EMU}/borse/${id}`, { headers: { Authorization: 'Bearer owner' } })).json()).fields;

await creaUtenti(); await svuotaFirestore();
const browser = await apriBrowser();
const pagina = async () => {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  p.on('pageerror', e => { console.log('  ERRORE pagina:', e.message); errori++; });
  return p;
};
const p = await pagina();
await p.goto(`${SITO}/admin/?emulatore`);
await p.waitForSelector('[data-vista="login"]:not([hidden])');
await p.fill('input[name=email]', UTENTI.cliente.email);
await p.fill('input[name=password]', UTENTI.cliente.password);
await p.click('[data-login-invio]');
await p.waitForSelector('[data-borse-vuoto]:not([hidden])');
await p.click('[data-pagina="borse"] [data-importa]');
await p.click('[data-conferma-si]');
await p.waitForFunction(() => window.PANNELLO.D.borse.length === 11 && /^Fatto/.test(document.querySelector('[data-avviso]').textContent), null, { timeout: 120000 });

const [A, B] = await p.evaluate(() => {
  const s = window.PANNELLO.D.borse.filter(b => b.inScena).sort((a, b) => a.ordineScena - b.ordineScena);
  return [s[0], s[1]].map(b => ({ id: b.id, nome: b.nome }));
});
const apri = nome => p.click(`[data-borse] li:has-text("${nome}") .riga-apri`);

console.log('1. Pannello');
await apri(A.nome);
ok(await p.isHidden('[data-stato-altro]'), 'il campo è nascosto finché non si sceglie «Altro»');
await p.check('[name=stato][value=altro]', { force: true });
ok(await p.isVisible('[data-stato-altro]'), 'con «Altro (scrivi tu)» compare il campo');
ok(await p.getAttribute('[name=statoTesto]', 'maxlength') === '30', 'massimo 30 caratteri');
await p.click('[data-salva-borsa]');
ok(/Scrivi lo stato/.test(await p.textContent('[data-modulo-errore]')), 'campo vuoto: messaggio chiaro, niente salvataggio');
await p.fill('[name=statoTesto]', '  Edizione   Natale ');
await p.click('[data-salva-borsa]');
await p.waitForFunction(id => window.PANNELLO.D.borse.find(b => b.id === id).statoTesto === 'Edizione Natale', A.id, { timeout: 15000 });
let f = await campi(A.id);
ok(f.stato.stringValue === 'altro' && f.statoTesto.stringValue === 'Edizione Natale', 'salvato: stato «altro», testo «Edizione Natale» (spazi puliti)');
ok(/Edizione Natale/.test(await p.textContent(`[data-borse] li:has-text("${A.nome}")`)), 'nell\'elenco del pannello l\'etichetta dice «Edizione Natale»');

await apri(B.nome);
await p.check('[name=stato][value=altro]', { force: true });
ok(await p.isVisible('[data-stati-usati] .suggerimento:has-text("Edizione Natale")'), 'su un\'altra borsa compare il suggerimento «Edizione Natale»');
await p.click('[data-stati-usati] .suggerimento:has-text("Edizione Natale")');
ok(await p.inputValue('[name=statoTesto]') === 'Edizione Natale', 'toccando il suggerimento il campo si riempie');
await p.fill('[name=statoTesto]', 'Ultimo pezzo');
await p.evaluate(() => document.querySelector('[data-stato-altro]').scrollIntoView({ block: 'center' }));
await p.screenshot({ path: `${OUT}/stato-pannello-390.png` });
await p.click('[data-salva-borsa]');
await p.waitForFunction(id => window.PANNELLO.D.borse.find(b => b.id === id).statoTesto === 'Ultimo pezzo', B.id, { timeout: 15000 });

console.log('2. Sito');
const s = await pagina();
await versoEmulatore(s);
await s.goto(SITO + '/');
await s.waitForTimeout(800);
await s.mouse.wheel(0, 300);
await s.waitForFunction(() => window.SITO.daFirestore === true, null, { timeout: 15000 });
await s.waitForTimeout(800);
const carta = await s.evaluate(n => { const c = [...document.querySelectorAll('.carta')].find(c => c.textContent.includes(n)); const e = c.querySelector('.stato'); return e && { t: e.textContent, c: e.className }; }, A.nome);
ok(carta && carta.t === 'Edizione Natale' && carta.c === 'stato', 'catalogo: etichetta «Edizione Natale» nello stile degli altri stati');
const scena = await s.evaluate(() => [...document.querySelectorAll('.nome-scena')].map(n => (n.querySelector('.stato') || {}).textContent || ''));
ok(scena.includes('Edizione Natale') && scena.includes('Ultimo pezzo'), 'scena: le etichette compaiono sopra il nome');
const y = await s.evaluate(() => window.SCENA.primaBorsa());
await s.evaluate(y => scrollTo(0, y), y);
await s.waitForTimeout(1800);
await s.screenshot({ path: `${OUT}/stato-scena-390.png` });
await s.evaluate(n => { const c = [...document.querySelectorAll('.carta')].find(c => c.textContent.includes(n)); c.scrollIntoView({ block: 'center' }); }, A.nome);
await s.waitForTimeout(1200);
await s.screenshot({ path: `${OUT}/stato-catalogo-390.png` });
await s.evaluate(n => [...document.querySelectorAll('.carta')].find(c => c.textContent.includes(n)).querySelector('a').click(), A.nome);
await s.waitForSelector('[data-scheda-stato]:not([hidden])', { timeout: 10000 });
ok(await s.textContent('[data-scheda-stato]') === 'Edizione Natale', 'scheda della borsa: etichetta «Edizione Natale»');
await s.waitForTimeout(600);
await s.screenshot({ path: `${OUT}/stato-scheda-390.png` });

console.log('3. Ritorno a uno stato normale');
await apri(A.nome);
await p.check('[name=stato][value=disponibile]', { force: true });
ok(await p.isHidden('[data-stato-altro]'), 'con «Disponibile» il campo sparisce');
await p.click('[data-salva-borsa]');
await p.waitForFunction(id => window.PANNELLO.D.borse.find(b => b.id === id).stato === 'disponibile', A.id, { timeout: 15000 });
f = await campi(A.id);
ok(!('statoTesto' in f), 'il testo scritto a mano viene tolto dal database');

await browser.close();
console.log(errori ? `${errori} problemi.` : 'Tutto giusto.');
process.exit(errori ? 1 : 0);
