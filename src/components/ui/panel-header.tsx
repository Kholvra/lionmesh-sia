import type { ReactNode } from "react";

/** Card/section-level heading; intentionally separate from the page-level PageHeader. */
export type PanelHeaderProps = {
  title: ReactNode;
  meta?: ReactNode;
  action?: ReactNode;
  /** Heading id, for `aria-labelledby` on the enclosing section. */
  id?: string;
  className?: string;
};

const heading =
  "m-0 font-semibold text-[color:var(--text-primary)] text-[length:var(--font-size-section)] leading-[var(--line-height-section)]";
const metaText =
  "m-0 text-[color:var(--text-muted)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)]";

export function PanelHeader({
  action,
  className,
  id,
  meta,
  title,
}: PanelHeaderProps) {
  return (
    <header
      className={`flex flex-wrap items-baseline justify-between gap-[var(--space-3)] mb-[var(--space-2)]${className ? ` ${className}` : ""}`}
    >
      <div className="grid gap-[var(--space-1)]">
        <h2 className={heading} id={id}>
          {title}
        </h2>
        {meta ? <p className={metaText}>{meta}</p> : null}
      </div>
      {action ? (
        <div className="flex flex-wrap items-center gap-[var(--space-2)]">
          {action}
        </div>
      ) : null}
    </header>
  );
}
