// Prova completa sull'emulatore (utenti finti, nessun dato vero).
// Servono: emulatori accesi (auth + firestore, progetto demo-di-sano-borse) e il sito su http://localhost:8765
// Uso: node _strumenti/prove/prova-completa.mjs <cartella per le foto di controllo>
import { readFileSync } from 'node:fs';
import { apriBrowser } from './browser.mjs';
import { UTENTI, creaUtenti, svuotaFirestore } from './utenti-finti.mjs';
import { versoEmulatore } from './emulatore-rete.mjs';

const OUT = process.argv[2];
const SITO = 'http://localhost:8765';
import { fileURLToPath } from 'node:url';
const FOTO = fileURLToPath(new URL('../../foto-cliente/', import.meta.url));
const EMU = 'http://127.0.0.1:8080/v1/projects/demo-di-sano-borse/databases/(default)/documents';
let errori = 0;
const ok = (cond, testo) => { console.log((cond ? '  ✔ ' : '  ✘ ') + testo); if (!cond) errori++; };
const leggiDoc = async (percorso, admin = true) => {
  const r = await fetch(`${EMU}/${percorso}`, admin ? { headers: { Authorization: 'Bearer owner' } } : {});
  return r.ok ? r.json() : null;
};

await creaUtenti();
await svuotaFirestore();
const browser = await apriBrowser();
const pagina = async (w = 390) => {
  const p = await browser.newPage({ viewport: { width: w, height: w < 900 ? 844 : 900 }, deviceScaleFactor: w < 900 ? 2 : 1 });
  p.on('pageerror', e => { console.log('  ERRORE pagina:', e.message); errori++; });
  p.on('console', m => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) console.log('  console:', m.text().slice(0, 200)); });
  p.on('dialog', d => d.dismiss());
  return p;
};
const entra = async (p, u) => {
  await p.goto(`${SITO}/admin/?emulatore`);
  await p.waitForSelector('[data-vista="login"]:not([hidden])');
  await p.fill('input[name=email]', u.email);
  await p.fill('input[name=password]', u.password);
  await p.click('[data-login-invio]');
};
const borse = p => p.evaluate(() => window.PANNELLO.D.borse.map(b => ({ id: b.id, nome: b.nome, ordine: b.ordine, inScena: b.inScena, ordineScena: b.ordineScena, stato: b.stato, nascosta: b.nascosta, didascalie: b.didascalie, ritaglio: b.ritaglio })));

/* 1. un account estraneo non entra */
console.log('1. Accesso');
let p = await pagina();
await entra(p, UTENTI.estraneo);
await p.waitForSelector('[data-vista="vietato"]:not([hidden])');
ok(true, 'account estraneo: «Accesso non permesso»');
await p.click('[data-vista="vietato"] [data-esci]');
await p.waitForSelector('[data-vista="login"]:not([hidden])');
await entra(p, { ...UTENTI.cliente, password: 'sbagliata-123' });
await p.waitForFunction(() => document.querySelector('[data-login-errore]').textContent.length > 0);
ok(/non corretti/.test(await p.textContent('[data-login-errore]')), 'password sbagliata: messaggio chiaro');
await entra(p, UTENTI.cliente);
await p.waitForSelector('[data-vista="app"]:not([hidden])');
ok(true, 'la cliente entra');

/* 2. importa */
console.log('2. Importa le borse attuali');
await p.waitForSelector('[data-borse-vuoto]:not([hidden])');
await p.click('[data-pagina="borse"] [data-importa]');
await p.click('[data-conferma-si]');
await p.waitForFunction(() => window.PANNELLO.D.borse.length === 11 && /^Fatto/.test(document.querySelector('[data-avviso]').textContent), null, { timeout: 120000 });
let B = await borse(p);
ok(B.length === 11, '11 borse importate');
ok(B.filter(b => b.inScena).length === 5, '5 borse in scena, con ritaglio');
ok((await leggiDoc('tipi/borse-a-mano')).fields.nome.stringValue === 'Borse a mano', 'tipi importati');
ok((await leggiDoc('impostazioni/contatti')).fields.whatsapp.stringValue === '393516820532', 'numero WhatsApp importato');

