import React, { useMemo } from "react";
import { Responsive, WidthProvider } from "react-grid-layout/legacy";
import type { FieldDataType, InfosType } from "../types";
import RenderChart from "./RenderChart";
import ChartWrapper from "./chartwrapper/ChartWrapper";
import {
  ALL_COLS,
  BREAKPOINTS,
  buildResponsiveLayouts as buildLayouts,
  type LayoutItem,
} from "../lib/dashboardSpans";
import type { ChartWrapperProps } from "./chartwrapper/ChartWrapper";
import { isWrappable } from "../lib/utils";
import { shouldWrap, wrapperInfo } from "../lib/wrapperSettings";

// ── Types ─────────────────────────────────────────────────────────────────────

export type WrapperFuncts = Pick<
  ChartWrapperProps,
  "enableDownloadImage" | "enableDownloadData" | "shareFunction" | "showHeading"
>;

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

// ── Grid config ───────────────────────────────────────────────────────────────
// 12 columns, slot widths in columns, breakpoints on the container width:
// see lib/dashboardSpans.

type TLayoutItem = LayoutItem;

const ResponsiveGrid = WidthProvider(Responsive);

// ── Component ─────────────────────────────────────────────────────────────────

export function RenderDashboard({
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
  const { layouts, items, chartMap } = useMemo(() => {
    const items: TLayoutItem[] = data.slots.map(({ settings }) => ({
      i: settings.i,
      x: settings.x,
      y: settings.y,
      w: settings.w,
      h: settings.h,
    }));
    const chartMap = data.slots.reduce<Record<string, FieldDataType>>(
      (acc, { settings, chart }) => { acc[settings.i] = chart; return acc; },
      {}
    );
    return { layouts: buildLayouts(items), items, chartMap };
  }, [data.slots]);

  const slotHeight = (h: number) => rowHeight * h + margin * (h - 1);
  // Text blocks are never wrapped, whatever withWrapper says.
  const wraps = (chart?: FieldDataType) =>
    shouldWrap(chart, withWrapper, { wrapCharts: data.wrapCharts === true }) &&
    isWrappable(chart?.chart);
  const singleColumn = singleColumnProp ?? data.singleColumn === true;
  const slotStyle = (chart?: FieldDataType): React.CSSProperties => ({
    overflow: wraps(chart) ? "visible" : "hidden",
    borderRadius: 8,
    border: "1px solid rgba(128,128,128,0.15)",
    boxShadow: "0 1px 3px rgba(0,0,0,0.06)",
  });

  function renderSlot(chart: FieldDataType | undefined, chartHeight: number) {
    if (!chart) return null;
    return wraps(chart) ? (
      <ChartWrapper
        data={chart}
        info={wrapperInfo(chart, wrapperLabels)}
        rowHeight={chartHeight}
        hFactor={1}
        showPoweredBy={showPoweredBy}
        showDataTransposed={showDataTransposed}
        {...wrapperFuncts}
      />
    ) : (
      <RenderChart {...chart} rowHeight={chartHeight} hFactor={1} />
    );
  }

  return (
    <div>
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

      {singleColumn ? (
        // Full-width slots stacked in reading order, outside react-grid-layout:
        // nothing depends on measuring the container.
        <div style={{ display: "flex", flexDirection: "column", gap: margin }}>
          {[...items]
            .sort((a, b) => (a.y !== b.y ? a.y - b.y : a.x - b.x))
            .map((item) => (
              <div
                key={item.i}
                style={{
                  ...slotStyle(chartMap[item.i]),
                  minWidth: 0,
                  ...(wraps(chartMap[item.i]) ? { minHeight: slotHeight(item.h) } : { height: slotHeight(item.h) }),
                }}
              >
                {renderSlot(chartMap[item.i], slotHeight(item.h))}
              </div>
            ))}
        </div>
      ) : (
        <ResponsiveGrid
          layouts={layouts}
          breakpoints={BREAKPOINTS}
          cols={ALL_COLS}
          rowHeight={rowHeight}
          margin={[margin, margin]}
          isDraggable={false}
          isResizable={false}
        >
          {items.map((item) => (
            <div key={item.i} style={slotStyle(chartMap[item.i])}>
              {renderSlot(chartMap[item.i], slotHeight(item.h))}
            </div>
          ))}
        </ResponsiveGrid>
      )}
    </div>
  );
}

export default RenderDashboard;
