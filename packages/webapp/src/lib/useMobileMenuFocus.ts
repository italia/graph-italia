import { useEffect, type RefObject } from "react";
import { inertOutside } from "./inertOutside";

/** Tailwind `lg`: from here up the menu is replaced by the desktop nav. */
const DESKTOP_QUERY = "(min-width: 64rem)";

/**
 * Focus management for a disclosure-style mobile menu (#120):
 * - when it opens, focus moves to its first link so screen-reader and
 *   keyboard users land inside the navigation they just revealed instead of
 *   having to traverse the rest of the header first (WCAG 2.4.3);
 * - Escape closes it and returns focus to the button that opened it;
 * - while it is open everything outside the header is inert, so the page
 *   it covers cannot be reached (#154). The header itself stays available,
 *   since it holds the button that closes the menu. A tap on the page, or
 *   widening the window to the desktop layout, closes the menu.
 */
export function useMobileMenuFocus(
  open: boolean,
  menuRef: RefObject<HTMLElement | null>,
  triggerRef: RefObject<HTMLElement | null>,
  close: () => void,
) {
  useEffect(() => {
    if (!open) return;
    const first = menuRef.current?.querySelector<HTMLElement>(
      "a[href], button:not([disabled])",
    );
    first?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      close();
      triggerRef.current?.focus();
    };
    const el = menuRef.current;
    el?.addEventListener("keydown", onKeyDown);
    return () => el?.removeEventListener("keydown", onKeyDown);
  }, [open, menuRef, triggerRef, close]);

  useEffect(() => {
    const header = menuRef.current?.closest("header");
    if (!open || !header) return;
    const release = inertOutside(header);
    // pointerup, not pointerdown: scrolling by touch must not close the menu.
    const onPointerUp = (event: PointerEvent) => {
      if (!header.contains(event.target as Node)) close();
    };
    const desktop = window.matchMedia?.(DESKTOP_QUERY);
    const onChange = (event: MediaQueryListEvent) => {
      if (event.matches) close();
    };
    document.addEventListener("pointerup", onPointerUp);
    desktop?.addEventListener("change", onChange);
    return () => {
      document.removeEventListener("pointerup", onPointerUp);
      desktop?.removeEventListener("change", onChange);
      release();
    };
  }, [open, menuRef, close]);
}
