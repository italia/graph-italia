import { describe, it, expect, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { FieldDataType } from "graph-italia-components";
import itResources from "../i18n/locales/it";
import { renderWithI18n } from "./helpers/renderWithI18n";
import ChartTable from "../components/ChartTable";
import { canDeleteItem } from "../lib/itemPermissions";

describe("canDeleteItem: the author or the project owner", () => {
  const owner = { userId: "owner", projectOwnerId: "owner" };
  const member = { userId: "member", projectOwnerId: "owner" };

  it("the project owner deletes anything, author known or not", () => {
    expect(canDeleteItem({ createdById: "member" }, owner)).toBe(true);
    expect(canDeleteItem({ createdById: null }, owner)).toBe(true);
  });

  it("a member deletes only what they created", () => {
    expect(canDeleteItem({ createdById: "member" }, member)).toBe(true);
    expect(canDeleteItem({ createdById: "owner" }, member)).toBe(false);
    expect(canDeleteItem({ createdById: null }, member)).toBe(false);
  });

  it("dashboard text blocks follow their dashboard", () => {
    expect(canDeleteItem({ chart: "text", createdById: "owner" }, member)).toBe(true);
  });

  it("nobody signed in deletes nothing", () => {
    expect(canDeleteItem({ createdById: "x" }, { userId: null, projectOwnerId: "x" })).toBe(false);
  });
});

describe("ChartTable delete button", () => {
  const row = {
    id: "c1",
    name: "Del proprietario",
    chart: "bar",
    createdById: "owner",
    updatedAt: "2026-12-02T10:00:00Z",
    createdAt: "2026-12-02T10:00:00Z",
  } as unknown as FieldDataType;

  function renderTable(canDelete: boolean, onDelete = vi.fn()) {
    renderWithI18n(
      <MemoryRouter>
        <ChartTable
          list={[row]}
          handleLoadChart={vi.fn()}
          handleDeleteChart={onDelete}
          handleDuplicateChart={vi.fn()}
          canDelete={() => canDelete}
        />
      </MemoryRouter>,
      { resources: itResources },
    );
    return onDelete;
  }

  it("is disabled, with the reason, for an item the user may not delete", () => {
    const onDelete = renderTable(false);
    const button = screen.getByRole("button", { name: "Elimina" });
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).toHaveAttribute(
      "title",
      "Solo chi l'ha creato o il proprietario del progetto può eliminarlo",
    );
    fireEvent.click(button);
    expect(onDelete).not.toHaveBeenCalled();
  });

  it("works as before for an item the user may delete", () => {
    const onDelete = renderTable(true);
    const button = screen.getByRole("button", { name: "Elimina" });
    expect(button).toHaveAttribute("aria-disabled", "false");
    fireEvent.click(button);
    expect(onDelete).toHaveBeenCalledWith("c1");
  });
});
