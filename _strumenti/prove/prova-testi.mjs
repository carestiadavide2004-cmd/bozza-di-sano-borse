// Testi lunghi senza limiti: pannello a 390 px, sito a 390 e 1440 px.
// Sull'emulatore, con utenti finti. Uso: node _strumenti/prove/prova-testi.mjs <cartella per le foto>
import { apriBrowser } from './browser.mjs';
import { UTENTI, creaUtenti, svuotaFirestore } from './utenti-finti.mjs';
import { versoEmulatore } from './emulatore-rete.mjs';
const OUT = process.argv[2], SITO = 'http://localhost:8765';
const EMU = 'http://127.0.0.1:8080/v1/projects/demo-di-sano-borse/databases/(default)/documents';
let errori = 0;
const ok = (c, t) => { console.log((c ? '  ✔ ' : '  ✘ ') + t); if (!c) errori++; };
const leggi = async p => (await (await fetch(`${EMU}/${p}`, { headers: { Authorization: 'Bearer owner' } })).json()).fields;

/* i testi delle prove */
const CLIENTE = 'Realizziamo a mano, con passione e cura per i dettagli borse all’uncinetto dalle forme più classiche a quelle più originali e moderne. Utilizziamo filati e materiali selezionati, lavorati con pazienza e creatività per dare vita a modelli adatti per ogni occasione. Ogni creazione è realizzata con amore e attenzione, per offrire accessori unici e personalizzati, che racchiudono la cura del lavoro artigianale e la passione per lo stile.';
const lungo = n => {
  const base = CLIENTE + ' Ogni modello nasce da un disegno fatto a mano, poi scegliamo insieme i colori e i filati. ';
  let s = ''; while (s.length < n) s += base;
  return s.slice(0, n - 1).trimEnd() + '.';
};
const MILLECINQUECENTO = lungo(1500);
const TITOLI_LUNGHI = {
  scenaTitolo: 'Eccole, scelte con cura tra le nostre creazioni,', scenaCorsivo: 'una alla volta, da guardare da vicino',
  nascitaRiga1: 'Dal gomitolo di filato morbido', nascitaRiga2: 'alla borsa finita, punto dopo punto',
  catalogoTitolo: 'Tutte le borse della collezione', catalogoTesto: lungo(400),
  chiusuraTitolo: 'Ogni borsa è unica, fatta a mano e pensata per durare.', chiusuraCorsivo: 'Scegli la tua, oppure chiedila su misura.',
  chiusuraTesto: lungo(600)
};
const ESTREMI = Object.fromEntries(['scenaTitolo', 'scenaCorsivo', 'nascitaRiga1', 'nascitaRiga2', 'catalogoTitolo', 'chiusuraTitolo', 'chiusuraCorsivo']
  .map(k => [k, lungo(150)]));

await creaUtenti(); await svuotaFirestore();
const browser = await apriBrowser();
const pagina = async w => {
  const p = await browser.newPage({ viewport: { width: w, height: w < 900 ? 844 : 900 }, deviceScaleFactor: w < 900 ? 2 : 1 });
  p.on('pageerror', e => { console.log('  ERRORE pagina:', e.message); errori++; });
  return p;
};

/* ---------- pannello ---------- */
console.log('1. Pannello (390 px)');
const p = await pagina(390);
await p.goto(`${SITO}/admin/?emulatore`);
await p.waitForSelector('[data-vista="login"]:not([hidden])');
await p.fill('input[name=email]', UTENTI.cliente.email);
await p.fill('input[name=password]', UTENTI.cliente.password);
await p.click('[data-login-invio]');
await p.waitForSelector('[data-borse-vuoto]:not([hidden])');
await p.click('[data-pagina="borse"] [data-importa]');
await p.click('[data-conferma-si]');
await p.waitForFunction(() => window.PANNELLO.D.borse.length === 11 && /^Fatto/.test(document.querySelector('[data-avviso]').textContent), null, { timeout: 120000 });

