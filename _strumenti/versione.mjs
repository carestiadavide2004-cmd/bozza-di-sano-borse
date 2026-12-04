// Da lanciare dopo ogni modifica:  node _strumenti/versione.mjs
// 1) mette un nuovo numero ?v= su CSS e JS di tutte le pagine
// 2) scrive nei titoli e nelle anteprime il nome che trova in config.js
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const sito = join(dirname(fileURLToPath(import.meta.url)), '..');
const leggi = f => readFileSync(join(sito, f), 'utf8');
const finestra = {};
new Function('window', leggi('config.js'))(finestra);
const S = finestra.SITO;

const d = new Date(), z = n => String(n).padStart(2, '0');
const v = `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}${z(d.getHours())}${z(d.getMinutes())}`;
const sicuro = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const titolo = sicuro(`${S.nome} – ${S.sottotitolo}`);

for (const f of ['index.html', 'privacy.html', '404.html', 'admin/index.html']) {
  let t = leggi(f);
  t = t.replace(/((?:href|src)="[^"]+\.(?:css|js))\?v=(?!3\.15)[^"]*"/g, `$1?v=${v}"`);
  if (f === 'index.html') {
    t = t.replace(/<title>.*?<\/title>/, `<title>${titolo}</title>`)
         .replace(/(property="og:title" content=")[^"]*/, `$1${titolo}`)
         .replace(/(<a class="marchio"[^>]*>)[^<]*/, `$1${sicuro(S.nome)}`)
         .replace(/(<p class="piede-nome"[^>]*>)[^<]*/, `$1${sicuro(S.nome)}`);
  } else {
    t = t.replace(/<title>(.*?) – .*?<\/title>/, `<title>$1 – ${sicuro(S.nome)}</title>`);
  }
  writeFileSync(join(sito, f), t);
}
console.log('versione', v, '| nome', S.nome);
