/*
 * Provenance: adopted from Untitled UI React (free, MIT), components/application/date-picker/cell.tsx
 * URL: https://github.com/untitleduico/react/blob/main/components/application/date-picker/cell.tsx
 * License: MIT, Copyright (c) 2025 Untitled UI — https://github.com/untitleduico/react/blob/main/LICENSE
 * Adopted: 2026-11-28
 * Changed: replaced react-aria-components CalendarCell/RangeCalendarContext with plain button/table
 *   cells driven by explicit props (single vs range state is passed in by our grid); replaced
 *   @untitledui/icons and cx with inline class assembly; rewired every color, spacing, radius and
 *   motion value to our tokens in src/app/globals.css; labels are rendered in the active locale
 *   (default Indonesian) via Intl instead of React Aria's locale context. Layout and the
 *   selected/today/range visual states follow the original.
 */

"use client";

import { isToday } from "@internationalized/date";
import type { CalendarDate } from "@internationalized/date";

import {
  DEFAULT_LOCALE,
  DEFAULT_TIME_ZONE,
  formatFullDateLabel,
} from "./date-utils";

export interface CalendarCellProps {
  /** The date represented by this cell. */
  date: CalendarDate;
  isSelected?: boolean;
  isRangeStart?: boolean;
  isRangeEnd?: boolean;
  isInRange?: boolean;
  isHighlighted?: boolean;
  isDisabled?: boolean;
  isOutsideMonth?: boolean;
  isRangeCalendar?: boolean;
  showOutOfRangeDates?: boolean;
  /** Roving focus target; only one cell per grid has tabIndex 0. */
  isFocused?: boolean;
  locale?: string;
  timeZone?: string;
  onSelect?: (date: CalendarDate) => void;
  onFocusDate?: (date: CalendarDate) => void;
  buttonRef?: (element: HTMLButtonElement | null) => void;
  className?: string;
}

function joinClasses(...values: Array<string | false | undefined>): string {
  return values.filter(Boolean).join(" ");
}

export function CalendarCell({
  date,
  isSelected = false,
  isRangeStart = false,
  isRangeEnd = false,
  isInRange = false,
  isHighlighted = false,
  isDisabled = false,
  isOutsideMonth = false,
  isRangeCalendar = false,
  showOutOfRangeDates = false,
  isFocused = false,
  locale = DEFAULT_LOCALE,
  timeZone = DEFAULT_TIME_ZONE,
  onSelect,
  onFocusDate,
  buttonRef,
  className,
}: CalendarCellProps) {
  const markedAsSelected =
    isSelected || isRangeStart || isRangeEnd || isInRange;
  const isTodayDate = isToday(date, timeZone);
  const showDot = isHighlighted || isTodayDate;
  const hiddenOutsideMonth =
    isRangeCalendar && isOutsideMonth && !showOutOfRangeDates;
  const edgeSelected = isSelected || isRangeStart || isRangeEnd;

  const cellClass = joinClasses(
    "relative h-[var(--space-10)] w-[var(--space-10)] p-0",
    isInRange && "bg-[var(--bg-selected)]",
    isRangeStart && "rounded-s-[var(--radius-full)]",
    isRangeEnd && "rounded-e-[var(--radius-full)]",
    hiddenOutsideMonth && "hidden",
  );

  const buttonClass = joinClasses(
    "relative flex h-[var(--space-10)] w-[var(--space-10)] cursor-pointer items-center justify-center",
    "rounded-[var(--radius-full)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]",
    "text-[color:var(--text-primary)] transition-colors duration-[var(--motion-fast)] ease-out",
    "hover:bg-[var(--bg-subtle)] hover:font-semibold",
    "focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:outline-[var(--border-focus)] focus-visible:outline-offset-[var(--focus-ring-offset)]",
    edgeSelected &&
      "bg-[var(--brand-500)] font-semibold text-[color:var(--text-on-brand-pressed)] hover:bg-[var(--brand-700)] hover:text-[color:var(--text-on-brand-pressed)]",
    isInRange && !edgeSelected && "font-medium",
    !edgeSelected && isTodayDate && "bg-[var(--bg-subtle)] font-semibold",
    isOutsideMonth && "opacity-50",
    isDisabled &&
      "pointer-events-none opacity-50 text-[color:var(--text-muted)]",
    className,
  );

  return (
    <td className={cellClass} role="gridcell" aria-selected={markedAsSelected}>
      <button
        aria-current={isTodayDate ? "date" : undefined}
        aria-label={formatFullDateLabel(date, locale, timeZone)}
        className={buttonClass}
        disabled={isDisabled}
        ref={buttonRef}
        tabIndex={isFocused ? 0 : -1}
        type="button"
        onClick={() => onSelect?.(date)}
        onFocus={() => onFocusDate?.(date)}
      >
        {date.day}
        {showDot ? (
          <span
            aria-hidden="true"
            className={joinClasses(
              "absolute bottom-[var(--space-1)] left-1/2 h-[var(--badge-dot-size)] w-[var(--badge-dot-size)] -translate-x-1/2",
              "rounded-[var(--radius-full)]",
              edgeSelected
                ? "bg-[var(--text-on-brand-pressed)]"
                : "bg-[var(--brand-500)]",
              isDisabled && "opacity-50",
            )}
          />
        ) : null}
      </button>
    </td>
  );
}
