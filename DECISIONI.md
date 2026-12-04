# Decisioni

Una riga per scelta: cosa ho deciso e perché.

## Regole di partenza
- Il nome "Di Sano Borse" è provvisorio. Sta in `config.js`, così si cambia in un punto solo.
- Si vende solo con richieste su WhatsApp. Niente carrello, niente pagamenti.
- Uso solo le 11 foto della cliente. Nessuna foto stock.
- Le foto originali restano sul computer: `foto-cliente/` è nel `.gitignore`.
- Nessun credito "Sito realizzato da" (richiesta per questo sito).
- Le librerie stanno dentro il sito. Niente CDN (richiesta per questo sito).

## Privacy del repository
- I commit usano l'email anonima di GitHub, così la tua email vera non finisce online.

## Foto
- 9 foto su 11 sono larghe 896 px o meno, quindi nessuna WebP supera quella misura. Le due orizzontali arrivano a 1195 px.
- Le foto non avevano la posizione GPS. Ho tolto comunque tutti i metadati.
- Scontorno: provati due modelli in locale (isnet e birefnet). Uso birefnet, perché i bordi dei punti sono netti anche su fondo scuro.
- Borse della scena: ocra con frange, marrone con anelli, nera con paillettes, shopper con cuore, bordeaux con filo dorato. Insieme mostrano tutti i dettagli richiesti.
- La borsa con il ciondolo a cuore non è nella scena: una foglia copre il suo angolo, quindi non si scontorna bene.

## Grafica
- Foto di apertura: la clutch bordeaux. Ha molto muro libero per il nome e dà il colore al filo.
- Font: Sorts Mill Goudy (titoli), Figtree (testi), La Belle Aurore (solo cartellini).
- GSAP e ScrollTrigger 3.15.1 sono copiati in `assets/js/lib/`.

## Pagina ed effetti
- Le sezioni si agganciano con `position: sticky`. Lo scorrimento non viene mai bloccato.
- Le borse entrano da sinistra girate di lato, si fermano di fronte ed escono a destra. Lo spessore è fatto con poche copie scure del ritaglio.
- Da Nova Pod ho preso solo due cose: il movimento che segue il dito con un piccolo ritardo, e l'ombra morbida.
- Il pulsante "Scopri le borse" porta alla prima borsa in scena. Il link "Le borse" porta al catalogo.
- Ogni borsa ha un indirizzo suo (esempio: `#borsa-borsa-ocra-frange`). La cliente può mandare il link di una borsa precisa.
- Il tasto indietro del telefono chiude prima la foto, poi la scheda.
- Con il movimento ridotto, o se GSAP non si carica, tutto resta fermo e visibile.
- La barra fissa del telefono ha due pulsanti: "Le borse" e "WhatsApp".

## I 5 punti più deboli trovati prima di pubblicare (tutti sistemati)
1. Leggibilità: su computer due didascalie finivano sopra il titolo "una alla volta". Spostate più in basso.
2. Foto: sul telefono la borsa dell'apertura toccava il bordo destro. Ora è al centro.
3. Spazi: su computer le borse in scena erano piccole. Ora sono più grandi e un po' a destra del titolo.
4. Foto: nel catalogo su computer la shopper era tagliata ai lati. Ora si vede tutta.
5. Fluidità: l'ombra dell'uncinetto era un filtro che si ridisegnava di continuo. Ora è un disegno leggero.

Sistemati anche: il menu che passava sopra la borsa dell'apertura, i nodi del filo che finivano davanti alle borse,
il ricciolo del filo (ora si incrocia come un filo vero), la foto dell'apertura su tablet, il telefono girato in orizzontale.

## Altre scelte
- Borsa venduta: il prezzo sparisce e il pulsante diventa "Chiedi informazioni". Il messaggio WhatsApp resta lo stesso.
- `404.html` usa la cartella `/bozza-di-sano-borse/`: se il sito cambia indirizzo va aggiornata la riga `<base>`.
- Scheda: ogni borsa si vede intera su telefono, tablet e computer. Le foto orizzontali hanno una scheda più larga.
- "Ingrandisci" sta in alto a sinistra, così non copre la borsa.

