import { describe, it, expect, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { MemoryRouter } from "react-router-dom";
import itResources from "../i18n/locales/it";
import enResources from "../i18n/locales/en";
import { renderWithI18n } from "./helpers/renderWithI18n";
import AboutPage from "../pages/about";

vi.mock("../components/layout", () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

const sprite = readFileSync(resolve(__dirname, "../../public/sprites.svg"), "utf8");
const spriteIds = new Set([...sprite.matchAll(/<symbol[^>]*id="([^"]+)"/g)].map((m) => m[1]));

describe("landing feature cards use Bootstrap Italia icons", () => {
  it("every feature names an icon that exists in public/sprites.svg (it and en)", () => {
    for (const resources of [itResources, enResources]) {
      const items = (resources.about as { features: { items: { icon?: string; emoji?: string }[] } }).features.items;
      for (const item of items) {
        expect(item.emoji).toBeUndefined();
        expect(item.icon).toMatch(/^it-/);
        expect(spriteIds.has(item.icon as string)).toBe(true);
      }
    }
  });

  it("renders each card icon from the sprite, decorative and in the primary color", () => {
    const { container } = renderWithI18n(
      <MemoryRouter>
        <AboutPage />
      </MemoryRouter>,
      { resources: itResources },
    );
    const cards = [...container.querySelectorAll("article")];
    expect(cards.length).toBeGreaterThan(0);
    for (const card of cards) {
      const svg = card.querySelector("svg");
      expect(svg).toHaveAttribute("aria-hidden", "true");
      expect(svg?.getAttribute("class")).toContain("text-primary");
      expect(svg?.querySelector("use")?.getAttribute("href")).toMatch(/sprites\.svg#it-[a-z-]+$/);
      // No emoji left in the cards.
      expect(card.textContent).not.toMatch(/\p{Extended_Pictographic}/u);
    }
  });
});
