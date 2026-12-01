# Dashboard

A dashboard gathers several items and texts in a single page.

## When to use it

The dashboard is very effective when you need to collect several charts and different pieces of information on a single page to share.

## How to create a dashboard

1. Go to **Create new**, select **Dashboard** and give it a title.
2. In the editor, add **slots** to the grid: each slot holds a chart, a map, a KPI group or a text block.

## How the grid is organised

- The grid has **12 columns**: each slot can be 1 to 12 columns wide (6 = half, 4 = a third, 3 = a quarter) and 1 to 4 rows high. Two 6-column slots put two charts side by side;
- Drag the slots by their handle to reorder them, resize them from the bottom-right corner;
- On small screens the slots automatically stack at full width.

## How to use text blocks

Use text blocks to add introductions, methodological notes and remarks to the dashboard. Text blocks are written in **markdown** (headings, bold, lists, links). When the dashboard is displayed, full-width texts take up only the space they need.

## Saving and sharing

- Click **Save** to keep the layout and contents of your dashboard. Slots left empty on the grid are not saved;
<!-- publishing:on -->
- the public dashboard can be reached from the link in the **My dashboards** list and can be embedded in another site;
<!-- /publishing -->
<!-- publishing:off -->
- to show the dashboard in your website use `DashboardGridProvider` from the component library with a project API key (see [Sharing and integrating](/docs/condivisione));
<!-- /publishing -->
- the charts shown in the dashboard are the ones previously saved on Graph Italia and are updated automatically when the chart changes.
