import { useEffect, useId, useRef } from "react";
import { useTranslation } from "react-i18next";
export default function Dialog({ title, children, toggle, callback }: any) {
  const { t } = useTranslation("components", { keyPrefix: "components.dialog" });
  const ref = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (ref.current) {
      if (toggle) {
        ref.current.showModal();
        // Land the initial focus on the title, not on the first button, so the
        // screen reader announces the modal context first (WCAG 2.4.3).
        requestAnimationFrame(() => titleRef.current?.focus());
      } else {
        ref.current.close();
      }
    }
    // Not on children: they change at every render of the parent, and the focus
    // would jump back to the title while the dialog is in use.
  }, [toggle]);

  return (
    <dialog
      ref={ref}
      className="modal"
      aria-labelledby={titleId}
      // Escape closes a native <dialog> on its own: without this the parent
      // still believes it is open and re-opens it on the next render
      onClose={() => callback()}
    >
      <div className="modal-box max-w-6xl max-h-full">
        <h2 id={titleId} ref={titleRef} tabIndex={-1} className="font-bold text-lg outline-none">{title}</h2>
        <div className="mx-auto">
          {children}
        </div>
        <div className="modal-action">
          <button type="button" className="btn btn-primary" onClick={() => callback()}>
            {t("close", "Chiudi")}
          </button>
        </div>
      </div>
    </dialog>
  );
}
