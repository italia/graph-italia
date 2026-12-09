import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import RenderGridDashboard from "../src/components/RenderGridDashboard";
import type { DashboardData } from "../src/components/RenderGridDashboard";
import { kpiGroup, textBlock } from "./fixtures";

// Two halves side by side, then a quarter at column 7 on a two-row slot.
const data = {
  name: "Dashboard",
  slots: [
    { settings: { i: "right", x: 6, y: 0, w: 6, h: 1 }, chart: kpiGroup("right") },
    { settings: { i: "left", x: 0, y: 0, w: 6, h: 1 }, chart: textBlock("left", "**Testo**") },
    { settings: { i: "tall", x: 6, y: 1, w: 3, h: 2 }, chart: kpiGroup("tall") },
  ],
} as unknown as DashboardData;

function slots(container: HTMLElement) {
  const grid = container.querySelector('div[style*="grid-template-columns"]') as HTMLElement;
  return { grid, items: [...grid.children] as HTMLElement[] };
}

describe("RenderGridDashboard", () => {
  it("places each slot on its saved column and row, in reading order", () => {
    const { container } = render(<RenderGridDashboard data={data} showHeading={false} rowHeight={100} margin={10} />);
    const { grid, items } = slots(container);
    expect(grid.style.gridTemplateColumns).toBe("repeat(12, minmax(0, 1fr))");
    expect(items.map((el) => [el.style.gridColumn, el.style.gridRow])).toEqual([
      ["1 / span 6", "1 / span 1"], // left: first in reading order
      ["7 / span 6", "1 / span 1"], // right
      ["7 / span 3", "2 / span 2"], // tall
    ]);
    expect(items[2].style.height).toBe("210px"); // 2 rows of 100 + one 10px gap
  });

  it("singleColumn stacks every slot full width", () => {
    const { container } = render(<RenderGridDashboard data={data} showHeading={false} singleColumn />);
    expect(slots(container).items.map((el) => el.style.gridColumn)).toEqual([
      "1 / span 12",
      "1 / span 12",
      "1 / span 12",
    ]);
  });

  it("renders the markdown of text blocks and the heading", async () => {
    const { container } = render(<RenderGridDashboard data={data} />);
    expect(container.querySelector("h2")?.textContent).toBe("Dashboard");
    // RenderChart shows a chart's content one second after its config is set.
    const bold = await screen.findByText("Testo", {}, { timeout: 2000 });
    expect(bold.tagName).toBe("STRONG");
  });
});