await p.click('[data-scheda="testi"]');
await p.waitForFunction(() => document.querySelector('[data-testi] [name=catalogoTitolo]').value === 'Catalogo');
ok(!(await p.$('.conta-caratteri')) && !(await p.$('[data-testi] [maxlength]')), 'nessun contatore e nessun limite sui campi');
const salvaTesti = async testi => {
  await p.click('[data-scheda="testi"]');
  // prima tutto originale: premo solo i «Ripristina» accesi
  await p.evaluate(() => document.querySelectorAll('.campo-testo .link:not(:disabled)').forEach(b => b.click()));
  for (const [k, v] of Object.entries(testi)) await p.fill(`[data-testi] [name=${k}]`, v);
  await p.evaluate(() => { document.querySelector('[data-avviso]').textContent = ''; });
  await p.click('[data-testi] [type=submit]');
  await p.waitForFunction(() => /Testi salvati/.test(document.querySelector('[data-avviso]').textContent), null, { timeout: 15000 });
};
await p.fill('[data-testi] [name=descrizione]', lungo(3001));
ok((await p.inputValue('[data-testi] [name=descrizione]')).length === 3001, 'un testo incollato non viene tagliato');
await p.click('[data-testi] [type=submit]');
ok(/troppo lungo: il massimo è 3000/.test(await p.textContent('[data-testi-errore]')), 'oltre il tetto tecnico (3000): messaggio chiaro, niente salvato');
await salvaTesti({ descrizione: MILLECINQUECENTO });
ok((await leggi('impostazioni/testi')).descrizione.stringValue === MILLECINQUECENTO, 'descrizione di 1500 caratteri salvata intera');
await p.evaluate(() => document.querySelector('[data-testi] [name=descrizione]').scrollIntoView({ block: 'start' }));
await p.screenshot({ path: `${OUT}/testi-lunghi-pannello-390.png` });

/* descrizione di una borsa: 1500 caratteri */
await p.click('[data-scheda="borse"]');
const nomeBorsa = await p.evaluate(() => window.PANNELLO.D.borse[0].nome), idBorsa = await p.evaluate(() => window.PANNELLO.D.borse[0].id);
await p.click(`[data-borse] li:has-text("${nomeBorsa}") .riga-apri`);
ok(!(await p.getAttribute('[data-borsa] [name=descrizione]', 'maxlength')), 'descrizione della borsa: nessun limite nel campo');
await p.fill('[data-borsa] [name=descrizione]', 'Manico intrecciato\n' + lungo(1500));
await p.click('[data-salva-borsa]');
await p.waitForFunction(id => (window.PANNELLO.D.borse.find(b => b.id === id).descrizione || '').length > 1500, idBorsa, { timeout: 15000 });
ok(true, 'descrizione della borsa di 1500 caratteri salvata');

/* ---------- sito ---------- */
const sito = async (w, nome, foto) => {
  const s = await pagina(w);
  await versoEmulatore(s);
  await s.goto(SITO + '/');
  await s.waitForTimeout(700);
  await s.mouse.wheel(0, 300);
  await s.waitForFunction(() => window.SITO.testiFirestore && window.SITO.daFirestore, null, { timeout: 15000 });
  await s.waitForTimeout(900);
  const fuori = await s.evaluate(() => ({
    laterale: document.documentElement.scrollWidth - innerWidth,
    testi: [...document.querySelectorAll('[data-testo]:not([hidden])')].filter(n => { const r = n.getBoundingClientRect(); return r.left < -1 || r.right > innerWidth + 1; }).map(n => n.dataset.testo),
    lunga: document.querySelector('[data-nascita]').classList.contains('nascita--lunga'),
    rimpiccioliti: [...document.querySelectorAll('[data-adatta]')].filter(t => t.style.fontSize).map(t => t.id + ' ' + t.style.fontSize)
  }));
  ok(fuori.laterale <= 0 && !fuori.testi.length, `${nome} ${w}px: nessun testo fuori dallo schermo ${fuori.testi.join(' ')}`);
  console.log(`     titoli rimpiccioliti: ${fuori.rimpiccioliti.join(', ') || 'nessuno'}${w >= 900 ? ' · descrizione sotto l\'animazione: ' + (fuori.lunga ? 'sì' : 'no') : ''}`);
  const tocca = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

  /* scena: il titolo non tocca la borsa ferma al centro */
  await s.evaluate(() => scrollTo(0, window.SCENA.primaBorsa()));
  await s.waitForTimeout(1600);
  const sc = await s.evaluate(() => {
    const t = document.querySelector('.titolo-scena').getBoundingClientRect();
    const b = [...document.querySelectorAll('.posto')].filter(p => getComputedStyle(p).visibility === 'visible')
      .flatMap(p => [...p.querySelectorAll('.corpo img')]).map(i => i.getBoundingClientRect()).filter(r => r.width && r.bottom > 0 && r.top < innerHeight);
    return { t: { left: t.left, right: t.right, top: t.top, bottom: t.bottom }, b: b.map(r => ({ left: r.left, right: r.right, top: r.top, bottom: r.bottom })) };
  });
  ok(sc.b.length && !sc.b.some(r => tocca(sc.t, r)), `${nome} ${w}px: scena, il titolo non tocca la borsa`);
  if (foto) await s.screenshot({ path: `${OUT}/${nome}-scena-${w}.png` });

  /* gomitolo: fine dell'animazione, il titolo non tocca il disegno */
  await s.evaluate(() => { const r = document.querySelector('[data-nascita-corsa]').getBoundingClientRect(); scrollTo(0, scrollY + r.bottom - innerHeight - 4); });
  await s.waitForTimeout(1600);
  const na = await s.evaluate(() => {
    const R = n => { const r = n.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }; };
    return { t: R(document.querySelector('.titolo-nascita')), f: R(document.querySelector('[data-fatta]')), d: R(document.querySelector('[data-testo=descrizione]')), alto: innerHeight };
  });
  ok(!tocca(na.t, na.f) && na.t.top >= 0 && na.t.bottom <= na.alto, `${nome} ${w}px: gomitolo, il titolo è tutto visibile e non tocca la borsa`);
  if (w >= 900 && !fuori.lunga) ok(na.d.bottom <= na.alto && na.d.top >= na.t.bottom, `${nome} ${w}px: la descrizione sta nello schermo agganciato, sotto il titolo`);
  if (foto) await s.screenshot({ path: `${OUT}/${nome}-gomitolo-${w}.png` });
  if (w < 900 || fuori.lunga) {
    /* descrizione sotto l'animazione: si legge scorrendo, dall'inizio alla fine */
    const d = await s.evaluate(() => {
      const c = document.querySelector('[data-nascita-corsa]').getBoundingClientRect(), d = document.querySelector('[data-testo=descrizione]').getBoundingClientRect();
      return { sotto: d.top >= c.bottom - 1 };
    });
    ok(d.sotto, `${nome} ${w}px: la descrizione è sotto l'animazione e si legge scorrendo`);
    if (foto) {
      await s.evaluate(() => { const d = document.querySelector('[data-testo=descrizione]'); scrollTo(0, scrollY + d.getBoundingClientRect().top - 120); });
      await s.waitForTimeout(1200);
      await s.screenshot({ path: `${OUT}/${nome}-descrizione-${w}.png` });
    }
  }

  /* catalogo e chiusura: il testo sta sotto il titolo, niente sovrapposizioni */
  const cc = await s.evaluate(() => {
    const r = s => document.querySelector(s).getBoundingClientRect();
    return { cat: r('[data-testo=catalogoTesto]').top >= r('#titolo-catalogo').bottom - 1, chi: r('.chiusura-azioni').top >= r('#titolo-chiusura').bottom };
  });
  ok(cc.cat && cc.chi, `${nome} ${w}px: catalogo e chiusura, i testi non si sovrappongono`);
  if (foto) {
    await s.evaluate(() => scrollTo(0, scrollY + document.getElementById('catalogo').getBoundingClientRect().top));
    await s.waitForTimeout(1400);
    await s.screenshot({ path: `${OUT}/${nome}-catalogo-${w}.png` });
    await s.evaluate(() => { const c = document.querySelector('[data-grande-cartellino]'); scrollTo(0, scrollY + c.getBoundingClientRect().top - 40); });
    await s.waitForTimeout(1400);
    await s.screenshot({ path: `${OUT}/${nome}-chiusura-${w}.png` });
  }
  return s;
};

