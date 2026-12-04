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
- Primo piano del punto: ritagliato dalla clutch bordeaux, con le righe raddrizzate. È lo stesso colore del filo.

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
