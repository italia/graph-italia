import { describe, it, expect } from "vitest";
import { shouldWrap, withSavedWrapperSettings, wrapperInfo } from "../src/lib/wrapperSettings";
import type { FieldDataType } from "../src/types";

const chart = (wrapper?: FieldDataType["wrapper"]) =>
  ({ id: "c", name: "Nome", description: "Descrizione", chart: "bar", config: {}, data: [], dataSource: null, wrapper }) as unknown as FieldDataType;

describe("wrapperSettings", () => {
  it("fills what the props leave out from the saved settings; the props win", () => {
    const saved = { enabled: true, title: "Titolo salvato", text: "Info salvata", enableDownloadData: true, showHeading: false };
    const props = withSavedWrapperSettings({ data: chart(saved), info: { text: "", title: "  " } } as never);
    expect(props.info.title).toBe("Titolo salvato"); // blank prop text: the saved one
    expect(props.info.text).toBe("Info salvata");
    expect(props.enableDownloadData).toBe(true);
    expect(props.showHeading).toBe(false);

    const explicit = withSavedWrapperSettings({
      data: chart(saved),
      info: { text: "", title: "Dalla pagina" },
      enableDownloadData: false,
    } as never);
    expect(explicit.info.title).toBe("Dalla pagina");
    expect(explicit.enableDownloadData).toBe(false);
  });

  it("without saved settings the props are untouched", () => {
    const props = { data: chart(null), info: { text: "x" } } as never;
    expect(withSavedWrapperSettings(props)).toBe(props);
  });

  it("wraps when asked, when the chart's wrapper is on, or when the dashboard wraps every chart", () => {
    expect(shouldWrap(chart({ enabled: true }), undefined)).toBe(true);
    expect(shouldWrap(chart({ enabled: true }), false)).toBe(false); // explicit prop decides
    expect(shouldWrap(chart(null), undefined)).toBe(false);
    expect(shouldWrap(chart(null), undefined, { wrapCharts: true })).toBe(true);
    expect(shouldWrap(chart(null), undefined, { fallback: true })).toBe(true);
  });

  it("dashboard slot info: name and description when nothing is saved", () => {
    expect(wrapperInfo(chart(null))).toEqual({ text: "Descrizione", title: "Nome", subTitle: "" });
    expect(wrapperInfo(chart({ enabled: true }))).toEqual({ text: "" });
    expect(wrapperInfo(chart(null), { labelTabInfo: "Note" })).toMatchObject({ labelTabInfo: "Note", title: "Nome" });
  });
});
