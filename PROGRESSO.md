# Progresso

Sito: bozza per la cliente delle borse all'uncinetto. Si pubblica solo quando è completo.

- [x] 0. Progetto creato, foto originali escluse dal repository
- [x] 1. Foto: via i metadati, WebP in più misure, prova di scontorno
- [x] 2. Direzione grafica: colori presi dalle foto, font, grana
- [x] 3. Struttura della pagina e config.js
- [x] 4. Effetti allo scorrimento
- [x] 5. Catalogo, scheda della borsa, WhatsApp
- [x] 6. Privacy, footer, pagina 404, immagine di anteprima
- [x] 7. Controlli a 390, 768 e 1440 px
- [x] 8. I 5 punti più deboli trovati e sistemati
- [x] 9. Pubblicazione e verifica online

Bozza online: https://carestiadavide2004-cmd.github.io/bozza-di-sano-borse/

## Seconda richiesta (modifiche alla bozza)
Salvata solo in locale: si fa push quando è tutto finito.
- [x] 1. Footer: nome, anno, privacy
- [x] 2. Menu a tre lineette a tutto schermo
- [x] 3. Catalogo con filtri, ancora `#catalogo`, pulsante "Vai al catalogo"
- [x] 4. Numero WhatsApp della cliente in config.js (resta da provare ogni pulsante)
- [ ] 5. Sezione "Dal gomitolo alla borsa" (id `fatte-a-mano`) al posto di "Punto dopo punto"
- [ ] 6. Commit che toglie codice e immagini di "Punto dopo punto"
- [ ] 7. `?v=`, controlli a 390, 768 e 1440, push, verifica online

Idee già decise per il punto 5:
- Borsa: clutch bordeaux. Il ritaglio `bordeaux-filo-dorato-644.webp` ha un solo contorno chiuso.
- Il contorno parte in basso a sinistra, gira in senso orario e si rivela con un clip-path a spicchio dal centro.
- Il gomitolo poggia sul tavolo, rotola e finisce piccolo a destra della borsa. Il filo della pagina arriva al contorno ed esce dal gomitolo verso il catalogo.
- Il riempimento riusa `gobbe` e `sagomaLavoro` di scene.js, con righe inclinate come nella foto.

## Cosa manca (da chiedere alla cliente)
- Prezzi (ora "Prezzo su richiesta")
- Nomi veri dei modelli e nome definitivo del marchio
- Instagram (ora nascosto)
- Dati per la privacy: nome o ragione sociale, P.IVA o codice fiscale, sede, email
- Quali borse sono vendute o pezzi unici
- Conferma del tipo di ogni borsa (Clutch, Bauletti, Borse a mano)
- Foto più grandi, soprattutto la clutch nera effetto pelliccia (384 px)
- Se c'è, un breve video delle mani mentre lavora all'uncinetto

Tutto si cambia in `config.js`. Poi si lancia `node _strumenti/versione.mjs` e si fa commit e push.
