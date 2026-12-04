/* =========================================================
   scontorno.js – toglie lo sfondo DENTRO il browser, senza servizi online
   Si carica solo nel pannello e solo quando si preme "Scontorna".
   Modello IS-Net (Apache 2.0) con ONNX Runtime Web (MIT): file in admin/scontorno/
   La prima volta scarica circa 45 MB (60 MB senza compressione), poi li tiene nel telefono.
   ========================================================= */
const CARTELLA = new URL('./scontorno/', import.meta.url);
const VERSIONE = 'scontorno-isnet-1';      // cambiala se cambiano i file del modello
const LATO = 1024;                          // misura che il modello vuole

let pronto = null;                          // la sessione del modello, preparata una volta sola

/* Scarica un file mostrando l'avanzamento; lo tiene nella cache del telefono */
async function scarica(nome, peso, avanza) {
  const url = new URL(nome, CARTELLA).href;
  let cache = null;
  try { cache = await caches.open(VERSIONE); } catch { /* senza cache: si scarica ogni volta */ }
  let r = cache && await cache.match(url);
  if (!r) {
    r = await fetch(url);
    if (!r.ok) throw Object.assign(new Error('download'), { code: 'scontorno/download' });
    if (cache) {
      try { await cache.put(url, r.clone()); } catch { /* spazio pieno: va bene lo stesso */ }
    }
  }
  const totale = peso;                                   // peso vero del file (la rete potrebbe comprimerlo)
  const lettore = r.body.getReader(), pezzi = [];
  let letti = 0;
  for (;;) {
    const { done, value } = await lettore.read();
    if (done) break;
    pezzi.push(value);
    letti += value.length;
    avanza(Math.min(letti, totale));
  }
  const tutto = new Uint8Array(letti);
  let o = 0;
  for (const p of pezzi) { tutto.set(p, o); o += p.length; }
  return tutto;
}

/* Prepara il modello. avanza(frazione 0..1, testo) */
export function prepara(avanza = () => {}) {
  if (!pronto) pronto = (async () => {
    const ort = await import('./scontorno/ort.wasm.min.mjs');
    const pesi = { wasm: 14848852, onnx: 2720753, q8: 43983360, scale: 57224, json: 7139 };
    const fatti = {};
    const tot = Object.values(pesi).reduce((a, b) => a + b, 0);
    const passo = k => n => {
      fatti[k] = n;
      const f = Object.values(fatti).reduce((a, b) => a + b, 0) / tot;
      avanza(f * 0.92, `Scarico lo scontorno: ${Math.round(f * 100)}%`);
    };
    const [wasm, onnx, q8, scale, json] = await Promise.all([
      scarica('ort-wasm-simd-threaded.wasm', pesi.wasm, passo('wasm')),
      scarica('isnet.onnx', pesi.onnx, passo('onnx')),
      scarica('isnet.q8', pesi.q8, passo('q8')),
      scarica('isnet.scale', pesi.scale, passo('scale')),
      scarica('isnet.json', pesi.json, passo('json'))
    ]);
    avanza(0.94, 'Preparo lo scontorno…');
    /* i pesi arrivano a 8 bit: li riporto a 32 bit (come il modello originale) */
    const indice = JSON.parse(new TextDecoder().decode(json));
    const sc = new Float32Array(scale.buffer, scale.byteOffset, scale.byteLength / 4);
    const q = new Int8Array(q8.buffer, q8.byteOffset, q8.byteLength);
    const pieni = new Float32Array(indice.totale / 4);
    for (const p of indice.pezzi) {
      const perCanale = p.n / p.ch, base = p.f / 4;
      for (let c = 0; c < p.ch; c++) {
        const s = sc[p.sc + c], da = p.q + c * perCanale, a = base + c * perCanale;
        for (let i = 0; i < perCanale; i++) pieni[a + i] = q[da + i] * s;
      }
    }
    ort.env.wasm.numThreads = 1;                 // GitHub Pages non permette piu' fili di lavoro
    ort.env.wasm.wasmBinary = wasm.buffer;
    ort.env.wasm.wasmPaths = { mjs: new URL('ort-wasm-simd-threaded.mjs', CARTELLA).href };
    const sessione = await ort.InferenceSession.create(onnx, {
      executionProviders: ['wasm'],
      graphOptimizationLevel: 'all',
      externalData: [{ path: 'isnet.pesi', data: new Uint8Array(pieni.buffer) }]
    });
    return { ort, sessione };
  })().catch(e => { pronto = null; throw e; });
  return pronto;
}

