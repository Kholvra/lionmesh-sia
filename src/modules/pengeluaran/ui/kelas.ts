// Replaces classes deleted from the Pengeluaran page CSS with token-based Tailwind equivalents.
// Sources: permintaan@8577785 (breadcrumb), @16edf4a^ (rest), shared@46ca95d^ (composed globals).

const meta = "m-0 mt-[var(--space-1)] text-[color:var(--text-muted)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)]";

export const common = {
  breadcrumb:
    "m-0 mb-[var(--space-2)] text-[color:var(--text-muted)] text-[length:var(--font-size-caption)] leading-[var(--line-height-caption)]",
  header: "flex items-start justify-between gap-[var(--space-6)] mb-[var(--space-8)]",
  title:
    "m-0 font-bold text-[color:var(--text-primary)] text-[length:var(--font-size-title)] leading-[var(--line-height-title)]",
  description:
    "m-0 mt-[var(--space-2)] max-w-[var(--dialog-form-width)] text-[color:var(--text-secondary)]",
  panelHeader:
    "flex items-start justify-between gap-[var(--space-4)] mb-[var(--space-4)]",
  panelTitle:
    "m-0 font-semibold text-[color:var(--text-primary)] text-[length:var(--font-size-section)] leading-[var(--line-height-section)]",
  panelMeta: meta,
  formActions:
    "flex flex-wrap items-center gap-[var(--space-3)] pt-[var(--space-2)]",
  messageError:
    "m-0 px-[var(--space-4)] py-[var(--space-3)] border-[length:var(--border-width-default)] border-solid border-[var(--status-danger-text)] rounded-[var(--radius-md)] bg-[var(--status-danger-bg)] text-[color:var(--status-danger-text)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]",
  emptyState:
    "m-0 px-[var(--space-4)] py-[var(--space-8)] border-[length:var(--border-width-default)] border-dashed border-[var(--border-strong)] rounded-[var(--radius-lg)] bg-[var(--bg-subtle)] text-[color:var(--text-secondary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] text-center",
  detailHeader:
    "flex items-start justify-between gap-[var(--space-4)] mb-[var(--space-5)]",
  detailNumber:
    "m-0 font-semibold text-[color:var(--text-primary)] text-[length:var(--font-size-section)] leading-[var(--line-height-section)] wrap-anywhere tabular-nums",
  detailSubtitle: meta,
} as const;
