import { apriBrowser } from './browser.mjs';
const U = 'https://carestiadavide2004-cmd.github.io/bozza-di-sano-borse/';
const b = await apriBrowser();
for (const w of [390, 1440]) {
  const c = await b.newContext({ viewport: { width: w, height: w < 900 ? 844 : 900 } });
  const p = await c.newPage();
  const esterne = [], errori = [];
  p.on('request', r => { if (!r.url().startsWith(U) && !r.url().startsWith('data:')) esterne.push(r.url()); });
  p.on('pageerror', e => errori.push(e.message));
  await p.goto(U + '?prova=' + Date.now(), { waitUntil: 'networkidle' });
  await p.waitForTimeout(1500);
  const allApertura = esterne.length;
  const v = await p.evaluate(() => document.querySelector('script[src*="dati.js"]')?.getAttribute('src'));
  await p.mouse.wheel(0, 500);
  await p.waitForTimeout(4000);
  const info = await p.evaluate(() => ({ carte: document.querySelectorAll('.carta').length, scena: document.querySelectorAll('.posto').length, firestore: !!window.SITO.daFirestore }));
  console.log(`${w}px: richieste esterne all'apertura ${allApertura}, cookie ${(await c.cookies()).length}, ${v}, dopo lo scorrimento: ${[...new Set(esterne.map(u => new URL(u).hostname))].join(', ') || 'nessuna'}, carte ${info.carte}, scena ${info.scena}, dati da Firestore ${info.firestore}, errori ${errori.length}`);
  await c.close();
}
const c = await b.newContext({ viewport: { width: 390, height: 844 } });
const p = await c.newPage();
await p.goto(U + 'admin/', { waitUntil: 'networkidle' });
await p.waitForSelector('[data-vista="login"]:not([hidden])', { timeout: 15000 });
console.log('pannello: pagina di login visibile, robots =', await p.getAttribute('meta[name=robots]', 'content'), '| emulatore attivo:', await p.isVisible('[data-emulatore]'));
await p.goto(U + 'admin', { waitUntil: 'networkidle' });
console.log('/admin senza barra porta a:', new URL(p.url()).pathname);
for (const f of ['admin/scontorno/isnet.q8', 'admin/scontorno/ort-wasm-simd-threaded.wasm', 'admin/scontorno/isnet.onnx', 'admin/lib/firebase-firestore.js', 'DATI.md', 'firestore.rules', 'ISTRUZIONI-PANNELLO.md']) {
  const r = await fetch(U + f, { method: 'HEAD' });
  console.log(f, r.status, r.headers.get('content-length') || '');
}
await b.close();