/* Scontorna una foto (immagine o tela, gia' ridotta a 1600 px).
   Restituisce una tela trasparente ritagliata attorno alla borsa. */
export async function scontorna(img, avanza = () => {}) {
  const { ort, sessione } = await prepara(avanza);
  avanza(0.96, 'Sto scontornando la borsa…');
  await new Promise(r => setTimeout(r, 30));      // lascia il tempo di mostrare il messaggio
  const W = img.naturalWidth || img.width, H = img.naturalHeight || img.height;

  /* 1. ingresso del modello: 1024 x 1024, valori da -0.5 a 0.5 */
  const c = document.createElement('canvas');
  c.width = c.height = LATO;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingQuality = 'high';
  x.drawImage(img, 0, 0, LATO, LATO);
  const px = x.getImageData(0, 0, LATO, LATO).data, N = LATO * LATO;
  const ingresso = new Float32Array(3 * N);
  for (let i = 0; i < N; i++) {
    ingresso[i] = px[i * 4] / 255 - 0.5;
    ingresso[i + N] = px[i * 4 + 1] / 255 - 0.5;
    ingresso[i + 2 * N] = px[i * 4 + 2] / 255 - 0.5;
  }
  const t0 = performance.now();
  const uscita = await sessione.run({ [sessione.inputNames[0]]: new ort.Tensor('float32', ingresso, [1, 3, LATO, LATO]) });
  const tempo = performance.now() - t0;
  const m = uscita[sessione.outputNames[0]].data;

  /* 2. maschera da 0 a 1 */
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < N; i++) { if (m[i] < lo) lo = m[i]; if (m[i] > hi) hi = m[i]; }
  const a = new Float32Array(N), k = 1 / (hi - lo || 1);
  for (let i = 0; i < N; i++) a[i] = (m[i] - lo) * k;

  /* 3. tengo solo la borsa: il pezzo piu' grande e quelli vicini (via fiori, vasi, ombre lontane) */
  const tieni = soloLaBorsa(a, LATO);
  if (!tieni) throw Object.assign(new Error('vuoto'), { code: 'scontorno/vuoto' });
  for (let i = 0; i < N; i++) {
    const v = a[i] * tieni[i];
    a[i] = v < 0.06 ? 0 : v > 0.94 ? 1 : (v - 0.06) / 0.88;    // bordo un po' piu' deciso
  }

  /* 4. maschera alla misura della foto */
  const mc = document.createElement('canvas');
  mc.width = mc.height = LATO;
  const mx = mc.getContext('2d');
  const md = mx.createImageData(LATO, LATO);
  for (let i = 0; i < N; i++) { const v = Math.round(a[i] * 255); md.data[i * 4] = v; md.data[i * 4 + 3] = 255; }
  mx.putImageData(md, 0, 0);
  const f = document.createElement('canvas');
  f.width = W; f.height = H;
  const fx = f.getContext('2d', { willReadFrequently: true });
  fx.imageSmoothingQuality = 'high';
  fx.drawImage(mc, 0, 0, W, H);
  const grande = fx.getImageData(0, 0, W, H).data;
  fx.clearRect(0, 0, W, H);
  fx.drawImage(img, 0, 0, W, H);
  const foto = fx.getImageData(0, 0, W, H);
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0, i = 0; y < H; y++) {
    for (let xx = 0; xx < W; xx++, i++) {
      const v = grande[i * 4];
      foto.data[i * 4 + 3] = v;
      if (v > 10) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
  }
  if (x1 < 0) throw Object.assign(new Error('vuoto'), { code: 'scontorno/vuoto' });
  fx.putImageData(foto, 0, 0);

  /* 5. ritaglio attorno alla borsa, con un piccolo margine */
  const pad = Math.round(Math.max(x1 - x0, y1 - y0) * 0.015);
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad);
  x1 = Math.min(W - 1, x1 + pad); y1 = Math.min(H - 1, y1 + pad);
  const r = document.createElement('canvas');
  r.width = x1 - x0 + 1; r.height = y1 - y0 + 1;
  r.getContext('2d').drawImage(f, x0, y0, r.width, r.height, 0, 0, r.width, r.height);
  avanza(1, 'Fatto');
  return { tela: r, tempo, quota: (x1 - x0 + 1) * (y1 - y0 + 1) / (W * H) };
}

