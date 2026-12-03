# Portafoglio

App personale per gestire conti, spese, budget e pagamenti ricorrenti.
Funziona nel browser del telefono, si installa sulla schermata Home e lavora anche offline.

## Privacy
- **I dati restano solo sul dispositivo**, nel browser con cui usi l'app (localStorage).
- Nessun server, nessun account, nessun collegamento alle banche.
- Questa cartella contiene solo il codice dell'app (vuota): pubblicarla non espone i tuoi dati.

## Funzioni
- Conti (contanti, banche, carte, risparmio, investimenti, crediti), anche in altre valute
- Movimenti: uscite, entrate, trasferimenti tra conti, correzioni del saldo
- Grafici: andamento del patrimonio, spese per categoria, entrate/uscite mensili
- Budget mensili con avvisi (80%, superamento, previsione di fine mese)
- Obiettivi di risparmio
- Pagamenti pianificati/abbonamenti, con registrazione manuale o automatica
- Import CSV delle banche (Revolut e PayPal riconosciuti in automatico; per le altre si scelgono le colonne una volta sola), con salto dei duplicati e regole di categorizzazione
- Backup/ripristino (file .json) ed esportazione dei movimenti per Excel
- PIN di accesso opzionale

## Backup
I dati vivono nel browser: se cancelli i dati di Chrome, resetti o cambi telefono, li recuperi **solo** da un backup.
Altro → Esporta backup, e salva il file su Google Drive o sul PC. L'app ti ricorda di farlo ogni 30 giorni.

## Pubblicazione (GitHub Pages)
1. Carica il contenuto di questa cartella in un repository GitHub.
2. Settings → Pages → Source: «Deploy from a branch», branch `main`, cartella `/ (root)`.
3. Apri l'indirizzo `https://<utente>.github.io/<repository>/` con Chrome sul telefono → menu ⋮ → «Aggiungi a schermata Home».

## Aggiornamenti dell'app
Dopo aver modificato i file, aumenta `VERSION` in `sw.js`: al successivo avvio l'app mostrerà «Nuova versione disponibile».

## Struttura
- `index.html`, `styles.css`, `manifest.webmanifest`, `sw.js` (funzionamento offline), `icons/`
- `js/util.js` utilità · `js/store.js` dati e calcoli · `js/charts.js` grafici · `js/csv.js` import CSV · `js/app.js` interfaccia
