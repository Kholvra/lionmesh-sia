/**
 * Token-only utility classes replacing faktur.module.css.
 * Layout primitives are shared verbatim by the billing/shipping screens so
 * the three modules keep one visual language without a new CSS convention.
 */

export const PAGE_CLASS =
  "w-full max-w-[var(--layout-content-max)] mx-auto animate-fade-in";

export const PANEL_CLASS =
  "rounded-[var(--radius-lg)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] bg-[var(--bg-surface)] p-[var(--space-5)] shadow-[var(--shadow-sm)]";

export const SUBTLE_PANEL_CLASS =
  "rounded-[var(--radius-lg)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-[var(--space-5)] shadow-[var(--shadow-sm)]";

export const PANEL_HEADER_CLASS =
  "flex flex-wrap items-start justify-between gap-[var(--space-4)] mb-[var(--space-4)] pb-[var(--space-3)] border-b-[length:var(--border-width-default)] border-solid border-b-[var(--border-subtle)]";

export const SECTION_TITLE_CLASS =
  "m-0 font-semibold text-[color:var(--text-primary)] text-[length:var(--font-size-body)] leading-[var(--line-height-body)]";

export const META_CLASS =
  "m-0 mt-[var(--space-1)] text-[color:var(--text-muted)] text-[length:var(--font-size-caption)] leading-[var(--line-height-caption)]";

export const HINT_CLASS =
  "m-0 mt-[var(--space-1)] text-[color:var(--text-muted)] text-[length:var(--font-size-caption)] leading-[var(--line-height-caption)]";

export const BODY_CLASS =
  "m-0 text-[color:var(--text-secondary)] text-[length:var(--font-size-body)] leading-[var(--line-height-body)]";

export const GRID_12_CLASS =
  "grid grid-cols-12 items-start gap-[var(--space-6)]";

export const SPAN_4_CLASS = "min-w-0 col-span-4";
export const SPAN_5_CLASS = "min-w-0 col-span-5";
export const SPAN_7_CLASS = "min-w-0 col-span-7";
export const SPAN_8_CLASS = "min-w-0 col-span-8";

export const STATS_CLASS =
  "grid grid-cols-12 gap-[var(--space-6)] mb-[var(--space-6)]";

export const STAT_CARD_CLASS =
  "col-span-3 rounded-[var(--radius-lg)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] bg-[var(--bg-surface)] p-[var(--space-4)] shadow-[var(--shadow-sm)]";

export const STAT_LABEL_CLASS =
  "m-0 text-[color:var(--text-muted)] text-[length:var(--font-size-caption)] leading-[var(--line-height-caption)]";

export const STAT_VALUE_CLASS =
  "m-0 mt-[var(--space-2)] font-bold wrap-anywhere text-[color:var(--text-primary)] text-[length:var(--font-size-body)] leading-[var(--line-height-body)]";

export const STAT_KPI_CLASS =
  "m-0 mt-[var(--space-2)] font-bold tabular-nums text-[color:var(--text-primary)] text-[length:var(--font-size-title)] leading-[var(--line-height-title)]";

export const FILTER_BAR_CLASS =
  "flex flex-wrap items-end gap-[var(--space-3)] mb-[var(--space-4)]";

export const FIELD_GRID_CLASS =
  "grid grid-cols-2 gap-[var(--space-4)] mb-[var(--space-5)]";

export const FIELD_CLASS = "grid gap-[var(--space-1)]";

export const FIELD_LABEL_CLASS =
  "text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)] text-[color:var(--text-secondary)]";

export const TABLE_VIEWPORT_CLASS =
  "w-full min-w-0 max-w-full overflow-x-auto";

export const TABLE_CLASS =
  "w-full min-w-max border-collapse text-start text-[color:var(--text-primary)]";

export const TABLE_HEAD_CLASS =
  "h-[var(--table-header-height)] whitespace-nowrap border-b-[length:var(--border-width-default)] border-solid border-b-[var(--border-subtle)] px-[var(--space-4)] py-[var(--space-2)] text-start text-[length:var(--font-size-caption)] font-semibold uppercase leading-[var(--line-height-caption)] tracking-[var(--letter-spacing-caption)] text-[color:var(--text-secondary)]";

export const TABLE_CELL_CLASS =
  "h-[var(--table-row-height)] whitespace-nowrap border-b-[length:var(--border-width-default)] border-solid border-b-[var(--border-subtle)] px-[var(--space-4)] py-[var(--space-3)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] align-middle";

export const RIGHT_CLASS = "text-end";
export const NUMERIC_CLASS = "tabular-nums";

export const TOTALS_CLASS =
  "grid gap-[var(--space-3)] m-0 max-w-full";

export const TOTAL_ROW_CLASS =
  "flex items-center justify-between gap-[var(--space-4)] text-[color:var(--text-secondary)] text-[length:var(--font-size-body)] leading-[var(--line-height-body)]";

export const TOTAL_ROW_STRONG_CLASS =
  "flex items-center justify-between gap-[var(--space-4)] pt-[var(--space-3)] border-t-[length:var(--border-width-default)] border-solid border-t-[var(--border-subtle)] font-bold text-[color:var(--text-primary)] text-[length:var(--font-size-body)] leading-[var(--line-height-body)]";

export const ACTION_BAR_CLASS =
  "flex flex-wrap items-center justify-between gap-[var(--space-4)] mt-[var(--space-6)] p-[var(--space-4)] rounded-[var(--radius-lg)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]";

export const ACTION_GROUP_CLASS =
  "flex flex-wrap items-center gap-[var(--space-3)]";

export const TIMELINE_CLASS =
  "grid gap-[var(--space-4)] m-0 p-0 list-none";

export const TIMELINE_ITEM_CLASS =
  "pb-[var(--space-3)] border-b-[length:var(--border-width-default)] border-solid border-b-[var(--border-subtle)] last:pb-0 last:border-b-0";

export const TIMELINE_ACTION_CLASS =
  "m-0 font-semibold tabular-nums text-[color:var(--text-primary)] text-[length:var(--font-size-body)] leading-[var(--line-height-body)]";

export const TIMELINE_META_CLASS =
  "m-0 mt-[var(--space-1)] text-[color:var(--text-muted)] text-[length:var(--font-size-caption)] leading-[var(--line-height-caption)]";

export const TIMELINE_REASON_CLASS =
  "m-0 mt-[var(--space-2)] p-[var(--space-2)] rounded-[var(--radius-sm)] bg-[var(--bg-subtle)] text-[color:var(--text-secondary)] text-[length:var(--font-size-caption)] leading-[var(--line-height-caption)]";

export const STACK_CLASS = "grid gap-[var(--space-4)]";
export const ROW_CLASS =
  "flex items-center justify-between gap-[var(--space-4)]";
export const SECTION_CLASS = "grid gap-[var(--space-5)]";
