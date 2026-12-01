import { describe, it, expect } from "vitest";
import {
  SPAN_OPTIONS,
  buildResponsiveLayouts,
  clampSpan,
  toGridW,
} from "../lib/dashboardSpans";

describe("dashboard slot widths (columns out of 12)", () => {
  it("offers every column count in the editor", () => {
    expect(SPAN_OPTIONS).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });

  it("uses the saved width as is on large containers", () => {
    expect(SPAN_OPTIONS.map((w) => toGridW(w, "lg"))).toEqual(SPAN_OPTIONS);
  });

  it("medium containers: up to half width becomes half, wider becomes full", () => {
    expect([1, 3, 4, 6, 7, 8, 12].map((w) => toGridW(w, "md"))).toEqual([6, 6, 6, 6, 12, 12, 12]);
  });

  it("small containers: everything full width", () => {
    expect([1, 6, 12].map((w) => toGridW(w, "sm"))).toEqual([12, 12, 12]);
  });

  it("clamps invalid widths", () => {
    expect([0, -2, 13, 4.4, Number.NaN, undefined].map(clampSpan)).toEqual([12, 12, 12, 4, 12, 12]);
  });
});

describe("buildResponsiveLayouts", () => {
  // Row 0: two halves; row 1: a quarter and three quarters; row 2: full width.
  const items = [
    { i: "c", x: 3, y: 1, w: 9, h: 1 },
    { i: "a", x: 0, y: 0, w: 6, h: 2 },
    { i: "e", x: 0, y: 3, w: 12, h: 1 },
    { i: "b", x: 6, y: 0, w: 6, h: 1 },
    { i: "d", x: 0, y: 1, w: 3, h: 1 },
  ];

  it("lg keeps the saved positions and widths", () => {
    const { lg } = buildResponsiveLayouts(items);
    expect(lg.find((l) => l.i === "a")).toMatchObject({ x: 0, y: 0, w: 6 });
    expect(lg.find((l) => l.i === "b")).toMatchObject({ x: 6, y: 0, w: 6 });
    expect(lg.find((l) => l.i === "d")).toMatchObject({ x: 0, w: 3 });
    expect(lg.find((l) => l.i === "c")).toMatchObject({ x: 3, w: 9 });
  });

  it("lg keeps a slot inside the grid", () => {
    const { lg } = buildResponsiveLayouts([{ i: "x", x: 10, y: 0, w: 6, h: 1 }]);
    expect(lg[0]).toMatchObject({ x: 6, w: 6 });
  });

  it("md re-packs in reading order with half and full widths", () => {
    const { md } = buildResponsiveLayouts(items);
    expect(md.map(({ i, x, y, w }) => ({ i, x, y, w }))).toEqual([
      { i: "a", x: 0, y: 0, w: 6 },
      { i: "b", x: 6, y: 0, w: 6 },
      { i: "d", x: 0, y: 2, w: 6 },
      { i: "c", x: 0, y: 3, w: 12 },
      { i: "e", x: 0, y: 4, w: 12 },
    ]);
  });

  it("sm stacks every slot full width", () => {
    const { sm } = buildResponsiveLayouts(items);
    expect(sm.every((l) => l.x === 0 && l.w === 12)).toBe(true);
    expect(sm.map((l) => l.i)).toEqual(["a", "b", "d", "c", "e"]);
  });
});
