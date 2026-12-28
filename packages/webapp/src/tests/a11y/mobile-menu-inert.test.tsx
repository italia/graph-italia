import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Layout from "../../components/layout";
import { useUserStore } from "../../lib/store/user_store";
import "../../i18n/config";

/**
 * Guards issue 154: while the mobile navigation menu is open, the page it
 * covers must not be reachable by keyboard or screen reader. Both headers
 * (guest and signed-in) mark everything outside themselves as inert and
 * release it when the menu closes.
 */

const page = () => [
  document.querySelector("#main-content")!,
  document.querySelector("footer")!,
  document.querySelector('a[href="#main-content"]')!,
];

const expectPageInert = (inert: boolean) => {
  for (const el of page()) expect(el.hasAttribute("inert")).toBe(inert);
};

const hamburger = () =>
  document.querySelector<HTMLButtonElement>('button[aria-controls="mobile-nav"]')!;

const signedIn = { id: "1", name: "Ada", email: "ada@example.com" };

describe.each([
  ["guest header", null],
  ["signed-in header", signedIn],
])("mobile menu, %s (#154)", (_name, account) => {
  let onDesktopChange: ((event: { matches: boolean }) => void) | undefined;

  beforeEach(() => {
    vi.stubGlobal("matchMedia", (media: string) => ({
      media,
      matches: false,
      addEventListener: (_: string, listener: typeof onDesktopChange) => {
        if (media === "(min-width: 64rem)") onDesktopChange = listener;
      },
      removeEventListener: () => {},
    }));
    useUserStore.setState({ user: account as never });
    render(
      <Layout>
        <button type="button">Nella pagina</button>
      </Layout>,
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    useUserStore.setState({ user: null as never });
  });

  it("makes the page inert while open and keeps the header available", async () => {
    const user = userEvent.setup();
    expectPageInert(false);

    await user.click(hamburger());
    expectPageInert(true);
    expect(hamburger().closest("[inert]")).toBeNull();
    expect(document.querySelector("#mobile-nav")!.closest("[inert]")).toBeNull();

    await user.click(hamburger());
    expectPageInert(false);
  });

  it("releases the page when Escape closes the menu", async () => {
    const user = userEvent.setup();
    await user.click(hamburger());
    await user.keyboard("{Escape}");
    expectPageInert(false);
    expect(document.activeElement).toBe(hamburger());
  });

  it("closes on a tap outside the header", async () => {
    const user = userEvent.setup();
    await user.click(hamburger());
    await user.click(screen.getByText("Nella pagina"));
    expect(hamburger()).toHaveAttribute("aria-expanded", "false");
    expectPageInert(false);
  });

  it("closes when the window grows to the desktop layout", async () => {
    const user = userEvent.setup();
    await user.click(hamburger());
    act(() => onDesktopChange?.({ matches: true }));
    expect(hamburger()).toHaveAttribute("aria-expanded", "false");
    expectPageInert(false);
  });
});