/* Pezzi della maschera (soglia 0.5): tengo il piu' grande e quelli che lo toccano
   o sono dentro il suo riquadro e abbastanza grandi. Restituisce 0/1 per pixel, allargato di 4 px. */
function soloLaBorsa(a, L) {
  const N = L * L, etichetta = new Int32Array(N), pila = new Int32Array(N);
  const pezzi = [];
  for (let s = 0; s < N; s++) {
    if (a[s] < 0.5 || etichetta[s]) continue;
    const id = pezzi.length + 1;
    let n = 0, top = 0, x0 = L, y0 = L, x1 = 0, y1 = 0;
    pila[top++] = s; etichetta[s] = id;
    while (top) {
      const p = pila[--top], x = p % L, y = (p / L) | 0;
      n++;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (x > 0 && !etichetta[p - 1] && a[p - 1] >= 0.5) { etichetta[p - 1] = id; pila[top++] = p - 1; }
      if (x < L - 1 && !etichetta[p + 1] && a[p + 1] >= 0.5) { etichetta[p + 1] = id; pila[top++] = p + 1; }
      if (y > 0 && !etichetta[p - L] && a[p - L] >= 0.5) { etichetta[p - L] = id; pila[top++] = p - L; }
      if (y < L - 1 && !etichetta[p + L] && a[p + L] >= 0.5) { etichetta[p + L] = id; pila[top++] = p + L; }
    }
    pezzi.push({ id, n, x0, y0, x1, y1 });
  }
  if (!pezzi.length) return null;
  const big = pezzi.reduce((m, p) => (p.n > m.n ? p : m));
  if (big.n < N * 0.01) return null;
  const mx = (big.x1 - big.x0) * 0.04, my = (big.y1 - big.y0) * 0.04;
  const ok = new Uint8Array(pezzi.length + 1);
  for (const p of pezzi) {
    const dentro = p.x0 >= big.x0 - mx && p.x1 <= big.x1 + mx && p.y0 >= big.y0 - my && p.y1 <= big.y1 + my;
    ok[p.id] = p === big || (dentro && p.n >= big.n * 0.002) ? 1 : 0;
  }
  /* zona da tenere: i pezzi scelti, allargati di 4 px (cosi' restano i bordi morbidi) */
  let z = new Uint8Array(N);
  for (let i = 0; i < N; i++) z[i] = ok[etichetta[i]];
  for (let r = 0; r < 4; r++) {
    const n2 = z.slice();
    for (let i = 0; i < N; i++) {
      if (z[i]) continue;
      const x = i % L;
      if ((x > 0 && z[i - 1]) || (x < L - 1 && z[i + 1]) || (i >= L && z[i - L]) || (i < N - L && z[i + L])) n2[i] = 1;
    }
    z = n2;
  }
  return z;
}
