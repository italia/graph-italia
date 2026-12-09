import { describe, expect, mock, test } from "bun:test";
import axios, { type AxiosAdapter, type AxiosInstance } from "axios";
import { getGraphItaliaAPI } from "../src/client";
import * as entry from "../src/index";
import spec from "../graphitalia-openapi.json";

/** Fake axios: records every call and answers 200 with an empty body. */
function fakeAxios() {
  const calls: { method: string; url: string; body?: unknown; config?: any }[] = [];
  const record = (method: string, withBody: boolean) =>
    mock(async (url: string, a?: unknown, b?: unknown) => {
      calls.push(withBody ? { method, url, body: a, config: b } : { method, url, config: a });
      return { status: 200, data: {} };
    });
  const instance = {
    get: record("get", false),
    delete: record("delete", false),
    post: record("post", true),
    put: record("put", true),
    patch: record("patch", true),
  } as unknown as AxiosInstance;
  return { instance, calls };
}

/** Orval's operation name: method + path, "{id}" as "ById", kebab-case as PascalCase. */
function operationName(method: string, path: string) {
  const pascal = (s: string) => s.split(/[-_]/).map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join("");
  return method + path.split("/").filter(Boolean).map((s) => (s.startsWith("{") ? "By" + pascal(s.slice(1, -1)) : pascal(s))).join("");
}

describe("generated client", () => {
  test("has one function per operation of graphitalia-openapi.json (regenerate after API changes)", () => {
    const expected = Object.entries(spec.paths as Record<string, Record<string, unknown>>).flatMap(([path, ops]) =>
      Object.keys(ops)
        .filter((m) => ["get", "post", "put", "patch", "delete"].includes(m))
        .map((m) => operationName(m, path)),
    );
    const actual = Object.keys(getGraphItaliaAPI(fakeAxios().instance));
    expect(actual.sort()).toEqual(expected.sort());
  });

  test("calls the right method and path, with the body and query params", async () => {
    const { instance, calls } = fakeAxios();
    const api = getGraphItaliaAPI(instance);

    await api.getApiChartsById("c1");
    await api.postApiCharts({ chart: "bar", name: "Iscritti", description: "Per regione" } as never);
    await api.putApiDashboardsByIdSlots("d1", [{ chartId: "c1", settings: { i: "a", x: 0, y: 0, w: 6, h: 1 } }] as never);
    await api.postApiChartsByIdDuplicate("c1", { name: "Copia" } as never);
    await api.deleteApiChartsById("c1");
    await api.getApiApikeysByIdLogs("k1", { limit: 5 } as never);

    expect(calls.map(({ method, url }) => `${method.toUpperCase()} ${url}`)).toEqual([
      "GET /api/charts/c1",
      "POST /api/charts",
      "PUT /api/dashboards/d1/slots",
      "POST /api/charts/c1/duplicate",
      "DELETE /api/charts/c1",
      "GET /api/apikeys/k1/logs",
    ]);
    expect(calls[1].body).toEqual({ chart: "bar", name: "Iscritti", description: "Per regione" });
    expect(calls[3].body).toEqual({ name: "Copia" });
    expect(calls[5].config.params).toEqual({ limit: 5 });
  });

  test("works with a configured axios instance: base URL and API key reach the request", async () => {
    const seen: { url?: string; method?: string; auth?: string }[] = [];
    const adapter: AxiosAdapter = async (config) => {
      seen.push({
        url: axios.getUri(config),
        method: config.method,
        auth: String(config.headers?.Authorization ?? ""),
      });
      return { data: { id: "d1", slots: [] }, status: 200, statusText: "OK", headers: {}, config };
    };
    const instance = axios.create({
      baseURL: "https://dataviz.example.org",
      headers: { Authorization: "Bearer dv_test" },
      adapter,
    });

    const res = await getGraphItaliaAPI(instance).getApiDashboardsById("d1");
    expect(res.data).toEqual({ id: "d1", slots: [] });
    expect(seen).toEqual([{ url: "https://dataviz.example.org/api/dashboards/d1", method: "get", auth: "Bearer dv_test" }]);
  });

  test("the package entry exports the client factory", () => {
    expect(typeof entry.getGraphItaliaAPI).toBe("function");
  });
});
