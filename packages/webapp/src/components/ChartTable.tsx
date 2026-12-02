import { type FieldDataType } from "graph-italia-components";
import dayjs from "dayjs";
import { useCallback, useRef, useState } from "react";
import DataTable, { type TableColumn } from "react-data-table-component";
import {
  FaArrowUpRightFromSquare,
  FaChartBar,
  FaChartLine,
  FaChartPie,
  FaClone,
  FaCopy,
  FaEye,
  FaLink,
  FaList,
  FaMap,
  FaMapLocationDot,
  FaPenToSquare,
  FaRegSquare,
  FaShareNodes,
  FaTrashCan,
} from "react-icons/fa6";
import { useAriaSort } from "../hooks/useAriaSort";
import { usePaginationSelectKeyboard } from "../hooks/usePaginationSelectKeyboard";
import { useSettingsStore } from "../lib/store/settings_store.ts";

import { RenderChart } from "graph-italia-components";
import { isPublishingEnabled } from "../lib/api";
import toast from "../lib/toast";
import { type ShareInfo, buildShareInfo, shareInfoString } from "../lib/shareInfo";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import { useCopyToClipboard } from "usehooks-ts";
import { ROUTES } from "../router.tsx";
import registerDarkTheme from "./layout/DataTableDarkTheme.ts";
import SortHeaderButton, { SortStatus, sortIcon } from "./layout/SortHeaderButton";
import dataTableStyles, {
  TABLE_COL,
  TABLE_HIDE,
  TABLE_NAME_MIN_WIDTH,
} from "./layout/dataTableStyles.ts";
import Dialog from "./layout/Dialog";
import ShareInfoDialog from "./ShareInfoDialog";
import { paginationIcons } from "./layout/paginationIcons";
import { useChartA11yProps } from "../hooks/useChartA11yProps";

type FieldDataTypeWithPreview = FieldDataType & { preview?: string };

type CharTableProps = {
  list: FieldDataType[] | [];
  handleLoadChart: (item: FieldDataType) => void;
  handleDeleteChart: (id: string) => void;
  handleDuplicateChart: (item: FieldDataType) => void;
  /** False for items this user may not delete (lib/itemPermissions). Default: every item. */
  canDelete?: (item: { createdById?: string | null; chart?: string | null }) => boolean;
};

registerDarkTheme();

