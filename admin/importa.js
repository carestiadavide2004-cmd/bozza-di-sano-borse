/* =========================================================
   importa.js – "Importa le borse attuali" (da usare una volta sola)
   Legge le 11 borse da config.js e le loro foto dal sito, e le salva in Firestore:
   tipi, contatti, borse (con miniatura), foto grandi, ritagli e didascalie della scena.
   Le foto del sito restano anche nel sito: fotoSito e ritaglioSito dicono quali file usare,
   cosi' il sito pubblico le mostra nitide come adesso.
   ========================================================= */
import { apri, preparaFoto, miniatura, preparaRitaglio, comeTesto, RITAGLIO } from './foto.js';


async function leggiConfig() {
  const r = await fetch('../config.js', { cache: 'no-store' });
  if (!r.ok) throw { code: 'config' };
  const finestra = {};
  new Function('window', await r.text())(finestra);
  return finestra.SITO;
}

export async function importa({ db, rif, writeBatch, serverTimestamp, confermato, avanza, slug }) {
  const S = await leggiConfig();
  avanza('Importo i tipi e i contatti…');

  /* 1. tipi e contatti */
  const w = writeBatch(db);
  S.tipi.forEach((nome, i) => w.set(rif('tipi', slug(nome)), { nome, ordine: i + 1 }));
  w.set(rif('impostazioni', 'contatti'), {
    whatsapp: String(S.whatsapp || '').replace(/\D/g, ''),
    instagram: S.instagram ? (/^https:\/\/(www\.)?instagram\.com\//.test(S.instagram) ? S.instagram : `https://www.instagram.com/${S.instagram.replace(/^@/, '')}`) : '',
    modificata: serverTimestamp()
  });
  await confermato(w.commit());

  /* 2. una borsa alla volta (ogni borsa e' un'operazione a parte: pesa fino a mezzo MB) */
  for (let i = 0; i < S.borse.length; i++) {
    const b = S.borse[i];
    avanza(`Importo la borsa ${i + 1} di ${S.borse.length}: ${b.nome}`);
    const misura = b.misure[b.misure.length - 1];
    const img = await apri(`../assets/img/borse/${b.foto}-${misura}.webp`);
    const { grande } = await preparaFoto(img);
    const mini = await miniatura(await apri(grande.dati));
    const k = S.scena.findIndex(s => s.borsa === b.id);
    const s = S.scena[k];
    const fotoId = `${b.id}-1`;
    const doc = {
      nome: b.nome,
      tipo: slug(b.tipo),
      colore: b.colore || '',
      descrizione: (b.dettagli || []).join('\n'),
      prezzo: leggiPrezzo(b.prezzo),
      stato: b.venduta ? 'venduta' : b.pezzoUnico ? 'pezzo-unico' : 'disponibile',
      nascosta: false,
      ordine: i + 1,
      foto: [{ id: fotoId, larga: grande.larga, alta: grande.alta }],
      miniatura: mini.dati,
      fotoSito: b.foto,
      fuoco: b.fuoco || '50% 60%',
      zoom: b.zoom || 1,
      alt: b.alt || '',
      inScena: k >= 0,
      ordineScena: k >= 0 ? k + 1 : 0,
      didascalie: s ? s.didascalie.map(d => ({
        testo: d.testo, x: d.punto[0], y: d.punto[1], lato: d.lato,
        tx: d.telefono[0], ty: d.telefono[1], cx: d.computer[0], cy: d.computer[1]
      })) : [],
      creata: serverTimestamp(),
      modificata: serverTimestamp()
    };
    const wb = writeBatch(db);
    wb.set(rif('foto', fotoId), { borsa: b.id, dati: grande.dati, larga: grande.larga, alta: grande.alta, modificata: serverTimestamp() });
    if (s) {
      /* il ritaglio del sito e' gia' leggero: lo salvo cosi' com'e', senza perdere qualita' */
      const file = `../assets/img/scena/${s.ritaglio}-${s.misure[s.misure.length - 1]}.webp`;
      const blob = await (await fetch(file)).blob();
      let r = { dati: await comeTesto(blob), larga: s.larga, alta: s.alta };
      if (blob.size > RITAGLIO.byte) r = await preparaRitaglio(await apri(file));
      wb.set(rif('ritagli', b.id), { dati: r.dati, larga: r.larga, alta: r.alta, modificata: serverTimestamp() });
      Object.assign(doc, { ritaglio: 'scontornato', ritaglioSito: s.ritaglio });
    }
    /* le didascalie con le posizioni a parte: un salvataggio solo sarebbe troppo vicino
       al limite di 1000 controlli delle regole di Firestore */
    const didascalie = doc.didascalie;
    wb.set(rif('borse', b.id), { ...doc, didascalie: [] });
    await confermato(wb.commit(), 40000);
    if (didascalie.length) {
      const wd = writeBatch(db);
      wd.update(rif('borse', b.id), { didascalie });
      await confermato(wd.commit());
    }
  }
  return S.borse.length;
}

function leggiPrezzo(p) {
  const n = Number(String(p || '').replace(/[^\d,.]/g, '').replace(',', '.'));
  return p && Number.isFinite(n) && n > 0 ? n : null;
}
