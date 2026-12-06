import { useEffect, useRef, useState } from "react";
import { MoreIcon } from "./icons.tsx";

export interface MoreMenuItem {
  label: string;
  onSelect: () => void;
  /** Destructive actions are drawn in the signal colour. */
  danger?: boolean;
}

/** A "more" button for a top bar: a 44 px icon that opens a short menu under it, aligned right. */
export function MoreMenu({ label, items }: { label: string; items: MoreMenuItem[] }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent | KeyboardEvent) => {
      if (
        event instanceof KeyboardEvent
          ? event.key === "Escape"
          : !root.current?.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <div ref={root} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        title={label}
        onClick={() => setOpen(!open)}
        className={`grid size-11 place-items-center rounded-control ${open ? "bg-surface" : ""}`}
      >
        <MoreIcon />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-12 z-20 w-max min-w-48 max-w-[calc(100vw-1.5rem)] rounded-control border border-line bg-bg p-1 shadow-lg"
        >
          {items.map((item) => (
            <button
              type="button"
              role="menuitem"
              key={item.label}
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
              className={`flex min-h-11 w-full items-center rounded-badge px-3 text-left text-[15px] font-semibold hover:bg-surface ${
                item.danger ? "text-signal" : ""
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
