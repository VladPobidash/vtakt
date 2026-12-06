import { useState } from "react";
import { useApp } from "../app-context.tsx";
import { BackIcon, CloseIcon, FilterIcon, ForwardIcon, SearchIcon } from "../ui/icons.tsx";
import { Sheet } from "../ui/Sheet.tsx";
import {
  type CountedOption,
  type Facet,
  facetOptions,
  type Selection,
  selectionSize,
  toggleOption,
} from "./facets.ts";

/** A facet with more options than this opens its own list instead of listing them in place. */
const INLINE_OPTIONS = 5;

export interface SortChoice<S extends string> {
  value: S;
  label: string;
}

/** The search field and the button that opens sorting and filters, side by side. */
export function SearchRow(props: {
  query: string;
  onQuery: (query: string) => void;
  placeholder: string;
  /** Chosen filter options; a number on the button. */
  active: number;
  onOpenTools: () => void;
}) {
  const { t } = useApp();
  const label =
    props.active > 0 ? t("filter.buttonActive", { count: props.active }) : t("filter.button");
  return (
    <div className="flex items-center gap-2">
      <label className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-control bg-surface px-3 text-muted">
        <SearchIcon />
        <input
          type="search"
          value={props.query}
          onChange={(event) => props.onQuery(event.target.value)}
          placeholder={props.placeholder}
          aria-label={props.placeholder}
          className="min-w-0 flex-1 bg-transparent text-[15px] font-semibold text-text outline-none placeholder:text-muted"
        />
      </label>
      <button
        type="button"
        aria-label={label}
        title={label}
        aria-haspopup="dialog"
        onClick={props.onOpenTools}
        className={`relative grid size-11 shrink-0 place-items-center rounded-control ${
          props.active > 0 ? "bg-accent text-accent-fg" : "bg-surface"
        }`}
      >
        <FilterIcon />
        {props.active > 0 && (
          <span
            aria-hidden="true"
            className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-badge bg-signal px-1 text-[11px] font-extrabold text-white"
          >
            {props.active}
          </span>
        )}
      </button>
    </div>
  );
}

/**
 * What narrows or orders the list right now, under the tabs: the sort when it is not the
 * default and every chosen option, each removable; "Reset" clears them all.
 */
export function ActiveFilters<R>(props: {
  rows: readonly R[];
  facets: readonly Facet<R>[];
  selection: Selection;
  onSelection: (selection: Selection) => void;
  /** Label of the sort when it differs from the default; null otherwise. */
  sortLabel: string | null;
  onOpenTools: () => void;
  onReset: () => void;
  shown: number;
}) {
  const { t } = useApp();
  if (selectionSize(props.selection) === 0 && props.sortLabel === null) return null;
  const chips: { key: string; facet: Facet<R>; option: CountedOption }[] = [];
  for (const facet of props.facets) {
    const chosen = props.selection[facet.id] ?? [];
    for (const option of facetOptions(props.rows, facet)) {
      if (chosen.includes(option.value))
        chips.push({ key: `${facet.id}:${option.value}`, facet, option });
    }
  }
  return (
    <div className="mt-2 flex items-center gap-2">
      <ul
        aria-label={t("filter.active")}
        className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto [scrollbar-width:none]"
      >
        {props.sortLabel !== null && (
          <li className="shrink-0">
            <button
              type="button"
              onClick={props.onOpenTools}
              className="flex h-8 items-center rounded-badge bg-surface px-2 text-[13px] font-bold"
            >
              {props.sortLabel}
            </button>
          </li>
        )}
        {chips.map(({ key, facet, option }) => (
          <li key={key} className="shrink-0">
            <button
              type="button"
              aria-label={t("filter.remove", { name: `${facet.title}: ${option.label}` })}
              onClick={() =>
                props.onSelection(toggleOption(props.selection, facet.id, option.value))
              }
              className="flex h-8 items-center gap-1 rounded-badge bg-surface2 pl-2 pr-1 text-[13px] font-bold"
            >
              {option.label}
              <span className="scale-[0.7] text-muted">
                <CloseIcon />
              </span>
            </button>
          </li>
        ))}
      </ul>
      <span className="shrink-0 text-[13px] font-semibold text-muted">
        {t("filter.shown", { count: props.shown })}
      </span>
      <button
        type="button"
        onClick={props.onReset}
        className="h-8 shrink-0 text-[13px] font-bold underline"
      >
        {t("filter.reset")}
      </button>
    </div>
  );
}

/**
 * Sorting and filters of a list in a bottom sheet. A facet with a few options lists them in
 * place; one with more (keys, songs) opens its own list inside the sheet.
 */