/* 3. aggiungi una borsa con 2 foto */
console.log('3. Aggiungi una borsa');
await p.click('[data-nuova-borsa]');
await p.setInputFiles('[data-file]', [`${FOTO}IMG_2710.JPG`, `${FOTO}IMG_2716.JPG`]);
await p.waitForFunction(() => document.querySelectorAll('[data-foto] .foto img').length === 2, null, { timeout: 30000 });
await p.fill('[data-borsa] input[name=nome]', 'Borsa di prova');
await p.selectOption('[data-tipo]', 'clutch');
await p.fill('[data-borsa] input[name=colore]', 'Marrone scuro');
await p.fill('[data-borsa] textarea[name=descrizione]', 'Manico rivestito\nFodera interna');
await p.fill('[data-borsa] input[name=prezzo]', '45,50');
await p.check('[name=stato][value=pezzo-unico]', { force: true });
await p.screenshot({ path: `${OUT}/pannello-modulo-390.png` });
await p.click('[data-salva-borsa]');
await p.waitForFunction(() => window.PANNELLO.D.borse.some(b => b.id === 'borsa-di-prova'), null, { timeout: 30000 });
await p.waitForSelector('[data-modulo-borsa]:not([open])', { state: 'attached' });
const nuova = (await leggiDoc('borse/borsa-di-prova')).fields;
ok(nuova.prezzo.doubleValue === 45.5 && nuova.stato.stringValue === 'pezzo-unico', 'salvata con prezzo 45,50 e «Pezzo unico»');
ok(nuova.foto.arrayValue.values.length === 2, '2 foto salvate');
const fotoId = nuova.foto.arrayValue.values[0].mapValue.fields.id.stringValue;
const grande = (await leggiDoc(`foto/${fotoId}`)).fields;
const byte = Buffer.from(grande.dati.stringValue.split(',')[1], 'base64');
const larga = Number(grande.larga.integerValue), alta = Number(grande.alta.integerValue);
ok(byte.subarray(0, 4).toString() === 'RIFF' && byte.subarray(8, 12).toString() === 'WEBP', `foto grande in WebP (${larga}×${alta}, ${Math.round(byte.length / 1024)} KB)`);
ok(Math.max(larga, alta) <= 1600 && byte.length <= 250 * 1024, 'lato lungo ≤ 1600 px e peso ≤ 250 KB');
const testo = byte.toString('latin1');
ok(!/EXIF|XMP |GPS/.test(testo), 'nessun metadato (EXIF, XMP, GPS) nella foto salvata');
const originale = readFileSync(`${FOTO}IMG_2710.JPG`).toString('latin1');
console.log('     (la foto originale aveva EXIF:', /Exif/.test(originale) ? 'sì' : 'no', ')');
const mini = Buffer.from(nuova.miniatura.stringValue.split(',')[1], 'base64');
ok(mini.length <= 88 * 1024, `miniatura ${Math.round(mini.length / 1024)} KB`);

/* 4. in scena: tolgo la shopper (sono già 5), metto la borsa di prova con lo scontorno */
console.log('4. Borse in scena e scontorno');
await p.click('[data-scheda="scena"]');
await p.waitForTimeout(400);
const piena = await p.isDisabled('[data-scena-altre] li:has-text("Borsa di prova") input');
ok(piena, 'con 5 borse in scena l\'interruttore delle altre è bloccato');
await p.click('[data-scena] li:has-text("Shopper marrone con cuore") .interruttore');
await p.waitForFunction(() => window.PANNELLO.D.borse.filter(b => b.inScena).length === 4);
await p.click('[data-scena-altre] li:has-text("Borsa di prova") .interruttore');
await p.waitForSelector('[data-scontorno][open]');
ok(true, 'senza ritaglio, l\'interruttore apre lo scontorno');
await p.waitForSelector('[data-scontorno-img][src^="data:"]');
const t0 = Date.now();
await p.click('[data-fai-scontorno]');
await p.waitForSelector('[data-conferma-ritaglio]:not([hidden]):not([disabled])', { timeout: 180000 });
ok(true, `scontorno fatto nel browser in ${Math.round((Date.now() - t0) / 1000)} s (compreso il primo caricamento del modello)`);
await p.screenshot({ path: `${OUT}/pannello-scontorno-390.png` });
await p.click('[data-conferma-ritaglio]');
await p.waitForSelector('[data-scontorno]:not([open])', { state: 'attached', timeout: 30000 });
B = await borse(p);
let prova = B.find(b => b.id === 'borsa-di-prova');
ok(prova.inScena && prova.ritaglio === 'scontornato', 'la borsa di prova è in scena, scontornata');
const rit = (await leggiDoc('ritagli/borsa-di-prova')).fields;
ok(rit.dati.stringValue.startsWith('data:image/webp;base64,') && rit.dati.stringValue.length < 273100, `ritaglio WebP trasparente (${Math.round(rit.dati.stringValue.length * 3 / 4 / 1024)} KB)`);

/* 5. didascalia */
console.log('5. Didascalia');
await p.click('[data-scena] li:has-text("Borsa di prova") button:has-text("didascalie")');
await p.waitForSelector('[data-didascalie-img][src^="data:"]');
const box = await p.locator('[data-didascalie-img]').boundingBox();
await p.mouse.click(box.x + box.width * .5, box.y + box.height * .12);
await p.fill('[data-didascalie-elenco] input', 'Manico rivestito');
await p.screenshot({ path: `${OUT}/pannello-didascalie-390.png` });
await p.click('[data-salva-didascalie]');
await p.waitForSelector('[data-didascalie]:not([open])', { state: 'attached' });
prova = (await borse(p)).find(b => b.id === 'borsa-di-prova');
ok(prova.didascalie.length === 1 && prova.didascalie[0].testo === 'Manico rivestito', 'didascalia salvata con il punto toccato');

