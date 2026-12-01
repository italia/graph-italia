import React, { useEffect, useRef, useState } from "react";
import type { FieldDataType, InfosType } from "../types";
import RenderChart from "./RenderChart";
import ChartWrapper from "./chartwrapper/ChartWrapper";
import { buildResponsiveLayouts, getBreakpoint } from "../lib/dashboardSpans";
import type { WrapperFuncts } from "./RenderDashboard";
import { isWrappable } from "../lib/utils";
import { shouldWrap, wrapperInfo } from "../lib/wrapperSettings";

// ── Types ─────────────────────────────────────────────────────────────────────

export interface DashboardSlot {
  settings: {
    i: string;
    x: number;
    y: number;
    /** Width in columns out of 12 (1–12): 6 = half, 4 = a third, 12 = full width */
    w: number;
    /** Row height multiplier */
    h: number;
  };
  chart: FieldDataType;
}

export interface DashboardData {
  id?: string;
  name?: string;
  description?: string;
  publish?: boolean;
  /** Saved "show every chart with wrapper" switch of the dashboard. */
  wrapCharts?: boolean;
  /** Saved single-column layout of the dashboard. */
  singleColumn?: boolean;
  slots: DashboardSlot[];
}

export interface RenderDashboardProps {
  data: DashboardData;
  /** Base row height in px. Defaults to 380. */
  rowHeight?: number;
  /** Gap between slots in px. Defaults to 16. */
  margin?: number;
  /** Show dashboard name and description heading. Defaults to true. */
  showHeading?: boolean;
  /**
   * When true, renders each chart inside ChartWrapper (tabs, download,
   * data table, info panel) instead of a bare RenderChart; false never.
   * When omitted, a chart is wrapped if its saved settings turn the wrapper
   * on, or the dashboard's wrapCharts does. Text blocks are never wrapped.
   */
  withWrapper?: boolean;
  /**
   * When true, renders the PoweredBy footer on each chart. When omitted, the
   * chart's saved wrapper settings decide (off by default).
   */
  showPoweredBy?: boolean;
  /**
   * When true, the data table tab and the data download of each chart use a
   * transposed version of the chart data. The chart itself always renders
   * the data untransposed. When omitted, the chart's saved wrapper settings
   * decide (off by default).
   */
  showDataTransposed?: boolean;
  /**
   * When true, every slot takes the full width, one below the other in reading
   * order, whatever the container width. Use it where the grid does not fit,
   * e.g. inside padded or narrow containers. When omitted, the dashboard's
   * saved singleColumn decides (off by default).
   */
  singleColumn?: boolean;
  /**
   * Extra info merged into each chart's ChartWrapper info (labels, source
   * text, footer text, etc.). Applied on top of the per-chart name/description
   * defaults. Only used when withWrapper is true.
   */
  wrapperLabels?: Partial<InfosType>;
  /**
   * ChartWrapper behavior flags/handlers applied to every chart:
   * enableDownloadImage, enableDownloadData, shareFunction, showHeading.
   * Only used when withWrapper is true.
   */
  wrapperFuncts?: WrapperFuncts;
}

// ── Responsive breakpoints ────────────────────────────────────────────────────

// 12 columns, slot widths in columns, breakpoints on the container width,
// positions per breakpoint: see lib/dashboardSpans.


// ── Component ─────────────────────────────────────────────────────────────────

/**
 * Renders a dashboard from pre-fetched data.
 * Slots are arranged in a 12-column responsive grid that mirrors
 * the EmbedDashboardPage layout logic.
 */
export function RenderGridDashboard({
  data,
  rowHeight = 380,
  margin = 16,
  showHeading = true,
  withWrapper,
  showPoweredBy,
  showDataTransposed,
  singleColumn: singleColumnProp,
  wrapperLabels = {},
  wrapperFuncts = {},
}: RenderDashboardProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState<number>(1200);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    setContainerWidth(el.clientWidth || 1200);
    const ro = new ResizeObserver(([entry]) => {
      setContainerWidth(entry.contentRect.width);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const bp = getBreakpoint(containerWidth);
  const singleColumn = singleColumnProp ?? data.singleColumn === true;

  // Sort slots by reading order (top → bottom, left → right): the DOM order
  // screen readers follow, whatever the grid placement.
  const sorted = [...data.slots].sort((a, b) =>
    a.settings.y !== b.settings.y
      ? a.settings.y - b.settings.y
      : a.settings.x - b.settings.x
  );

  // Each slot is placed on its column and row (x, y, w columns, h rows) of the
  // layout for the current breakpoint, as in the editor; singleColumn uses
  // the small-screen layout: full width, one below the other.
  const layouts = buildResponsiveLayouts(data.slots.map(({ settings }) => settings));
  const placement = new Map(
    (singleColumn ? layouts.sm : layouts[bp]).map((item) => [item.i, item])
  );

  return (
    <div ref={containerRef}>
      {showHeading && data.name && (
        <h2
          style={{
            margin: `0 0 ${margin / 2}px`,
            fontSize: "1.5rem",
            fontWeight: 700,
            lineHeight: 1.3,
          }}
        >
          {data.name}
        </h2>
      )}
      {showHeading && data.description && (
        <p
          style={{
            margin: `0 0 ${margin}px`,
            fontSize: "1rem",
            opacity: 0.7,
          }}
        >
          {data.description}
        </p>
      )}

      <div
        style={{
          display: "grid",
          // minmax(0, 1fr): a plain 1fr track never shrinks below its content,
          // so a chart canvas drawn at a wider size kept the grid wider than a
          // narrower (e.g. padded) container and the chart never resized.
          gridTemplateColumns: "repeat(12, minmax(0, 1fr))",
          // Rows of rowHeight that grow when a slot's content (e.g. a chart
          // wrapper) needs more room.
          gridAutoRows: `minmax(${rowHeight}px, auto)`,
          gap: margin,
        }}
      >
        {sorted.map(({ settings, chart }) => {
          const place = placement.get(settings.i) ?? { x: 0, y: 0, w: 12, h: settings.h };
          const slotHeight =
            rowHeight * settings.h + margin * (settings.h - 1);
          // Text blocks are never wrapped, whatever withWrapper says.
          const wrap =
            shouldWrap(chart, withWrapper, { wrapCharts: data.wrapCharts === true }) &&
            isWrappable(chart.chart);
          return (
            <div
              key={settings.i}
              style={{
                gridColumn: `${place.x + 1} / span ${place.w}`,
                gridRow: `${place.y + 1} / span ${place.h}`,
                minWidth: 0,
                overflow: wrap ? "visible" : "hidden",
                borderRadius: 8,
                border: "1px solid rgba(128,128,128,0.15)",
                boxShadow: "0 1px 3px rgba(0,0,0,0.06)",
                ...(wrap ? { minHeight: slotHeight } : { height: slotHeight }),
              }}
            >
              {wrap ? (
                <ChartWrapper
                  data={chart}
                  info={wrapperInfo(chart, wrapperLabels)}
                  rowHeight={slotHeight}
                  hFactor={1}
                  showPoweredBy={showPoweredBy}
                  showDataTransposed={showDataTransposed}
                  {...wrapperFuncts}
                />
              ) : (
                <RenderChart
                  {...chart}
                  rowHeight={slotHeight}
                  hFactor={1}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default RenderGridDashboard;
