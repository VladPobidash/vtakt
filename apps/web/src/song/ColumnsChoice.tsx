import { useApp } from "../app-context.tsx";
import { COLUMN_CHOICES, type Columns } from "../storage/view-options.ts";

/** Auto · 1 · 2 · 3: a row of small toggle buttons, one of them pressed. */
export function ColumnsChoice({
  value,
  onChange,
}: {
  value: Columns;
  onChange: (value: Columns) => void;
}) {
  const { t } = useApp();
  return (
    <fieldset aria-label={t("view.columns")} className="m-0 flex shrink-0 gap-1 border-0 p-0">
      {COLUMN_CHOICES.map((choice) => (
        <button
          type="button"
          key={choice}
          aria-pressed={value === choice}
          onClick={() => onChange(choice)}
          className={`h-9 min-w-9 rounded-control px-2 text-[14px] font-bold ${
            value === choice ? "bg-accent text-accent-fg" : "bg-surface"
          }`}
        >
          {choice === "auto" ? t("view.columns.auto") : choice}
        </button>
      ))}
    </fieldset>
  );
}

/** Classes of the list of sections for a choice of columns (see `Columns`). */
export function columnsClass(columns: Columns, compact: boolean): string {
  // A section never splits between columns; in columns, tiles are spaced by a margin.
  const flow = "gap-1.5 *:break-inside-avoid";
  if (columns === "auto")
    return compact ? `${flow} md:columns-2 xl:columns-3` : "flex flex-col gap-1.5";
  if (columns === 1) return compact ? flow : "flex flex-col gap-1.5";
  const spaced = compact ? flow : `${flow} *:mb-1.5`;
  return columns === 2 ? `${spaced} md:columns-2` : `${spaced} md:columns-3`;
}