/* 6. ordine: in scena sale di un posto, nel catalogo sale in cima */
console.log('6. Ordine');
const primaScena = (await borse(p)).find(b => b.id === 'borsa-di-prova').ordineScena;
await p.click('[data-scena] li:has-text("Borsa di prova") [aria-label^="Sposta su"]');
await p.waitForFunction(o => window.PANNELLO.D.borse.find(b => b.id === 'borsa-di-prova').ordineScena < o, primaScena);
ok(true, 'in scena: spostata su di un posto');
await p.screenshot({ path: `${OUT}/pannello-scena-390.png`, fullPage: true });
await p.click('[data-scheda="borse"]');
for (let k = 0; k < 11; k++) {
  await p.click('[data-borse] li:has-text("Borsa di prova") [aria-label^="Sposta su"]');
  await p.waitForTimeout(250);
}
await p.waitForFunction(() => window.PANNELLO.D.borse[0].id === 'borsa-di-prova');
ok(true, 'nel catalogo: portata in cima con le frecce');

/* 7. sito pubblico */
console.log('7. Sito pubblico');
const controllaSito = async (w, nome) => {
  const s = await pagina(w);
  await versoEmulatore(s);
  await s.goto(SITO + '/');
  await s.waitForTimeout(800);
  await s.mouse.wheel(0, 300);
  await s.waitForFunction(() => window.SITO.daFirestore === true, null, { timeout: 15000 });
  await s.waitForTimeout(600);
  return s;
};
let s = await controllaSito(390);
let info = await s.evaluate(() => ({
  prima: document.querySelector('.carta .cartellino-nome').textContent,
  prezzo: document.querySelector('.carta .cartellino-prezzo').textContent,
  stato: (document.querySelector('.carta .stato') || {}).textContent,
  scena: window.SITO.scena.map(x => x.borsa),
  note: [...document.querySelectorAll('.nota')].map(n => n.textContent),
  filtri: [...document.querySelectorAll('.pastiglia')].map(x => x.textContent)
}));
ok(info.prima === 'Borsa di prova' && info.prezzo === '45,50 €' && info.stato === 'Pezzo unico', 'catalogo: prima la borsa di prova, «45,50 €», «Pezzo unico»');
ok(info.scena.length === 5 && info.scena.includes('borsa-di-prova') && !info.scena.includes('shopper-marrone-cuore'), 'scena: 5 borse, c\'è la prova, non c\'è più la shopper');
ok(info.note.some(n => n.includes('Manico') && n.includes('rivestito')), 'scena: la didascalia «Manico rivestito»');
ok(info.filtri.join(',') === 'Tutte,Clutch,Bauletti,Borse a mano', 'filtri dai tipi del pannello');
const k = info.scena.indexOf('borsa-di-prova');
const y = await s.evaluate(k => { const st = ScrollTrigger.getAll()[0]; return window.SCENA.primaBorsa() + (st.end - st.start) / (window.SITO.scena.length + .23) * k; }, k);
await s.evaluate(y => scrollTo(0, y), y);
await s.waitForTimeout(1800);
await s.screenshot({ path: `${OUT}/sito-scena-prova-390.png` });
await s.click('.carta a >> nth=0');
await s.waitForSelector('[data-scheda-miniature]:not([hidden]) button img', { timeout: 10000 });
ok(await s.locator('[data-scheda-miniature] button').count() === 2, 'scheda: 2 foto con le miniature');
await s.click('[data-scheda-miniature] button >> nth=1');
await s.waitForTimeout(500);
await s.screenshot({ path: `${OUT}/sito-scheda-prova-390.png` });
await s.close();

/* 8. venduta, poi nascosta */
console.log('8. Venduta e nascosta');
await p.click('[data-borse] li:has-text("Borsa di prova") .riga-apri');
await p.check('[name=stato][value=venduta]', { force: true });
await p.click('[data-salva-borsa]');
await p.waitForFunction(() => window.PANNELLO.D.borse.find(b => b.id === 'borsa-di-prova').stato === 'venduta');
s = await controllaSito(1440);
info = await s.evaluate(() => ({ stato: document.querySelector('.carta .stato').textContent, prezzo: document.querySelector('.carta .cartellino-prezzo').textContent }));
ok(info.stato === 'Venduta' && info.prezzo === 'Venduta', 'sito: la borsa venduta resta visibile con l\'etichetta «Venduta»');
await s.evaluate(() => scrollTo(0, document.getElementById('catalogo').offsetTop));
await s.waitForTimeout(1500);
await s.screenshot({ path: `${OUT}/sito-catalogo-1440.png` });
await s.close();

