import { describe, it, expect } from "vitest";
import {
  BREAKPOINTS,
  buildResponsiveLayouts,
  clampSpan,
  getBreakpoint,
  toGridW,
} from "../src/lib/dashboardSpans";

describe("dashboardSpans: 12-column grid", () => {
  it("picks the breakpoint from the container width", () => {
    expect(getBreakpoint(BREAKPOINTS.lg)).toBe("lg");
    expect(getBreakpoint(BREAKPOINTS.lg - 1)).toBe("md");
    expect(getBreakpoint(BREAKPOINTS.md)).toBe("md");
    expect(getBreakpoint(BREAKPOINTS.md - 1)).toBe("sm");
  });

  it("keeps the saved width on large containers, halves or full below, full on small", () => {
    expect([3, 4, 6, 8, 12].map((w) => toGridW(w, "lg"))).toEqual([3, 4, 6, 8, 12]);
    expect([3, 4, 6, 8, 12].map((w) => toGridW(w, "md"))).toEqual([6, 6, 6, 12, 12]);
    expect([3, 6, 12].map((w) => toGridW(w, "sm"))).toEqual([12, 12, 12]);
  });

  it("reads invalid widths as full width", () => {
    expect([0, -1, 20, Number.NaN, undefined, "6"].map(clampSpan)).toEqual([12, 12, 12, 12, 12, 6]);
  });

  it("lg keeps positions (inside the grid); md and sm re-pack in reading order", () => {
    const items = [
      { i: "b", x: 6, y: 0, w: 6, h: 1 },
      { i: "a", x: 0, y: 0, w: 6, h: 2 },
      { i: "c", x: 10, y: 2, w: 4, h: 1 },
    ];
    const { lg, md, sm } = buildResponsiveLayouts(items);
    expect(lg.find((l) => l.i === "c")).toMatchObject({ x: 8, w: 4 }); // pulled back inside the 12 columns
    expect(md.map(({ i, x, y, w }) => ({ i, x, y, w }))).toEqual([
      { i: "a", x: 0, y: 0, w: 6 },
      { i: "b", x: 6, y: 0, w: 6 },
      { i: "c", x: 0, y: 2, w: 6 },
    ]);
    expect(sm.map((l) => [l.i, l.x, l.w])).toEqual([["a", 0, 12], ["b", 0, 12], ["c", 0, 12]]);
  });
});
