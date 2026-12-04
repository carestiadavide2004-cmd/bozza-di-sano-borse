// Crea nell'emulatore Auth utenti FINTI (email e password di prova, mai quelle vere).
const P = 'demo-di-sano-borse', A = 'http://127.0.0.1:9099';
export const UTENTI = {
  cliente: { localId: 'ZvKBLhFAacduUbdJpwlMJ5piBdg2', email: 'cliente@prova.test', password: 'prova-cliente-123' },
  davide: { localId: 'ZishnnWpR0gzSOD8LVZXB2V58XO2', email: 'davide@prova.test', password: 'prova-davide-123' },
  estraneo: { localId: 'utente-estraneo-0001', email: 'estraneo@prova.test', password: 'prova-estraneo-123' }
};
export async function creaUtenti() {
  await fetch(`${A}/emulator/v1/projects/${P}/accounts`, { method: 'DELETE' });
  for (const u of Object.values(UTENTI)) {
    const r = await fetch(`${A}/identitytoolkit.googleapis.com/v1/projects/${P}/accounts`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' }, body: JSON.stringify(u)
    });
    if (!r.ok) throw new Error('utente ' + u.email + ': ' + await r.text());
  }
}
export async function svuotaFirestore() {
  await fetch(`http://127.0.0.1:8080/emulator/v1/projects/${P}/databases/(default)/documents`, { method: 'DELETE' });
}
import { pathToFileURL } from 'node:url';
if (import.meta.url === pathToFileURL(process.argv[1]).href) { await creaUtenti(); await svuotaFirestore(); console.log('utenti finti creati, Firestore vuoto'); }
