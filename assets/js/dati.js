/* =========================================================
   dati.js – le borse dal pannello (Firestore), lette con semplici richieste REST
   - Le richieste partono solo dopo il primo scorrimento, quando la scena o il catalogo si avvicinano:
     mai all'apertura della pagina.
   - Se Firestore non risponde o e' vuoto resta tutto come in config.js: il sito non si rompe mai.
   Campi spiegati in DATI.md.
   ========================================================= */
(() => {
  const S = window.SITO;
  if (!S) return;
  const PROGETTO = 'di-sano-borse';
  const FS = `https://firestore.googleapis.com/v1/projects/${PROGETTO}/databases/(default)/documents`;
  const ATTESA = 8000;                                       // oltre questo tempo si resta su config.js

  /* config.js com'e' adesso: serve per le foto gia' presenti nel sito (fotoSito, ritaglioSito) */
  const ORIGINALE = { borse: S.borse.slice(), scena: S.scena.slice() };

  /* ---------- lettura REST ---------- */
  const valore = v => {
    if (!v) return undefined;
    if ('stringValue' in v) return v.stringValue;
    if ('integerValue' in v) return Number(v.integerValue);
    if ('doubleValue' in v) return v.doubleValue;
    if ('booleanValue' in v) return v.booleanValue;
    if ('nullValue' in v) return null;
    if ('timestampValue' in v) return v.timestampValue;
    if ('arrayValue' in v) return (v.arrayValue.values || []).map(valore);
    if ('mapValue' in v) return campi(v.mapValue.fields);
    return undefined;
  };
  const campi = f => { const o = {}; for (const k in f || {}) o[k] = valore(f[k]); return o; };
  const documento = d => ({ id: d.name.split('/').pop(), ...campi(d.fields) });
  const chiedi = async (url, corpo) => {
    const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), ATTESA);
    try {
      const r = await fetch(url, corpo ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo), signal: ctrl.signal } : { signal: ctrl.signal });
      if (!r.ok) throw new Error('Firestore ' + r.status);
      return await r.json();
    } finally { clearTimeout(t); }
  };
  /* piu' documenti in una richiesta sola */
  const prendi = async percorsi => {
    if (!percorsi.length) return [];
    const nomi = percorsi.map(p => `projects/${PROGETTO}/databases/(default)/documents/${p}`);
    const r = await chiedi(`${FS}:batchGet`, { documents: nomi });
    return r.filter(x => x.found).map(x => documento(x.found));
  };

  /* ---------- da Firestore al formato di config.js ---------- */
  const euro = n => n.toLocaleString('it-IT', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }) + ' €';
  const ordina = campo => (a, b) => ((a[campo] || 0) - (b[campo] || 0)) || String(a.nome).localeCompare(String(b.nome), 'it');

  /* posizione delle scritte: quella decisa a mano (borse importate) o calcolata dal punto toccato */
  const aCapo = t => {
    if (t.includes('|')) return t;
    const p = t.split(' ');
    if (p.length < 2) return t;
    let migliore = 1, scarto = Infinity;
    for (let i = 1; i < p.length; i++) {
      const s = Math.abs(p.slice(0, i).join(' ').length - p.slice(i).join(' ').length);
      if (s < scarto) { scarto = s; migliore = i; }
    }
    return p.slice(0, migliore).join(' ') + '|' + p.slice(migliore).join(' ');
  };
  const didascalie = elenco => {
    const fuori = [], usati = {};
    for (const d of elenco || []) {
      if ('tx' in d) {
        fuori.push({ testo: d.testo, punto: [d.x, d.y], telefono: [d.tx, d.ty], computer: [d.cx, d.cy], lato: d.lato || 'dx' });
        continue;
      }
      const lato = d.x >= 50 ? 'dx' : 'sx';
      /* telefono: sopra la borsa se il punto e' in alto, sotto se e' in basso; mai due nello stesso angolo */
      let sopra = d.y < 50;
      if (usati[lato + sopra]) sopra = !sopra;
      usati[lato + sopra] = true;
      /* computer: accanto alla borsa, all'altezza del punto, staccate se stanno dallo stesso lato */
      let cy = Math.min(62, Math.max(6, d.y));
      const prima = fuori.find(f => f.lato === lato && f.auto);
      if (prima && Math.abs(prima.computer[1] - cy) < 24) cy = d.y >= prima.punto[1] ? prima.computer[1] + 24 : prima.computer[1] - 24;
      fuori.push({
        testo: aCapo(d.testo), punto: [d.x, d.y], lato, auto: true,
        telefono: [lato === 'dx' ? 104 : -3, sopra ? -4 : 110],
        computer: [lato === 'dx' ? 112 : -12, Math.min(80, Math.max(-6, cy))]
      });
    }
    return fuori;
  };

  async function carica() {
    const [righe, tipi, impostazioni] = await Promise.all([
      chiedi(`${FS}:runQuery`, { structuredQuery: {
        from: [{ collectionId: 'borse' }],
        where: { fieldFilter: { field: { fieldPath: 'nascosta' }, op: 'EQUAL', value: { booleanValue: false } } }
      } }),
      chiedi(`${FS}/tipi?pageSize=100`).catch(() => ({})),
      prendi(['impostazioni/contatti', 'impostazioni/testi']).catch(() => [])
    ]);
    /* testi delle sezioni: valgono anche se le borse non arrivano. Solo testo semplice */
    const testi = impostazioni.find(d => d.id === 'testi');
    if (testi) {
      S.testiFirestore = {};
      for (const [k, v] of Object.entries(testi)) if (k !== 'id' && typeof v === 'string') S.testiFirestore[k] = v.replace(/[<>]/g, '').slice(0, 3000);
    }
    const docs = righe.filter(r => r.document).map(r => documento(r.document))
      .filter(d => d.nome && Array.isArray(d.foto) && d.foto.length && d.miniatura).sort(ordina('ordine'));
    if (!docs.length) return false;                           // vuoto: resta config.js

    const elencoTipi = (tipi.documents || []).map(documento).sort(ordina('ordine'));
    const nomeTipo = id => (elencoTipi.find(t => t.id === id) || {}).nome || '';

    const borse = docs.map(d => {
      const loc = d.fotoSito && ORIGINALE.borse.find(c => c.foto === d.fotoSito);
      const f0 = d.foto[0];
      return {
        id: d.id, nome: d.nome, tipo: nomeTipo(d.tipo), colore: d.colore || '',
        dettagli: String(d.descrizione || '').split('\n').map(x => x.trim()).filter(Boolean),
        prezzo: typeof d.prezzo === 'number' ? euro(d.prezzo) : '',
        stato: d.stato,
        pezzoUnico: d.stato === 'pezzo-unico', venduta: d.stato === 'venduta', suOrdinazione: d.stato === 'su-ordinazione',
        statoTesto: d.stato === 'altro' ? String(d.statoTesto || '').trim().slice(0, 30) : '',
        foto: loc ? loc.foto : null, misure: loc ? loc.misure : null,
        larga: loc ? loc.larga : f0.larga, alta: loc ? loc.alta : f0.alta,
        mini: d.miniatura, fotoDoc: d.foto,
        fuoco: d.fuoco || '50% 50%', zoom: d.zoom || 1,
        alt: d.alt || [d.nome, d.colore ? `color ${d.colore.toLowerCase()}` : ''].filter(Boolean).join(', ') + ', fatta a mano all\'uncinetto'
      };
    });

    /* scena: al massimo 5, nell'ordine scelto, solo con il ritaglio */
    const inScena = docs.filter(d => d.inScena && d.ritaglio).sort((a, b) => (a.ordineScena - b.ordineScena)).slice(0, 5);
    const daScaricare = inScena.filter(d => !(d.ritaglioSito && ORIGINALE.scena.some(s => s.ritaglio === d.ritaglioSito)));
    const ritagli = await prendi(daScaricare.map(d => `ritagli/${d.id}`));
    const scena = inScena.map(d => {
      const loc = d.ritaglioSito && ORIGINALE.scena.find(s => s.ritaglio === d.ritaglioSito);
      const r = ritagli.find(x => x.id === d.id);
      if (!loc && !(r && r.dati)) return null;
      return {
        borsa: d.id,
        ritaglio: loc ? loc.ritaglio : null, misure: loc ? loc.misure : null,
        src: loc ? null : r.dati,
        larga: loc ? loc.larga : r.larga, alta: loc ? loc.alta : r.alta,
        cornice: d.ritaglio === 'cornice',
        didascalie: didascalie(d.didascalie)
      };
    }).filter(Boolean);

    S.borse = borse;
    S.scena = scena;
    S.tipi = elencoTipi.map(t => t.nome);
    const c = impostazioni.find(d => d.id === 'contatti');
    if (c && /^\d{8,15}$/.test(c.whatsapp || '')) S.whatsapp = c.whatsapp;
    if (c && typeof c.instagram === 'string') S.instagram = c.instagram;
    S.daFirestore = true;
    return true;
  }

  /* ---------- quando partire ---------- */
  let promessa = null;
  const avvia = () => {
    if (!promessa) {
      promessa = carica()
        .then(ok => {
          if (S.testiFirestore) document.dispatchEvent(new CustomEvent('sito:testi'));
          if (ok) document.dispatchEvent(new CustomEvent('sito:dati'));
          return ok;
        })
        .catch(e => { console.warn('Borse da Firestore non disponibili, uso config.js', e.message || e); return false; });
    }
    return promessa;
  };
  const vicino = () => {
    if (!('IntersectionObserver' in window)) { avvia(); return; }
    const io = new IntersectionObserver(v => { if (v.some(x => x.isIntersecting)) { io.disconnect(); avvia(); } }, { rootMargin: '0px 0px 120% 0px' });
    ['scena', 'catalogo'].forEach(id => { const n = document.getElementById(id); if (n) io.observe(n); });
  };
  /* si comincia a guardare solo dopo il primo scorrimento (o un salto a una sezione o a una borsa) */
  const primo = () => { removeEventListener('scroll', primo); removeEventListener('hashchange', primo); vicino(); };
  addEventListener('scroll', primo, { passive: true });
  addEventListener('hashchange', primo);
  if (/^#(borsa-|catalogo)/.test(location.hash)) vicino();

  /* foto grandi di una borsa: solo quando si apre la sua scheda */
  const cacheFoto = new Map();
  const fotoGrandi = async b => {
    const mancano = (b.fotoDoc || []).filter((f, i) => !(i === 0 && b.foto) && !cacheFoto.has(f.id));
    if (mancano.length) {
      const docs = await prendi(mancano.map(f => `foto/${f.id}`));
      docs.forEach(d => { if (d.dati) cacheFoto.set(d.id, d.dati); });
    }
    return (b.fotoDoc || []).map(f => cacheFoto.get(f.id) || null);
  };

  window.DATI = { avvia, fotoGrandi };
})();
