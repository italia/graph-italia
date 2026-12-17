import { describe, it, expect, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import itResources from "../i18n/locales/it";
import { renderWithI18n } from "./helpers/renderWithI18n";
import SeriesSelector from "../components/load-data/SeriesSelector";
import type { MatrixType } from "../types";

const DATA: MatrixType = [
  ["provincia", "abitanti", "occupati"],
  ["Roma", "100", "60"],
  ["Milano", "80", "50"],
];

function renderSelector() {
  const setData = vi.fn();
  renderWithI18n(<SeriesSelector setData={setData} initialData={DATA} />, {
    resources: itResources,
  });
  return setData;
}

describe("SeriesSelector: transpose in the load step", () => {
  it("uses the transposed columns instead of saving empty data", async () => {
    const setData = renderSelector();
    await screen.findByRole("button", { name: "Trasponi" });

    fireEvent.click(screen.getByRole("button", { name: "Trasponi" }));
    // The series select now offers the transposed headers
    await screen.findByRole("option", { name: "Roma" });

    fireEvent.click(
      screen.getByRole("button", { name: "Usa questi dati per il grafico" }),
    );

    await waitFor(() => expect(setData).toHaveBeenCalledTimes(1));
    const [data, transform] = setData.mock.calls[0];
    expect(data).toEqual([
      ["provincia", "Roma", "Milano"],
      ["abitanti", 100, 80],
      ["occupati", 60, 50],
    ]);
    expect(transform).toMatchObject({
      category: "provincia",
      series: ["Roma", "Milano"],
    });
  });

  it("transposing twice goes back to the original columns", async () => {
    const setData = renderSelector();
    await screen.findByRole("button", { name: "Trasponi" });

    fireEvent.click(screen.getByRole("button", { name: "Trasponi" }));
    await screen.findByRole("option", { name: "Roma" });
    fireEvent.click(screen.getByRole("button", { name: "Trasponi" }));
    await screen.findByRole("option", { name: "abitanti" });

    fireEvent.click(
      screen.getByRole("button", { name: "Usa questi dati per il grafico" }),
    );

    await waitFor(() => expect(setData).toHaveBeenCalledTimes(1));
    expect(setData.mock.calls[0][0]).toEqual([
      ["provincia", "abitanti", "occupati"],
      ["Roma", 100, 60],
      ["Milano", 80, 50],
    ]);
  });
});
