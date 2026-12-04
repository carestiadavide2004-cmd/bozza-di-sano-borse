// node _strumenti/prove/prova-scontorno.mjs  (con un server statico sulla cartella del sito, porta 8765)
import { apriBrowser } from './browser.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
const out = process.argv[2];
mkdirSync(out, { recursive: true });
const b = await apriBrowser();
const p = await b.newPage();
p.on('console', m => { if (m.type() === 'error') console.log('console:', m.text()); });
p.on('pageerror', e => console.log('errore:', e.message));
const t = Date.now();
await p.goto('http://localhost:8765/_strumenti/prove/scontorno.html');
await p.waitForFunction('window.fatto === true', null, { timeout: 600000 });
const r = await p.evaluate('window.risultati');
for (const x of r) {
  writeFileSync(`${out}/${x.n}.webp`, Buffer.from(x.dati.split(',')[1], 'base64'));
  console.log(x.n, 'modello', x.tempo, 'ms | foto', x.kbFoto, 'KB | ritaglio', x.kbRitaglio, 'KB', x.larga + 'x' + x.alta);
}
console.log('totale', Math.round((Date.now() - t) / 1000), 's');
await b.close();
