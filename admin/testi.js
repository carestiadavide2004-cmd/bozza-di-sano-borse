/* =========================================================
   testi.js – scheda «Testi»: titoli e testi delle sezioni sotto l'apertura.
   Si salvano in impostazioni/testi. Un campo vuoto = il sito usa il testo originale di config.js.
   Nessun limite per l'impaginazione: il sito si adatta ai testi lunghi.
   Resta solo il tetto tecnico del database (come firestore.rules): 150 caratteri i titoli, 3000 i testi.
   Il nome del sito e i testi dell'apertura restano nel codice.
   ========================================================= */
import { leggiConfig } from './config-sito.js';

export const CAMPI_TESTI = [
  { gruppo: 'Borse in scena', nota: 'Il titolo sopra le borse che entrano una alla volta.' },
  { k: 'scenaTitolo', etichetta: 'Titolo' },
  { k: 'scenaCorsivo', etichetta: 'Titolo, parte in corsivo' },
  { gruppo: 'Dal gomitolo alla borsa', nota: 'La sezione con il gomitolo che diventa una borsa.' },
  { k: 'nascitaRiga1', etichetta: 'Titolo, prima riga' },
  { k: 'nascitaRiga2', etichetta: 'Titolo, seconda riga (in corsivo)' },
  { k: 'descrizione', etichetta: 'La tua descrizione', righe: 8 },
  { gruppo: 'Catalogo' },
  { k: 'catalogoTitolo', etichetta: 'Titolo' },
  { k: 'catalogoTesto', etichetta: 'Testo sotto il titolo', righe: 3 },
  { gruppo: 'Chiusura', nota: 'In fondo alla pagina, sopra il pulsante WhatsApp.' },
  { k: 'chiusuraTitolo', etichetta: 'Titolo' },
  { k: 'chiusuraCorsivo', etichetta: 'Titolo, parte in corsivo' },
  { k: 'chiusuraTesto', etichetta: 'Testo sotto il titolo', righe: 4, facoltativo: true }
];
const CAMPI = CAMPI_TESTI.filter(c => c.k);
const tetto = c => (c.righe ? 3000 : 150);           // solo per la sicurezza del database

/* solo testo semplice: niente < e >, niente a capo, spazi in fila ridotti a uno */
export const pulisci = v => String(v || '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim();

export function preparaTesti({ h, form, errore, db, rif, writeBatch, serverTimestamp, confermato, avvisa, spiega }) {
  let originali = null, salvati = {}, toccati = false;
  const campo = {};                                        // k -> { input, conta, ripristina }

  /* costruisce il modulo una volta sola */
  const corpo = form.querySelector('[data-testi-campi]');
  for (const c of CAMPI_TESTI) {
    if (c.gruppo) {
      corpo.append(h('h2', { class: 'sottotitolo' }, c.gruppo));
      if (c.nota) corpo.append(h('p', { class: 'tenue' }, c.nota));
      continue;
    }
    const attr = { name: c.k, autocomplete: 'off', spellcheck: 'true' };
    const input = c.righe ? h('textarea', { ...attr, rows: String(c.righe) }) : h('input', { ...attr, type: 'text' });
    const ripristina = h('button', { type: 'button', class: 'link link--piccolo' }, 'Ripristina il testo originale');
    ripristina.addEventListener('click', () => {
      input.value = originali ? originali[c.k] : '';
      toccati = true; aggiorna(c.k);
      input.focus({ preventScroll: true });
    });
    input.addEventListener('input', () => {
      const v = input.value.replace(/[<>]/g, '').replace(/\r?\n/g, ' ');   // niente HTML, niente a capo
      if (v !== input.value) input.value = v;
      toccati = true; aggiorna(c.k);
    });
    corpo.append(h('div', { class: 'campo-testo' },
      h('label', { class: 'campo' }, h('span', {}, c.etichetta, c.facoltativo ? h('small', {}, ' facoltativo') : null), input),
      h('div', { class: 'campo-piede' }, ripristina)));
    campo[c.k] = { input, ripristina, c };
  }

  /* il pulsante «Ripristina» si accende solo se il testo e' diverso dall'originale */
  function aggiorna(k) {
    const { input, ripristina } = campo[k];
    ripristina.disabled = !originali || pulisci(input.value) === originali[k];
  }

  /* mette nei campi i testi salvati, oppure gli originali */
  function disegna(dati) {
    if (dati) salvati = dati;
    if (toccati || !originali) return;
    for (const k in campo) {
      campo[k].input.value = pulisci(salvati[k]) || originali[k];
      aggiorna(k);
    }
  }

  leggiConfig().then(S => {
    const t = S.testi || {};
    originali = Object.fromEntries(CAMPI.map(c => [c.k, pulisci(c.k === 'descrizione' ? S.descrizione : t[c.k])]));
    disegna();
  }).catch(() => { errore.textContent = 'Non riesco a leggere i testi originali del sito. Ricarica la pagina.'; });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    errore.textContent = '';
    if (!originali) { errore.textContent = 'Aspetta un momento: sto ancora leggendo i testi originali.'; return; }
    /* salvo solo i testi cambiati: uguale all'originale (o vuoto) = "" e il sito usa config.js */
    const dati = {};
    for (const k in campo) {
      const v = pulisci(campo[k].input.value), c = campo[k].c;
      if (v.length > tetto(c)) {                         // succede solo incollando testi enormi
        errore.textContent = `«${c.etichetta}» è troppo lungo: il massimo è ${tetto(c)} caratteri (ora sono ${v.length}).`;
        campo[k].input.focus({ preventScroll: true });
        return;
      }
      dati[k] = v === originali[k] ? '' : v;
    }
    const bottone = form.querySelector('[type="submit"]');
    bottone.disabled = true;
    try {
      const w = writeBatch(db);
      w.set(rif('impostazioni', 'testi'), { ...dati, modificata: serverTimestamp() });
      await confermato(w.commit());
      toccati = false;
      disegna(dati);
      avvisa('Testi salvati. Sul sito si vedono alla prossima apertura della pagina.');
    } catch (err) { errore.textContent = spiega(err); }
    finally { bottone.disabled = false; }
  });

  return disegna;
}