## Seconda richiesta
- Footer: solo nome, anno e link alla privacy (richiesta). I dati del titolare restano solo in `privacy.html`, con i segnaposto.
- WhatsApp: il numero in `config.js` è quello della cliente. Tutti i pulsanti lo leggono da lì.
- Menu: su computer le tre lineette sostituiscono i link in alto, così non ci sono doppioni. Il menu è un telo bordeaux che scende, con un filo e un nodo per ogni voce.
- Dal menu la pagina scorre fino alla sezione. I pulsanti "Vai al catalogo" e "Catalogo" usano invece la dissolvenza veloce, per non far passare tutte le sezioni.
- Catalogo: foto quadrate, perché così ogni borsa si vede intera, anche quelle fotografate in orizzontale.
- Le righe del catalogo sono sempre piene: se avanza qualche borsa, la prima riga ne ha meno e più grandi (sul telefono 1 + 2 + 2…, su computer 3 + 4 + 4). Vale per ogni filtro.
- I filtri nascono dalla lista `tipi` in `config.js`. Le frecce della scheda seguono il filtro scelto.
- Dal gomitolo alla borsa: il contorno è quello vero della clutch bordeaux, ricavato dal ritaglio con `_strumenti/sagoma.py`.
- Il contorno si scopre con uno spicchio che gira attorno al centro: pochi punti da calcolare, quindi leggero sul telefono.
- Il gomitolo è disegnato da `_strumenti/gomitolo.mjs` in tre misure. Mentre rimpicciolisce si passa da una all'altra, così le spire restano spesse come il filo. La luce resta ferma mentre il gomitolo gira.
- Nella scena la clutch bordeaux passa al terzo posto, così non si vede due volte di fila prima di essere costruita.

## Spazi sul telefono (terza richiesta)
- Apertura: la borsa comincia sempre 20px sotto "Borse fatte a mano all'uncinetto" e finisce sopra i pulsanti. Sui telefoni bassi (iPhone SE, Safari con le barre) il quadro si rimpicciolisce e i bordi della foto sfumano. La regola è in `.apertura` (`--cima`, `--piede`, `--lq`).
- Il ricciolo del filo sta accanto a "Borse". Il filo scende a destra della scritta, senza toccarla.
- Scena su computer: la cima delle borse resta sotto il titolo "Eccole, una alla volta", perché le borse entrano da sinistra.
- Scena sui telefoni bassi: la borsa resta tra il titolo e il nome, con lo spazio per le didascalie.
- Da fermo (movimento ridotto) la scena tiene le misure di prima, perché ogni borsa ha il suo riquadro.


## Pannello admin (quarta richiesta)
- Firebase JS SDK 13.4.0 copiato in `admin/lib/` (niente CDN). Serve solo al pannello: il sito pubblico legge Firestore con semplici richieste REST, senza SDK.
- Regole in `firestore.rules`: il sito legge solo le borse con `nascosta == false` (le nascoste restano private), le foto, i ritagli, i tipi e il documento `impostazioni/contatti`. Scrive solo isOwner(). Il resto è chiuso.
- Le prove delle regole stanno in `_strumenti/prove/regole.test.mjs` e girano sull'emulatore con un progetto finto (`demo-di-sano-borse`): nessun dato vero viene toccato.
- Il prezzo si salva come numero (o vuoto = "Prezzo su richiesta"): così il sito lo scrive sempre nello stesso modo ("45 €").
- Il tipo di una borsa è l'ID del tipo, non il nome: se la cliente rinomina "Clutch", le borse restano collegate.
- Scontorno nel browser: modello IS-Net "isnet-general-use" (Apache 2.0) con ONNX Runtime Web (MIT). Provati anche BiRefNet lite (MIT) e U2-Netp: BiRefNet tiene fiori e vasi e su computer è 7 volte più lento; U2-Netp ha bordi peggiori. IS-Net prende solo la borsa.
- Il modello pesa 176 MB: salvo i pesi a 8 bit (44 MB) e il pannello li riporta a 32 bit. Risultato uguale all'originale al 99,9%. La versione "int8" classica perdeva qualità (fino al 26% di differenza su una foto).
- I file dello scontorno (circa 45 MB scaricati, 60 MB senza compressione) si scaricano solo quando si preme "Scontorna", poi restano nella cache del telefono. Il sito pubblico non li carica mai.
- Dopo il modello tengo solo il pezzo più grande della maschera (la borsa) e i pezzi dentro il suo riquadro: così spariscono fiori e vasi staccati.
- Prova sulle 11 foto (Chromium sul computer, circa 6 secondi a foto): 10 pulite, bordi netti anche su frange e paillettes. La borsa marrone con il ciondolo a cuore tiene il vaso e i fiori, che nella foto toccano la borsa: per lei serve "Usa la foto con la cornice". Foglio di prova: `_controllo/scontorno-11-foto.jpg`.
- WebP: se il browser non sa salvare in WebP (alcuni iPhone), il pannello usa libwebp (jSquash, Apache 2.0, 280 KB), caricato solo in quel caso.
- Pannello in 4 schede: Borse, In scena, Tipi, Contatti. Le modifiche si vedono subito (lettura in tempo reale) e ogni scrittura conta come fatta solo quando il server risponde.
- Le foto vengono ridisegnate su una tela: così spariscono tutti i metadati, compresa la posizione GPS. Foto grande: lato lungo 1600 px, sotto i 250 KB. Miniatura: lato corto 480 px, sotto gli 88 KB.
- Ogni borsa ha un ID leggibile ricavato dal nome (es. `borsa-ocra-frange`): serve per il link diretto `#borsa-<id>`. Le borse importate tengono il loro ID di adesso, così i link già mandati funzionano ancora.
- Per mettere una borsa in scena serve prima il ritaglio: se manca, l'interruttore apre subito lo scontorno.
- Didascalie: lei tocca solo il punto del dettaglio. La posizione della scritta la calcola il sito. Le 5 borse importate tengono le posizioni sistemate a mano (campi tx, ty, cx, cy), finché lei non sposta il punto.
- Importa: le borse importate ricordano anche il nome dei file già nel sito (`fotoSito`, `ritaglioSito`). Così il sito pubblico mostra le foto nitide di adesso, in più misure. Se lei cambia la prima foto o rifà lo scontorno, il sito passa alle foto nuove di Firestore.
- Sito pubblico: `assets/js/dati.js` legge Firestore con richieste REST (niente SDK). Comincia solo dopo il primo scorrimento, quando la scena o il catalogo sono a meno di uno schermo. Provato: zero richieste all'apertura.
- Se Firestore non risponde entro 8 secondi, dà errore o non ha borse, resta tutto come in config.js.
- Quando arrivano i dati, catalogo e scena si ricostruiscono solo se qualcosa è cambiato davvero (la scena confronta una "firma" dei dati).
- Scheda della borsa: con più foto compaiono piccole miniature sopra la foto. Le foto grandi si scaricano solo all'apertura della scheda, tutte in una richiesta.
- Nessuna borsa in scena: la sezione sparisce e "Scopri le borse" porta al catalogo.
- "Venduta": etichetta scura con un doppio filo dorato, in corsivo. "Su ordinazione": etichetta ocra.