export default function ChartTable({
  list,
  handleDeleteChart,
  handleDuplicateChart,
  canDelete = () => true,
}: CharTableProps) {
  const { t } = useTranslation("components", {
    keyPrefix: "components.chartTable",
  });
  const [share, setShare] = useState<ShareInfo | null>(null);
  const [data, setData] = useState<FieldDataType | null>(null);

  const { settings } = useSettingsStore();
  const currentTheme = settings?.preferredTheme === "dark" ? "dark" : "default";

  const actionColor = currentTheme === "dark" ? "#fff" : "#111";
  const actionSize = 16;

  const [sortState, setSortState] = useState<{
    columnKey: string;
    direction: "asc" | "desc";
  } | null>(null);
  const tableRef = useRef<HTMLDivElement>(null);
  useAriaSort(tableRef, sortState);
  usePaginationSelectKeyboard(tableRef);
  const chartA11y = useChartA11yProps();

  const handleSort = useCallback(
    (
      column: TableColumn<FieldDataTypeWithPreview>,
      direction: "asc" | "desc",
    ) => {
      const key =
        column.id != null
          ? String(column.id)
          : typeof column.name === "string"
            ? column.name
            : "";
      if (key) {
        setSortState({ columnKey: key, direction });
      }
    },
    [],
  );

  // APG sortable header: button carrying the current state in its name
  const sortHeader = (label: string) => ({
    id: label,
    name: (
      <SortHeaderButton
        label={label}
        direction={sortState?.columnKey === label ? sortState.direction : undefined}
      />
    ),
  });

  const [copiedText, copy] = useCopyToClipboard();
  const [copyStatus, setCopyStatus] = useState<string>("");

  const handleCopy = (text: string) => () => {
    copy(text)
      .then(() => {
        toast.success("Copied to clipboard!");
        setCopyStatus("Copied to clipboard!");
      })
      .catch((error) => {
        console.error("Failed to copy!", error);
        toast.error("Failed to copy!");
        setCopyStatus("Failed to copy!");
      });
  };

  const navigate = useNavigate();
  function rowPath(item: FieldDataType) {
    return item.chart === "cmap"
      ? ROUTES.editMap(item.id)
      : item.chart === "kpiGroup"
        ? ROUTES.editKpi(item.id)
        : ROUTES.editChart(item.id);
  }
  function handleRowClick(item: FieldDataType) {
    navigate(rowPath(item));
  }

  const COLUMNS_TRANSLATION_KEY_PATH = `columns`;
  const columns: TableColumn<FieldDataType>[] = [
    {
      ...sortHeader(t(`${COLUMNS_TRANSLATION_KEY_PATH}.type.label`)),
      width: TABLE_COL.type,
      hide: TABLE_HIDE.onMobile,
      selector: (row: FieldDataType) => row.chart,
      sortable: true,
      cell: (row: FieldDataType) => {
        let IconComponent = FaRegSquare;
        let typeLabel: string = row.chart;
        switch (row.chart) {
          case "bar":
            IconComponent = FaChartBar;
            typeLabel = t("types.bar", { defaultValue: "Barre" });
            break;
          case "line":
            IconComponent = FaChartLine;
            typeLabel = t("types.line", { defaultValue: "Linee" });
            break;
          case "pie":
            IconComponent = FaChartPie;
            typeLabel = t("types.pie", { defaultValue: "Torta" });
            break;
          case "kpiGroup":
          case "kpi":
            IconComponent = FaList;
            typeLabel = t("types.kpi", { defaultValue: "KPI" });
            break;
          case "cmap":
          case "map":
            IconComponent = row.chart === "cmap" ? FaMapLocationDot : FaMap;
            typeLabel = t("types.map", { defaultValue: "Mappa" });
            break;
          default:
            IconComponent = FaRegSquare;
        }
        return (
          <div className="overflow-hidden">
            <div className="flex items-center gap-2">
              <IconComponent
                fill={currentTheme === "dark" ? "#fff" : "#06c"}
                size={24}
                aria-hidden="true"
              />
              <span className="whitespace-nowrap">{typeLabel}</span>
            </div>
          </div>
        );
      },
    },
    {
      ...sortHeader(t(`${COLUMNS_TRANSLATION_KEY_PATH}.name.label`)),
      minWidth: TABLE_NAME_MIN_WIDTH,
      grow: 1,
      selector: (row: FieldDataType) => row.name ?? "",
      sortable: true,
      // The row itself is only clickable, never focusable, so the name doubles
      // as the keyboard route to the editor (WCAG 2.1.1). stopPropagation keeps
      // the row handler from navigating a second time.
      cell: (row: FieldDataType) => (
        <div className="text-md font-medium py-1">
          <Link
            to={rowPath(row)}
            onClick={(event) => event.stopPropagation()}
            className="link link-hover"
          >
            {row.name}
          </Link>
        </div>
      ),
    },

    {
      ...sortHeader(t(`${COLUMNS_TRANSLATION_KEY_PATH}.isRemote.label`)),
      width: TABLE_COL.remote,
      hide: TABLE_HIDE.onTablet,
      selector: (row: FieldDataType) => row.isRemote ?? false,
      cell: (row: FieldDataType) =>
        row.remoteUrl ? (
          <div className="flex items-center gap-2 whitespace-nowrap">
            <span>{t(`${COLUMNS_TRANSLATION_KEY_PATH}.isRemote.values.remote`)}</span>
            <a
              href={row.remoteUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t("actions.openRemote", { defaultValue: "Apri URL remoto" })}
              title={t("actions.openRemote", { defaultValue: "Apri URL remoto" })}
              className="btn btn-ghost btn-xs btn-square"
            >
              <FaLink fill={actionColor} size={actionSize} aria-hidden="true" />
            </a>
            <button
              type="button"
              aria-label={t("actions.copyRemote", { defaultValue: "Copia URL remoto" })}
              title={t("actions.copyRemote", { defaultValue: "Copia URL remoto" })}
              className="btn btn-ghost btn-xs btn-square"
              onClick={handleCopy(`${row.remoteUrl || ""}`)}
            >
              <FaCopy fill={actionColor} size={actionSize} aria-hidden="true" />
            </button>
          </div>
        ) : (
          t(`${COLUMNS_TRANSLATION_KEY_PATH}.isRemote.values.file`)
        ),
      sortable: true,
    },

    // Senza pubblicazione pubblica ogni elemento è privato: la colonna non
    // direbbe nulla.
    ...(isPublishingEnabled() ? [{
      name: t(`${COLUMNS_TRANSLATION_KEY_PATH}.visibility.label`),
      width: TABLE_COL.visibility,
      hide: TABLE_HIDE.onTablet,
      cell: (row: FieldDataType) => (
        <div>
          {row.publish ? (
            <span className="text-content">
              {t(
                `${COLUMNS_TRANSLATION_KEY_PATH}.visibility.values.public`,
              )}{" "}
            </span>
          ) : (
            <span className="text-content">
              {" "}
              {t(
                `${COLUMNS_TRANSLATION_KEY_PATH}.visibility.values.private`,
              )}{" "}
            </span>
          )}
        </div>
      ),
    }] : []),

    {
      name: t(`${COLUMNS_TRANSLATION_KEY_PATH}.share.label`),
      width: TABLE_COL.share,
      hide: TABLE_HIDE.onTablet,
      // Vale anche per i grafici privati: questi valori servono a consumarli via
      // API con una chiave dv_, non a condividerli pubblicamente.
      cell: (row: FieldDataType) => (
        <div className="flex gap-2">
          <button
            type="button"
            aria-label={t("actions.share", { defaultValue: "API URL, ID e host del grafico" })}
            title={t("actions.share", { defaultValue: "API URL, ID e host del grafico" })}
            className="btn btn-ghost btn-xs btn-square"
            onClick={() => setShare(buildShareInfo("charts", row.id))}
          >
            <FaShareNodes fill={actionColor} size={actionSize} aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-label={t("actions.copyLink", { defaultValue: "Copia API URL, ID e host" })}
            title={t("actions.copyLink", { defaultValue: "Copia API URL, ID e host" })}
            className="btn btn-ghost btn-xs btn-square"
            onClick={handleCopy(shareInfoString(buildShareInfo("charts", row.id)))}
          >
            <FaCopy fill={actionColor} size={actionSize} aria-hidden="true" />
          </button>
        </div>
      ),
    },

    {
      ...sortHeader(t(`${COLUMNS_TRANSLATION_KEY_PATH}.createdAt.label`)),
      width: TABLE_COL.date,
      hide: TABLE_HIDE.onTablet,
      selector: (row: FieldDataType) => row.createdAt ?? "",
      cell: (row: FieldDataType) =>
        dayjs(row.createdAt).format("YYYY-MM-DD HH:mm"),
      sortable: true,
    },

    {
      ...sortHeader(t(`${COLUMNS_TRANSLATION_KEY_PATH}.updatedAt.label`)),
      width: TABLE_COL.date,
      hide: TABLE_HIDE.onMobile,
      selector: (row: FieldDataType) => row.updatedAt ?? "",
      cell: (row: FieldDataType) =>
        dayjs(row.updatedAt).format("YYYY-MM-DD HH:mm"),
      sortable: true,
    },

    {
      name: t(`${COLUMNS_TRANSLATION_KEY_PATH}.actions.label`),
      width: TABLE_COL.actions,
      cell: (row: FieldDataType) => (
        <div className="flex gap-2">
          <button
            type="button"
            aria-label={t("actions.preview", { defaultValue: "Anteprima" })}
            title={t("actions.preview", { defaultValue: "Anteprima" })}
            className="btn btn-ghost btn-xs btn-square"
            onClick={() => setData(row)}
          >
            <FaEye fill={actionColor} size={actionSize} aria-hidden="true" />
          </button>
          <a
            href={
              row.chart === "cmap"
                ? ROUTES.editMap(row.id)
                : row.chart === "kpiGroup"
                  ? ROUTES.editKpi(row.id)
                  : ROUTES.editChart(row.id)
            }
            aria-label={t("actions.edit", { defaultValue: "Modifica" })}
            title={t("actions.edit", { defaultValue: "Modifica" })}
            className="btn btn-ghost btn-xs btn-square"
          >
            <FaPenToSquare
              fill={actionColor}
              size={actionSize}
              aria-hidden="true"
            />
          </a>
          <a
            href={`${window.location.origin}${ROUTES.viewChart(row.id ?? "")}`}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t("actions.view", { defaultValue: "Apri in nuova scheda" })}
            title={t("actions.view", { defaultValue: "Apri in nuova scheda" })}
            className="btn btn-ghost btn-xs btn-square"
          >
            <FaArrowUpRightFromSquare fill={actionColor} size={actionSize} aria-hidden="true" />
          </a>
          <button
            type="button"
            aria-label={t("actions.duplicate", { defaultValue: "Duplica" })}
            title={t("actions.duplicate", { defaultValue: "Duplica" })}
            className="btn btn-ghost btn-xs btn-square"
            onClick={() => handleDuplicateChart(row)}
          >
            <FaClone fill={actionColor} size={actionSize} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label={t("actions.delete", { defaultValue: "Elimina" })}
            title={canDelete(row as never) ? t("actions.delete", { defaultValue: "Elimina" }) : t("actions.deleteNotAllowed", { defaultValue: "Solo chi l'ha creato o il proprietario del progetto può eliminarlo" })}
            aria-disabled={!canDelete(row as never)}
            className={`btn btn-ghost btn-xs btn-square ${canDelete(row as never) ? "" : "opacity-40 cursor-not-allowed"}`}
            onClick={() => {
              if (canDelete(row as never)) handleDeleteChart(row.id ?? "");
            }}
          >
            <FaTrashCan
              fill={actionColor}
              size={actionSize}
              aria-hidden="true"
            />
          </button>
        </div>
      ),
    },
  ];
  return (
    <div className="flex flex-col gap-2">
      <div role="status" aria-live="polite" className="sr-only">
        {copyStatus}
      </div>
      <SortStatus sortState={sortState} />

      {list && (
        <div ref={tableRef}>
          {list.length === 0 ? (
            /* An empty list is a status message, not a table with free text inside (#119) */
            <p role="status" className="py-6 text-base-content/70">
              {t(`noDataComponent`)}
            </p>
          ) : (
            <DataTable
              ariaLabel={t("tableLabel", { defaultValue: "Grafici, mappe e KPI" })}
              onRowClicked={(row) => handleRowClick(row)}
              onSort={handleSort}
              sortIcon={sortIcon}
              columns={columns}
              data={list as FieldDataTypeWithPreview[]}
              theme={currentTheme}
              pagination
              paginationComponentOptions={{
                rowsPerPageText: t("pagination.rowsPerPage", { defaultValue: "Righe per pagina:" }),
                rangeSeparatorText: t("pagination.rangeSeparator", { defaultValue: "di" }),
                selectAllRowsItem: false,
              }}
              {...paginationIcons}
              customStyles={dataTableStyles}
              highlightOnHover
            />
          )}
        </div>
      )}

      <Dialog
        toggle={data ? true : false}
        title={t(`modals.previewChart.title`)}
        callback={() => setData(null)}
      >
        <div className="w-full h-full p-4" style={{ minHeight: "400px" }}>
          {data && <RenderChart {...data} {...chartA11y} />}
        </div>
      </Dialog>
      <ShareInfoDialog
        share={share}
        onClose={() => setShare(null)}
        onCopy={handleCopy}
      />
    </div>
  );
}
