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
- [x] 1. Footer: nome, anno, privacy
- [x] 2. Menu a tre lineette a tutto schermo
- [x] 3. Catalogo con filtri, ancora `#catalogo`, pulsante "Vai al catalogo"
- [x] 4. Numero WhatsApp della cliente in config.js, provato su tutti i pulsanti
- [x] 5. Sezione "Dal gomitolo alla borsa" (ancora `#fatte-a-mano`)
- [x] 6. Commit che toglie codice e immagine di "Punto dopo punto"
- [x] 7. `?v=`, controlli a 390, 768 e 1440, pubblicazione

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

## Quarta richiesta: pannello admin in /admin/
- [x] 1. Piano, Firebase in locale (SDK nel sito), regole Firestore provate con l'emulatore
- [x] 2. Pannello: login, elenco borse, scheda borsa con 1–4 foto (WebP, senza metadati), stato, ordine
- [x] 3. Pannello: tipi, contatti
- [x] 4. Pannello: Borse in scena (massimo 5, ordine, didascalie toccando la foto)
- [x] 5. Scontorno nel browser (modello con licenza MIT o Apache, solo nel pannello) e prova sulle 11 foto
- [x] 6. Pulsante "Importa le borse attuali"
- [x] 7. Sito pubblico: legge Firestore quando la sezione si avvicina, altrimenti config.js
- [x] 8. privacy.html, DATI.md, ISTRUZIONI-PANNELLO.md
- [x] 9. Prova completa con Playwright sull'emulatore, 390 e 1440 px
- [ ] 10. ?v=, commit, push, verifica online

Prove fatte (tutte sull'emulatore, utenti finti): 10 prove delle regole, prova completa del pannello e del sito
(`_strumenti/prove/prova-completa.mjs`: 36 controlli giusti), Firestore spento o vuoto (`prova-riserva.mjs`), didascalie automatiche.

### Cosa deve fare Davide (in ordine)
1. Pubblicare a mano le regole (`firestore.rules`) nella console Firebase → Firestore → Regole.
2. Controllare che in Authentication → Impostazioni → Domini autorizzati ci sia `carestiadavide2004-cmd.github.io`.
3. Entrare nel pannello e premere «Importa le borse attuali» (scheda Borse, o Contatti in fondo).
4. Controllare il sito.

## Quinta richiesta: stato personalizzato — fatto
- [x] «Altro (scrivi tu)» nel pannello, con campo da 30 caratteri e suggerimenti
- [x] Etichetta sul sito: catalogo, scheda, scena
- [x] Regole: `statoTesto` + gruppi per il limite delle 1000 espressioni (14 prove sull'emulatore). **Da ripubblicare a mano.**
- [x] `importa.js`: didascalie in un secondo salvataggio
- [x] Prova `prova-stato.mjs` (13 controlli giusti), DATI.md, ISTRUZIONI-PANNELLO.md

## Sesta richiesta: scheda «Testi» — fatto
- [x] Scheda Testi nel pannello: 10 campi, contatore, limite, «Ripristina il testo originale»
- [x] Sito: testi da Firestore insieme ai contatti, ripiego su config.js, solo testo
- [x] Regole `impostazioni/testi` (18 prove sull'emulatore). **Da ripubblicare a mano.**
- [x] Prova `prova-testi.mjs`: pannello a 390, sito a 390 e 1440 con ogni testo al massimo

## Settima richiesta: testi senza limiti — fatto
- [x] Pannello: niente contatore e niente taglio, nei Testi e nella descrizione delle borse
- [x] Regole: solo il tetto tecnico (150 titoli, 3000 testi e descrizioni), 19 prove sull'emulatore. **Da ripubblicare a mano.**
- [x] Sito: titoli che vanno a capo o si rimpiccioliscono, borse e disegno che si spostano, descrizione lunga sotto l'animazione al computer
- [x] Prova `prova-testi.mjs`: testo della cliente, 1500 caratteri, titoli da 150, a 390 e 1440 px
