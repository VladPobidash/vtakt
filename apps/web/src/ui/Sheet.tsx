import { type ReactNode, useEffect, useRef } from "react";
import { useApp } from "../app-context.tsx";
import { CloseIcon } from "./icons.tsx";
import { IconButton } from "./TopBar.tsx";

/**
 * A bottom sheet on the native <dialog> element: a title with a close button, then the content.
 * Escape, the close button and a tap on the backdrop close it.
 */
export function Sheet(props: {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Next to the close button, e.g. a "Reset" link. */
  action?: ReactNode;
  children: ReactNode;
}) {
  const { t } = useApp();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (props.open && !element.open) element.showModal();
    if (!props.open && element.open) element.close();
  }, [props.open]);

  return (
    <dialog
      ref={dialog}
      aria-label={props.title}
      onCancel={(event) => {
        event.preventDefault();
        props.onClose();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") props.onClose();
      }}
      onClick={(event) => {
        // A tap on the backdrop closes the sheet.
        if (event.target === dialog.current) props.onClose();
      }}
      className="mx-auto mt-auto mb-0 max-h-[85dvh] w-full max-w-xl overflow-y-auto rounded-t-[12px] bg-bg p-0 text-text shadow-xl backdrop:bg-black/40"
    >
      {/* Closed, it holds nothing: its text is not found on the page behind it. */}
      {props.open && (
        <div className="px-4 pb-[max(1rem,var(--safe-bottom))] pt-2">
          <div className="flex items-center gap-2">
            <h2 className="min-w-0 flex-1 truncate text-[17px] font-extrabold">{props.title}</h2>
            {props.action}
            <IconButton label={t("common.close")} onClick={props.onClose}>
              <CloseIcon />
            </IconButton>
          </div>
          {props.children}
        </div>
      )}
    </dialog>
  );
}
