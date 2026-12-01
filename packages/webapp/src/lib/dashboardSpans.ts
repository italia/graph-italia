// Dashboard grid: 12 columns. A slot's width (Slot.settings.w) is the number
// of columns it takes, 1–12, and x is its column; y and h are in rows. The
// same rules apply in the editor, on the display and embed pages and in
// graph-italia-components (RenderDashboard, RenderGridDashboard).
//
// Breakpoints follow the width of the element the grid is rendered in, not
// of the screen, so a dashboard in a narrower column behaves like on a
// narrower screen:
//   lg (>= 768px)  the saved layout, every width as is;
//   md (>= 480px)  slots up to half width become half width, wider ones full;
//   sm (< 480px)   every slot full width, one below the other.
//
// Before migration 20261201120000_slot_width_columns, w was a "span bucket"
// (1 = 1/3, 2 = 2/3, 3 = full): the migration turned those into 4, 8 and 12.

export const TOTAL_COLS = 12;

export const BREAKPOINTS = { lg: 768, md: 480, sm: 0 } as const;
export const ALL_COLS = { lg: TOTAL_COLS, md: TOTAL_COLS, sm: TOTAL_COLS } as const;
export type Breakpoint = keyof typeof BREAKPOINTS;

/** Widths offered in the editor: every column count. */
export const SPAN_OPTIONS = Array.from({ length: TOTAL_COLS }, (_, i) => i + 1);

/** Common fractions, shown next to the column count in the editor. */
export const SPAN_FRACTIONS: Partial<Record<number, string>> = {
  2: "1/6",
  3: "1/4",
  4: "1/3",
  6: "1/2",
  8: "2/3",
  9: "3/4",
  12: "1/1",
};

/** Saved width as a whole number of columns, 1–12 (missing or invalid: full width). */
export function clampSpan(w: unknown): number {
  const n = Math.round(Number(w));
  if (!Number.isFinite(n) || n <= 0) return TOTAL_COLS;
  return Math.min(TOTAL_COLS, n);
}

/** Columns of a slot `w` columns wide at breakpoint `bp`. */
export function toGridW(w: number, bp: string): number {
  const cols = clampSpan(w);
  if (bp === "lg") return cols;
  if (bp === "md") return cols <= TOTAL_COLS / 2 ? TOTAL_COLS / 2 : TOTAL_COLS;
  return TOTAL_COLS;
}

type LayoutItem = { i: string; x: number; y: number; w: number; h: number };

/**
 * react-grid-layout layouts for every breakpoint: lg is the saved layout;
 * md and sm re-pack the slots in reading order with their narrower widths.
 */
export function buildResponsiveLayouts<T extends LayoutItem>(items: T[]) {
  const lg = items.map((item) => ({
    i: item.i,
    x: Math.max(0, Math.min(TOTAL_COLS - clampSpan(item.w), item.x)),
    y: item.y,
    w: clampSpan(item.w),
    h: item.h,
  }));

  function pack(bp: Breakpoint) {
    const sorted = [...items].sort((a, b) => (a.y !== b.y ? a.y - b.y : a.x - b.x));
    let x = 0;
    let y = 0;
    let rowMaxH = 0;
    return sorted.map((item) => {
      const w = toGridW(item.w, bp);
      if (x + w > TOTAL_COLS) {
        x = 0;
        y += rowMaxH;
        rowMaxH = 0;
      }
      rowMaxH = Math.max(rowMaxH, item.h);
      const out = { i: item.i, x, y, w, h: item.h };
      x += w;
      return out;
    });
  }

  return { lg, md: pack("md"), sm: pack("sm") };
}
