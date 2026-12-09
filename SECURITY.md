# Politica di sicurezza

## Versioni supportate

Le correzioni di sicurezza vengono rilasciate sull'ultima versione: l'ultimo tag `v*.*.*` del repository (server, webapp, immagini container e chart Helm) e l'ultima versione pubblicata su npm di `graph-italia-components` e `graph-italia-cli`. Le versioni precedenti non ricevono correzioni: prima di segnalare un problema verifica che si presenti anche sull'ultima versione.

## Come segnalare una vulnerabilità

Segnala le vulnerabilità in modo privato, con la funzione di [segnalazione privata di GitHub](https://github.com/italia/graph-italia/security/advisories/new): la segnalazione resta visibile solo a te e ai manutentori finché la correzione non è disponibile.

**Non aprire una issue pubblica** e non divulgare il problema altrove prima che sia disponibile una correzione.

Nella segnalazione indica, per quanto possibile:

- la versione (tag) o il commit interessato;
- il componente (server, webapp, libreria `graph-italia-components`, client `graph-italia-cli`, chart Helm) e, per le API, l'endpoint e la richiesta che provocano il problema;
- che cosa può ottenere chi sfrutta la vulnerabilità (per esempio accesso a dati di altri progetti, scrittura senza permessi, esecuzione di codice);
- i passaggi per riprodurla.

Se la segnalazione viene confermata, concorderemo con te i tempi della divulgazione e ti citeremo nell'avviso di sicurezza, salvo che tu preferisca di no.

## Ambito

Questa politica riguarda:

- il codice di questo repository (`packages/server`, `packages/webapp`, `packages/components`, `packages/client`, `packages/ui-example-app`);
- le immagini container e il chart Helm pubblicati da questo repository;
- i pacchetti npm `graph-italia-components` e `graph-italia-cli`;
- l'istanza gestita dal Dipartimento per la Trasformazione Digitale.

Le istanze installate e gestite da altri enti sono fuori ambito per quanto riguarda la loro configurazione: segnala il problema a chi le gestisce. Se però dipende dal codice di questo repository, segnalalo anche qui.

Non eseguire test che possano degradare il servizio (per esempio test di carico o di negazione del servizio), né accedere, modificare o cancellare dati di altri utenti sull'istanza del Dipartimento: per dimostrare una vulnerabilità usa account e dati tuoi.
