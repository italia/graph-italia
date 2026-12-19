import { type ReactNode, useCallback, useEffect, useId, useRef } from "react";
import { useTranslation } from "react-i18next";

interface GenericDialogProps {
  title: string;
  description?: string;
  children: ReactNode;
  toggle: boolean;
  labels?: {
    cancel?: string;
    confirm?: string;
  };
  confirmCb?: () => void;
  cancelCb?: () => void;
  confirmDisabled?: boolean;
}

/**
 * GenericDialog - Modal Component following Italian Design System guidelines
 * @see https://designers.italia.it/design-system/componenti/modal/
 *
 * Features:
 * - Title with h2 for accessibility (content separated from page structure)
 * - Close button (X) at top right
 * - Action buttons at bottom right (Cancel on left, Confirm on right)
 * - Dark overlay to highlight the modal
 * - Close by clicking outside the modal
 */
export default function GenericDialog({
  title,
  description,
  children,
  toggle,
  confirmCb,
  cancelCb,
  labels,
  confirmDisabled = false,
}: GenericDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  // Several dialogs can be mounted on the same page (closed ones included):
  // fixed ids would make them all take the name of the first one.
  const titleId = useId();
  const descriptionId = useId();
  const { t } = useTranslation("components", {
    keyPrefix: "components.dialog",
  });
  const confirmLabel = labels?.confirm ?? t("confirm", "Conferma");
  const cancelLabel = labels?.cancel ?? t("cancel", "Annulla");

  // Handle closing with ESC and click outside
  const handleBackdropClick = useCallback(
    (e: React.MouseEvent<HTMLDialogElement>) => {
      const dialogDimensions = ref.current?.getBoundingClientRect();
      if (dialogDimensions) {
        if (
          e.clientX < dialogDimensions.left ||
          e.clientX > dialogDimensions.right ||
          e.clientY < dialogDimensions.top ||
          e.clientY > dialogDimensions.bottom
        ) {
          cancelCb();
        }
      }
    },
    [cancelCb]
  );

  useEffect(() => {
    if (ref.current) {
      if (toggle) {
        ref.current.showModal();
        // showModal() would land the focus on the first focusable element
        // (the X button): move it to the title so the screen reader announces
        // the modal context first (WCAG 2.4.3).
        requestAnimationFrame(() => titleRef.current?.focus());
      } else {
        ref.current.close();
      }
    }
  }, [toggle]);

  // Handle ESC key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && toggle) {
        cancelCb();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [toggle, cancelCb]);

  return (
    <dialog ref={ref} className="modal modal sm:modal"
      onClick={handleBackdropClick}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}>
      <div className="modal-box relative" onClick={(e) => e.stopPropagation()}>
        {/* Title with h2 for accessibility - Italian Design guideline.
            DOM order: title first so screen readers announce the modal
            purpose before the close affordance (WCAG 1.3.2). */}
        <h2 id={titleId} ref={titleRef} tabIndex={-1} className="font-bold text-xl pr-8 outline-none">
          {title}
        </h2>

        {/* Optional description */}
        {description && (
          <p
            id={descriptionId}
            className="text-sm text-base-content/70 mt-2"
          >
            {description}
          </p>
        )}

        {/* Close button (X): only for close-only dialogs. A confirm dialog
            already has "Annulla" among its actions, and two controls with the
            same purpose are ambiguous (#133, WCAG 3.2.4). */}
        {!confirmCb && (
          <button type="button" className="btn btn-sm btn-circle btn-outline absolute right-3 top-3"
            onClick={() => cancelCb()}
            aria-label={t("close", "Chiudi")}>
            <span aria-hidden="true">✕</span>
          </button>
        )}

        {/* Modal content */}
        <div className="py-4">{children}</div>

        {/* Action buttons - Positioned at bottom right as per Italian Design
            guidelines. A close-only dialog keeps a single close control (the X
            at the top right, WCAG 3.2.4): the bottom cancel button is rendered
            only next to a confirm action, where it plays a distinct role. */}
        {confirmCb && (
          <div className="modal-action">
            {cancelCb && <button type="button" className="btn btn-outline" onClick={() => cancelCb()}>
              {cancelLabel}
            </button>}
            <button type="button"
              className="btn btn-primary"
              onClick={() => confirmCb()}
              disabled={confirmDisabled}
            >
              {confirmLabel}
            </button>
          </div>
        )}
      </div>
    </dialog>
  );
}
