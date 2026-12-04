/* Legge config.js del sito (testi originali, borse attuali) senza eseguirlo nella pagina del pannello */
let pronta = null;
export function leggiConfig() {
  if (!pronta) pronta = (async () => {
    const r = await fetch('../config.js', { cache: 'no-store' });
    if (!r.ok) throw { code: 'config' };
    const finestra = {};
    new Function('window', await r.text())(finestra);
    return finestra.SITO;
  })().catch(e => { pronta = null; throw e; });
  return pronta;
}
