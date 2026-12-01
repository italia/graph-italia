# Dashboard

Una dashboard raccoglie più elementi e testi in un'unica pagina.

## Quando usarla

La dashboard è molto efficace quando si ha la necessità di raccogliere su una singola pagina più grafici e informazioni differenti da condividere.

## Come creare una dashboard

1. Vai su **Crea nuovo**, seleziona **Dashboard** e assegna un titolo.
2. Nell'editor aggiungi **slot** alla griglia: ogni slot ospita un grafico, una mappa, un gruppo KPI oppure un blocco di testo.

## Come è strutturata la griglia

- La griglia ha **12 colonne**: ogni slot può essere largo da 1 a 12 colonne (6 = metà, 4 = un terzo, 3 = un quarto) e alto da 1 a 4 righe. Con due slot da 6 colonne metti due grafici affiancati;
- Trascina gli slot dalla maniglia per riordinarli, ridimensionali dall'angolo in basso a destra;
- Sugli schermi piccoli gli slot si impilano automaticamente a tutta larghezza.

## Come usare i blocchi di testo

Usa i blocchi di testo per aggiungere introduzioni, note metodologiche e note alla dashboard. I blocchi di testo vengono scritti in **markdown** (titoli, grassetti, elenchi, link). Quando la dashboard viene visualizzata, i testi a tutta larghezza occupano solo lo spazio necessario.

## Salvataggio e condivisione

- Clicca su **Salva** per conservare il layout e i contenuti della tua dashboard. Gli slot lasciati vuoti sulla griglia non vengono salvati;
<!-- publishing:on -->
- la dashboard pubblica è raggiungibile dal link presente nella lista **Le mie dashboard** e può essere incorporata in un altro sito;
<!-- /publishing -->
<!-- publishing:off -->
- per mostrare la dashboard nel tuo sito usa `DashboardGridProvider` della libreria componenti con una API key del progetto (vedi [Condividere e integrare](/docs/condivisione));
<!-- /publishing -->
- i grafici mostrati nella dashboard sono quelli precedentemente salvati su Graph Italia e vengono aggiornati automaticamente quando il grafico viene cambiato.
