/* =========================================================
   foto.js – prepara le foto nel telefono, prima di salvarle
   - legge la foto scelta (il browser la raddrizza da solo)
   - la ridisegna su una tela: cosi' spariscono TUTTI i metadati, compresa la posizione GPS
   - la salva in WebP, entro un peso massimo
   ========================================================= */

export const GRANDE = { lato: 1600, byte: 250 * 1024 };   // foto della scheda (documenti "foto")
export const MINI = { corto: 480, byte: 88 * 1024 };      // miniatura del catalogo (dentro il documento della borsa)
export const RITAGLIO = { lato: 800, byte: 195 * 1024 };  // borsa scontornata o con cornice (documenti "ritagli")

export class ErroreFoto extends Error {
  constructor(codice) { super(codice); this.code = codice; }
}

/* Apre un file (o un indirizzo) come immagine. */
export function apri(origine) {
  return new Promise((ok, no) => {
    const file = origine instanceof Blob;
    if (file && origine.type && !/^image\//.test(origine.type)) return no(new ErroreFoto('foto/non-immagine'));
    if (file && origine.size > 50 * 1024 * 1024) return no(new ErroreFoto('foto/troppo-grande'));
    const url = file ? URL.createObjectURL(origine) : origine;
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => { if (file) URL.revokeObjectURL(url); ok(img); };
    img.onerror = () => { if (file) URL.revokeObjectURL(url); no(new ErroreFoto('foto/illeggibile')); };
    img.src = url;
  });
}

/* Disegna l'immagine su una tela nuova, alla scala data. */
export function tela(img, scala = 1, sfondo = null) {
  const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * scala));
  c.height = Math.max(1, Math.round(h * scala));
  const x = c.getContext('2d');
  if (sfondo) { x.fillStyle = sfondo; x.fillRect(0, 0, c.width, c.height); }
  x.imageSmoothingEnabled = true;
  x.imageSmoothingQuality = 'high';
  /* riduzioni forti a meta' per volta: il risultato resta nitido */
  let src = img, sw = w, sh = h;
  while (sw / 2 > c.width * 1.1 && sh / 2 > c.height * 1.1) {
    const t = document.createElement('canvas');
    t.width = Math.round(sw / 2); t.height = Math.round(sh / 2);
    const tx = t.getContext('2d');
    tx.imageSmoothingQuality = 'high';
    tx.drawImage(src, 0, 0, t.width, t.height);
    src = t; sw = t.width; sh = t.height;
  }
  x.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

/* ---------- WebP: quello del browser se c'e', altrimenti libwebp (lib/webp) ---------- */
const NATIVO = (() => {
  try {
    const c = document.createElement('canvas'); c.width = c.height = 2;
    return c.toDataURL('image/webp').startsWith('data:image/webp');
  } catch { return false; }
})();
let codificatore = null;
async function libwebp() {
  if (!codificatore) codificatore = import('./lib/webp/webp_enc.js').then(m => m.default({ noInitialRun: true }));
  return codificatore;
}
const OPZIONI = {
  quality: 80, target_size: 0, target_PSNR: 0, method: 4, sns_strength: 50, filter_strength: 60, filter_sharpness: 0,
  filter_type: 1, partitions: 0, segments: 4, pass: 1, show_compressed: 0, preprocessing: 0, autofilter: 0,
  partition_limit: 0, alpha_compression: 1, alpha_filtering: 1, alpha_quality: 100, lossless: 0, exact: 0, image_hint: 0,
  emulate_jpeg_size: 0, thread_level: 0, low_memory: 0, near_lossless: 100, use_delta_palette: 0, use_sharp_yuv: 0
};
export async function webp(c, qualita) {
  if (NATIVO) {
    const blob = await new Promise(ok => c.toBlob(ok, 'image/webp', qualita));
    if (blob && blob.type === 'image/webp') return blob;
  }
  const m = await libwebp();
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height);
  const r = m.encode(d.data, c.width, c.height, { ...OPZIONI, quality: Math.round(qualita * 100) });
  if (!r) throw new ErroreFoto('foto/webp');
  return new Blob([r.buffer || r], { type: 'image/webp' });
}
export const comeTesto = blob => new Promise((ok, no) => {
  const r = new FileReader();
  r.onload = () => ok(r.result);
  r.onerror = () => no(new ErroreFoto('foto/illeggibile'));
  r.readAsDataURL(blob);
});

/* Riduce e comprime finche' non sta nel peso massimo. scala0: misura di partenza. */
async function comprimi(img, scala0, maxByte, qualita = [0.84, 0.78, 0.72, 0.66, 0.6]) {
  let scala = scala0;
  for (let giro = 0; giro < 6; giro++) {
    const c = tela(img, scala);
    for (const q of qualita) {
      const blob = await webp(c, q);
      if (blob.size <= maxByte) return { dati: await comeTesto(blob), larga: c.width, alta: c.height, byte: blob.size };
    }
    scala *= 0.86;
  }
  throw new ErroreFoto('foto/pesante');
}

/* Da una foto del telefono: la foto grande (scheda) e la miniatura (catalogo). */
export async function preparaFoto(origine) {
  const img = origine instanceof HTMLImageElement ? origine : await apri(origine);
  const w = img.naturalWidth, h = img.naturalHeight;
  if (w < 200 || h < 200) throw new ErroreFoto('foto/piccola');
  const grande = await comprimi(img, Math.min(1, GRANDE.lato / Math.max(w, h)), GRANDE.byte);
  return { grande, img };
}
export async function miniatura(img) {
  const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
  return comprimi(img, Math.min(1, MINI.corto / Math.min(w, h)), MINI.byte, [0.8, 0.74, 0.68, 0.62]);
}

/* Ritaglio della scena (trasparente): lato lungo 800 px, sotto i 195 KB */
export async function preparaRitaglio(c) {
  return comprimi(c, Math.min(1, RITAGLIO.lato / Math.max(c.width, c.height)), RITAGLIO.byte, [0.88, 0.82, 0.76, 0.7, 0.64]);
}

/* "Usa la foto con la cornice": la foto dentro un bordo color cartoncino, come una stampa */
export function conCornice(img) {
  const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
  const lato = 760, s = Math.min(1, lato / Math.max(w, h));
  const fw = Math.round(w * s), fh = Math.round(h * s);
  const b = Math.round(Math.max(fw, fh) * 0.045);                 // spessore del bordo
  const c = document.createElement('canvas');
  c.width = fw + 2 * b; c.height = fh + 2 * b;
  const x = c.getContext('2d');
  x.fillStyle = '#F4EAD8';
  x.fillRect(0, 0, c.width, c.height);
  x.imageSmoothingQuality = 'high';
  x.drawImage(tela(img, s), b, b, fw, fh);
  x.strokeStyle = 'rgba(47,34,30,.28)';                            // filo sottile attorno alla foto
  x.lineWidth = 1.5;
  x.strokeRect(b - 0.75, b - 0.75, fw + 1.5, fh + 1.5);
  x.strokeStyle = 'rgba(47,34,30,.16)';                            // bordo esterno appena segnato
  x.lineWidth = 2;
  x.strokeRect(1, 1, c.width - 2, c.height - 2);
  return c;
}