## Stato personalizzato (4/12/2026)
- Quinto stato `"altro"` con il campo `statoTesto` (1–30 caratteri). Sul sito usa lo stesso stile di «Pezzo unico» (etichetta verde): catalogo, scheda e anche scena (sopra il nome).
- Suggerimenti: le scritte già usate nelle altre borse, prese dai dati che il pannello ha già (nessuna raccolta in più).
- **Limite delle 1000 espressioni di Firestore**: le prove hanno mostrato che una borsa importata con 2 didascalie superava il limite a ogni modifica (già con le regole di prima: sul database vero la cliente avrebbe avuto «Permesso negato»). Soluzione senza togliere controlli: campi a gruppi, alla nascita si controlla tutto, nelle modifiche solo i gruppi cambiati; `importa.js` salva le didascalie a parte. Non ho cambiato il formato dei dati, perché le 11 borse sono già nel database vero.
- Nell'emulatore, una modifica rifiutata risulta sempre «limite raggiunto» (anche con le regole di prima): il risultato è lo stesso, rifiutata. I controlli sui valori sbagliati sono provati anche alla creazione, dove l'emulatore dà il rifiuto normale.

## Testi delle sezioni (4/12/2026)
- Documento `impostazioni/testi`, letto con la stessa richiesta dei contatti (dopo il primo scorrimento). Vuoto o Firestore muto = testi di `config.js`.
- Campi: titolo e testo di ogni sezione sotto l'apertura. I titoli in due parti (normale + corsivo bordeaux) sono due campi. «Borse in scena» ha solo il titolo: sul telefono un testo in più coprirebbe le borse. Nella chiusura ho aggiunto una frase facoltativa (vuota = non compare).
- Limiti scelti provando testi realistici lunghi al massimo a 390 e 1440 px. Rete di sicurezza: `adattaTitoli` rimpicciolisce un titolo solo se una riga non entra (con i testi originali non cambia niente). Il titolo della scena sul telefono lascia libero lo spazio del pulsante menu (`right: 72px`).
- Sicurezza: solo `textContent` sul sito, regole che rifiutano `<` e `>`, il pannello toglie `<`, `>` e gli a capo.
- `leggiConfig` spostato in `admin/config-sito.js` (lo usano importa.js e testi.js).

## Testi senza limiti (4/12/2026)
- Tolti i limiti per l'impaginazione. Resta un tetto tecnico per il database: 150 caratteri i titoli, 3000 i testi e le descrizioni.
- Titoli: prima si rimpiccioliscono fino al 75%, poi vanno a capo. Solo nei casi estremi (una parola che non entra, o un titolo che occuperebbe mezza sezione) scendono fino al 45%.
- Scena e gomitolo: il titolo più alto sposta borse e disegno (`--extra-titolo`), che diventano un po' più piccoli.
- Gomitolo al computer: se la descrizione non entra nello schermo agganciato va sotto l'animazione e la pagina scorre normalmente (`nascita--lunga`). Il filo rosso le scende accanto.
- Con i testi originali non cambia niente (provato).
