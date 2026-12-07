"use client";

import { useId, useLayoutEffect, useRef } from "react";
import type { KeyboardEvent, ReactNode } from "react";

export type SegmentedTab = {
  key: string;
  label: ReactNode;
  hidden?: boolean;
  disabled?: boolean;
};

export type SegmentedTabsProps = {
  items: readonly SegmentedTab[];
  value: string;
  onValueChange: (key: string) => void;
  wrap?: boolean;
  spacing?: "default" | "wide";
  eased?: boolean;
  className?: string;
  /** Accessible name of the tablist. */
  label?: string;
  /** Supply stable tab ids so a caller-owned panel can set aria-labelledby. */
  getTabId?: (key: string) => string;
  /** Id of the caller-owned panel controlled by a tab. */
  getPanelId?: (key: string) => string | undefined;
  /** Filter call sites may opt into toggle pills; tabs are the default. */
  semantics?: "tabs" | "filter";
};

const WRAPPER =
  "relative inline-flex items-center gap-[var(--space-1)] rounded-[var(--radius-md)] bg-[var(--bg-subtle)] p-[var(--space-1)]";
const PILL =
  "pointer-events-none absolute top-0 left-0 rounded-[var(--radius-sm)] bg-[var(--bg-surface)] shadow-sm ring-1 ring-[color:var(--border-subtle)] opacity-0 transition-[transform,width,height,opacity] duration-[var(--motion-fast)] ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none";
const BUTTON_BASE =
  "relative z-[1] cursor-pointer rounded-[var(--radius-sm)] border border-transparent py-[var(--space-1)] text-[length:var(--font-size-label)] transition-colors duration-[var(--motion-fast)] ease-out focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:outline-[color:var(--border-focus)] focus-visible:outline-solid focus-visible:outline-offset-[var(--focus-ring-offset)]";
const BUTTON_ACTIVE =
  "font-semibold text-[color:var(--text-primary)]";
const BUTTON_INACTIVE =
  "font-medium text-[color:var(--text-secondary)] hover:not-disabled:text-[color:var(--text-primary)]";

const BUTTON_DISABLED =
  "disabled:cursor-not-allowed disabled:bg-[var(--ink-50)] disabled:text-[color:var(--ink-300)] disabled:opacity-70";

/**
 * S2 decision: kartu-jam-kerja and laporan swap whole panels, while
 * pembelian-bahan and perintah-produksi filter a table. Both switch the
 * visible view, so the default is real tab semantics (tablist/tab,
 * aria-selected, roving tab stop, arrow/Home/End activation). A pure filter
 * that needs independent toggles can pass `semantics="filter"` to keep the
 * original aria-pressed pills; the prop is additive and no existing caller
 * changes. Callers own the panels: set their `id` from `getPanelId` and their
 * `aria-labelledby` from `getTabId` (or the generated tab id).
 */
export function SegmentedTabs({
  className,
  eased = false,
  getPanelId,
  getTabId,
  items,
  label = "Tampilan",
  onValueChange,
  semantics = "tabs",
  spacing = "default",
  value,
  wrap = true,
}: SegmentedTabsProps) {
  const generatedId = useId().replace(/:/g, "");
  const tabId = (key: string) => getTabId?.(key) ?? `${generatedId}-tab-${key}`;
  const visibleItems = items.filter((item) => !item.hidden);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const pillRef = useRef<HTMLSpanElement | null>(null);
  const buttonsRef = useRef<(HTMLButtonElement | null)[]>([]);
  const activePosition = visibleItems.findIndex(
    (item) => item.key === value && !item.disabled,
  );
  const tabStop =
    activePosition >= 0
      ? activePosition
      : visibleItems.findIndex((item) => !item.disabled);
  const isTabs = semantics === "tabs";

  useLayoutEffect(() => {
    const updatePill = () => {
      const pill = pillRef.current;
      const activeIndex = visibleItems.findIndex((item) => item.key === value);
      const activeButton = activeIndex >= 0 ? buttonsRef.current[activeIndex] : null;
      if (!pill || !activeButton) {
        if (pill) pill.style.opacity = "0";
        return;
      }
      pill.style.width = `${activeButton.offsetWidth}px`;
      pill.style.height = `${activeButton.offsetHeight}px`;
      pill.style.transform = `translate3d(${activeButton.offsetLeft}px, ${activeButton.offsetTop}px, 0)`;
      pill.style.opacity = "1";
    };

    updatePill();

    const wrapper = wrapperRef.current;
    if (!wrapper || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(updatePill);
    observer.observe(wrapper);
    return () => observer.disconnect();
  }, [value, visibleItems]);

  function nextEnabled(from: number, step: 1 | -1) {
    for (let offset = 1; offset <= visibleItems.length; offset += 1) {
      const index =
        (((from + step * offset) % visibleItems.length) + visibleItems.length) %
        visibleItems.length;
      if (!visibleItems[index]?.disabled) return index;
    }
    return -1;
  }

  function activate(index: number) {
    const item = visibleItems[index];
    if (!item || item.disabled) return;
    onValueChange(item.key);
    buttonsRef.current[index]?.focus();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (!isTabs || visibleItems.length < 2) return;
    const { key } = event;
    let target: number;
    if (key === "ArrowRight" || key === "ArrowDown")
      target = nextEnabled(index, 1);
    else if (key === "ArrowLeft" || key === "ArrowUp")
      target = nextEnabled(index, -1);
    else if (key === "Home") target = nextEnabled(-1, 1);
    else if (key === "End") target = nextEnabled(0, -1);
    else return;
    event.preventDefault();
    if (target >= 0) activate(target);
  }

  return (
    <div
      aria-label={isTabs ? label : undefined}
      className={`${WRAPPER} ${wrap ? "flex-wrap" : ""} ${className ?? ""}`}
      ref={wrapperRef}
      role={isTabs ? "tablist" : undefined}
    >
      <span aria-hidden="true" className={PILL} ref={pillRef} />
      {visibleItems.map((tab, index) => {
        const isActive = value === tab.key;
        return (
          <button
            aria-controls={isTabs ? getPanelId?.(tab.key) : undefined}
            aria-disabled={tab.disabled || undefined}
            aria-pressed={isTabs ? undefined : isActive}
            aria-selected={isTabs ? isActive : undefined}
            className={`${BUTTON_BASE} ${spacing === "wide" ? "px-[var(--space-4)]" : "px-[var(--space-3)]"} ${eased ? "ease-out" : ""} ${isActive ? BUTTON_ACTIVE : BUTTON_INACTIVE} ${tab.disabled ? BUTTON_DISABLED : ""}`}
            disabled={tab.disabled}
            id={isTabs ? tabId(tab.key) : undefined}
            key={tab.key}
            onClick={() => activate(index)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            ref={(element) => {
              buttonsRef.current[index] = element;
            }}
            role={isTabs ? "tab" : undefined}
            tabIndex={isTabs && index !== tabStop ? -1 : undefined}
            type="button"
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
