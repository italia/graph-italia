import type { ChartConfigType, FieldDataType } from "../src/types";

export const baseConfig: ChartConfigType = {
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

export function barChart(overrides: Partial<FieldDataType> = {}): FieldDataType {
  return {
    id: "bar",
    name: "Iscritti",
    description: "Iscritti per regione",
    chart: "bar",
    dataSource: null,
    config: baseConfig,
    data: [
      ["Regione", "2024", "2025"],
      ["Lazio", 120, 150],
    ],
    ...overrides,
  };
}

export function textBlock(id: string, content: string): FieldDataType {
  return { id, name: id, chart: "text", dataSource: null, data: null, config: { ...baseConfig, content } };
}

export function kpiGroup(id: string): FieldDataType {
  return { id, name: id, chart: "kpiGroup", dataSource: null, config: baseConfig, data: [{ title: "Utenti", value: "12" }] } as FieldDataType;
}