await p.click('[data-borse] li:has-text("Borsa di prova") .riga-apri');
await p.uncheck('[data-borsa] input[name=visibile]', { force: true });
await p.click('[data-salva-borsa]');
await p.waitForFunction(() => window.PANNELLO.D.borse.find(b => b.id === 'borsa-di-prova').nascosta === true);
s = await controllaSito(390);
info = await s.evaluate(() => ({ n: window.SITO.borse.length, c: window.SITO.borse.some(b => b.id === 'borsa-di-prova'), sc: window.SITO.scena.some(x => x.borsa === 'borsa-di-prova') }));
ok(info.n === 11 && !info.c && !info.sc, 'sito: la borsa nascosta non compare né nel catalogo né in scena');
await s.close();
ok(await leggiDoc('borse/borsa-di-prova', false) === null, 'una borsa nascosta non si può leggere da fuori');

/* 9. elimina */
console.log('9. Elimina');
await p.click('[data-borse] li:has-text("Borsa di prova") .riga-apri');
await p.click('[data-elimina-borsa]');
await p.waitForSelector('[data-conferma][open]');
ok(true, 'prima di eliminare chiede conferma');
await p.click('[data-conferma-si]');
await p.waitForFunction(() => !window.PANNELLO.D.borse.some(b => b.id === 'borsa-di-prova'));
ok(await leggiDoc('borse/borsa-di-prova') === null && await leggiDoc(`foto/${fotoId}`) === null && await leggiDoc('ritagli/borsa-di-prova') === null, 'eliminati anche foto e ritaglio');

/* 10. tipi e contatti */
console.log('10. Tipi e contatti');
await p.click('[data-scheda="tipi"]');
await p.fill('[data-nuovo-tipo] input', 'Zaini');
await p.click('[data-nuovo-tipo] button');
await p.waitForFunction(() => document.querySelector('[data-tipi]').textContent.includes('Zaini'));
ok(await p.isDisabled('[data-tipi] li:has-text("Clutch") button:has-text("Elimina")'), 'un tipo usato non si può eliminare');
await p.click('[data-tipi] li:has-text("Zaini") button:has-text("Rinomina")');
await p.fill('[data-tipi] .rinomina input', 'Zainetti');
await p.click('[data-tipi] .rinomina button[type=submit]');
await p.waitForFunction(() => document.querySelector('[data-tipi]').textContent.includes('Zainetti'));
await p.click('[data-tipi] li:has-text("Zainetti") button:has-text("Elimina")');
await p.click('[data-conferma-si]');
await p.waitForFunction(() => !document.querySelector('[data-tipi]').textContent.includes('Zainetti'));
ok(true, 'tipo creato, rinominato ed eliminato');
await p.click('[data-scheda="contatti"]');
await p.fill('[data-contatti] input[name=whatsapp]', '351 000 1111');
await p.fill('[data-contatti] input[name=instagram]', '@profilo.prova');
await p.click('[data-contatti] button[type=submit]');
await p.waitForTimeout(800);
const c = (await leggiDoc('impostazioni/contatti')).fields;
ok(c.whatsapp.stringValue === '393510001111' && c.instagram.stringValue === 'https://www.instagram.com/profilo.prova', 'contatti salvati (39 aggiunto, link Instagram completo)');
s = await controllaSito(390);
info = await s.evaluate(() => ({ wa: document.querySelector('[data-wa="generale"]').href, ig: document.querySelector('[data-instagram]').href }));
ok(info.wa.includes('wa.me/393510001111') && info.ig === 'https://www.instagram.com/profilo.prova', 'sito: WhatsApp e Instagram dal pannello');
await s.close();
await p.screenshot({ path: `${OUT}/pannello-contatti-390.png` });

/* 11. pannello a 1440 */
const g = p;                                                  // stessa pagina: resta entrata
await g.setViewportSize({ width: 1440, height: 900 });
await g.click('[data-scheda="borse"]');
await g.waitForTimeout(800);
await g.screenshot({ path: `${OUT}/pannello-borse-1440.png` });
await g.click('[data-scheda="scena"]');
await g.waitForTimeout(800);
await g.screenshot({ path: `${OUT}/pannello-scena-1440.png` });
await g.click('[data-scheda="borse"]');
await g.click('.riga-apri >> nth=0');
await g.waitForTimeout(600);
await g.screenshot({ path: `${OUT}/pannello-modulo-1440.png` });

await browser.close();
console.log(errori ? `\n${errori} PROBLEMI` : '\nTutto giusto.');
process.exit(errori ? 1 : 0);
