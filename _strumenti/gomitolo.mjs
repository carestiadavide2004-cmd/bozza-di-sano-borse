// Disegna il gomitolo (tre misure: pieno, a meta', quasi finito) e scrive gli SVG in assets/img/gomitolo/
// Le spire sono giri di filo su una sfera: si disegna la meta' che si vede davanti.
// uso:  node _strumenti/gomitolo.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dove = join(dirname(fileURLToPath(import.meta.url)), '../assets/img/gomitolo');
mkdirSync(dove, { recursive: true });

// numeri a caso, ma sempre gli stessi
const caso = seme => () => { seme |= 0; seme = seme + 0x6D2B79F5 | 0; let t = Math.imul(seme ^ seme >>> 15, 1 | seme); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const n1 = v => { const s = v.toFixed(1); return s.endsWith('.0') ? s.slice(0, -2) : s; };
const R = 100;

// un giro di filo: asse (ax, ay, az), distanza h dal centro. Restituisce l'arco visibile
const spira = (asse, h) => {
  const m = Math.hypot(...asse), n = asse.map(v => v / m);
  const rho = Math.sqrt(Math.max(0, R * R - h * h));
  if (rho < 4) return null;
  let lx = n[1], ly = -n[0]; const l = Math.hypot(lx, ly) || 1; lx /= l; ly /= l;      // asse maggiore, nel piano
  let v = [n[1] * 0 - n[2] * ly, n[2] * lx - n[0] * 0, n[0] * ly - n[1] * lx];          // n x u
  if (v[2] < 0) v = v.map(q => -q);
  const k = v[2] ? -h * n[2] / (rho * v[2]) : 0;
  if (k >= .995) return null;
  const t0 = k <= -1 ? -Math.PI / 2 + .001 : Math.asin(k);
  const P = t => [h * n[0] + rho * (lx * Math.cos(t) + v[0] * Math.sin(t)), h * n[1] + rho * (ly * Math.cos(t) + v[1] * Math.sin(t))];
  const a = P(t0), b = P(Math.PI - t0), ry = rho * Math.hypot(v[0], v[1]);
  const verso = lx * v[1] - ly * v[0] > 0 ? 1 : 0;
  return `M${n1(a[0])} ${n1(a[1])}A${n1(rho)} ${n1(Math.max(.6, ry))} ${n1(Math.atan2(ly, lx) * 180 / Math.PI)} ${t0 < 0 ? 1 : 0} ${verso} ${n1(b[0])} ${n1(b[1])}`;
};

// fasci di filo, dal piu' interno al piu' esterno: asse, da quale a quale distanza
const FASCI = [
  { asse: [.82, .52, .30], da: -98, a: 98, tono: 0 },
  { asse: [-.62, .70, .36], da: -70, a: 34, tono: 1 },
  { asse: [.16, .96, .34], da: 2, a: 84, tono: 2 },
  { asse: [.94, -.12, .42], da: -22, a: 58, tono: 1 },
  { asse: [-.80, -.46, .40], da: -62, a: -6, tono: 2 },
  { asse: [.40, -.82, .46], da: -8, a: 46, tono: 3 }
];
const TONI = ['#5C1A2B', '#6B2034', '#742438', '#7F2B41'];

const gomitolo = (spesso, seme) => {
  const r = caso(seme), passo = spesso * 1.06;
  const f = [];
  f.push('<circle r="100" fill="#3A0E19"/>');
  for (const b of FASCI) {
    const giri = [];
    for (let h = b.da; h <= b.a; h += passo * (.96 + r() * .08)) {
      const asse = b.asse.map(v => v + (r() - .5) * .035);
      const d = spira(asse, h + (r() - .5) * spesso * .12);
      if (d) giri.push(d);
    }
    if (!giri.length) continue;
    const tutte = giri.join('');
    // ombra del fascio su quello sotto
    const b1 = spira(b.asse, b.da - spesso * .9), b2 = spira(b.asse, b.a + spesso * .9);
    f.push(`<path d="${(b1 || '') + (b2 || '')}" stroke="#1E060C" stroke-opacity=".36" stroke-width="${n1(spesso * 1.7)}"/>`);
    f.push(`<path d="${tutte}" stroke="#2E0B15" stroke-width="${n1(spesso * 1.14)}"/>`);
    f.push(`<path d="${tutte}" stroke="${TONI[b.tono]}" stroke-width="${n1(spesso * .88)}"/>`);
    // la parte in luce di ogni spira, poi i capi ritorti
    f.push(`<path d="${tutte}" stroke="#94415A" stroke-opacity=".46" stroke-width="${n1(spesso * .46)}" transform="translate(${n1(-spesso * .1)} ${n1(-spesso * .14)})"/>`);
    f.push(`<path d="${tutte}" stroke="#C98494" stroke-opacity=".44" stroke-width="${n1(spesso * .26)}" stroke-dasharray="${n1(spesso * .4)} ${n1(spesso * .62)}" transform="translate(${n1(-spesso * .13)} ${n1(-spesso * .18)})"/>`);
    // qualche filo d'oro, come nella borsa
    const oro = giri.filter((_, i) => (i + b.tono) % (spesso > 10 ? 3 : 5) === 1).slice(0, 3).join('');
    if (oro) f.push(`<path d="${oro}" stroke="#E2C48C" stroke-opacity=".92" stroke-width="${n1(Math.max(.9, spesso * .17))}" stroke-dasharray="${n1(spesso * 1.6)} ${n1(spesso * 2.7)} ${n1(spesso * .9)} ${n1(spesso * 4.1)}"/>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-104 -104 208 208" width="416" height="416"><clipPath id="c"><circle r="102"/></clipPath><g clip-path="url(#c)" fill="none" stroke-linecap="round">${f.join('')}</g></svg>\n`;
};

for (const [nome, spesso, seme] of [['pieno', 5.2, 7], ['mezzo', 7.8, 21], ['fine', 13, 5]]) {
  const s = gomitolo(spesso, seme);
  writeFileSync(join(dove, `gomitolo-${nome}.svg`), s);
  console.log(nome, (s.length / 1024).toFixed(1), 'KB');
}
