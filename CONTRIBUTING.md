# Come contribuire

Grazie per l'interesse verso Graph Italia! Puoi contribuire segnalando problemi, proponendo miglioramenti o inviando codice e documentazione.

Partecipando al progetto accetti il [Codice di condotta](CODE_OF_CONDUCT.md). Per le vulnerabilità di sicurezza **non aprire una issue pubblica**: segui le indicazioni in [SECURITY.md](SECURITY.md).

## Segnalare un problema o proporre una modifica

- Apri una [issue](https://github.com/italia/graph-italia/issues/new/choose) usando i modelli disponibili (in italiano o in inglese).
- Prima di aprirne una nuova, controlla che non esista già una issue sullo stesso tema.
- Per modifiche importanti (nuove funzionalità, cambi allo schema del database o alle API) apri prima una issue per discuterne: eviterai di lavorare su qualcosa che non potrà essere accettato.
- Per domande e confronti puoi usare anche lo [Slack di Developers Italia](https://slack.developers.italia.it/).

## Preparare l'ambiente

Il progetto è un monorepo [Bun](https://bun.sh) con cinque pacchetti: `server` (API Hono + Prisma), `webapp` (React), `components` (libreria npm `graph-italia-components`), `client` (`graph-italia-cli`) e `ui-example-app`. La descrizione completa è nel [README](README.md).

```bash
bun install
cd packages/server
cp sample.env .env      # e completa le variabili necessarie
prisma generate
prisma db push          # oppure prisma migrate dev
cd ../..
bun run seed            # utenti di prova
bun run dev             # server su :3003, webapp su :3000
```

La webapp ha bisogno solo di `VITE_SERVER_URL` in `packages/webapp/.env`.

## Branch e pull request

Il flusso è descritto nella sezione [GitFlow e Branching Strategy](README.md#gitflow-e-branching-strategy) del README. In sintesi:

1. crea un branch dedicato (per esempio `feature/<nome>` o `fix/<nome>`);
2. apri la pull request verso `develop`, che viene pubblicato automaticamente sull'ambiente di test;
3. il rilascio in produzione lo fanno i manutentori, con una pull request da `develop` a `main` e un tag `v*.*.*`.

Tieni ogni pull request concentrata su un solo tema e descrivi che cosa cambia e perché.

### Messaggi di commit

Usa lo stile [Conventional Commits](https://www.conventionalcommits.org/), come nel resto della storia del repository: `feat(webapp): …`, `fix(server): …`, `docs: …`, `chore: …`, `content: …`.

## Prima di aprire la pull request

Esegui i test in locale prima di aprire la pull request: su GitHub li riesegue il workflow `test.yml`, uno per pacchetto, e una pull request con test falliti non va unita. Per `main` è obbligatorio: il ruleset "main: tests required" accetta su `main` solo commit con i quattro test verdi (🧪 server, webapp, components, client), senza eccezioni; `develop` non ha questo vincolo.

```bash
cd packages/server && bun test        # test del server (Bun, senza database reale)
cd packages/webapp && bun run test    # test della webapp (Vitest), accessibilità inclusa
cd packages/components && bun run test  # test della libreria graph-italia-components (Vitest)
cd packages/client && bun run test    # test del client graph-italia-cli (Bun)
bun run build                         # dalla root: build di tutti i pacchetti
```

Inoltre, a seconda di cosa tocchi:

- **Schema del database**: crea una migrazione con `prisma migrate dev` e includi nel commit sia la migrazione sia il client Prisma rigenerato (`packages/server/lib/db/prisma/`). Le migrazioni vengono applicate a ogni deploy.
- **API del server**: aggiorna lo schema Zod e `describeRoute` della rotta, poi rigenera il client (`packages/client`, vedi il suo README). Non modificare a mano `src/client.ts` e `src/model/`.
- **Testi dell'interfaccia**: aggiungi o modifica le traduzioni sia in italiano sia in inglese (`packages/webapp/src/i18n/locales/{it,en}`). L'italiano è la lingua predefinita.
- **Documentazione in linea**: i capitoli sono in `packages/webapp/src/docs/{it,en}`. Le parti che dipendono dalla configurazione dell'istanza (pubblicazione, accesso con password) vanno nei blocchi `<!-- publishing:on|off -->` e `<!-- password:on|off -->`.
- **Accessibilità**: Graph Italia è pensato per i siti della pubblica amministrazione, quindi la conformità alle WCAG non è facoltativa. Se tocchi markup o componenti condivisi, verifica ed estendi i test in `packages/webapp/src/tests/a11y/`.
- **Libreria `graph-italia-components`**: le modifiche arrivano a chi la usa solo con una nuova versione. Aggiorna `version` in `packages/components/package.json` e documenta i cambiamenti nel suo README.

## Licenza

Graph Italia è distribuito con licenza [GNU Affero General Public License v3.0](LICENSE) (`AGPL-3.0-only`). Inviando un contributo accetti che venga distribuito con la stessa licenza.
