# Introduzione

Graph Italia è nato a uso interno del Dipartimento per la trasformazione digitale. Su questo servizio il personale delle pubbliche amministrazioni può provarne una versione con funzionalità limitate, per sperimentarne l'utilizzo e poi adottare nella propria amministrazione la [versione open source](https://github.com/italia/graph-italia).

Graph Italia è la piattaforma che trasforma i tuoi dati in grafici, mappe, indicatori numerici (KPI) e dashboard. È pensata per semplificare la visualizzazione dei dati della pubblica amministrazione e funziona con qualsiasi dataset tabellare.

## Accesso

<!-- password:off -->
Su questa istanza si accede **esclusivamente con SPID o CIE**: non ci sono account con email e password. Al primo accesso ti chiederemo l'email della tua amministrazione, da confermare con un codice (l'email della tua identità SPID, personale, non viene usata), e la pubblica amministrazione di appartenenza.
<!-- /password -->
<!-- password:on -->
Puoi creare un account con email e password, confermato da un codice di verifica, oppure accedere con SPID o CIE se l'istanza lo prevede.
<!-- /password -->

## Come è strutturata

- **Progetti personali**: qui trovi l'elenco di tutti gli elementi che hai creato. Ogni account ha già un progetto personale, potrai crearne altri e condividerli con altre persone utilizzando la funzionalità [Organizzazioni](/docs/organizzazioni).
- **Elementi**: gli elementi sono i materiali che hai creato: grafici, gruppi KPI, mappe, dashboard e sorgenti dati, e li trovi elencati nella tua Area Privata.
<!-- publishing:on -->
- **Visibilità**: ogni elemento può essere impostato con visibilità **pubblica** (visibile a chiunque abbia il link e incorporabile in altri siti) oppure **privata** (visibile solo all'interno della tua Area Privata). Puoi cambiare la visibilità dei tuoi elementi nella sezione **Informazioni** all'interno dell'editor.
<!-- /publishing -->
<!-- publishing:off -->
- **Visibilità**: ogni elemento creato su Graph Italia è impostato con visibilità privata (visibile solo da chi l'ha creato all'interno dell'Area Privata). È possibile condividerlo solo all'interno della propria organizzazione creando uno spazio di lavoro condiviso su invito (visibile all'interno dell'Area Organizzazioni).
- **Integrazione**: su questa istanza gli elementi non hanno un link pubblico e non si possono incorporare con un iframe. Per mostrarli nel tuo sito o applicativo usi la libreria componenti o il client API con una **API key** del progetto (vedi [Condividere e integrare](/docs/condivisione)).
<!-- /publishing -->

## Primi passi

1. Dalla tua **Area Privata**, clicca su **Crea nuovo** e scegli la tipologia di elemento che vuoi creare.
2. Carica i dati da un file locale (file CSV, JSON) o da una URL esterna. Verifica che i dati siano stati importati correttamente oppure sistemali.
3. Configura l'aspetto dell'elemento usando l'anteprima in tempo reale.
<!-- publishing:on -->
4. Salva, pubblica e condividi il link o il codice embed.
<!-- /publishing -->
<!-- publishing:off -->
4. Salva, genera una API key del progetto e integra l'elemento nel tuo sito con la libreria componenti.
<!-- /publishing -->

Leggi la guida [Come iniziare](/quickstart) per maggiori informazioni pratiche per l'utilizzo. I capitoli di questa documentazione invece approfondiscono ogni parte.
