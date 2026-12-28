import { beforeEach, describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { axe } from "vitest-axe";
import i18n from "i18next";
import AboutPage from "../../pages/about";
import "../../i18n/config";

/**
 * Guards issue 153: the snippet on the Home page must be announced as a code
 * example, before its copy button and by name, instead of being skipped.
 */
describe.each([
  ["it", "Esempio di codice React per integrare un grafico", "Copia"],
  ["en", "React code example to embed a chart", "Copy"],
])("Home code block, %s (#153)", (language, title, copy) => {
  beforeEach(async () => {
    await i18n.changeLanguage(language);
    render(<AboutPage />);
  });

  it("has a heading that comes before the copy button", () => {
    const heading = screen.getByRole("heading", { level: 3, name: title });
    const button = screen.getByRole("button", { name: `${copy} ${title}` });
    expect(
      heading.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("exposes the snippet as a named region the keyboard can scroll", async () => {
    const region = screen.getByRole("region", { name: title });
    expect(region.tagName).toBe("PRE");
    expect(region.querySelector("code")).toHaveTextContent(/ChartProvider/);
    expect(region).toHaveAttribute("tabindex", "0");
    expect(await axe(region.parentElement!)).toHaveNoViolations();
  });
});