export function ListToolsSheet<R, S extends string>(props: {
  open: boolean;
  onClose: () => void;
  title: string;
  sorts: SortChoice<S>[];
  sort: S;
  onSort: (sort: S) => void;
  rows: readonly R[];
  facets: readonly Facet<R>[];
  selection: Selection;
  onSelection: (selection: Selection) => void;
  onReset: () => void;
  /** Items shown with the current filters: the label of the closing button. */
  showLabel: string;
  canReset: boolean;
}) {
  const { t } = useApp();
  const [facetId, setFacetId] = useState<string | null>(null);
  const opened = props.facets.find((facet) => facet.id === facetId) ?? null;
  const close = () => {
    setFacetId(null);
    props.onClose();
  };
  const toggle = (facet: Facet<R>, value: string) =>
    props.onSelection(toggleOption(props.selection, facet.id, value));

  return (
    <Sheet
      open={props.open}
      onClose={close}
      title={opened ? opened.title : props.title}
      action={
        props.canReset && !opened ? (
          <button
            type="button"
            onClick={props.onReset}
            className="h-11 px-1 text-[14px] font-bold underline"
          >
            {t("filter.reset")}
          </button>
        ) : null
      }
    >
      {opened ? (
        <>
          <button
            type="button"
            onClick={() => setFacetId(null)}
            className="-ml-2 flex h-11 items-center gap-1 pr-2 text-[15px] font-bold"
          >
            <BackIcon />
            {props.title}
          </button>
          <OptionList
            facet={opened}
            options={facetOptions(props.rows, opened)}
            chosen={props.selection[opened.id] ?? []}
            onToggle={(value) => toggle(opened, value)}
          />
        </>
      ) : (
        <>
          <fieldset className="border-b border-line pb-2">
            <legend className="pb-1 pt-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-muted">
              {t("filter.sort")}
            </legend>
            {props.sorts.map((choice) => (
              <label
                key={choice.value}
                className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px] font-bold"
              >
                <input
                  type="radio"
                  name="list-sort"
                  checked={props.sort === choice.value}
                  onChange={() => props.onSort(choice.value)}
                  className="size-5 accent-[var(--accent)]"
                />
                {choice.label}
              </label>
            ))}
          </fieldset>
          {props.facets.map((facet) => {
            const options = facetOptions(props.rows, facet);
            const chosen = props.selection[facet.id] ?? [];
            if (options.length > INLINE_OPTIONS) {
              const summary = options
                .filter((option) => chosen.includes(option.value))
                .map((option) => option.label)
                .join(", ");
              return (
                <button
                  type="button"
                  key={facet.id}
                  onClick={() => setFacetId(facet.id)}
                  className="flex min-h-14 w-full items-center gap-3 border-b border-line py-1.5 text-left"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-bold">{facet.title}</span>
                    <span
                      className={`block truncate text-[13px] font-semibold ${summary ? "text-text" : "text-muted"}`}
                    >
                      {summary || t("filter.any")}
                    </span>
                  </span>
                  <ForwardIcon />
                </button>
              );
            }
            return (
              <fieldset key={facet.id} className="border-b border-line pb-2">
                <legend className="pb-1 pt-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-muted">
                  {facet.title}
                </legend>
                <OptionList
                  facet={facet}
                  options={options}
                  chosen={chosen}
                  onToggle={(value) => toggle(facet, value)}
                />
              </fieldset>
            );
          })}
        </>
      )}
      <button
        type="button"
        onClick={opened ? () => setFacetId(null) : close}
        className="mt-3 h-12 w-full rounded-control bg-accent text-[15px] font-bold text-accent-fg"
      >
        {opened ? t("filter.done") : props.showLabel}
      </button>
    </Sheet>
  );
}

function OptionList<R>(props: {
  facet: Facet<R>;
  options: CountedOption[];
  chosen: readonly string[];
  onToggle: (value: string) => void;
}) {
  return (
    <ul>
      {props.options.map((option) => (
        <li key={option.value}>
          <label className="flex min-h-11 cursor-pointer items-center gap-3">
            <input
              type="checkbox"
              checked={props.chosen.includes(option.value)}
              onChange={() => props.onToggle(option.value)}
              className="size-5 shrink-0 accent-[var(--accent)]"
            />
            <span className="min-w-0 flex-1 truncate text-[15px] font-bold">{option.label}</span>
            <span className="text-[13px] font-semibold text-muted">{option.count}</span>
          </label>
        </li>
      ))}
    </ul>
  );
}
