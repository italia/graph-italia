import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import ChartWrapper from "../src/components/chartwrapper/ChartWrapper";
import { barChart, kpiGroup } from "./fixtures";

const tabs = () => screen.getAllByRole("tab").map((t) => t.textContent);

describe("ChartWrapper", () => {
  it("a chart with data has the chart, data table and info tabs", () => {
    render(<ChartWrapper data={barChart()} info={{ text: "" }} />);
    expect(tabs()).toEqual(["Grafico", "Tabella dati", "Info"]);
  });

  it("leaves out the empty data table tab for a KPI group, keeping tab and panel ids paired", () => {
    const { container } = render(<ChartWrapper data={kpiGroup("k")} info={{ text: "" }} />);
    expect(tabs()).toEqual(["Grafico", "Info"]);
    const panels = [...container.querySelectorAll('[role="tabpanel"]')].map((p) => p.id);
    for (const tab of screen.getAllByRole("tab")) {
      expect(panels).toContain(tab.getAttribute("aria-controls"));
    }
  });

  it("takes title, footer and download button from the settings saved with the chart", () => {
    const chart = barChart({
      wrapper: { enabled: true, title: "Titolo salvato", chartFooterText: "Nota salvata", enableDownloadData: true, showHeading: true },
    });
    const { container } = render(<ChartWrapper data={chart} info={{ text: "" }} />);
    expect(screen.getAllByText("Titolo salvato").length).toBeGreaterThan(0);
    expect(container.textContent).toContain("Nota salvata");
    expect(screen.getByRole("button", { name: /CSV/ })).toBeInTheDocument();
  });
});
