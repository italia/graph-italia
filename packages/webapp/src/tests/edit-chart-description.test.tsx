import { describe, it, expect, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { RouterProvider, createMemoryRouter } from "react-router-dom";
import itResources from "../i18n/locales/it";
import { renderWithI18n } from "./helpers/renderWithI18n";

vi.mock("../components/layout", () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

// A chart saved before the description was required: Save stays disabled
// until one is added, and the editor has to say why.
const api = vi.hoisted(() => ({
  getChart: vi.fn(async () => ({
    id: "c1",
    name: "Grafico vecchio",
    description: "",
    chart: "bar",
    config: { h: 300 },
    data: [], // no data: the editor stays on the data step and draws no preview
    wrapper: null,
  })),
}));
vi.mock("../lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../lib/api")>()),
  ...api,
}));

const { default: EditChart } = await import("../pages/private/EditChart");

describe("EditChart with a chart that has no description", () => {
  it("opens the Info step and says why Save is disabled", async () => {
    // EditChart blocks navigation with unsaved changes: it needs a data router.
    const router = createMemoryRouter(
      [{ path: "/private/edit/chart/:id", element: <EditChart /> }],
      { initialEntries: ["/private/edit/chart/c1"] },
    );
    renderWithI18n(<RouterProvider router={router} />, { resources: itResources });

    const reason = await screen.findByText(/Per salvare serve una descrizione del grafico/);
    expect(reason).toBeInTheDocument();
    // The description field is visible, not hidden in a collapsed step.
    const field = document.getElementById("chart_description") as HTMLTextAreaElement;
    await waitFor(() => expect(field.closest(".hidden")).toBeNull());

    fireEvent.click(screen.getByRole("button", { name: "Aggiungi la descrizione" }));
    await waitFor(() => expect(document.activeElement).toBe(field));

    fireEvent.change(field, { target: { value: "Iscritti per regione" } });
    expect(screen.queryByText(/Per salvare serve una descrizione/)).not.toBeInTheDocument();
    expect(field.closest(".hidden")).toBeNull(); // still open while typing
  });
});
