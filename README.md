# Statistiche rugby live

Web app da telefono per registrare le statistiche di squadra di una partita di rugby, con diretta pubblica in sola lettura.

- `index.html`: tutta l'app (dati della partita salvati sul telefono, in localStorage).
- `config.js`: configurazione web di Firebase. Se è `null` l'app funziona solo in locale, senza diretta.
- `database.rules.json`: regole del Realtime Database. Tutti leggono le dirette, scrive solo un analista abilitato.
- `.github/workflows/pages.yml`: a ogni push su `main` il sito viene pubblicato su GitHub Pages.

## Come funziona la diretta

1. L'analista accede dal Menu della home (Accesso analista) con email e password.
2. Nella partita: Impostazioni partita > Condividi live > Avvia condivisione. Compaiono link e QR.
3. Il pubblico apre `.../#live-<codice>`: nessun account, sola lettura, aggiornamento in tempo reale.
   Se il database è pieno (oltre 100 collegati in tempo reale nel piano gratuito), la pagina passa da sola a un aggiornamento ogni 10 secondi.

## Accessi

- **Amministratore** (il proprietario): pubblica la diretta e, da Menu > Account > Gestisci analisti, approva o revoca gli analisti. Si abilita una sola volta dalla console Firebase: Realtime Database > Data, `admins/<UID>` = `true`.
- **Analista**: si registra da solo nell'app (Menu > Accesso analista > Registrati) con email e password. Resta in attesa finché l'amministratore non lo approva; poi può pubblicare la diretta.
- **Pubblico**: nessun account, solo il link o il QR.
- Password dimenticata: dalla schermata di accesso arriva un'email per sceglierne una nuova.

## Configurazione iniziale (una volta)

1. Repository GitHub pubblico `rugby-live`, con Settings > Pages > Source: GitHub Actions.
2. Progetto Firebase (piano Spark, gratuito) con Realtime Database in `europe-west1`.
3. Authentication > Sign-in method: Email/Password attivo.
4. Realtime Database > Rules: incolla `database.rules.json` e pubblica.
5. Impostazioni progetto > App web: registra un'app e copia la configurazione in `config.js` come `window.FB_CONFIG = {...}` (deve includere `databaseURL`).
6. Authentication > Settings > Authorized domains: aggiungi `ai10dieci.github.io`.
7. L'amministratore si registra dall'app, poi nella console si aggiunge `admins/<UID>` = `true`.
