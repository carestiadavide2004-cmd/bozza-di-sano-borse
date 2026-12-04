// Scheda «Testi»: pannello a 390 px e sito a 390 e 1440 px con ogni testo lungo al massimo.
// Sull'emulatore, con utenti finti. Uso: node _strumenti/prove/prova-testi.mjs <cartella per le foto>
import { apriBrowser } from './browser.mjs';
import { UTENTI, creaUtenti, svuotaFirestore } from './utenti-finti.mjs';
import { versoEmulatore } from './emulatore-rete.mjs';
const OUT = process.argv[2], SITO = 'http://localhost:8765';
const EMU = 'http://127.0.0.1:8080/v1/projects/demo-di-sano-borse/databases/(default)/documents';
let errori = 0;
const ok = (c, t) => { console.log((c ? '  ✔ ' : '  ✘ ') + t); if (!c) errori++; };

/* testi realistici, lunghi esattamente quanto il massimo */
const MAX = { scenaTitolo: 12, scenaCorsivo: 16, nascitaRiga1: 16, nascitaRiga2: 16, descrizione: 420,
  catalogoTitolo: 18, catalogoTesto: 100, chiusuraTitolo: 28, chiusuraCorsivo: 24, chiusuraTesto: 160 };
const frase = 'Ogni borsa nasce da un gomitolo scelto con cura, lavorato punto dopo punto con pazienza e amore, ' +
  'con filati morbidi e resistenti, colori pieni e dettagli che la rendono speciale. Le realizziamo una alla volta, ' +
  'anche su richiesta, nel colore e nella misura che preferisci, per accompagnarti ogni giorno con eleganza e allegria ' +
  'in città, in viaggio o alle feste più importanti. Scrivici per raccontarci come la immagini e la creeremo per te, ' +
  'proprio come la desideri.';
const LUNGHI = { scenaTitolo: 'Eccole tutte', scenaCorsivo: "una dopo l'altra", nascitaRiga1: 'Dalla matassa al',
  nascitaRiga2: 'modello completo', descrizione: frase.slice(0, 420), catalogoTitolo: 'Tutte le creazioni',
  catalogoTesto: frase.slice(0, 100), chiusuraTitolo: 'Ogni borsa è davvero unica!', chiusuraCorsivo: 'Scegli la tua preferita.',
  chiusuraTesto: 'Scrivici su WhatsApp: ti rispondiamo in giornata e ti mandiamo altre foto. Spediamo in tutta Italia con corriere, imballo curato e biglietto scritto a mano.' };
for (const k in MAX) { LUNGHI[k] = LUNGHI[k].padEnd(MAX[k], '.').slice(0, MAX[k]).replace(/ $/, '.'); }   // niente spazio in fondo

await creaUtenti(); await svuotaFirestore();
const browser = await apriBrowser();
const pagina = async w => {
  const p = await browser.newPage({ viewport: { width: w, height: w < 900 ? 844 : 900 }, deviceScaleFactor: w < 900 ? 2 : 1 });
  p.on('pageerror', e => { console.log('  ERRORE pagina:', e.message); errori++; });
  return p;
};

console.log('1. Pannello, scheda Testi (390 px)');
const p = await pagina(390);
await p.goto(`${SITO}/admin/?emulatore`);
await p.waitForSelector('[data-vista="login"]:not([hidden])');
await p.fill('input[name=email]', UTENTI.cliente.email);
await p.fill('input[name=password]', UTENTI.cliente.password);
await p.click('[data-login-invio]');
await p.waitForSelector('[data-vista="app"]:not([hidden])');
ok(await p.evaluate(() => document.querySelector('.schede').scrollWidth <= document.querySelector('.schede').clientWidth + 1), 'le 5 schede entrano nella riga a 390 px');
await p.click('[data-scheda="testi"]');
await p.waitForFunction(() => document.querySelector('[data-testi] [name=catalogoTitolo]').value === 'Catalogo');
ok(await p.inputValue('[name=scenaCorsivo]') === 'una alla volta', 'i campi mostrano i testi originali');
ok(await p.textContent('.campo-testo:has([name=catalogoTitolo]) .conta-caratteri') === '8 / 18', 'contatore «8 / 18»');
ok(await p.isDisabled('.campo-testo:has([name=catalogoTitolo]) .link'), '«Ripristina» spento finché il testo è quello originale');
ok(await p.evaluate(() => [...document.querySelectorAll('[data-testi] input, [data-testi] textarea')].every(i => parseFloat(getComputedStyle(i).fontSize) >= 16)), 'campi da almeno 16 px');
await p.screenshot({ path: `${OUT}/testi-pannello-390.png` });
await p.fill('[name=catalogoTesto]', 'Prova <b>grassetto</b>\ncon a capo');
ok(await p.inputValue('[name=catalogoTesto]') === 'Prova bgrassetto/b con a capo', 'i simboli < > e gli a capo vengono tolti mentre scrive');
for (const k in LUNGHI) await p.fill(`[name=${k}]`, LUNGHI[k] + 'xyz');
ok(await p.inputValue('[name=descrizione]') === LUNGHI.descrizione, 'non si può scrivere oltre il limite (420)');
ok(await p.textContent('.campo-testo:has([name=chiusuraCorsivo]) .conta-caratteri') === '24 / 24', 'contatore pieno «24 / 24»');
await p.evaluate(() => document.querySelector('[name=catalogoTitolo]').scrollIntoView({ block: 'center' }));
await p.screenshot({ path: `${OUT}/testi-pannello-pieno-390.png` });
await p.click('[data-testi] [type=submit]');
await p.waitForFunction(() => /Testi salvati/.test(document.querySelector('[data-avviso]').textContent), null, { timeout: 15000 });
const salvato = (await (await fetch(`${EMU}/impostazioni/testi`, { headers: { Authorization: 'Bearer owner' } })).json()).fields;
ok(Object.keys(MAX).every(k => salvato[k].stringValue === LUNGHI[k]), 'salvati in Firestore tutti i 10 testi');

