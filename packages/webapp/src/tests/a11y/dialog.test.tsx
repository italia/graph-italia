import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import Dialog from "../../components/layout/Dialog";
import GenericDialog from "../../components/layout/GenericDialog";

/**
 * Guards 1.3.2 (Sequenza significativa) for modals — the title must be
 * announced before the close affordance, which means the title must come
 * first in DOM order regardless of visual placement.
 */

describe("GenericDialog DOM order (1.3.2)", () => {
  it("the <h2> title appears before the close button in the DOM", () => {
    // Close-only dialog: the X is its single dismiss control
    render(
      <GenericDialog
        toggle={true}
        title="Conferma eliminazione"
        description="Sei sicuro?"
        cancelCb={() => {}}
      >
        <div>body</div>
      </GenericDialog>,
    );

    const title = screen.getByRole("heading", {
      level: 2,
      name: /conferma eliminazione/i,
    });
    const closeBtn = screen.getByRole("button", { name: /chiudi|close/i });

    // DOCUMENT_POSITION_FOLLOWING (4) means `closeBtn` comes AFTER `title`.
    const relation = title.compareDocumentPosition(closeBtn);
    expect(relation & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("a confirm dialog has a single dismiss control: Annulla, no X (3.2.4, #133)", () => {
    render(
      <GenericDialog
        toggle={true}
        title="Reimposta dati"
        labels={{ cancel: "Annulla", confirm: "Reimposta" }}
        confirmCb={() => {}}
        cancelCb={() => {}}
      >
        <div>body</div>
      </GenericDialog>,
    );
    expect(screen.queryByRole("button", { name: /chiudi|close/i })).toBeNull();
    expect(screen.getByRole("button", { name: "Annulla" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reimposta" })).toBeInTheDocument();
  });

  it("initial focus lands on the title, not on the close button (2.4.3)", async () => {
    render(
      <GenericDialog
        toggle={true}
        title="Conferma eliminazione"
        labels={{ cancel: "Annulla" }}
        cancelCb={() => {}}
      >
        <div>body</div>
      </GenericDialog>,
    );

    // The focus is moved on the next animation frame after showModal()
    await new Promise((resolve) => setTimeout(resolve, 50));

    const title = screen.getByRole("heading", {
      level: 2,
      name: /conferma eliminazione/i,
    });
    expect(document.activeElement).toBe(title);
  });

  it("the dialog is labelled by the modal title", () => {
    render(
      <GenericDialog
        toggle={true}
        title="Dialog with labelled heading"
        labels={{ cancel: "Cancel" }}
        cancelCb={() => {}}
      >
        <div>body</div>
      </GenericDialog>,
    );
    expect(
      screen.getByRole("dialog", { name: "Dialog with labelled heading" }),
    ).toBeInTheDocument();
  });

  it("each dialog keeps its own name and description when several are mounted (4.1.2)", () => {
    render(
      <>
        <GenericDialog
          toggle={false}
          title="Crea nuovo"
          description="Scegli che cosa creare"
          cancelCb={() => {}}
        >
          <div>create</div>
        </GenericDialog>
        <GenericDialog
          toggle={true}
          title="Elimina grafico"
          description="Questa azione non può essere annullata."
          cancelCb={() => {}}
        >
          <div>delete</div>
        </GenericDialog>
      </>,
    );
    const dialog = screen.getByText("delete").closest("dialog");
    expect(dialog).toHaveAccessibleName("Elimina grafico");
    expect(dialog).toHaveAccessibleDescription("Questa azione non può essere annullata.");
  });
});

describe("Dialog (4.1.2)", () => {
  it("is labelled by its title", () => {
    render(
      <Dialog toggle={true} title="API URL, ID e host" callback={() => {}}>
        <div>body</div>
      </Dialog>,
    );
    expect(document.querySelector("dialog")).toHaveAccessibleName("API URL, ID e host");
  });

  it("keeps the focus where the user put it when the parent re-renders (2.4.3)", async () => {
    const tree = (status: string) => (
      <Dialog toggle={true} title="API URL, ID e host" callback={() => {}}>
        <button type="button">Copia ID</button>
        <p>{status}</p>
      </Dialog>
    );
    const { rerender } = render(tree(""));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(document.activeElement).toBe(screen.getByText("API URL, ID e host"));

    const copy = screen.getByText("Copia ID");
    copy.focus();
    rerender(tree("Copiato"));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(document.activeElement).toBe(copy);
  });
});
