# Over The Wall — Landing Page

Landing page a pagina singola (link-in-bio / bento grid) per il podcast **Over The Wall**.
HTML + CSS statici, nessuna build necessaria. Gli ultimi episodi si aggiornano da soli.

## Struttura cartella

```
├── index.html              ← la pagina
├── favicon.png             ← icona scheda browser
├── CNAME                   ← dominio www.overthewallpodcast.com (GitHub Pages)
├── data/latest.json        ← ultimi episodi, shorts e Spotify (scritto dalla Action, non modificare a mano)
├── data/config.json        ← testi, link e immagini scelti dalla dashboard
├── scripts/config.mjs      ← applica config.json a index.html
├── scripts/update-episodes.mjs        ← legge i feed di YouTube e Spotify e scrive data/latest.json
├── .github/workflows/update-episodes.yml ← esegue lo script ogni ora
└── assets/
    ├── logo-light.png      ← logo trasparente (WALL nero) per sfondi chiari
    ├── logo-dark.png       ← logo trasparente (WALL bianco) per sfondi scuri
    ├── wall.jpg            ← texture muro mattonato
    └── source/             ← file originali ad alta risoluzione (non usati dal sito)
```

## Aggiornamento automatico degli episodi

Gli episodi escono il venerdì a settimane alterne alle 13:00. La GitHub Action **Aggiorna ultimi episodi**
controlla ogni 5 minuti il venerdì dalle 12:00 alle 17:00 (ora italiana) e ogni ora negli altri momenti.
Per un'uscita fuori calendario basta *Actions → Aggiorna ultimi episodi → Run workflow* (anche dall'app GitHub sul telefono).
A ogni giro legge:
- gli episodi integrali del canale YouTube (playlist `UULF…`, esclude gli shorts);
- gli ultimi shorts (playlist `UUSH…`);
- l'ultimo episodio su Spotify (pagina pubblica "embed" dello show, senza chiavi API).

Se c'è qualcosa di nuovo aggiorna `data/latest.json` e i valori di `index.html` (link, copertina, testi), fa il commit e GitHub Pages ripubblica il sito.
La pagina legge il file e aggiorna da sola:
- il pulsante **Ultimo episodio** → apre l'ultimo episodio pubblicato sul canale;
- la card YouTube (copertina, stagione, episodio, ospite, titolo);
- il blocco **Gli ultimi episodi**: gli ultimi 12 episodi in una fila scorrevole (dal più recente), con frecce, barra di avanzamento, invito a scorrere e scorrimento automatico che si ferma appena il visitatore tocca la fila;
- le 3 anteprime nel blocco TikTok;
- il blocco Spotify: titolo, stagione/episodio e i pulsanti **Ascolta l'episodio** e **Spotify** (in alto) → aprono l'ultimo episodio su Spotify.

Se il file non si carica, il pulsante apre l'elenco video del canale.

Prima attivazione: *Settings → Actions → General → Workflow permissions → Read and write*,
poi *Actions → Aggiorna ultimi episodi → Run workflow*.
Nota: GitHub sospende le Action programmate dopo 60 giorni senza attività nel repository; in quel caso basta riattivarla dalla scheda Actions.

Titoli riconosciuti: `TITOLO - CON OSPITE (S2 EP.5)`, `TITOLO - CON OSPITE (EP.6 S2)` e `TITOLO - EP.12 CON OSPITE` (stagione 1).
Con altri formati la pagina mostra il titolo intero.

## Anteprima locale

Apri `index.html` nel browser, oppure servi la cartella:

```bash
python -m http.server 8080
# poi apri http://localhost:8080
```

## Pubblicazione online

Sito 100% statico: caricabile su qualsiasi hosting.

**Opzioni consigliate (gratis, con dominio personalizzato):**
- **Netlify** — trascina la cartella su app.netlify.com → assegna il dominio in *Domain settings*.
- **Vercel** — `vercel` da terminale, oppure import del repo.
- **Cloudflare Pages** / **GitHub Pages** — collega il repo.
- **Hosting classico (cPanel/FTP)** — carica tutto il contenuto della cartella nella `public_html`.

Il sito è pubblicato con **GitHub Pages** sul dominio del file `CNAME`.

## Link configurati
- Guarda l'episodio → ultimo episodio integrale del canale YouTube (automatico)
- Ascolta l'episodio / Spotify (in alto) → ultimo episodio su Spotify (automatico)
- YouTube, Spotify, TikTok, Instagram → profili ufficiali
- Racconta la tua storia → Google Form
- Sostieni il progetto → GoFundMe
- Contatti → info@overthewallpodcast.com (copia + mailto)

## Personalizzare testi, link e immagini (dashboard)

La dashboard è un file separato, **non** fa parte del sito: `OTW-dashboard.html` (si apre con un doppio clic nel browser).
Salva le modifiche in `data/config.json`; l'Action le applica subito a `index.html` e il sito si aggiorna in 1–2 minuti.

- Testi: `*parola*` = parola in rosso, a capo = nuova riga. L'HTML scritto a mano viene mostrato come testo.
- Link: solo `https://…` (e l'email). Gli episodi di YouTube e Spotify restano **automatici** finché la spunta è attiva.
- Immagini: caricate dalla dashboard finiscono in `assets/custom/` (ridimensionate e compresse).
- Le copertine degli ultimi episodi e degli shorts restano automatiche.
- Il blocco Instagram riprende nome, biografia e storie in evidenza del profilo ufficiale: se cambiano su Instagram, aggiornali dalla dashboard.

Per pubblicare serve una chiave GitHub personale (*Settings → Developer settings → Fine-grained tokens*),
limitata al solo repository `overthewall` con permesso **Contents: Read and write**.

## Layout e sezioni visibili

Si scelgono dalla dashboard, sezione **Aspetto e sezioni**, oppure in `data/config.json`:

- `aspetto.layout`: `"compatto"` (su telefono tutte le sezioni nella prima schermata, gallery episodi compresa) oppure `"classico"` (la versione precedente).
- `sezioni.<nome>`: `"si"` mostra, `"no"` nasconde. Nomi: `youtube`, `episodi`, `spotify`, `tiktok`, `instagram`, `storia`, `sostieni`, `contatti`.

Nascondere una sezione non cancella testi e link. Per vedere una combinazione senza pubblicarla (la visita non finisce in Clarity):
`https://www.overthewallpodcast.com/?anteprima=1&layout=classico&nascoste=instagram,tiktok`

## Statistiche (Microsoft Clarity)
Progetto Clarity `xv0p3lf83h`, lo stesso di prima. Oltre a registrazioni e mappe di calore, ogni clic sui pulsanti
viene salvato come evento personalizzato (*Clarity → Filtri → Eventi personalizzati*):
`guarda_episodio`, `youtube`, `spotify`, `tiktok`, `instagram`, `racconta_storia`, `sostieni_gofundme`, `email`, `copia_email`, `scorri_episodi` (il visitatore ha fatto scorrere gli episodi).

## Note
- Icone dei social: loghi ufficiali (Simple Icons) incorporati nella pagina, nessuna libreria esterna.
- Font da Google Fonts; copertine e anteprime caricate da YouTube (i.ytimg.com).
