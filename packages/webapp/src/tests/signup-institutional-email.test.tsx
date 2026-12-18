import { describe, it, expect, vi } from "vitest";
import { screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import itResources from "../i18n/locales/it";
import { renderWithI18n } from "./helpers/renderWithI18n";
import SignUp from "../components/auth/SignUp";

// The IndicePA list is fetched by the combobox: not needed here
vi.mock("../components/auth/PaCombobox", () => ({
  default: ({ id, describedBy }: { id: string; describedBy?: string }) => (
    <input id={id} aria-describedby={describedBy} />
  ),
}));

function renderSignUp(oidc?: { email: string }) {
  renderWithI18n(
    <MemoryRouter>
      <SignUp setLogin={() => {}} handleRegistered={() => {}} oidc={oidc} />
    </MemoryRouter>,
    { resources: itResources },
  );
}

describe("SignUp: email of the administration", () => {
  it("asks for the institutional email of the administration", () => {
    renderSignUp();
    const email = screen.getByLabelText("Email istituzionale");
    expect(email).toHaveAccessibleDescription(
      /email istituzionale che ti ha assegnato la tua pubblica amministrazione, non un indirizzo personale/,
    );
    expect(
      screen.getByLabelText("Pubblica Amministrazione di Appartenenza"),
    ).toHaveAccessibleDescription(
      "Scegli l'amministrazione a cui appartiene la tua email istituzionale.",
    );
  });

  it("SPID/CIE: no hint on the email already confirmed, still on the PA", () => {
    renderSignUp({ email: "mario.rossi@comune.example.it" });
    const email = screen.getByLabelText("Email istituzionale");
    expect(email).toHaveAttribute("readonly");
    expect(email).not.toHaveAttribute("aria-describedby");
    expect(
      screen.getByLabelText("Pubblica Amministrazione di Appartenenza"),
    ).toHaveAccessibleDescription(/email istituzionale/);
  });
});
