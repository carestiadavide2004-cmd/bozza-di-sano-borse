# Di Sano Borse — dati del pannello

Le borse si gestiscono dal pannello (`/admin/`) e stanno nel database Firestore del progetto **`di-sano-borse`**.
Il sito le **legge senza login** con semplici richieste REST (`assets/js/dati.js`).
Le regole (`firestore.rules`) fanno leggere a tutti solo quello che serve al sito, e fanno scrivere solo le due proprietarie.

> Le regole vanno **pubblicate a mano** nella console Firebase (Firestore → Regole).
> Senza le regole nuove il pannello dà "Permesso negato" e il sito resta sulle borse di `config.js`.

## Raccolte

### `borse/{id}` — una borsa

L'ID è il nome in minuscolo con i trattini (es. `borsa-ocra-frange`). Compare nel link diretto: `…/#borsa-borsa-ocra-frange`.

| Campo | Tipo | Significato |
|---|---|---|
| `nome` | testo (1–80) | Nome della borsa, sul cartellino e nel messaggio WhatsApp |
| `tipo` | ID di un documento di `tipi` | Il tipo (filtro del catalogo). Il tipo deve esistere |
| `colore` | testo (0–40) | Es. "Bordeaux". Vuoto = non compare |
| `descrizione` | testo (0–3000) | Facoltativa. **Una riga per dettaglio**: il sito la mostra come elenco |
| `prezzo` | numero (0–100000) o `null` | Euro. **`null` = "Prezzo su richiesta"** |
| `stato` | `"disponibile"` · `"pezzo-unico"` · `"venduta"` · `"su-ordinazione"` · `"altro"` | Etichetta sulla foto. Una borsa venduta resta visibile e non mostra il prezzo |
| `statoTesto` | testo (1–30) | Solo con `stato: "altro"` (obbligatorio): lo stato scritto a mano, es. "Edizione Natale". Il sito lo mostra come gli altri stati. Con gli altri stati il pannello lo cancella |
| `nascosta` | sì/no | **`true` = non compare sul sito** e non si può leggere da fuori |
| `ordine` | numero | Posizione nel catalogo (1, 2, 3…): dal più piccolo |
| `foto` | lista da 1 a 4 di `{ id, larga, alta }` | Le foto grandi, nell'ordine. `id` = documento in `foto`. La prima è quella del catalogo |
| `miniatura` | testo: `data:image/webp;base64,…` | La prima foto piccola (lato corto 480 px, sotto gli 88 KB), per il catalogo |
| `inScena` | sì/no | In "Borse in scena" (al massimo 5: lo controlla il pannello) |
| `ordineScena` | numero | Posizione nella scena (1–5) |
| `didascalie` | lista (0–2) di `{ testo, x, y }` | Testo breve (1–40) e punto toccato sul ritaglio, in % (0–100) |
| `ritaglio` | `""` · `"scontornato"` · `"cornice"` | Che cosa c'è in `ritagli/{id}`: borsa senza sfondo o foto con la cornice |
| `fotoSito` | testo (`a-z`, `0-9`, `-`) | Solo borse importate: la prima foto è già nel sito, in `assets/img/borse/<fotoSito>-<misura>.webp` (misure in `config.js`) |
| `ritaglioSito` | testo (`a-z`, `0-9`, `-`) | Solo borse importate: il ritaglio è già nel sito, in `assets/img/scena/` |
| `fuoco`, `zoom`, `alt` | testo, numero (1–2), testo | Solo borse importate: inquadratura nel catalogo e descrizione per chi non vede |
| `creata`, `modificata` | data | Facoltative |

Nelle didascalie delle borse importate ci sono anche `lato` (`"dx"`/`"sx"`), `tx`, `ty` (scritta sul telefono)
e `cx`, `cy` (scritta sul computer): sono le posizioni sistemate a mano. Le didascalie nuove non le hanno:
il sito mette la scritta accanto al punto, da solo.

**Quale foto mostrare:** se c'è `fotoSito` si usano i file del sito (più nitidi, in più misure);
altrimenti la `miniatura` nel catalogo e i documenti di `foto` nella scheda.
Se la cliente cambia la prima foto, il pannello cancella `fotoSito`, `fuoco`, `zoom` e `alt`.
Se rifà lo scontorno, cancella `ritaglioSito`.

### `foto/{id}` — una foto grande
`dati`: WebP come data URL, lato lungo fino a 1600 px, sotto i 250 KB. Poi `borsa` (ID della borsa), `larga`, `alta`.
**Da scaricare solo quando si apre la scheda della borsa** (tutte insieme, con `batchGet`).

### `ritagli/{id della borsa}` — l'immagine della scena
`dati`: WebP trasparente come data URL, lato lungo fino a 800 px, sotto i 200 KB. Poi `larga`, `alta`.
È la borsa scontornata, oppure la foto con una cornice color cartoncino.

### `tipi/{id}` — i filtri del catalogo
| Campo | Tipo | Significato |
|---|---|---|
| `nome` | testo (1–40) | Es. "Clutch" |
| `ordine` | numero | Ordine dei filtri |

