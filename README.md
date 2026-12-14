# Statistiche rugby live

Web app da telefono per registrare le statistiche di squadra di una partita di rugby, con diretta pubblica in sola lettura.

- `index.html`: tutta l'app (dati della partita salvati sul telefono, in localStorage).
- `config.js`: configurazione web di Firebase. Se è `null` l'app funziona solo in locale, senza diretta.
- `database.rules.json`: regole del Realtime Database. Tutti leggono le dirette, scrive solo un membro di un club (Head coach o Staff).
- `.github/workflows/pages.yml`: a ogni push su `main` il sito viene pubblicato su GitHub Pages.

## Come funziona la diretta

1. Senza accesso si vede solo la pagina di accesso (Accedi o Registrati). Fa eccezione il link pubblico della diretta (`#live-<codice>`), che si apre senza accesso.
2. Nella partita: Impostazioni partita > Condividi live > Avvia condivisione. Compaiono link e QR.
3. Il pubblico apre `.../#live-<codice>`: nessun account, sola lettura, aggiornamento in tempo reale.
   Se il database è pieno (oltre 100 collegati in tempo reale nel piano gratuito), la pagina passa da sola a un aggiornamento ogni 10 secondi.

## Club e accessi

- **Amministratore**: crea i club (Menu > Account > Gestisci i club), nomina i responsabili e vede tutto: in home trova le partite di tutti i club, con il nome del club e un filtro per club. Si abilita dalla console Firebase con `admins/<UID>` = `true`.
- **Head coach** di un club (ruolo `manager`): registra le partite e approva chi chiede di entrare nel suo club come Staff, oppure lo rimuove. Lo nomina l'amministratore, anche approvando una richiesta "Il mio club non c'è" (`clubreq/<uid>`).
- **Staff**: registra le partite del club (salvate online in `matches/<club>`) e avvia la diretta.
- **Pubblico**: nessun account, solo il link o il QR della diretta.
- Chi si registra sceglie il club e resta in attesa di approvazione. All'uscita le partite del club vengono tolte dal dispositivo.

Regole: generate da `tools/mkrules.py`, provate con `tools/tests/rules.test.mjs` sull'emulatore Firebase. `tools/tests/t6.mjs` prova l'app con più utenti.  `tools/tests/t9.mjs` prova che l'amministratore veda le partite di tutti i club.

## Configurazione iniziale (una volta)

1. Repository GitHub pubblico `rugby-live`, con Settings > Pages > Source: GitHub Actions.
2. Progetto Firebase (piano Spark, gratuito) con Realtime Database in `europe-west1`.
3. Authentication > Sign-in method: Email/Password attivo.
4. Realtime Database > Rules: incolla `database.rules.json` e pubblica.
5. Impostazioni progetto > App web: registra un'app e copia la configurazione in `config.js` come `window.FB_CONFIG = {...}` (deve includere `databaseURL`).
6. Authentication > Settings > Authorized domains: aggiungi `ai10dieci.github.io`.
7. L'amministratore si registra dall'app, poi nella console si aggiunge `admins/<UID>` = `true`.
