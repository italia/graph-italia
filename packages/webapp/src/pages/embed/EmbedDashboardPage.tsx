import React, { useMemo } from "react";
import { ColorSchemeProvider, RenderChart, type FieldDataType } from "graph-italia-components";
import { Responsive, WidthProvider } from "react-grid-layout/legacy";
import { Link, useParams, useSearchParams } from "react-router-dom";
import Loading from "../../components/layout/Loading";
import TextSlot from "../../components/TextSlot";
import useDashboardViewStore from "../../lib/store/dashboard-view.store";
import type { TLayoutItem } from "../../lib/store/dashboard-edit.store";
import { useChartA11yProps } from "../../hooks/useChartA11yProps";
import { ALL_COLS, BREAKPOINTS, buildResponsiveLayouts as buildLayouts } from "../../lib/dashboardSpans";

const ROW_HEIGHT = 380;
const MARGIN = 16;



const ResponsiveGrid = WidthProvider(Responsive);

function EmbedDashboardPage() {
  const chartA11y = useChartA11yProps();
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const { load, layout, charts, name, description, isLoading, loaded, error } =
    useDashboardViewStore();

  const themeParam = searchParams.get("theme");
  const scheme =
    themeParam === "dark" || themeParam === "light" ? themeParam : undefined;

  React.useEffect(() => {
    if (id) load(id);
  }, [id, load]);

  const layouts = useMemo(() => buildLayouts(layout), [layout]);

  return (
    <ColorSchemeProvider scheme={scheme}>
      <div className="p-4">

        {isLoading && <Loading />}
        {error && (
          <div role="alert" className="alert alert-error">
            <span>{error.message}</span>
          </div>
        )}

        {loaded && (
          <div>
            <h1 className="text-4xl font-bold">{name}</h1>
            <h4 className="text-xl mb-4">{description}</h4>

            <div style={{ margin: "0 auto" }}>
              <ResponsiveGrid
                layouts={layouts}
                breakpoints={BREAKPOINTS}
                cols={ALL_COLS}
                rowHeight={ROW_HEIGHT}
                margin={[MARGIN, MARGIN]}
                isDraggable={false}
                isResizable={false}
              >
                {layout.map((item) => {
                  const currentChart = charts[item.i] as FieldDataType & {
                    chart?: string;
                    config?: { content?: string };
                  };
                  const chartHeight = ROW_HEIGHT * item.h + MARGIN * (item.h - 1);

                  return (
                    <div
                      key={item.i}
                      className="overflow-hidden rounded-lg g-base-100 border border-base-200 shadow-sm"
                    >
                      {currentChart && (
                        currentChart.chart === "text" ? (
                          <TextSlot content={currentChart.config?.content ?? ""} />
                        ) : (
                          <RenderChart
                            {...currentChart}
                            rowHeight={chartHeight}
                            hFactor={1}
                            {...chartA11y}
                          />
                        )
                      )}
                    </div>
                  );
                })}
              </ResponsiveGrid>
            </div>
          </div>
        )}
      </div>
    </ColorSchemeProvider>
  );
}

export default EmbedDashboardPage;
