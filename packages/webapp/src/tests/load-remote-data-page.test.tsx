import { describe, it, expect, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import itResources from "../i18n/locales/it";
import { renderWithI18n } from "./helpers/renderWithI18n";
import examples from "../data/examples.json";
import LoadRemoteDataPage from "../pages/utils/LoadRemoteDataPage";

vi.mock("../components/layout", () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

describe("Dataset di esempio: card actions", () => {
  it("offers 'Scarica CSV' like 'Scarica JSON' and no 'Visualizza dati'", () => {
    renderWithI18n(
      <MemoryRouter>
        <LoadRemoteDataPage />
      </MemoryRouter>,
      { resources: itResources },
    );
    expect(screen.queryByRole("button", { name: /Visualizza dati/ })).not.toBeInTheDocument();

    const withCsv = examples.filter((e) => e.dataUrls.csv);
    expect(withCsv.length).toBeGreaterThan(0);
    for (const example of withCsv) {
      const card = screen.getByRole("heading", { name: example.title }).closest("li") as HTMLElement;
      const csv = within(card).getByRole("link", { name: /Scarica CSV/ });
      expect(csv).toHaveAttribute("href", example.dataUrls.csv);
      if (example.dataUrls.json) {
        const json = within(card).getByRole("link", { name: /Scarica JSON/ });
        // Same behaviour (external link) and look as the JSON one.
        expect(csv.getAttribute("target")).toBe(json.getAttribute("target"));
        expect(csv.getAttribute("rel")).toBe(json.getAttribute("rel"));
        expect(csv.className).toBe(json.className);
      }
      expect(within(card).getByRole("button", { name: "Copia URL" })).toBeInTheDocument();
    }
  });
});
