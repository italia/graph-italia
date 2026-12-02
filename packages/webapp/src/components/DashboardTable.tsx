import dayjs from "dayjs";
import { useCallback, useRef } from "react";
import DataTable, { type TableColumn } from "react-data-table-component";
import {
  FaArrowUpRightFromSquare,
  FaClone,
  FaCopy,
  FaPenToSquare,
  FaShareNodes,
  FaTrashCan,
} from "react-icons/fa6";
import { Link, useNavigate } from "react-router-dom";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useCopyToClipboard } from "usehooks-ts";
import { useAriaSort } from "../hooks/useAriaSort";
import { usePaginationSelectKeyboard } from "../hooks/usePaginationSelectKeyboard";
import { useSettingsStore } from "../lib/store/settings_store.ts";
import { ROUTES } from "../router.tsx";
import { isPublishingEnabled } from "../lib/api";
import toast from "../lib/toast";
import { type ShareInfo, buildShareInfo, shareInfoString } from "../lib/shareInfo";
import type { FieldDataType } from "../types";
import ShareInfoDialog from "./ShareInfoDialog";
import registerDarkTheme from "./layout/DataTableDarkTheme.ts";
import SortHeaderButton, { SortStatus, sortIcon } from "./layout/SortHeaderButton";
import dataTableStyles, {
  TABLE_COL,
  TABLE_HIDE,
  TABLE_NAME_MIN_WIDTH,
} from "./layout/dataTableStyles.ts";
import { paginationIcons } from "./layout/paginationIcons";

registerDarkTheme();

type DashboardTableProps = {
  list: FieldDataType[];
  handleDeleteDashboard: (id: string) => void;
  handleDuplicateDashboard: (item: FieldDataType) => void;
  /** False for items this user may not delete (lib/itemPermissions). Default: every item. */
  canDelete?: (item: { createdById?: string | null; chart?: string | null }) => boolean;
  handleEditDashboard: (item: FieldDataType) => void;
  handleViewDashboard: (id: string) => void;
};

