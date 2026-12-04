// Firestore spento o vuoto: il sito deve mostrare le borse di config.js, senza errori.
import { apriBrowser } from './browser.mjs';
const b = await apriBrowser();
for (const caso of ['errore', 'vuoto']) {
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  let errori = 0, chiamate = 0;
  p.on('pageerror', e => { errori++; console.log('ERRORE', e.message); });
  await p.route('https://firestore.googleapis.com/**', r => {
    chiamate++;
    if (caso === 'errore') return r.abort();
    const vuota = r.request().url().includes(':runQuery') ? '[{"readTime":"2026-12-04T00:00:00Z"}]' : r.request().url().includes(':batchGet') ? '[]' : '{}';
    return r.fulfill({ status: 200, contentType: 'application/json', body: vuota });
  });
  await p.goto('http://localhost:8765/');
  await p.mouse.wheel(0, 400);
  await p.waitForTimeout(2500);
  const r = await p.evaluate(() => ({ da: !!window.SITO.daFirestore, carte: document.querySelectorAll('.carta').length, scena: document.querySelectorAll('.posto').length, cookie: document.cookie }));
  console.log(`Firestore ${caso}: richieste ${chiamate}, dati da Firestore ${r.da}, carte ${r.carte}, borse in scena ${r.scena}, cookie "${r.cookie}", errori ${errori}`);
  await p.close();
}
await b.close();