console.log('2. Sito con la descrizione della cliente');
await salvaTesti({ descrizione: CLIENTE });
for (const w of [390, 1440]) await (await sito(w, 'cliente', w === 1440)).close();

console.log('3. Sito con 1500 caratteri e titoli lunghi');
await salvaTesti({ descrizione: MILLECINQUECENTO, ...TITOLI_LUNGHI });
for (const w of [390, 1440]) {
  const s = await sito(w, 'lunghi', true);
  /* scheda della borsa con la descrizione lunga */
  await s.evaluate(id => { location.hash = '#borsa-' + id; }, idBorsa);
  await s.waitForSelector('dialog[open]', { timeout: 10000 });
  await s.waitForTimeout(800);
  const sch = await s.evaluate(() => {
    const d = document.querySelector('dialog[open]');
    const l = [...d.querySelectorAll('li')].pop();
    const sc = [...d.querySelectorAll('*')].find(n => n.scrollHeight > n.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(n).overflowY)) || d;
    sc.scrollTop = sc.scrollHeight;
    return { lunghezza: l ? l.textContent.length : 0 };
  });
  await s.waitForTimeout(500);
  const visibile = await s.evaluate(() => { const l = [...document.querySelector('dialog[open]').querySelectorAll('li')].pop().getBoundingClientRect(); return l.bottom <= innerHeight && l.right <= innerWidth + 1; });
  ok(sch.lunghezza >= 1490 && visibile, `lunghi ${w}px: scheda della borsa, la descrizione di 1500 caratteri si legge fino in fondo`);
  await s.screenshot({ path: `${OUT}/lunghi-scheda-${w}.png` });
  await s.close();
}

console.log('4. Caso estremo: titoli da 150 caratteri (solo misure)');
await salvaTesti({ descrizione: lungo(3000), catalogoTesto: lungo(3000), chiusuraTesto: lungo(3000), ...ESTREMI });
for (const w of [390, 1440]) await (await sito(w, 'estremi', false)).close();

await browser.close();
console.log(errori ? `${errori} problemi.` : 'Tutto giusto.');
process.exit(errori ? 1 : 0);