console.log('2. Sito con i testi lunghi al massimo');
for (const w of [390, 1440]) {
  const s = await pagina(w);
  await versoEmulatore(s);
  await s.goto(SITO + '/');
  await s.waitForTimeout(700);
  await s.mouse.wheel(0, 300);
  await s.waitForFunction(t => document.querySelector('[data-testo=catalogoTitolo]').textContent === t, LUNGHI.catalogoTitolo, { timeout: 15000 });
  await s.waitForTimeout(700);
  const r = await s.evaluate(L => ({
    uguali: [...document.querySelectorAll('[data-testo]')].every(n => n.textContent === L[n.dataset.testo]),
    chiusuraVisibile: !document.querySelector('[data-testo=chiusuraTesto]').hidden,
    laterale: document.documentElement.scrollWidth - innerWidth,
    fuori: [...document.querySelectorAll('[data-adatta]')].filter(t => t.scrollWidth > t.clientWidth + 1).map(t => t.id),
    rimpiccioliti: [...document.querySelectorAll('[data-adatta]')].filter(t => t.style.fontSize).map(t => t.id + ' ' + t.style.fontSize)
  }), LUNGHI);
  ok(r.uguali && r.chiusuraVisibile, `${w}px: tutti i testi arrivano dal pannello (anche quello facoltativo della chiusura)`);
  ok(r.laterale <= 0 && !r.fuori.length, `${w}px: nessuno scorrimento laterale, nessun titolo fuori dallo schermo`);
  console.log(`     titoli rimpiccioliti: ${r.rimpiccioliti.join(', ') || 'nessuno'}`);
  /* foto delle quattro sezioni */
  await s.evaluate(() => scrollTo(0, window.SCENA.primaBorsa()));
  await s.waitForTimeout(1600);
  await s.screenshot({ path: `${OUT}/testi-scena-${w}.png` });
  await s.evaluate(() => { const r = document.querySelector('[data-nascita-corsa]').getBoundingClientRect(); scrollTo(0, scrollY + r.bottom - innerHeight - 4); });
  await s.waitForTimeout(1600);
  await s.screenshot({ path: `${OUT}/testi-nascita-${w}.png` });
  if (w < 900) {          // sul telefono la descrizione e' sotto il disegno
    await s.evaluate(() => document.querySelector('[data-testo=descrizione]').scrollIntoView({ block: 'center' }));
    await s.waitForTimeout(1200);
    await s.screenshot({ path: `${OUT}/testi-descrizione-${w}.png` });
  } else {
    const d = await s.evaluate(() => { const r = document.querySelector('[data-testo=descrizione]').getBoundingClientRect(); return { fondo: Math.round(r.bottom), alto: innerHeight }; });
    ok(d.fondo <= d.alto, `${w}px: la descrizione di 420 caratteri sta tutta nello schermo (finisce a ${d.fondo} px su ${d.alto})`);
  }
  await s.evaluate(() => scrollTo(0, scrollY + document.getElementById('catalogo').getBoundingClientRect().top));
  await s.waitForTimeout(1400);
  await s.screenshot({ path: `${OUT}/testi-catalogo-${w}.png` });
  await s.evaluate(() => document.querySelector('[data-grande-cartellino]').scrollIntoView({ block: 'center' }));
  await s.waitForTimeout(1400);
  await s.screenshot({ path: `${OUT}/testi-chiusura-${w}.png` });
  await s.close();
}

console.log('3. Ripristina tutto');
for (const k in MAX) await p.click(`.campo-testo:has([name=${k}]) .link`);
ok(await p.inputValue('[name=catalogoTitolo]') === 'Catalogo' && await p.inputValue('[name=chiusuraTesto]') === '', '«Ripristina» rimette i testi originali');
await p.click('[data-testi] [type=submit]');
await p.waitForTimeout(1500);
const vuoti = (await (await fetch(`${EMU}/impostazioni/testi`, { headers: { Authorization: 'Bearer owner' } })).json()).fields;
ok(Object.keys(MAX).every(k => vuoti[k].stringValue === ''), 'salvati vuoti: il sito torna ai testi di config.js');
const s = await pagina(390);
await versoEmulatore(s);
await s.goto(SITO + '/');
await s.mouse.wheel(0, 300);
await s.waitForTimeout(2500);
ok(await s.evaluate(() => document.querySelector('[data-testo=catalogoTitolo]').textContent === 'Catalogo' && document.querySelector('[data-testo=chiusuraTesto]').hidden), 'sito: di nuovo «Catalogo», testo della chiusura nascosto');

await browser.close();
console.log(errori ? `${errori} problemi.` : 'Tutto giusto.');
process.exit(errori ? 1 : 0);
