/* =========================================================
   CONFIG – tutto quello che si cambia spesso sta qui.
   Dopo ogni modifica lancia:  node _strumenti/versione.mjs
   (aggiorna i titoli delle pagine e il numero ?v= dei file)
   ========================================================= */
window.SITO = {

  /* ---------- MARCHIO (nome provvisorio) ---------- */
  nome: "Di Sano Borse",
  nomeRighe: ["Di Sano", "Borse"],          // come va a capo nell'apertura. Lascia [] per farlo in automatico
  sottotitolo: "Borse fatte a mano all'uncinetto",

  /* Testo della cliente: non cambiare le parole */
  descrizione: "Diamo vita a borse artigianali realizzate interamente a mano con la tecnica dell'uncinetto. Con l'utilizzo di filati, colori e materiali diversi, creiamo tanti modelli, dalle forme più classiche a quelle più originali e moderne. Ogni creazione è frutto di cura, creatività e passione, per offrire borse uniche che uniscono artigianalità e stile.",

  /* ---------- TESTI DELLE SEZIONI ----------
     Testi originali. La cliente li puo' cambiare dal pannello (scheda «Testi»):
     se nel pannello un campo e' vuoto, o Firestore non risponde, il sito usa questi.
     La descrizione e' quella qui sopra. Limiti di caratteri: in admin/testi.js e firestore.rules */
  testi: {
    scenaTitolo: "Eccole,",                       // Borse in scena: titolo...
    scenaCorsivo: "una alla volta",               // ...e la sua parte in corsivo
    nascitaRiga1: "Dal gomitolo",                 // Dal gomitolo alla borsa: prima riga del titolo
    nascitaRiga2: "alla borsa",                   // seconda riga, in corsivo
    catalogoTitolo: "Catalogo",
    catalogoTesto: "Tocca una borsa per vederla da vicino.",
    chiusuraTitolo: "Ogni borsa è unica.",        // chiusura: titolo...
    chiusuraCorsivo: "Scegli la tua.",            // ...e la sua parte in corsivo
    chiusuraTesto: ""                             // frase sotto il titolo della chiusura. Vuota = non compare
  },

  /* ---------- CONTATTI ---------- */
  whatsapp: "393516820532",                 // numero della cliente. Formato: 39 + numero, senza spazi
  instagram: "",                            // esempio: "https://www.instagram.com/nomeprofilo". Se è vuoto non compare

  /* Messaggi già scritti. {NOME} diventa il nome della borsa */
  messaggioBorsa: 'Ciao! Ho visto sul sito la borsa "{NOME}" e vorrei qualche informazione.',
  messaggioGenerale: "Ciao! Ho visto il sito e vorrei qualche informazione sulle borse.",

  /* ---------- DATI LEGALI (da inserire): compaiono in privacy.html ---------- */
  legale: {
    titolare: "",                           // nome e cognome oppure ragione sociale
    piva: "",                               // partita IVA (o codice fiscale)
    sede: "",                               // via, numero, CAP, città
    email: "",                              // email per la privacy
    aggiornamento: "4 dicembre 2026"        // data di ultimo aggiornamento della privacy
  },

  /* ---------- LE BORSE ----------
     id         nome breve, senza spazi: compare nel link della borsa
     nome       nome provvisorio: compare sul cartellino e nel messaggio WhatsApp
     colore     compare nella scheda della borsa
     tipo       PROVVISORIO, lo conferma la cliente. Deve essere uno dei "tipi" qui sotto: serve ai filtri del catalogo
     prezzo     vuoto = "Prezzo su richiesta". Esempio: "45 €"
     pezzoUnico true = etichetta "Pezzo unico"
     venduta    true = etichetta "Venduta"
     dettagli   solo cose che si vedono nella foto
     fuoco      punto della foto da tenere al centro
     zoom       quanto avvicinare la foto nella griglia (1 = niente)
     misure     larghezze delle foto in assets/img/borse/
  */
  tipi: ["Clutch", "Bauletti", "Borse a mano"],    // i filtri del catalogo, in quest'ordine ("Tutte" si aggiunge da solo)

  borse: [
    {
      id: "shopper-marrone-cuore",
      nome: "Shopper marrone con cuore",
      colore: "Marrone",
      tipo: "Borse a mano",
      prezzo: "", pezzoUnico: false, venduta: false,
      dettagli: ["Punti in rilievo", "Cuore all'uncinetto con perlina", "Manici ad arco"],
      foto: "shopper-marrone-cuore", misure: [400, 640, 896], larga: 896, alta: 1195,
      fuoco: "48% 56%", zoom: 1,
      alt: "Borsa shopper marrone all'uncinetto con manici ad arco e un cuore con perlina"
    },
    {
      id: "clutch-panna-punti-rilievo",
      nome: "Clutch panna con punti in rilievo",
      colore: "Panna",
      tipo: "Clutch",
      prezzo: "", pezzoUnico: false, venduta: false,
      dettagli: ["Color panna", "Punti in rilievo", "Manico arrotondato"],
      foto: "panna-punti-rilievo", misure: [400, 640, 896], larga: 896, alta: 1195,
      fuoco: "40% 96%", zoom: 1.02,
      alt: "Clutch color panna all'uncinetto con punti in rilievo, accanto a un fiore rosa"
    },
    {
      id: "clutch-bordeaux-filo-dorato",
      nome: "Clutch bordeaux con filo dorato",
      colore: "Bordeaux",
      tipo: "Clutch",
      prezzo: "", pezzoUnico: false, venduta: false,
      dettagli: ["Color bordeaux", "Filo dorato tra i punti", "Bordo intrecciato"],
      foto: "bordeaux-filo-dorato", misure: [400, 640, 896], larga: 896, alta: 1195,
      fuoco: "52% 78%", zoom: 1.14,
      alt: "Clutch bordeaux all'uncinetto con fili dorati tra i punti"
    },
    {
      id: "borsa-nera-tracolla",
      nome: "Borsa nera con tracolla",
      colore: "Nero",
      tipo: "Borse a mano",
      prezzo: "", pezzoUnico: false, venduta: false,
      dettagli: ["Tracolla intrecciata", "Anelli dorati", "Fascia effetto pelliccia"],
      foto: "nera-tracolla", misure: [400, 640, 1080, 1195], larga: 1195, alta: 896,
      fuoco: "7% 50%", zoom: 1,
      alt: "Borsa nera all'uncinetto con tracolla intrecciata, anelli dorati e fascia effetto pelliccia"
    },
    {
      id: "borsa-ocra-frange",
      nome: "Borsa ocra con frange",
      colore: "Ocra",
      tipo: "Borse a mano",
      prezzo: "", pezzoUnico: false, venduta: false,
      dettagli: ["Color ocra", "Lunghe frange ai lati", "Manico intrecciato"],
      foto: "ocra-frange", misure: [400, 640, 896], larga: 896, alta: 1195,
      fuoco: "46% 100%", zoom: 1,
      alt: "Borsa color ocra all'uncinetto con manico intrecciato e lunghe frange ai lati"
    },
    {
      id: "borsa-marrone-ciondolo-cuore",
      nome: "Borsa marrone con ciondolo a cuore",
      colore: "Marrone",
      tipo: "Borse a mano",
      prezzo: "", pezzoUnico: false, venduta: false,
      dettagli: ["Ciondolo a cuore", "Anello dorato", "Manico intrecciato"],
      foto: "marrone-ciondolo-cuore", misure: [400, 640, 896], larga: 896, alta: 1195,
      fuoco: "18% 74%", zoom: 1.18,
      alt: "Borsa marrone all'uncinetto con ciondolo a cuore appeso a un anello dorato"
    },
    {
      id: "clutch-nera-paillettes",
      nome: "Clutch nera con paillettes",
      colore: "Nero",
      tipo: "Clutch",
      prezzo: "", pezzoUnico: false, venduta: false,
      dettagli: ["Paillettes grandi e lucide", "Manico rivestito", "Color nero"],
      foto: "nera-paillettes", misure: [400, 640, 1080, 1195], larga: 1195, alta: 896,
      fuoco: "38% 60%", zoom: 1.06,
      alt: "Clutch nera all'uncinetto ricoperta di paillettes nere lucide"
    },
    {
      id: "bauletto-marrone-anelli-dorati",
      nome: "Bauletto marrone con anelli dorati",
      colore: "Marrone scuro",
      tipo: "Bauletti",
      prezzo: "", pezzoUnico: false, venduta: false,
      dettagli: ["Anelli dorati", "Due manici intrecciati", "Lavorazione a coste"],
      foto: "marrone-anelli-dorati", misure: [400, 640, 896], larga: 896, alta: 1195,
      fuoco: "40% 66%", zoom: 1,
      alt: "Bauletto marrone scuro all'uncinetto con due manici intrecciati e anelli dorati"
    },
    {
      id: "clutch-nera-manico",
      nome: "Clutch nera con manico",
      colore: "Nero",
      tipo: "Clutch",
      prezzo: "", pezzoUnico: false, venduta: false,
      dettagli: ["Color nero", "Manico con bordo intrecciato", "Righe di punti regolari"],
      foto: "nera-manico", misure: [400, 640, 896], larga: 896, alta: 1195,
      fuoco: "50% 88%", zoom: 1.06,
      alt: "Clutch nera all'uncinetto con manico dal bordo intrecciato"
    },
    {
      id: "clutch-marrone-scuro-manico",
      nome: "Clutch marrone scuro con manico",
      colore: "Marrone scuro",
      tipo: "Clutch",
      prezzo: "", pezzoUnico: false, venduta: false,
      dettagli: ["Marrone scuro", "Manico con bordo intrecciato", "Righe di punti regolari"],
      foto: "marrone-scuro-manico", misure: [400, 640, 896], larga: 896, alta: 1195,
      fuoco: "50% 80%", zoom: 1.1,
      alt: "Clutch marrone scuro all'uncinetto con manico dal bordo intrecciato"
    },
    {
      id: "clutch-nera-effetto-pelliccia",
      nome: "Clutch nera effetto pelliccia",
      colore: "Nero",
      tipo: "Clutch",
      prezzo: "", pezzoUnico: false, venduta: false,
      dettagli: ["Davanti effetto pelliccia", "Bordo intrecciato", "Color nero"],
      foto: "nera-effetto-pelliccia", misure: [384], larga: 384, alta: 512,
      fuoco: "52% 86%", zoom: 1.1,
      alt: "Clutch nera con il davanti effetto pelliccia e bordo intrecciato all'uncinetto"
    }
  ],

  /* ---------- LE BORSE ENTRANO IN SCENA ----------
     Di solito non serve toccare questa parte.
     ritaglio    file in assets/img/scena/ (larga e alta = misura del file più grande)
     didascalie  testo (la barra | va a capo sul telefono), poi punto = dove arriva la cucitura sulla borsa,
                 telefono e computer = dove sta la scritta (tutto in % della borsa)
  */
  scena: [
    {
      borsa: "borsa-ocra-frange",
      ritaglio: "ocra-frange", misure: [360, 560, 665], larga: 665, alta: 750,
      didascalie: [
        { testo: "Manico|intrecciato", punto: [57, 5],  telefono: [96, -4],  computer: [112, 4],  lato: "dx" },
        { testo: "Lunghe|frange",      punto: [17, 79], telefono: [36, 87], computer: [-16, 56], lato: "sx" }
      ]
    },
    {
      borsa: "bauletto-marrone-anelli-dorati",
      ritaglio: "marrone-anelli-dorati", misure: [360, 560, 719], larga: 719, alta: 798,
      didascalie: [
        { testo: "Manici|intrecciati", punto: [66, 12], telefono: [104, -1], computer: [112, 8],  lato: "dx" },
        { testo: "Anelli|dorati",      punto: [33, 50], telefono: [-5, 4],  computer: [-12, 34], lato: "sx" }
      ]
    },
    {
      borsa: "clutch-bordeaux-filo-dorato",
      ritaglio: "bordeaux-filo-dorato", misure: [360, 560, 644], larga: 644, alta: 563,
      didascalie: [
        { testo: "Bordo|intrecciato", punto: [84, 19], telefono: [104, -7], computer: [112, 6],  lato: "dx" },
        { testo: "Filo|dorato",       punto: [23, 15], telefono: [-3, -4],  computer: [-12, 32], lato: "sx" }
      ]
    },
    {
      borsa: "clutch-nera-paillettes",
      ritaglio: "nera-paillettes", misure: [360, 560, 606], larga: 606, alta: 546,
      didascalie: [
        { testo: "Manico|rivestito", punto: [44, 7],  telefono: [0, -14],  computer: [-12, 33],  lato: "sx" },
        { testo: "Paillettes|lucide", punto: [64, 69], telefono: [104, 114], computer: [114, 58], lato: "dx" }
      ]
    },
    {
      borsa: "shopper-marrone-cuore",
      ritaglio: "shopper-marrone-cuore", misure: [360, 560, 790], larga: 790, alta: 763,
      didascalie: [
        { testo: "Manici|ad arco",     punto: [40, 9],  telefono: [0, -1],   computer: [-11, 32],  lato: "sx" },
        { testo: "Cuore|con perlina",  punto: [82, 47], telefono: [104, -1], computer: [114, 50], lato: "dx" }
      ]
    }
  ]
};
