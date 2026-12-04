/* =========================================================
   main.js – testi, catalogo, scheda della borsa, WhatsApp
   Legge tutto da config.js. Gli effetti stanno in scene.js.
   ========================================================= */
(() => {
  const S = window.SITO;
  if (!S) return;

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const el = (tag, classe, testo) => {
    const n = document.createElement(tag);
    if (classe) n.className = classe;
    if (testo != null) n.textContent = testo;
    return n;
  };
  const fermo = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* entrate delicate: si possono aggiungere elementi anche dopo (catalogo dal pannello) */
  let io = null;
  function osserva(nodi) {
    if (fermo || !('IntersectionObserver' in window)) { nodi.forEach(n => n.classList.add('entrato')); return; }
    if (!io) io = new IntersectionObserver(voci => {
      voci.filter(v => v.isIntersecting).forEach((v, i) => {
        v.target.style.setProperty('--i', Math.min(i, 4));
        v.target.classList.add('entrato');
        io.unobserve(v.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    nodi.forEach(n => io.observe(n));
  }
  const borsa = id => S.borse.find(b => b.id === id);

  /* ---------- WHATSAPP ---------- */
  const numeroWA = () => {
    const n = String(S.whatsapp || '').replace(/\D/g, '');
    return n.length === 12 && n.startsWith('39') ? n : '39' + n;   // sempre 39 + numero
  };
  const linkWA = testo => `https://wa.me/${numeroWA()}?text=${encodeURIComponent(testo)}`;
  const messaggioBorsa = b => S.messaggioBorsa.replace('{NOME}', b.nome);

  const collegaWA = () => $$('[data-wa="generale"]').forEach(a => {
    a.href = linkWA(S.messaggioGenerale);
    a.target = '_blank';
    a.rel = 'noopener';
  });
  collegaWA();

  /* ---------- TESTI DA CONFIG ---------- */
  const scrivi = (sel, testo) => { if (testo) $$(sel).forEach(n => { if (n.textContent !== testo) n.textContent = testo; }); };
  scrivi('[data-nome]', S.nome);
  scrivi('[data-sottotitolo]', S.sottotitolo);

  /* ---------- TESTI DELLE SEZIONI: dal pannello (Firestore), altrimenti config.js ----------
     Sempre con textContent: solo testo semplice, mai HTML */
  const testoOriginale = k => (k === 'descrizione' ? S.descrizione : (S.testi || {})[k]) || '';
  const scriviTesti = () => {
    const fs = S.testiFirestore || {};
    let cambiati = false;
    $$('[data-testo]').forEach(n => {
      const k = n.dataset.testo, da = typeof fs[k] === 'string' ? fs[k].replace(/\s+/g, ' ').trim() : '';
      const v = da || testoOriginale(k);
      if (n.textContent !== v) { n.textContent = v; cambiati = true; }
      if (n.hasAttribute('data-facoltativo')) n.hidden = !v;
    });
    return cambiati;
  };
  /* Titoli lunghi: prima si rimpiccioliscono un poco (fino al 75%), poi vanno a capo.
     data-adatta="righe": titoli dentro le sezioni agganciate (scena, gomitolo), che hanno uno spazio fisso;
     data-adatta="N": titoli normali, al massimo N righe prima di rimpicciolirsi.
     --extra-titolo = quanto il titolo e' piu' alto del previsto: il CSS sposta borse e disegno di tanto. */
  const adattaTitoli = () => {
    $$('[data-adatta]').forEach(el => {
      el.style.fontSize = '';
      const fs0 = parseFloat(getComputedStyle(el).fontSize);
      let fs = fs0;
      const modo = el.dataset.adatta;
      const suUnaRiga = () => { el.style.whiteSpace = 'nowrap'; const a = el.offsetHeight; el.style.whiteSpace = ''; return a; };
      const lh = () => parseFloat(getComputedStyle(el).lineHeight) || fs * 1.2;
      const largo = () => el.scrollWidth > el.clientWidth + 1;                      // una parola non entra
      const aCapo = () => (modo === 'righe' ? el.offsetHeight > suUnaRiga() + 2 : el.offsetHeight > Number(modo) * lh() + 2);
      const enorme = () => modo === 'righe' && el.offsetHeight > innerHeight * .4;   // occuperebbe mezza sezione
      while (fs > fs0 * .45 && (largo() || enorme() || (fs > fs0 * .75 && aCapo()))) {
        fs *= .95;
        el.style.fontSize = fs.toFixed(1) + 'px';
      }
      if (modo === 'righe') {
        const extra = Math.max(0, el.offsetHeight - suUnaRiga());
        el.closest('.palco, [data-nascita]').style.setProperty('--extra-titolo', extra.toFixed(0) + 'px');
      }
    });
    /* computer: se la descrizione del gomitolo non entra nello schermo agganciato, va sotto l'animazione */
    const nascita = $('[data-nascita]');
    if (nascita) {
      nascita.classList.remove('nascita--lunga');
      if (matchMedia('(min-width: 900px)').matches) {
        const parole = $('.nascita-parole', nascita), d = $('[data-testo="descrizione"]', nascita);
        if (d.getBoundingClientRect().bottom - parole.getBoundingClientRect().top > parole.clientHeight - 32) nascita.classList.add('nascita--lunga');
      }
    }
  };
  scriviTesti();
  adattaTitoli();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(adattaTitoli);
  document.addEventListener('sito:testi', () => {
    if (!scriviTesti()) return;
    adattaTitoli();
    if (window.SCENA && window.SCENA.rifai) window.SCENA.rifai();          // misure, fili e punti di aggancio
    else if (window.ScrollTrigger) ScrollTrigger.refresh();
  });

  const h1 = $('[data-nome-grande]');
  if (h1) {
    let righe = (S.nomeRighe || []).filter(Boolean);
    if (!righe.length) {
      const parole = S.nome.split(/\s+/);
      righe = parole.length > 1 ? [parole.slice(0, -1).join(' '), parole[parole.length - 1]] : [S.nome];
    }
    if (righe.join(' ') !== h1.textContent.trim().replace(/\s+/g, ' ')) {
      h1.replaceChildren(...righe.flatMap((r, i) => [
        el('span', 'riga' + (i === righe.length - 1 && i > 0 ? ' riga--corsiva' : ''), r), document.createTextNode(' ')
      ]));
    }
  }

  scrivi('[data-anno]', String(new Date().getFullYear()));

  const insta = $('[data-instagram]');
  const collegaInsta = () => {
    if (!insta) return;
    const u = String(S.instagram || '').trim();
    insta.hidden = !u;
    if (u) insta.href = /^https?:\/\//.test(u) ? u : 'https://www.instagram.com/' + u.replace(/^@/, '');
  };
  collegaInsta();

  /* ---------- FOTO ---------- */
  const cartella = 'assets/img/borse/';
  const srcset = (base, nome, misure) => misure.map(w => `${base}${nome}-${w}.webp ${w}w`).join(', ');
  const piuGrande = misure => misure[misure.length - 1];
  const VUOTA = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';   // un puntino trasparente, al posto di una foto non ancora scelta
  const prezzo = b => (b.prezzo && String(b.prezzo).trim()) || 'Prezzo su richiesta';
  const stato = b => (b.venduta ? 'Venduta' : b.pezzoUnico ? 'Pezzo unico' : b.suOrdinazione ? 'Su ordinazione' : b.statoTesto || '');
  const classeStato = b => 'stato' + (b.venduta ? ' stato--venduta' : b.suOrdinazione ? ' stato--ordine' : '');

  /* ---------- CATALOGO ---------- */
  const griglia = $('[data-griglia]');
  const pendenze = [-1.6, 1.2, -0.9, 1.5, -1.3, 0.8, -1.1];
  const VIA_SPAGO = 'M17 60C10 46 6 30 12 17c2-5 6-8 10-9M18 60C20 48 25 38 26 27c.6-7-1-13-4-19';
  const SPAGO = '<svg class="spago" viewBox="0 0 54 62" aria-hidden="true"><g fill="none" stroke-linecap="round">' +
    `<path d="${VIA_SPAGO}" stroke="#2F221E" stroke-opacity=".28" stroke-width="2.2" transform="translate(1 1.6)"/>` +
    `<path d="${VIA_SPAGO}" stroke="#B08D5E" stroke-width="1.9"/>` +
    `<path d="${VIA_SPAGO}" stroke="#E6CFA4" stroke-width=".8" stroke-dasharray="2.2 3"/></g>` +
    '<circle cx="22" cy="8" r="4.2" fill="#B08D5E"/><path d="M19.3 6.7l5 2.8M20.1 10.1l3.8-4.4" stroke="#E6CFA4" stroke-width=".9" stroke-linecap="round"/></svg>';

  let carte = [];
  const creaCarte = () => S.borse.map((b, i) => {
    const li = el('li', 'carta' + (b.venduta ? ' carta--venduta' : ''));
    li.dataset.entra = '';
    li.id = `borsa-${b.id}`;                                     // il link diretto a una borsa porta anche al suo posto nel catalogo
    const a = el('a');
    a.href = `#borsa-${b.id}`;
    a.dataset.borsa = b.id;
    const foto = el('span', 'carta-foto');
    foto.style.setProperty('--fuoco', b.fuoco || '50% 60%');
    foto.style.setProperty('--zoom', b.zoom || 1);
    const img = el('img');
    img.loading = 'lazy';
    img.decoding = 'async';
    img.width = b.larga; img.height = b.alta;
    img.alt = b.alt || b.nome;
    foto.append(img);
    if (stato(b)) foto.append(el('span', classeStato(b), stato(b)));
    const tag = el('span', 'cartellino');
    tag.style.setProperty('--inclina', pendenze[i % pendenze.length] + 'deg');
    tag.innerHTML = SPAGO + '<span class="occhiello"></span>';
    tag.append(el('span', 'cartellino-nome', b.nome), el('span', 'cartellino-prezzo', b.venduta ? 'Venduta' : prezzo(b)));
    a.append(foto, tag);
    li.append(a);
    return { b, li, img };
  });

  /* Le righe sono sempre piene: 11 borse su 2 colonne diventano 1 + 2 + 2…, su 4 colonne 3 + 4 + 4.
     Cosi' non resta mai un buco, qualunque filtro si scelga. */
  let tipo = '';                                                 // filtro scelto ('' = tutte)
  const visibili = () => carte.filter(c => !tipo || c.b.tipo === tipo);
  const disponi = () => {
    const v = visibili(), colonne = innerWidth < 600 ? 2 : innerWidth < 900 ? 3 : 4;
    const righe = Math.ceil(v.length / colonne) || 1, base = Math.floor(v.length / righe), inPiu = v.length % righe;
    const massimo = colonne === 2 ? 12 : colonne === 3 ? 6 : 4;  // quanto puo' allargarsi una borsa (in dodicesimi)
    carte.forEach(c => { c.li.hidden = !v.includes(c); });
    for (let r = 0, k = 0; r < righe; r++) {
      const q = base + (r >= righe - inPiu ? 1 : 0), span = Math.min(massimo, 12 / (q || 1));
      for (let j = 0; j < q; j++, k++) {
        const c = v[k];
        c.li.style.setProperty('--span', span);
        c.li.classList.toggle('carta--ampia', span > 12 / colonne);
        c.img.sizes = Math.ceil(span / 12 * 96) + 'vw';
        if (!c.img.getAttribute('src')) {
          if (c.b.foto) {                                        // foto gia' nel sito, in piu' misure
            c.img.srcset = srcset(cartella, c.b.foto, c.b.misure);
            c.img.src = `${cartella}${c.b.foto}-${c.b.misure[0]}.webp`;
          } else c.img.src = c.b.mini;                           // miniatura dal pannello
        }
      }
    }
  };
  let larghezza = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== larghezza) { larghezza = innerWidth; adattaTitoli(); disponi(); } });

  /* ---------- FILTRI DEL CATALOGO ---------- */
  const filtri = $('[data-filtri]'), conta = $('[data-conta]'), catalogo = $('#catalogo');
  let pastiglie = [];
  function costruisciCatalogo() {
    carte = creaCarte();
    griglia.replaceChildren(...carte.map(c => c.li));
    const tipi = (S.tipi || []).filter(x => S.borse.some(b => b.tipo === x));
    if (tipo && !tipi.includes(tipo)) tipo = '';
    pastiglie = [['', 'Tutte'], ...tipi.map(x => [x, x])].map(([valore, testo]) => {
      const p = el('button', 'pastiglia', testo);
      p.type = 'button';
      p.setAttribute('aria-pressed', String(valore === tipo));
      p.addEventListener('click', () => filtra(valore));
      return { p, valore };
    });
    filtri.replaceChildren(...pastiglie.map(x => x.p));
    filtri.hidden = tipi.length < 2;
    disponi();
  }
  costruisciCatalogo();
  function filtra(nuovo) {
    if (nuovo === tipo) return;
    tipo = nuovo;
    pastiglie.forEach(x => x.p.setAttribute('aria-pressed', String(x.valore === tipo)));
    const cambia = () => {
      disponi();
      const n = visibili().length;
      conta.textContent = n === 1 ? '1 borsa' : `${n} borse`;    // lo leggono gli screen reader
      if (window.SCENA) window.SCENA.filo();                     // il filo si ridisegna sulla nuova griglia
    };
    if (fermo) { cambia(); return; }
    catalogo.classList.add('cambia');
    setTimeout(() => {
      cambia();
      visibili().forEach(c => c.li.classList.add('entrato'));
      requestAnimationFrame(() => requestAnimationFrame(() => catalogo.classList.remove('cambia')));
    }, 230);
  }

  /* ---------- SCHEDA ---------- */
  const scheda = $('[data-scheda]');
  const foglio = $('.scheda-foglio', scheda);
  const zoom = $('[data-zoom]');
  const area = $('[data-zoom-area]');
  const zoomImg = $('[data-zoom-img]');
  let aperta = null;
  let ultimoFuoco = null;

  /* foto della scheda aperta: la prima puo' essere un file del sito, le altre arrivano dal pannello */
  let fotoOra = [], indiceFoto = 0;
  const miniature = $('[data-scheda-miniature]');
  const mostraFoto = i => {
    indiceFoto = i;
    const f = fotoOra[i], img = $('[data-scheda-img]'), b = borsa(aperta) || {};
    img.removeAttribute('srcset');
    img.src = VUOTA;
    img.width = f.larga; img.height = f.alta;
    const inPiedi = (fotoOra[0].alta || 1) >= (fotoOra[0].larga || 1);
    img.style.setProperty('--fuoco', i === 0 ? `${(b.fuoco || '50%').split(' ')[0]} ${inPiedi ? '72%' : '50%'}` : '50% 50%');
    if (f.srcset) { img.sizes = '(max-width: 899px) 100vw, 580px'; img.srcset = f.srcset; }
    if (f.src) img.src = f.src;
    $$('button', miniature).forEach((m, k) => m.setAttribute('aria-pressed', String(k === i)));
  };
  const disegnaMiniature = () => {
    miniature.hidden = fotoOra.length < 2;
    miniature.replaceChildren(...fotoOra.map((f, k) => {
      const m = el('button');
      m.type = 'button';
      m.setAttribute('aria-label', `Foto ${k + 1} di ${fotoOra.length}`);
      m.setAttribute('aria-pressed', String(k === indiceFoto));
      if (f.src) { const i = el('img'); i.src = f.src; i.alt = ''; m.append(i); }
      m.addEventListener('click', () => mostraFoto(k));
      return m;
    }));
  };

  const riempi = b => {
    const img = $('[data-scheda-img]');
    img.alt = b.alt || b.nome;
    const locale = { src: b.foto ? `${cartella}${b.foto}-${piuGrande(b.misure)}.webp` : b.mini, srcset: b.foto ? srcset(cartella, b.foto, b.misure) : '', larga: b.larga, alta: b.alta };
    fotoOra = b.fotoDoc ? b.fotoDoc.map((f, k) => (k === 0 ? locale : { src: null, larga: f.larga, alta: f.alta })) : [locale];
    scheda.classList.toggle('scheda--larga', b.alta < b.larga);   // foto verticale o orizzontale
    indiceFoto = 0;
    disegnaMiniature();
    mostraFoto(0);
    if (b.fotoDoc && window.DATI) {                              // foto grandi dal pannello, solo adesso
      window.DATI.fotoGrandi(b).then(lista => {
        if (aperta !== b.id) return;
        lista.forEach((src, k) => { if (src && !(k === 0 && b.foto)) fotoOra[k] = { ...fotoOra[k], src, srcset: '' }; });
        disegnaMiniature();
        mostraFoto(indiceFoto);
      }).catch(() => {});
    }
    $('[data-scheda-nome]').textContent = b.nome;
    $('[data-scheda-colore]').hidden = !b.colore;
    $('[data-scheda-colore]').textContent = b.colore ? `Colore: ${b.colore}` : '';
    $('[data-scheda-dettagli]').replaceChildren(...(b.dettagli || []).map(d => el('li', '', d)));
    $('[data-scheda-prezzo]').textContent = prezzo(b);
    $('[data-scheda-prezzo]').hidden = !!b.venduta;              // una borsa venduta non mostra il prezzo
    $('[data-scheda-wa-testo]').textContent = b.venduta ? 'Chiedi informazioni' : 'Chiedila su WhatsApp';
    const st = $('[data-scheda-stato]');
    st.hidden = !stato(b);
    st.textContent = stato(b);
    st.classList.toggle('stato--venduta', !!b.venduta);
    st.classList.toggle('stato--ordine', !!b.suOrdinazione);
    $('[data-scheda-wa]').href = linkWA(messaggioBorsa(b));
    $('[data-apri-foto]').href = `#borsa-${b.id}/foto`;
    foglio.scrollTop = 0;
    $('.scheda-testo', scheda).scrollTop = 0;
  };

  /* L'indirizzo comanda: #borsa-id apre la scheda, #borsa-id/foto apre lo zoom.
     Cosi' il tasto "indietro" del telefono chiude prima la foto e poi la scheda. */
  const leggi = () => {
    const m = /^#borsa-([a-z0-9-]+)(\/foto)?$/.exec(location.hash);
    const b = m && borsa(m[1]);
    return b ? { b, foto: !!m[2] } : null;
  };

  const aggiorna = () => {
    const r = leggi();
    if (!r) {
      chiudiZoom();
      if (scheda.open) scheda.close();
      return;
    }
    if (aperta !== r.b.id) { aperta = r.b.id; riempi(r.b); }
    if (!scheda.open) {
      ultimoFuoco = document.activeElement;
      document.documentElement.classList.add('bloccato');
      scheda.showModal();
    }
    r.foto ? apriZoom(r.b) : chiudiZoom();
  };

  const vai = (hash, sostituisci) => {
    const stato = { dentro: (history.state && history.state.dentro || 0) + (sostituisci ? 0 : 1) };
    history[sostituisci ? 'replaceState' : 'pushState'](stato, '', hash);
    aggiorna();
  };
  const indietro = fallback => {
    if (history.state && history.state.dentro > 0) history.back();
    else { history.replaceState(null, '', fallback); aggiorna(); }
  };

  addEventListener('popstate', aggiorna);
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#borsa-"]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    vai(a.getAttribute('href'));
  });

  scheda.addEventListener('close', () => {
    document.documentElement.classList.remove('bloccato');
    aperta = null;
    if (ultimoFuoco && ultimoFuoco.focus) ultimoFuoco.focus({ preventScroll: true });
  });
  const senzaHash = () => location.pathname + location.search;
  scheda.addEventListener('cancel', e => {                     // tasto Esc
    e.preventDefault();
    const r = leggi();
    if (r && r.foto) indietro(`#borsa-${r.b.id}`); else indietro(senzaHash());
  });
  $('[data-chiudi]').addEventListener('click', () => indietro(senzaHash()));
  scheda.addEventListener('click', e => { if (e.target === scheda) indietro(senzaHash()); });

  const passa = verso => {
    let lista = visibili().map(c => c.b);                        // le frecce seguono il filtro scelto
    if (!lista.some(b => b.id === aperta)) lista = S.borse;
    const i = lista.findIndex(b => b.id === aperta);
    vai(`#borsa-${lista[(i + verso + lista.length) % lista.length].id}`, true);
  };
  $('[data-prima]').addEventListener('click', () => passa(-1));
  $('[data-dopo]').addEventListener('click', () => passa(1));
  scheda.addEventListener('keydown', e => {
    if (!zoom.hidden) return;
    if (e.key === 'ArrowLeft') passa(-1);
    if (e.key === 'ArrowRight') passa(1);
  });

  /* ---------- ZOOM A TUTTO SCHERMO ---------- */
  const Z = { k: 1, x: 0, y: 0 };
  const MAX = 3;
  const dita = new Map();
  let inizio = null;
  let mosso = false;

  const disegna = morbido => {
    zoomImg.style.transition = morbido && !fermo ? 'transform .35s cubic-bezier(.2,.7,.2,1)' : 'none';
    zoomImg.style.transform = `translate(${Z.x}px, ${Z.y}px) scale(${Z.k})`;
    area.classList.toggle('vicino', Z.k > 1.02);
  };
  const limita = () => {
    const w = area.clientWidth, h = area.clientHeight;
    Z.k = Math.min(MAX, Math.max(1, Z.k));
    Z.x = Math.min(0, Math.max(w - w * Z.k, Z.x));
    Z.y = Math.min(0, Math.max(h - h * Z.k, Z.y));
  };
  const scala = (nuovo, px, py) => {                            // ingrandisce tenendo fermo il punto toccato
    const k = Math.min(MAX, Math.max(1, nuovo));
    Z.x = px - (px - Z.x) * (k / Z.k);
    Z.y = py - (py - Z.y) * (k / Z.k);
    Z.k = k;
    limita();
  };
  const apriZoom = b => {
    if (!zoom.hidden) return;
    zoomImg.src = (fotoOra[indiceFoto] && fotoOra[indiceFoto].src) || VUOTA;
    zoomImg.alt = b.alt || b.nome;
    Object.assign(Z, { k: 1, x: 0, y: 0 });
    disegna();
    zoom.hidden = false;
    $('[data-zoom-chiudi]').focus({ preventScroll: true });
  };
  function chiudiZoom() {
    if (zoom.hidden) return;
    zoom.hidden = true;
    dita.clear();
    zoomImg.src = VUOTA;
    $('[data-apri-foto]').focus({ preventScroll: true });
  }
  $('[data-zoom-chiudi]').addEventListener('click', () => {
    const r = leggi();
    indietro(r ? `#borsa-${r.b.id}` : senzaHash());
  });

  const punto = e => { const r = area.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const due = () => {
    const [a, b] = [...dita.values()];
    return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  };
  area.addEventListener('pointerdown', e => {
    area.setPointerCapture(e.pointerId);
    dita.set(e.pointerId, punto(e));
    if (dita.size === 1) { mosso = false; inizio = { ...punto(e), zx: Z.x, zy: Z.y }; }
    if (dita.size === 2) { mosso = true; inizio = { ...due(), k: Z.k }; }
  });
  area.addEventListener('pointermove', e => {
    if (!dita.has(e.pointerId)) return;
    dita.set(e.pointerId, punto(e));
    if (dita.size === 2) {
      const p = due();
      scala(inizio.k * p.d / inizio.d, p.x, p.y);
      disegna();
    } else if (dita.size === 1 && inizio && inizio.zx != null) {
      const p = punto(e);
      const dx = p.x - inizio.x, dy = p.y - inizio.y;
      if (Math.hypot(dx, dy) > 8) mosso = true;
      if (Z.k > 1.02 && mosso) { Z.x = inizio.zx + dx; Z.y = inizio.zy + dy; limita(); disegna(); }
    }
  });
  const su = e => {
    if (!dita.has(e.pointerId)) return;
    const p = punto(e);
    dita.delete(e.pointerId);
    if (e.type === 'pointerup' && !mosso && dita.size === 0) {
      scala(Z.k > 1.02 ? 1 : 2.4, p.x, p.y);
      disegna(true);
    }
    if (dita.size === 1) { const q = [...dita.values()][0]; inizio = { ...q, zx: Z.x, zy: Z.y }; }
    if (dita.size === 0) inizio = null;
  };
  area.addEventListener('pointerup', su);
  area.addEventListener('pointercancel', su);
  area.addEventListener('wheel', e => {
    e.preventDefault();
    const p = punto(e);
    scala(Z.k * Math.exp(-e.deltaY * 0.0022), p.x, p.y);
    disegna();
  }, { passive: false });

  aggiorna();                                                    // link diretto a una borsa

  /* ---------- BORSE DAL PANNELLO (dati.js) ---------- */
  document.addEventListener('sito:dati', () => {
    collegaWA();
    collegaInsta();
    costruisciCatalogo();
    osserva(carte.map(c => c.li));
    if (aperta) { const b = borsa(aperta); aperta = null; if (b) aggiorna(); else indietro(senzaHash()); }
    else aggiorna();
    if (window.SCENA && window.SCENA.filo) window.SCENA.filo();
  });
  addEventListener('hashchange', () => { if (!scheda.open && leggi()) aggiorna(); });

  /* ---------- MENU A TUTTO SCHERMO ---------- */
  const menu = $('[data-menu]'), apri = $('[data-apri-menu]'), telo = $('[data-menu-telo]'), voci = $$('[data-vai]', menu);
  let dopoMenu = null;                                           // sezione scelta nel menu

  const segnaQui = () => {                                       // quale voce corrisponde a dove siamo
    const meta = innerHeight / 2;
    voci.forEach(a => {
      const r = document.getElementById(a.dataset.vai).getBoundingClientRect();
      if (r.top <= meta && r.bottom > meta) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
  };
  const apriMenu = () => {
    if (menu.open) return;
    segnaQui();
    dopoMenu = null;
    menu.classList.remove('chiude');
    apri.setAttribute('aria-expanded', 'true');
    document.documentElement.classList.add('bloccato');          // la pagina sotto sta ferma
    menu.showModal();
    telo.scrollTop = 0;
    $('[data-chiudi-menu]').focus({ preventScroll: true });
  };
  const chiudiMenu = () => {
    if (!menu.open || menu.classList.contains('chiude')) return;
    apri.setAttribute('aria-expanded', 'false');
    document.documentElement.classList.remove('bloccato');
    if (fermo) { menu.close(); return; }
    menu.classList.add('chiude');
    setTimeout(() => menu.close(), 340);                         // il tempo di far risalire il telo
  };
  apri.addEventListener('click', apriMenu);
  $('[data-chiudi-menu]').addEventListener('click', chiudiMenu);
  menu.addEventListener('cancel', e => { e.preventDefault(); chiudiMenu(); });   // tasto Esc
  menu.addEventListener('close', () => {
    menu.classList.remove('chiude');
    apri.setAttribute('aria-expanded', 'false');
    document.documentElement.classList.remove('bloccato');
    const titolo = dopoMenu && $('h2', document.getElementById(dopoMenu));
    if (titolo) titolo.tabIndex = -1;
    (titolo || apri).focus({ preventScroll: true });
  });
  menu.addEventListener('keydown', e => {                        // con Tab si resta dentro il menu
    if (e.key !== 'Tab') return;
    const f = $$('a[href], button', menu), primo = f[0], ultimo = f[f.length - 1];
    if (e.shiftKey && document.activeElement === primo) { e.preventDefault(); ultimo.focus(); }
    else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primo.focus(); }
  });
  menu.addEventListener('touchmove', e => {                      // il dito non trascina la pagina sotto
    if (telo.scrollHeight <= telo.clientHeight + 1) e.preventDefault();
  }, { passive: false });

  /* ---------- SALTI NELLA PAGINA ---------- */
  const velo = $('[data-velo]');
  const scorri = y => scrollTo({ top: y, behavior: fermo ? 'instant' : 'smooth' });
  const salta = y => {
    if (fermo) { scrollTo(0, y); return; }
    velo.classList.add('su');
    setTimeout(() => {
      scrollTo({ top: y, behavior: 'instant' });
      setTimeout(() => velo.classList.remove('su'), 140);
    }, 290);
  };
  const quota = id => {                                          // a che altezza della pagina fermarsi
    const sez = document.getElementById(id);
    if (!sez) return null;
    if (sez.hidden) return id === 'catalogo' ? null : quota('catalogo');   // scena senza borse: si va al catalogo
    if (id === 'scena' && window.SCENA && window.SCENA.primaBorsa && !fermo) return window.SCENA.primaBorsa();
    const r = sez.getBoundingClientRect();
    if (id === 'contatti') {                                     // il grande cartellino al centro dello schermo
      const c = $('[data-grande-cartellino]').getBoundingClientRect();
      const barra = $('.barra').offsetHeight || 0;
      return Math.max(r.top, c.top - Math.max(0, (innerHeight - barra - c.height) / 2)) + scrollY;
    }
    return r.top + scrollY;
  };
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-vai]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const id = a.dataset.vai, y = quota(id);
    if (y === null) return;
    e.preventDefault();
    if (menu.contains(a)) { dopoMenu = id; chiudiMenu(); scorri(y); }   // dal menu la pagina scorre
    else if (id === 'scena') scorri(y);
    else salta(y);
  });

  /* ---------- TESTATA (computer) ---------- */
  const testata = $('[data-testata]');
  if (testata) {
    /* diventa piena appena si comincia a scorrere, cosi' il menu non passa mai sopra la borsa */
    const spia = el('i');
    spia.style.cssText = 'position:absolute;left:0;top:0;width:1px;height:48px;pointer-events:none';
    document.body.append(spia);
    new IntersectionObserver(([v]) => testata.classList.toggle('piena', !v.isIntersecting)).observe(spia);
  }

  /* ---------- ENTRATE DELICATE ---------- */
  osserva($$('[data-entra]'));

  window.SITO_AIUTI = { $, $$, el, srcset, piuGrande, borsa, fermo, stato, classeStato };
})();
