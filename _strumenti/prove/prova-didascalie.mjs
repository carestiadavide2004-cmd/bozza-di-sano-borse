// Didascalie messe dal pannello (posizione automatica): foto della scena a 390 e 1440 px, sull'emulatore.
import { apriBrowser } from './browser.mjs';
import { versoEmulatore } from './emulatore-rete.mjs';
const OUT = process.argv[2];
const EMU = 'http://127.0.0.1:8080/v1/projects/demo-di-sano-borse/databases/(default)/documents';
const H = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
const did = (testo, x, y) => ({ mapValue: { fields: { testo: { stringValue: testo }, x: { doubleValue: x }, y: { doubleValue: y } } } });
// due borse in scena con didascalie "automatiche": una con i punti su lati diversi, una con i punti dallo stesso lato
const prova = { 'clutch-bordeaux-filo-dorato': [did('Filo dorato', 22, 30), did('Bordo intrecciato', 80, 14)],
                'clutch-nera-paillettes': [did('Paillettes lucide', 70, 70), did('Manico rivestito', 62, 8)] };
for (const [id, d] of Object.entries(prova)) {
  const r = await fetch(`${EMU}/borse/${id}?updateMask.fieldPaths=didascalie`, { method: 'PATCH', headers: H, body: JSON.stringify({ fields: { didascalie: { arrayValue: { values: d } } } }) });
  if (!r.ok) throw new Error(await r.text());
}
const b = await apriBrowser();
for (const w of [390, 1440]) {
  const p = await b.newPage({ viewport: { width: w, height: w < 900 ? 844 : 900 }, deviceScaleFactor: w < 900 ? 2 : 1 });
  p.on('pageerror', e => console.log('ERRORE', e.message));
  await versoEmulatore(p);
  await p.goto('http://localhost:8765/');
  await p.mouse.wheel(0, 200);
  await p.waitForFunction(() => window.SITO.daFirestore === true);
  await p.waitForTimeout(800);
  for (const id of Object.keys(prova)) {
    const y = await p.evaluate(id => {
      const k = window.SITO.scena.findIndex(s => s.borsa === id), N = window.SITO.scena.length;
      const st = ScrollTrigger.getAll().find(t => t.trigger && t.trigger.id === 'scena');
      return st.start + (st.end - st.start) * ((0.46 + k + 0.22) / (N - 0.45 + 0.22));
    }, id);
    await p.evaluate(y => scrollTo(0, y), y);
    await p.waitForTimeout(2200);
    await p.screenshot({ path: `${OUT}/didascalie-${id}-${w}.png` });
  }
  await p.close();
}
await b.close();