export default function DashboardTable({
  list,
  handleDeleteDashboard,
  handleDuplicateDashboard,
  canDelete = () => true,
  handleEditDashboard,
}: DashboardTableProps) {
  const { t } = useTranslation("components", {
    keyPrefix: "components.dashboardTable",
  });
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

  const handleSort = useCallback(
    (column: TableColumn<FieldDataType>, direction: "asc" | "desc") => {
      const key =
        column.id != null
          ? String(column.id)
          : typeof column.name === "string"
            ? column.name
            : "";
      if (key) setSortState({ columnKey: key, direction });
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

  const navigate = useNavigate();

  const [share, setShare] = useState<ShareInfo | null>(null);
  const [, copy] = useCopyToClipboard();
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

  const columns: TableColumn<FieldDataType>[] = [
    {
      ...sortHeader(t(`columns.name.label`)),
      minWidth: TABLE_NAME_MIN_WIDTH,
      grow: 1,
      selector: (row) => row.name ?? "",
      sortable: true,
      // The row is clickable but never focusable, so the name carries the
      // keyboard route to the editor (WCAG 2.1.1).
      cell: (row) => (
        <div className="text-md font-medium py-1">
          <Link
            to={ROUTES.editDashboard(row.id ?? "")}
            onClick={(event) => event.stopPropagation()}
            className="link link-hover"
          >
            {row.name}
          </Link>
        </div>
      ),
    },
    // Senza pubblicazione pubblica ogni dashboard è privata: la colonna non
    // direbbe nulla.
    ...(isPublishingEnabled() ? [{
      name: t(`columns.visibility.label`),
      width: TABLE_COL.visibility,
      hide: TABLE_HIDE.onTablet,
      cell: (row: FieldDataType) => (
        <span className="text-sm">
          {row.publish
            ? t(`columns.visibility.values.public`, { defaultValue: "Pubblico" })
            : t(`columns.visibility.values.private`, { defaultValue: "Privato" })}
        </span>
      ),
    }] : []),
    {
      ...sortHeader(t(`columns.createdAt.label`)),
      width: TABLE_COL.date,
      hide: TABLE_HIDE.onTablet,
      selector: (row) => row.createdAt ?? "",
      sortable: true,
      cell: (row) =>
        row.createdAt ? dayjs(row.createdAt).format("YYYY-MM-DD HH:mm") : "—",
    },
    {
      ...sortHeader(t(`columns.updatedAt.label`)),
      width: TABLE_COL.date,
      hide: TABLE_HIDE.onMobile,
      selector: (row) => row.updatedAt ?? "",
      sortable: true,
      cell: (row) =>
        row.updatedAt ? dayjs(row.updatedAt).format("YYYY-MM-DD HH:mm") : "—",
    },
    {
      name: t(`columns.share.label`, { defaultValue: "Condividi" }),
      width: TABLE_COL.share,
      hide: TABLE_HIDE.onTablet,
      cell: (row) => (
        <div className="flex gap-2">
          <button
            type="button"
            aria-label={t("actions.share", { defaultValue: "API URL, ID e host della dashboard" })}
            title={t("actions.share", { defaultValue: "API URL, ID e host della dashboard" })}
            className="btn btn-ghost btn-xs btn-square"
            onClick={() => setShare(buildShareInfo("dashboards", row.id))}
          >
            <FaShareNodes fill={actionColor} size={actionSize} aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-label={t("actions.copyLink", { defaultValue: "Copia API URL, ID e host" })}
            title={t("actions.copyLink", { defaultValue: "Copia API URL, ID e host" })}
            className="btn btn-ghost btn-xs btn-square"
            onClick={handleCopy(shareInfoString(buildShareInfo("dashboards", row.id)))}
          >
            <FaCopy fill={actionColor} size={actionSize} aria-hidden="true" />
          </button>
        </div>
      ),
    },
    {
      name: t(`columns.actions.label`),
      width: TABLE_COL.actions,
      cell: (row) => (
        <div className="flex gap-2">
          {/* <button
            type="button"
            aria-label="view"
            className="btn btn-ghost btn-xs btn-square"
            onClick={() => handleViewDashboard(row.id ?? "")}
          >
            <FaEye fill={actionColor} size={actionSize} aria-hidden="true" />
          </button> */}
          <button
            type="button"
            aria-label={t("actions.edit", { defaultValue: "Modifica" })}
            title={t("actions.edit", { defaultValue: "Modifica" })}
            className="btn btn-ghost btn-xs btn-square"
            onClick={() => handleEditDashboard(row)}
          >
            <FaPenToSquare
              fill={actionColor}
              size={actionSize}
              aria-hidden="true"
            />
          </button>
          {/* Always linked, public or not: a private dashboard opens as a
              preview for project members (readDashboardForDisplay). */}
          <a
            href={ROUTES.viewDashboard(row.id ?? "")}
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
            onClick={() => handleDuplicateDashboard(row)}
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
              if (canDelete(row as never)) handleDeleteDashboard(row.id ?? "");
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
    <div ref={tableRef}>
      <div role="status" aria-live="polite" className="sr-only">
        {copyStatus}
      </div>
      <SortStatus sortState={sortState} />
      {list.length === 0 ? (
        /* An empty list is a status message, not a table with free text inside (#119) */
        <p role="status" className="py-6 text-base-content/70">
          {t(`noDataComponent`)}
        </p>
      ) : (
        <DataTable
          ariaLabel={t("tableLabel", { defaultValue: "Le mie dashboard" })}
          columns={columns}
          data={list}
          theme={currentTheme}
          onSort={handleSort}
          sortIcon={sortIcon}
          onRowClicked={(row) => navigate(ROUTES.editDashboard(row.id ?? ""))}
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
      <ShareInfoDialog
        share={share}
        onClose={() => setShare(null)}
        onCopy={handleCopy}
      />
    </div>
  );
}
