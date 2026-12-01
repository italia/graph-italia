import {
  RenderDashboard,
  type ChartConfigType,
  type DashboardData,
  type FieldDataType,
} from "graph-italia-components";

// A dashboard laid out on the 12-column grid: w is the width in columns, x
// the column, y the row and h the height in rows, as saved by the editor.

const baseConfig: ChartConfigType = {
  colors: [],
  direction: "vertical",
  h: 300,
  labeLine: false,
  legend: true,
  legendPosition: "top",
  palette: "theme",
  tooltip: true,
  tooltipFormatter: "number",
  valueFormatter: "",
  totalLabel: "Totale",
  tooltipTrigger: "axis",
};

const bar = (id: string, name: string): FieldDataType => ({
  id,
  name,
  description: "",
  chart: "bar",
  dataSource: null,
  config: baseConfig,
  data: [
    ["Regione", "2024", "2025"],
    ["Lazio", 120, 150],
    ["Lombardia", 200, 230],
    ["Puglia", 90, 110],
  ],
});

const line = (id: string, name: string): FieldDataType => ({
  id,
  name,
  description: "",
  chart: "line",
  dataSource: null,
  config: baseConfig,
  // Rows are series, the first row holds the categories (the x axis).
  data: [
    ["Mese", "Gen", "Feb", "Mar", "Apr"],
    ["Visite", 320, 410, 380, 520],
  ],
});

const text = (id: string, content: string): FieldDataType => ({
  id,
  name: id,
  chart: "text",
  dataSource: null,
  data: null,
  config: { ...baseConfig, content },
});

export const gridDashboard: DashboardData = {
  id: "grid-12-columns",
  name: "Griglia a 12 colonne",
  description: "Metà, quarti, terzi, uno slot spostato a destra e uno alto due righe",
  slots: [
    { settings: { i: "half-left", x: 0, y: 0, w: 6, h: 1 }, chart: bar("half-left", "6 colonne (1/2)") },
    { settings: { i: "half-right", x: 6, y: 0, w: 6, h: 1 }, chart: line("half-right", "6 colonne (1/2)") },
    { settings: { i: "quarter-1", x: 0, y: 1, w: 3, h: 1 }, chart: text("quarter-1", "**3 colonne** (1/4)") },
    { settings: { i: "quarter-2", x: 3, y: 1, w: 3, h: 1 }, chart: text("quarter-2", "**3 colonne** (1/4)") },
    { settings: { i: "tall", x: 6, y: 1, w: 6, h: 2 }, chart: bar("tall", "6 colonne, alto 2 righe") },
    { settings: { i: "beside-tall", x: 0, y: 2, w: 6, h: 1 }, chart: text("beside-tall", "**6 colonne** accanto alla seconda riga dello slot alto") },
    { settings: { i: "third", x: 0, y: 3, w: 4, h: 1 }, chart: text("third", "**4 colonne** (1/3)") },
    { settings: { i: "two-thirds", x: 4, y: 3, w: 8, h: 1 }, chart: line("two-thirds", "8 colonne (2/3)") },
    { settings: { i: "right-only", x: 6, y: 4, w: 6, h: 1 }, chart: text("right-only", "**6 colonne** a partire dalla colonna 7: a sinistra resta vuoto") },
  ],
};

export default function SampleGridLayouts() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 40 }}>
      <section data-testid="grid-full">
        <h4>Nel contenitore della pagina (60% della finestra, con padding)</h4>
        <RenderDashboard data={gridDashboard} rowHeight={200} />
      </section>
      <section data-testid="grid-narrow" style={{ maxWidth: 600, border: "1px dashed #999", padding: 12 }}>
        <h4>In un riquadro di 600px: fino a metà larghezza diventano metà, gli altri interi</h4>
        <RenderDashboard data={gridDashboard} rowHeight={200} showHeading={false} />
      </section>
    </div>
  );
}
