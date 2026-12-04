/* =========================================================
   scene.js – i quattro effetti allo scorrimento
   Si muovono solo transform, opacity e clip-path.
   Niente blocchi dello scorrimento: le sezioni si agganciano con position: sticky.
   ========================================================= */
(() => {
  const S = window.SITO, A = window.SITO_AIUTI;
  if (!S || !A) return;
  const { $, $$, el, srcset, piuGrande, borsa, fermo } = A;
  const conGsap = !!(window.gsap && window.ScrollTrigger);
  const muovi = conGsap && !fermo;
  if (!muovi) document.documentElement.classList.add('statico');

  const NS = 'http://www.w3.org/2000/svg';
  const svgEl = (tag, attr = {}) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attr) n.setAttribute(k, attr[k]);
    return n;
  };
  const tra = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const liscio = t => t * t * (3 - 2 * t);
  const rallenta = t => 1 - Math.pow(1 - t, 3);
  const accelera = t => t * t * t;
  const grande = () => innerWidth >= 900;
  const girato = () => innerWidth >= 560 && innerWidth < 900 && innerHeight <= 540;   // telefono in orizzontale

  /* =======================================================
     DISEGNO DEL FILO
     ======================================================= */
  const TONI = {
    bordeaux: { filo: '#742438', luce: '#B65F72', ombra: 'rgba(47,34,30,.24)' },
    ocra:     { filo: '#C08C3E', luce: '#F0D7A4', ombra: 'rgba(30,8,12,.42)' }
  };

  /* linea morbida che passa per tutti i punti: le maniglie sono lunghe un terzo del tratto,
     cosi' non si formano spigoli quando i punti sono vicini e poi lontani */
  const curva = p => {
    let d = `M${p[0].x.toFixed(1)} ${p[0].y.toFixed(1)}`;
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c;
      const l = Math.hypot(c.x - b.x, c.y - b.y) * .36;
      const m1 = Math.hypot(c.x - a.x, c.y - a.y) || 1, m2 = Math.hypot(e.x - b.x, e.y - b.y) || 1;
      d += `C${(b.x + (c.x - a.x) / m1 * l).toFixed(1)} ${(b.y + (c.y - a.y) / m1 * l).toFixed(1)} ` +
           `${(c.x - (e.x - b.x) / m2 * l).toFixed(1)} ${(c.y - (e.y - b.y) / m2 * l).toFixed(1)} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`;
    }
    return d;
  };

  /* un ricciolo: il filo arriva in (x, y) andando in direzione "dir" (gradi: 0 destra, 90 giu'),
     fa un cappio che si incrocia, come un filo vero, e riparte nella stessa direzione.
     r = mezza altezza del cappio. verso 1 = cappio a destra del cammino, -1 = a sinistra */
  const ricciolo = (x, y, r, dir, verso = 1) => {
    const g = dir * Math.PI / 180, dx = Math.cos(g), dy = Math.sin(g), nx = -dy * verso, ny = dx * verso;
    const b = r * 1.08, a = b * .25, p = [];
    for (let i = 0; i <= 12; i++) {
      const t = Math.PI * (i / 6 - 1), lungo = a * t - b * Math.sin(t), largo = b * (1 + Math.cos(t));
      p.push({ x: x + dx * lungo + nx * largo, y: y + dy * lungo + ny * largo });
    }
    return p;
  };

  /* tre passate: ombra, filo, luce dei capi ritorti */
  const trefolo = (g, d, tono = 'bordeaux', spesso = 2.6) => {
    const t = TONI[tono];
    g.append(
      svgEl('path', { d, stroke: t.ombra, 'stroke-width': spesso + .6, transform: 'translate(1.4 2.6)' }),
      svgEl('path', { d, stroke: t.filo, 'stroke-width': spesso }),
      svgEl('path', { d, stroke: t.luce, 'stroke-width': spesso * .4, 'stroke-dasharray': '3.2 4.6', 'stroke-opacity': .85 })
    );
  };

  /* Il filo lungo e' diviso in fette basse: se ne muove una alla volta, leggero per il telefono. */
  const FETTA = 640;
  const stendi = (posto, d, larga, alta, tono) => {
    const fette = [];
    posto.replaceChildren();
    for (let y = 0; y < alta; y += FETTA) {
      const h = Math.min(FETTA, alta - y);
      const s = svgEl('svg', { viewBox: `0 ${y} ${larga} ${h}`, width: larga, height: h });
      s.style.top = y + 'px';
      s.style.overflow = 'hidden';
      const g = svgEl('g', { fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
      trefolo(g, d, tono);
      s.append(g);
      posto.append(s);
      fette.push({ s, y, h, v: null });
    }
    return fette;
  };
  const svela = (fette, fino) => {
    for (const f of fette) {
      const v = tra(Math.round(fino - f.y), 0, f.h);
      if (v === f.v) continue;
      f.v = v;
      f.s.style.visibility = v > 0 ? 'visible' : 'hidden';
      f.s.style.clipPath = v >= f.h ? 'none' : `inset(0 0 ${f.h - v}px 0)`;
    }
  };

  /* =======================================================
     COSTRUZIONE DELLA SCENA (borse scontornate)
     ======================================================= */
  const scena = $('[data-scena]'), palco = $('[data-palco]'), contenitore = $('[data-posti]'), guida = $('[data-guida]');
  const cartellaScena = 'assets/img/scena/';
  const N = S.scena.length;
  scena.style.setProperty('--n', N);

  const posti = S.scena.map((s, i) => {
    const b = borsa(s.borsa);
    const r = s.larga / s.alta;
    const art = el('article', 'posto');
    const corpo = el('div', 'corpo');
    corpo.style.setProperty('--r', r);
    const ombra = el('div', 'ombra');
    const gira = el('div', 'gira');
    const strati = grande() ? 7 : 4;                           // lo spessore della borsa mentre gira
    for (let k = strati; k > 0; k--) {
      const sg = el('img', 'sagoma');
      sg.src = `${cartellaScena}${s.ritaglio}-sagoma.webp`;
      sg.alt = ''; sg.decoding = 'async';
      sg.width = s.larga; sg.height = s.alta;
      sg.style.setProperty('--z', -k * 3 + 'px');
      gira.append(sg);
    }
    const fronte = el('img', 'fronte');
    fronte.width = s.larga; fronte.height = s.alta;
    fronte.decoding = 'async';
    fronte.sizes = '(max-width: 899px) 76vw, 600px';
    fronte.srcset = srcset(cartellaScena, s.ritaglio, s.misure);
    fronte.src = `${cartellaScena}${s.ritaglio}-${piuGrande(s.misure)}.webp`;
    fronte.alt = b ? b.alt : '';
    const buio = el('img', 'buio');
    buio.src = `${cartellaScena}${s.ritaglio}-sagoma.webp`;
    buio.alt = ''; buio.decoding = 'async';
    buio.width = s.larga; buio.height = s.alta;
    gira.append(fronte, buio);

    const note = el('div', 'note');
    const didascalie = s.didascalie.map(d => {
      const svg = svgEl('svg', { 'aria-hidden': 'true' });
      const t = el('p', `nota nota--${d.lato}`);
      d.testo.split('|').forEach((riga, j) => { if (j) t.append(' '); t.append(el('span', '', riga)); });
      note.append(svg, t);
      return { ...d, svg, t, px: 0, py: 0, lung: 0 };
    });
    corpo.append(ombra, gira, note);

    const nome = el('div', 'nome-scena');
    nome.append(el('h3', '', b ? b.nome : ''));
    if (b) {
      const v = el('a', 'vedi', 'Guardala da vicino');
      v.href = `#borsa-${b.id}`;
      nome.append(v);
    }
    art.append(corpo, nome);
    contenitore.append(art);
    return { art, corpo, ombra, gira, buio, note, didascalie, nome, vis: null };
  });

  /* Linee cucite: dal dettaglio alla scritta, misurate sullo schermo vero */
  const misuraNote = () => {
    const pc = grande() || girato();
    for (const p of posti) {
      const c = p.corpo.getBoundingClientRect();
      for (const d of p.didascalie) {
        const pos = pc ? d.computer : d.telefono;
        d.t.style.setProperty('--x', pos[0]);
        d.t.style.setProperty('--y', pos[1]);
        const q = d.t.getBoundingClientRect();
        const px = c.width * d.punto[0] / 100, py = c.height * d.punto[1] / 100;
        const sx = q.left - c.left, dx = q.right - c.left, su = q.top - c.top, giu = q.bottom - c.top;
        const my = (su + giu) / 2;
        let qx, qy;
        if (pc) {
          qx = d.lato === 'dx' ? sx - 14 : dx + 14;
          qy = my;
        } else if (py < su) { qx = tra(px, sx + 18, dx - 18); qy = su - 4; }
        else if (py > giu) { qx = tra(px, sx + 18, dx - 18); qy = giu + 5; }
        else { qx = px > dx ? dx + 8 : sx - 8; qy = my; }
        const lung = Math.hypot(qx - px, qy - py);
        // una curva appena accennata, come un punto tirato a mano
        const nx = -(qy - py) / lung, ny = (qx - px) / lung;
        const arco = Math.min(16, lung * .12) * (d.lato === 'dx' ? -1 : 1);
        const cx = (px + qx) / 2 + nx * arco, cy = (py + qy) / 2 + ny * arco;
        const ang = Math.atan2(cy - py, cx - px), ix = px + Math.cos(ang) * 13, iy = py + Math.sin(ang) * 13;
        const via = `M${ix.toFixed(1)} ${iy.toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${qx.toFixed(1)} ${qy.toFixed(1)}`;
        d.svg.setAttribute('viewBox', `0 0 ${c.width} ${c.height}`);
        const g = svgEl('g', { fill: 'none', 'stroke-linecap': 'round' });
        g.append(
          svgEl('path', { d: via, stroke: '#F6F0E5', 'stroke-width': 5, 'stroke-dasharray': '7.5 7', 'stroke-opacity': .85 }),
          svgEl('path', { d: via, stroke: '#742438', 'stroke-width': 2.4, 'stroke-dasharray': '7.5 7' }),
          svgEl('circle', { cx: px, cy: py, r: 6.5, stroke: '#4A2C1C', 'stroke-width': 5 }),
          svgEl('circle', { cx: px, cy: py, r: 6.5, stroke: '#E3C691', 'stroke-width': 3.2 })
        );
        d.svg.replaceChildren(g);
        d.px = px; d.py = py; d.lung = lung + 12;
      }
    }
  };

  /* Guida: un filo con un nodo per ogni borsa */
  let nodi = [], guidaPieno = null, guidaAlta = 0, quoteNodi = [];
  const costruisciGuida = () => {
    guidaAlta = palco.clientHeight;
    const x = filoX();
    const alto = guidaAlta * (grande() ? .25 : .2), basso = guidaAlta * (grande() ? .76 : .66);
    quoteNodi = posti.map((_, i) => N > 1 ? mix(alto, basso, i / (N - 1)) : (alto + basso) / 2);
    const pts = [];
    const passi = 14;
    for (let i = 0; i <= passi; i++) pts.push({ x: x + (i === 0 || i === passi ? 0 : Math.sin(i * 1.7) * 2.2), y: guidaAlta * i / passi });
    const d = curva(pts);
    const crea = classe => {
      const s = svgEl('svg', { viewBox: `0 0 ${guida.clientWidth} ${guidaAlta}`, width: guida.clientWidth, height: guidaAlta, class: classe });
      const g = svgEl('g', { fill: 'none', 'stroke-linecap': 'round' });
      s.append(g);
      return [s, g];
    };
    const [sv, gv] = crea('guida-vuota');
    gv.append(svgEl('path', { d, stroke: '#742438', 'stroke-opacity': .26, 'stroke-width': 1.4, 'stroke-dasharray': '1 6' }));
    const [sp, gp] = crea('guida-piena');
    trefolo(gp, d, 'bordeaux');
    guidaPieno = sp;
    const [sn, gn] = crea('guida-nodi');
    nodi = quoteNodi.map(y => {
      const g = svgEl('g', { transform: `translate(${x} ${y})` });
      const spento = svgEl('ellipse', { rx: 6.5, ry: 5.2, fill: '#E9DFCF', stroke: '#742438', 'stroke-opacity': .5, 'stroke-width': 1.3 });
      const acceso = svgEl('g', { class: 'nodo-acceso' });
      acceso.append(
        svgEl('ellipse', { cx: 1.2, cy: 2.4, rx: 8.4, ry: 6.6, fill: 'rgba(47,34,30,.24)' }),
        svgEl('path', { d: 'M-8.4 1C-9.4-4.6-3.6-8.2 1-7 6.6-5.6 9.6-1.6 8.2 3 6.8 7.4 1 8 -3.2 6.6-6 5.7-8 4-8.4 1Z', fill: '#742438' }),
        svgEl('path', { d: 'M-6.4-1.6C-2-4.4 3.4-3.4 7 .4M-6.6 2.6C-2.4.2 2.8 1.6 5.2 5M-2.6-6C1-5.8 4.6-4.6 6.8-2.2', stroke: '#B65F72', 'stroke-width': 1.1 })
      );
      g.append(spento, acceso);
      gn.append(g);
      return { acceso, on: null };
    });
    guida.replaceChildren(sv, sp, sn);
    if (!muovi) nodi.forEach(n => n.acceso.setAttribute('opacity', 1));
  };

  /* x del filo in pixel (token --filo-x) */
  const filoX = () => {
    const p = document.createElement('i');
    p.style.cssText = 'position:absolute;visibility:hidden;width:var(--filo-x)';
    document.body.append(p);
    const w = p.getBoundingClientRect().width;
    p.remove();
    return w;
  };

  /* =======================================================
     LE BORSE ENTRANO IN SCENA: un fotogramma
     u va da -0.17 (sta arrivando) a 1.14 (se n'e' andata)
     ======================================================= */
  let larghezzaPalco = 0;
  const disegnaScena = T => {
    posti.forEach((p, i) => {
      const u = T - i;
      const vis = u > -.17 && u < 1.15;
      if (p.vis !== vis) { p.vis = vis; p.art.style.visibility = vis ? 'visible' : 'hidden'; }
      if (!vis) return;
      const e = tra((u + .17) / .47), x = tra((u - .7) / .44);
      const arriva = rallenta(e), esce = x * x * (1.55 - .55 * x);
      const D = larghezzaPalco / 2 + p.larga * .8;
      const X = -D * (1 - arriva) + D * esce;
      const deriva = mix(8, -8, tra((u - .05) / .9));
      const ry = 84 * (1 - liscio(e)) + deriva * e * (1 - x) - 84 * Math.pow(x, 1.25);
      const rx = 5 * (1 - arriva) - 4 * esce + Math.sin(u * 6.283) * .8;
      const rz = -4.5 * (1 - arriva) + 4.5 * esce;
      const sc = 1 - .16 * (1 - arriva) - .14 * esce;
      const Y = Math.sin(u * 6.283) * -5;
      p.gira.style.transform = `translate3d(${X.toFixed(1)}px,${Y.toFixed(1)}px,0) rotateY(${ry.toFixed(2)}deg) rotateX(${rx.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg) scale(${sc.toFixed(4)})`;
      const c = Math.cos(ry * Math.PI / 180), s = Math.abs(Math.sin(ry * Math.PI / 180));
      p.buio.style.opacity = (tra(s - .12) * .72).toFixed(3);
      p.ombra.style.transform = `translate3d(${X.toFixed(1)}px,0,0) scale(${(.34 + .66 * c).toFixed(3)},${(.85 + .15 * c).toFixed(3)})`;
      p.ombra.style.opacity = (.25 + .75 * c).toFixed(3);

      const via = 1 - tra((u - .62) / .09);
      p.didascalie.forEach((d, k) => {
        const t = liscio(tra((u - .25 - k * .05) / .13));
        d.svg.style.clipPath = `circle(${(d.lung * t).toFixed(1)}px at ${d.px.toFixed(1)}px ${d.py.toFixed(1)}px)`;
        d.svg.style.opacity = (tra(t * 4) * via).toFixed(3);
        d.t.style.opacity = (liscio(tra((u - .31 - k * .05) / .1)) * via).toFixed(3);
      });
      const n = liscio(tra((u - .12) / .15)) * (1 - tra((u - .68) / .1));
      p.nome.style.opacity = n.toFixed(3);
      p.nome.style.transform = `translate3d(0,${((1 - n) * 14).toFixed(1)}px,0)`;
      p.nome.style.pointerEvents = n > .5 ? 'auto' : 'none';
    });
    /* filo e nodi */
    let y;
    if (T <= .25) y = mix(0, quoteNodi[0], tra((T + .22) / .47));
    else {
      const k = Math.min(N - 1, Math.floor(T - .25));
      y = k >= N - 1 ? mix(quoteNodi[N - 1], guidaAlta, tra((T - .25 - (N - 1)) / .28)) : mix(quoteNodi[k], quoteNodi[k + 1], T - .25 - k);
    }
    guidaPieno.style.clipPath = `inset(0 0 ${Math.max(0, guidaAlta - y).toFixed(1)}px 0)`;
    nodi.forEach((n, i) => {
      const on = y >= quoteNodi[i] - 3;
      if (on !== n.on) { n.on = on; n.acceso.style.opacity = on ? 1 : 0; }
    });
  };

  /* =======================================================
     PUNTO DOPO PUNTO: un fotogramma
     ======================================================= */
  const punto = $('[data-punto]'), telaio = $('[data-telaio]'), lavoro = $('[data-lavoro]'), anello = $('[data-anello]'),
    tiro = $('[data-tiro]'), unc = $('[data-uncinetto]'), parole = $$('.titolo-punto span'), schema = $('.schema');
  /* bordi delle righe, dal basso verso l'alto, in % (escono da _strumenti/punto.py) */
  const BORDI = [100, 93.3, 85.3, 77.1, 67.3, 57.9, 47.2, 34.3, 22.5, 9.6, 0];
  const RIGHE = BORDI.length - 1, PUNTI = 9;
  let tw = 0, th = 0, ax = 0, ay = 0;

  const costruisciSchema = () => {
    tw = telaio.clientWidth; th = telaio.clientHeight;
    const a = anello.getBoundingClientRect(), t = telaio.getBoundingClientRect();
    ax = a.left - t.left + a.width / 2; ay = a.top - t.top + a.height / 2;
    const s = svgEl('svg', { viewBox: `0 0 ${tw} ${th}` });
    let d = '', assi = '';
    for (let r = 0; r < RIGHE; r++) {
      const y0 = BORDI[r] / 100 * th, y1 = BORDI[r + 1] / 100 * th, y = (y0 + y1) / 2, h = Math.min(9, (y0 - y1) * .26);
      assi += `M0 ${y0.toFixed(1)}H${tw}`;
      for (let k = 0; k < PUNTI; k++) {
        const x = (k + .5) / PUNTI * tw;
        d += `M${(x - h).toFixed(1)} ${(y - h).toFixed(1)}l${(h * 2).toFixed(1)} ${(h * 2).toFixed(1)}m0 ${(-h * 2).toFixed(1)}l${(-h * 2).toFixed(1)} ${(h * 2).toFixed(1)}`;
      }
    }
    s.append(
      svgEl('path', { d: assi, stroke: 'currentColor', 'stroke-opacity': .3, 'stroke-width': 1, 'stroke-dasharray': '1.5 5', fill: 'none' }),
      svgEl('path', { d, stroke: 'currentColor', 'stroke-opacity': .75, 'stroke-width': 1.3, 'stroke-linecap': 'round', fill: 'none' })
    );
    schema.replaceChildren(s);
  };

  /* bordo alto di una riga, da destra a sinistra, con la gobba di ogni punto */
  const gobbe = (da, a, y, h, out) => {
    const passo = 100 / PUNTI, giu = h * .2;
    let x = da;
    while (x > a + .01) {
      const fine = Math.max(a, (Math.ceil(x / passo - 1e-6) - 1) * passo), w = x - fine;
      out.push([x, y + giu], [x - w * .1, y + giu * .42], [x - w * .28, y + giu * .08], [x - w * .5, y], [x - w * .72, y + giu * .08], [x - w * .9, y + giu * .42], [fine, y + giu]);
      x = fine;
    }
  };
  const sagomaLavoro = (riga, X, versoDx) => {
    const y0 = BORDI[riga], y1 = BORDI[riga + 1], h = y0 - y1, h0 = riga ? BORDI[riga - 1] - y0 : h;
    const p = [[0, 100], [100, 100]];
    if (versoDx) { if (X < 99.9) riga ? gobbe(100, X, y0, h0, p) : p.push([100, 100], [X, 100]); if (X > .1) gobbe(X, 0, y1, h, p); else p.push([0, y0]); }
    else { if (X < 99.9) gobbe(100, X, y1, h, p); if (X > .1) riga ? gobbe(X, 0, y0, h0, p) : p.push([X, 100], [0, 100]); }
    return 'polygon(' + p.map(v => v[0].toFixed(2) + '% ' + v[1].toFixed(2) + '%').join(',') + ')';
  };

  const disegnaPunto = p => {
    const q = tra((p - .03) / .87);
    const r = q * RIGHE;
    const riga = Math.min(RIGHE - 1, Math.floor(r));
    const f = q >= 1 ? 1 : r - riga;
    const st = f * PUNTI, k = Math.floor(st), fr = st - k;
    const avanti = Math.min(1, (k + liscio(tra((fr - .1) / .7))) / PUNTI);
    const y0 = BORDI[riga], y1 = BORDI[riga + 1];
    const versoDx = riga % 2 === 0;
    const X = versoDx ? avanti * 100 : 100 - avanti * 100;
    lavoro.style.clipPath = q <= 0 ? 'inset(100% 0 0 0)' : q >= 1 ? 'none' : sagomaLavoro(riga, X, versoDx);

    /* uncinetto: segue il punto in lavorazione */
    const ux = X / 100 * tw, gesto = q > 0 && q < 1 ? Math.sin(fr * Math.PI) : 0;
    const uy = ((y0 + y1) / 2) / 100 * th - gesto * 7;
    const esce = tra((p - .9) / .07), entra = tra(p / .03);
    unc.style.transform = `translate3d(${(ux + esce * 60).toFixed(1)}px,${(uy - esce * 60).toFixed(1)}px,0) rotate(${(-36 + gesto * 9).toFixed(2)}deg)`;
    unc.style.opacity = (entra * (1 - esce)).toFixed(3);
    const dx = ux - ax, dy = uy - ay;
    tiro.style.transform = `translate3d(0,0,0) rotate(${Math.atan2(dy, dx).toFixed(4)}rad) scaleX(${(Math.hypot(dx, dy) / 100).toFixed(4)})`;
    tiro.style.opacity = (entra * (1 - tra((p - .9) / .04))).toFixed(3);

    parole.forEach((n, i) => {
      const t = i === 0 ? tra((p + .12) / .1) : liscio(tra((q - (i === 1 ? .28 : .6)) / .14));
      n.style.clipPath = t >= 1 ? 'none' : `inset(${((1 - t) * 112 - 6).toFixed(1)}% -8% -24% -8%)`;
      n.style.opacity = tra(t * 3).toFixed(3);
    });
    if (fili['punto-esce']) svela(fili['punto-esce'].fette, mix(fili['punto-esce'].da, fili['punto-esce'].alta, tra((p - .9) / .1)));
  };

  /* =======================================================
     I FILI DELLA PAGINA
     ======================================================= */
  const fili = {};
  const assoluto = n => { const r = n.getBoundingClientRect(); return { x: r.left, y: r.top + scrollY, w: r.width, h: r.height }; };

  const costruisciFili = () => {
    const W = document.documentElement.clientWidth, fx = filoX(), pc = grande();
    const P = (x, y) => ({ x, y });

    /* 1. Apertura: dall'ultima lettera del nome, dietro la borsa, fino al margine sinistro */
    const ap = $('[data-apertura]'), capo = $('.capo', ap) || (() => {
      const r = [...ap.querySelectorAll('h1 .riga')].pop();
      const c = el('i', 'capo'); c.style.cssText = 'display:inline-block;width:0;height:0';
      r.append(c); return c;
    })();
    const A0 = assoluto(ap), c = assoluto(capo), b = assoluto($('.quadro--borsa img'));
    const em = parseFloat(getComputedStyle($('h1')).fontSize);
    const sx = c.x - A0.x + em * .0, sy = c.y - A0.y - em * .045;
    const bx = b.x - A0.x, by = b.y - A0.y;
    let pA;
    if (pc || girato()) {
      pA = [P(sx - em * .05, sy), P(sx + em * .22, sy - em * .06), ...ricciolo(sx + em * .56, sy - em * .1, em * .19, -6, 1),
        P(sx + em * 1.05, sy - em * .08), P(bx + b.w * .14, by + b.h * .55), P(bx + b.w * .34, by + b.h * .78), P(bx + b.w * .42, by + b.h * 1.0),
        P(bx + b.w * .3, by + b.h * 1.13), P(W * .44, A0.h * .885), P(W * .26, A0.h * .893), P(fx + W * .084, A0.h * .91), P(fx + W * .028, A0.h * .933), P(fx + W * .004, A0.h * .968), P(fx, A0.h)];
    } else {
      const rx = Math.min(W - em * .34, sx + em * .62);
      pA = [P(sx - em * .05, sy), P(sx + em * .16, sy + em * .02), P(rx - em * .14, sy + em * .2), ...ricciolo(rx, sy + em * .56, em * .17, 84, -1),
        P(rx - em * .04, sy + em * .95), P(W * .72, by + b.h * .14), P(W * .62, by + b.h * .5), P(W * .5, by + b.h * .86), P(W * .41, by + b.h * 1.03),
        P(W * .24, by + b.h * 1.12), P(fx + 22, by + b.h * 1.24), P(fx + 2, mix(by + b.h * 1.24, A0.h, .6)), P(fx, A0.h)];
    }
    fili.apertura = { fette: stendi($('[data-filo="apertura"]'), curva(pA), W, A0.h, 'bordeaux'), alto: A0.y, alta: A0.h };

    /* 2. Punto: entra dal margine, arriva all'anello; a lavoro finito esce dal telaio */
    const pal = $('[data-punto-palco]'), Pp = pal.getBoundingClientRect(), T = telaio.getBoundingClientRect(), an = anello.getBoundingClientRect();
    const anx = an.left - Pp.left + an.width / 2, any = an.top - Pp.top;
    const rr = any;
    fili['punto-entra'] = {
      fette: stendi($('[data-filo="punto-entra"]'), curva([P(fx, 0), P(fx + (pc ? 6 : 1), rr * .35), P(anx - (pc ? 14 : 4), rr * .72), P(anx, rr + 4)]), W, Math.max(10, rr + 6), 'bordeaux'),
      alto: punto.getBoundingClientRect().top + scrollY, alta: rr + 6
    };
    const tx = T.right - Pp.left, ty = T.bottom - Pp.top;
    const xFine = pc ? W * .66 : W - 11;
    const pE = pc
      ? [P(tx - 60, ty - 6), P(tx - 44, ty + 24), P(tx + 10, mix(ty, Pp.height, .46)), P(xFine - 120, mix(ty, Pp.height, .6)), P(xFine - 40, mix(ty, Pp.height, .72)), P(xFine - 6, mix(ty, Pp.height, .88)), P(xFine, Pp.height)]
      : [P(tx - 26, ty - 4), P(tx - 8, ty + 22), P(W - 16, ty + 70), P(W - 9, mix(ty, Pp.height, .6)), P(xFine, Pp.height)];
    fili['punto-esce'] = { fette: stendi($('[data-filo="punto-esce"]'), curva(pE), W, Pp.height, 'bordeaux'), da: ty - 8, alta: Pp.height };

    /* 3. Catalogo: passa dietro le borse e finisce al centro */
    const cat = $('#catalogo'), C = assoluto(cat);
    const pC = [P(xFine, 0)];
    if (!pc) {
      const par = assoluto($('.punto-parole'));
      const ini = -par.h;                                       // sul telefono il filo scende anche accanto al testo
      pC[0] = P(xFine, ini);
      pC.push(P(W - 8, ini * .5), P(W - 14, 0));
    }
    const carte = $$('.carta:not([hidden])').map(assoluto);
    const righe = [];
    carte.forEach(k => { const y = k.y - C.y; if (!righe.some(q => Math.abs(q - y) < 40)) righe.push(y); });
    righe.sort((u, v) => u - v);
    const giuDi = i => righe[i + 1] || (C.h - 120);
    if (pc) {
      /* dal bordo alto, un ricciolo accanto al titolo, poi scende serpeggiando dietro le borse */
      pC.push(P(xFine + 8, 40), ...ricciolo(xFine + 8, 110, 34, 98, 1), P(xFine - 26, mix(110, righe[0], .62)), P(W * .64, righe[0] - 8));
      righe.forEach((y, i) => {
        const lato = i % 2 ? -1 : 1;
        if (i) pC.push(P(W * (.5 - lato * .12), y - 26));
        pC.push(P(W * (.5 + lato * .46), mix(y, giuDi(i), .46)));
      });
    } else {
      righe.forEach((y, i) => {
        const lato = i % 2 ? -1 : 1;
        if (i) pC.push(P(W * .5 - lato * W * .1, y - 15));
        pC.push(P(W * .5 + lato * (W * .5 - 11), mix(y, giuDi(i), .48)));
      });
    }
    const daSx = righe.length % 2 === 0 ? -1 : 1;                // da che parte arriva l'ultima curva
    const q = pc ? 1 : .62;
    pC.push(P(W * .5 + daSx * W * .13, C.h - 122 * q), P(W * .5 + daSx * 44 * q, C.h - 88 * q), P(W * .5 + daSx * 8, C.h - 46 * q), P(W * .5, C.h));
    const inizioC = pC[0].y < 0 ? -pC[0].y : 0;
    const pC2 = pC.map(q => P(q.x, q.y + inizioC));
    const postoC = $('[data-filo="catalogo"]');
    postoC.style.top = -inizioC + 'px';
    fili.catalogo = { fette: stendi(postoC, curva(pC2), W, C.h + inizioC, 'bordeaux'), alto: C.y - inizioC, alta: C.h + inizioC };

    /* 4. Chiusura: il filo lega il cartellino con un fiocco */
    const ch = $('#contatti'), H = assoluto(ch), oc = assoluto($('.grande-cartellino > .occhiello'));
    const ox = oc.x - H.x + oc.w / 2, oy = oc.y - H.y + oc.h / 2;
    const u = pc ? 1.35 : 1, k = oy - 58 * u;                    // k = altezza del nodo
    const d = curva([P(W * .5, 0), P(W * .5 + 1, 14), P(ox - 10, k * .34), P(ox + 12, k * .66), P(ox, k)]) +
      `M${ox} ${k}C${ox - 34 * u} ${k - 58 * u} ${ox - 112 * u} ${k - 46 * u} ${ox - 92 * u} ${k + 2 * u}C${ox - 78 * u} ${k + 34 * u} ${ox - 30 * u} ${k + 18 * u} ${ox} ${k}` +
      `M${ox} ${k}C${ox + 30 * u} ${k - 62 * u} ${ox + 108 * u} ${k - 54 * u} ${ox + 96 * u} ${k - 4 * u}C${ox + 86 * u} ${k + 32 * u} ${ox + 34 * u} ${k + 20 * u} ${ox} ${k}` +
      `M${ox - 3} ${k}C${ox - 14 * u} ${k + 18 * u} ${ox - 10 * u} ${oy - 12} ${ox - 3} ${oy}` +
      `M${ox + 3} ${k}C${ox + 14 * u} ${k + 18 * u} ${ox + 10 * u} ${oy - 12} ${ox + 3} ${oy}` +
      `M${ox} ${k}C${ox - 22 * u} ${k + 20 * u} ${ox - 60 * u} ${k + 34 * u} ${ox - 66 * u} ${k + 92 * u}` +
      `M${ox} ${k}C${ox + 24 * u} ${k + 18 * u} ${ox + 56 * u} ${k + 40 * u} ${ox + 74 * u} ${k + 78 * u}`;
    const altaCh = oy + 70 * u;
    fili.chiusura = { fette: stendi($('[data-filo="chiusura"]'), d, W, altaCh, 'ocra'), alto: H.y, alta: altaCh };
    const ult = fili.chiusura.fette;
    const nodoCh = svgEl('g', { transform: `translate(${ox} ${k}) scale(${1.25 * u})` });
    nodoCh.append(
      svgEl('path', { d: 'M-8.4 1C-9.4-4.6-3.6-8.2 1-7 6.6-5.6 9.6-1.6 8.2 3 6.8 7.4 1 8 -3.2 6.6-6 5.7-8 4-8.4 1Z', fill: '#C08C3E' }),
      svgEl('path', { d: 'M-6.4-1.6C-2-4.4 3.4-3.4 7 .4M-6.6 2.6C-2.4.2 2.8 1.6 5.2 5M-2.6-6C1-5.8 4.6-4.6 6.8-2.2', stroke: '#F0D7A4', 'stroke-width': 1.1, fill: 'none', 'stroke-linecap': 'round' })
    );
    if (ult[0]) ult[0].s.append(nodoCh);
    /* dove finisce il filo bordeaux e comincia quello ocra: un nodo li unisce */
    const nodoSu = svgEl('g', { transform: `translate(${W * .5 + 1} 12) scale(1.05)` });
    nodoSu.append(
      svgEl('path', { d: 'M-8.4 1C-9.4-4.6-3.6-8.2 1-7 6.6-5.6 9.6-1.6 8.2 3 6.8 7.4 1 8 -3.2 6.6-6 5.7-8 4-8.4 1Z', fill: '#C08C3E' }),
      svgEl('path', { d: 'M-6.4-1.6C-2-4.4 3.4-3.4 7 .4M-6.6 2.6C-2.4.2 2.8 1.6 5.2 5M-2.6-6C1-5.8 4.6-4.6 6.8-2.2', stroke: '#F0D7A4', 'stroke-width': 1.1, fill: 'none', 'stroke-linecap': 'round' })
    );
    if (ult[0]) ult[0].s.append(nodoSu);
    for (const f of ult) f.s.style.overflow = 'visible';
  };

  /* =======================================================
     MISURE E AVVIO
     ======================================================= */
  const misura = () => {
    larghezzaPalco = palco.clientWidth;
    posti.forEach(p => { p.larga = p.corpo.offsetWidth; });
    misuraNote();
    costruisciGuida();
    costruisciSchema();
    costruisciFili();
  };

  if (!muovi) {
    /* tutto fermo e tutto visibile: filo gia' disegnato, lavoro finito */
    const ferma = () => {
      misura();
      Object.values(fili).forEach(f => svela(f.fette, 1e6));
      lavoro.style.clipPath = 'none';
      unc.style.display = tiro.style.display = 'none';
    };
    ferma();
    window.SCENA = { filo: ferma };
    if (document.fonts) document.fonts.ready.then(ferma);
    addEventListener('load', ferma);
    let w0 = innerWidth;
    addEventListener('resize', () => { if (innerWidth !== w0) { w0 = innerWidth; ferma(); } });
    return;
  }

  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true, autoRefreshEvents: 'DOMContentLoaded,load' });

  /* valore che insegue la meta con morbidezza, come nella demo Nova Pod */
  const inseguitore = (rapido, disegna) => {
    let ora = null, meta = 0, ultimo = null;
    return {
      punta(v) { meta = v; if (ora === null) ora = v; },
      passo(dt) {
        if (ora === null) return;
        ora += (meta - ora) * (1 - Math.exp(-dt * rapido));
        if (Math.abs(meta - ora) < 2e-4) ora = meta;
        if (ora !== ultimo) { ultimo = ora; disegna(ora); }
      },
      rifai() { ultimo = null; }
    };
  };

  const segScena = inseguitore(11, disegnaScena);
  const segPunto = inseguitore(11, disegnaPunto);
  const avvio = { v: 0 };
  let riga = 0;
  const segFilo = inseguitore(9, y => {
    riga = y;
    for (const n of ['apertura', 'punto-entra', 'catalogo', 'chiusura']) {
      const f = fili[n];
      if (!f) continue;
      let fino = y - f.alto;
      if (n === 'apertura') fino *= avvio.v;
      svela(f.fette, fino);
    }
  });

  misura();

  const tS = -.22, tE = N - .45;
  const stScena = ScrollTrigger.create({
    trigger: scena, start: 'top 55%', end: 'bottom bottom',
    onUpdate: s => segScena.punta(mix(tS, tE, s.progress)),
    onRefresh: s => segScena.punta(mix(tS, tE, s.progress))
  });
  const corsa = $('.punto-corsa');
  ScrollTrigger.create({
    trigger: corsa, start: 'top 40%', end: 'bottom bottom',
    onUpdate: s => segPunto.punta(s.progress),
    onRefresh: s => segPunto.punta(s.progress)
  });
  segScena.punta(mix(tS, tE, stScena.progress));

  gsap.ticker.add((t, ms) => {
    const dt = Math.min(.05, ms / 1000);
    segFilo.punta(scrollY + innerHeight * .8);
    segFilo.passo(dt);
    segScena.passo(dt);
    segPunto.passo(dt);
  });
  gsap.to(avvio, { v: 1, duration: 2.2, delay: .35, ease: 'power2.inOut', onUpdate: () => segFilo.rifai() });

  /* dove porta il pulsante "Scopri le borse": la prima borsa ferma al centro */
  window.SCENA = {
    primaBorsa: () => stScena.start + (stScena.end - stScena.start) * ((.46 - tS) / (tE - tS)),
    filo: () => { costruisciFili(); segFilo.rifai(); segPunto.rifai(); }      // dopo un filtro del catalogo
  };

  const rifai = () => {
    misura();
    ScrollTrigger.refresh();
    segFilo.rifai(); segScena.rifai(); segPunto.rifai();
  };
  if (document.fonts) document.fonts.ready.then(rifai);
  addEventListener('load', () => {
    rifai();
    /* le borse si preparano prima, cosi' non scattano quando entrano */
    $$('.gira img').forEach(i => i.decode && i.decode().catch(() => {}));
  });
  let w0 = innerWidth, attesa;
  addEventListener('resize', () => {                             // solo se cambia la larghezza
    if (innerWidth === w0) return;
    w0 = innerWidth;
    clearTimeout(attesa);
    attesa = setTimeout(rifai, 180);
  });
})();
