import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import ChartProvider from "../src/context/ChartProvider";
import { kpiGroup } from "./fixtures";

function mockFetch(response: { ok: boolean; status?: number; body: unknown }) {
  const fn = vi.fn(async () => ({
    ok: response.ok,
    status: response.status ?? 200,
    json: async () => response.body,
  }));
  vi.stubGlobal("fetch", fn);
  return fn;
}

afterEach(() => vi.unstubAllGlobals());

describe("ChartProvider", () => {
  it("fetches the chart with the API key as a Bearer token", async () => {
    const fetch = mockFetch({ ok: true, body: kpiGroup("c1") });
    render(<ChartProvider apiKey="dv_key" endpoint="https://example.org/" chartId="c1" loadingElement={<p>caricamento</p>} />);
    expect(screen.getByText("caricamento")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText("caricamento")).not.toBeInTheDocument());
    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://example.org/api/charts/c1"); // trailing slash dropped, default /api prefix
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer dv_key");
  });

  it("uses a custom route prefix", async () => {
    const fetch = mockFetch({ ok: true, body: kpiGroup("c1") });
    render(<ChartProvider apiKey="dv_key" endpoint="https://example.org" chartId="c1" routePrefix="/v2" />);
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    expect((fetch.mock.calls[0] as unknown as [string])[0]).toBe("https://example.org/v2/charts/c1");
  });

  it("shows the server error message, or the HTTP status", async () => {
    mockFetch({ ok: false, status: 404, body: { error: "Not Found" } });
    render(<ChartProvider apiKey="dv_key" endpoint="https://example.org" chartId="x" errorElement={(m) => <p>errore: {m}</p>} />);
    expect(await screen.findByText("errore: Not Found")).toBeInTheDocument();

    mockFetch({ ok: false, status: 401, body: "not json" });
    render(<ChartProvider apiKey="dv_key" endpoint="https://example.org" chartId="y" errorElement={(m) => <p>errore: {m}</p>} />);
    expect(await screen.findByText("errore: HTTP 401")).toBeInTheDocument();
  });

  it("does not call the server without an API key", () => {
    const fetch = mockFetch({ ok: true, body: {} });
    render(<ChartProvider apiKey="" endpoint="https://example.org" chartId="c1" />);
    expect(fetch).not.toHaveBeenCalled();
  });
});