Un tipo si elimina solo se nessuna borsa lo usa (lo controlla il pannello). Sul sito un tipo senza borse visibili non compare.

### `impostazioni/contatti` — un solo documento
| Campo | Tipo | Significato |
|---|---|---|
| `whatsapp` | solo cifre (8–15) o vuoto | 39 + numero, es. `393516820532`. Vuoto = si usa quello di `config.js` |
| `instagram` | `https://www.instagram.com/…` o vuoto | Vuoto = il link non compare |

### `impostazioni/testi` — i testi delle sezioni (un solo documento)

Tutti i campi sono facoltativi. **Vuoto = il sito usa il testo originale** di `config.js` (`testi` e `descrizione`).
Solo testo semplice: le regole rifiutano `<` e `>`, il pannello toglie anche gli a capo, il sito scrive con `textContent`.
Il nome del sito e i testi dell'apertura non sono qui: restano nel codice.

Nessun limite per l'impaginazione: il sito si adatta ai testi lunghi. Resta solo un **tetto tecnico**,
per la sicurezza del database: **150 caratteri** per i titoli, **3000** per i testi.

| Campo | Tetto | Dove si vede |
|---|---|---|
| `scenaTitolo`, `scenaCorsivo` | 150 | Borse in scena: titolo e la sua parte in corsivo |
| `nascitaRiga1`, `nascitaRiga2` | 150 | Dal gomitolo alla borsa: le due righe del titolo |
| `descrizione` | 3000 | Dal gomitolo alla borsa: la descrizione della cliente |
| `catalogoTitolo` | 150 | Catalogo: titolo |
| `catalogoTesto` | 3000 | Catalogo: testo sotto il titolo |
| `chiusuraTitolo`, `chiusuraCorsivo` | 150 | Chiusura: titolo e parte in corsivo |
| `chiusuraTesto` | 3000 | Chiusura: testo sotto il titolo (vuoto = non compare) |
| `modificata` | data | Facoltativa |

Il tetto è in tre posti, da tenere uguali: `firestore.rules`, `admin/testi.js` e le prove
(`_strumenti/prove/regole.test.mjs`, `prova-testi.mjs`).

Come si adatta il sito (`adattaTitoli` in `assets/js/main.js`, elementi con `data-adatta`):
- un titolo lungo prima si rimpicciolisce un poco (fino al 75%), poi va a capo;
- nella scena e nel gomitolo il titolo più alto sposta in giù le borse e il disegno (`--extra-titolo`);
- al computer, se la descrizione del gomitolo non entra nello schermo agganciato, va sotto l'animazione
  (classe `nascita--lunga`) e la pagina scorre normalmente. Sul telefono è già sotto.

## Il limite delle 1000 espressioni

Firestore controlla al massimo **1000 espressioni per ogni salvataggio**: conta ogni pezzo di ogni regola
(nomi, numeri, confronti). Se si supera, il salvataggio viene rifiutato come se fosse sbagliato.
Una foto costa circa 80 espressioni, una didascalia con le posizioni circa 200.

Per questo in `firestore.rules` i campi della borsa sono divisi in gruppi (scheda, foto, scena, extra):
quando una borsa **nasce** si controlla tutto; quando si **modifica** si ricontrollano solo i gruppi che cambiano.
E `importa.js` salva le didascalie in un secondo momento.

Prima di aggiungere controlli alle regole, misura il margine:
`node _strumenti/prove/misura-limite.mjs firestore.rules` (dentro `firebase emulators:exec`, vedi in fondo).

## Lettura dal sito (REST, senza login)

```
https://firestore.googleapis.com/v1/projects/di-sano-borse/databases/(default)/documents
```

- Borse visibili: `POST …/documents:runQuery` con il filtro `nascosta == false` (**obbligatorio**: le regole rifiutano
  un elenco senza filtro). L'ordine si fa nel browser, così non serve creare indici.
- Tipi: `GET …/documents/tipi?pageSize=100`
- Contatti e testi (insieme), ritagli e foto: `POST …/documents:batchGet` (più documenti in una richiesta; se uno manca risponde "missing").

Il codice completo è in `assets/js/dati.js`. Le letture partono solo dopo il primo scorrimento, quando la scena
o il catalogo sono vicini. Se Firestore non risponde entro 8 secondi, o non ci sono borse, il sito usa `config.js`.

## Prove sul computer (mai sul database vero)

Servono Java 21 (`/opt/homebrew/opt/openjdk@21`) e le dipendenze di `_strumenti/prove` (`npm install` lì dentro).

```
export PATH="/opt/homebrew/opt/openjdk@21/bin:$PATH"
# regole
firebase emulators:exec --only firestore --project demo-di-sano-borse "node --test _strumenti/prove/regole.test.mjs"
# pannello e sito: emulatori accesi + sito su http://localhost:8765
firebase emulators:start --only auth,firestore --project demo-di-sano-borse
python3 -m http.server 8765
node _strumenti/prove/prova-completa.mjs _controllo/pannello
```

Il pannello si apre sull'emulatore con `http://localhost:8765/admin/?emulatore` (solo da localhost).
Gli utenti di prova sono finti (`_strumenti/prove/utenti-finti.mjs`).
