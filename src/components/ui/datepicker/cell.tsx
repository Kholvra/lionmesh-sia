/*
 * Provenance: adopted from Untitled UI React (free, MIT), components/application/date-picker/cell.tsx
 * URL: https://github.com/untitleduico/react/blob/main/components/application/date-picker/cell.tsx
 * License: MIT, Copyright (c) 2025 Untitled UI — https://github.com/untitleduico/react/blob/main/LICENSE
 * Adopted: 2026-11-28
 * Vanilla rule (2026-11-29): upstream structure, sizes, spacing, radius and motion stay verbatim;
 *   only colors map to our globals.css v2 tokens, and upstream's focus-ring recipe is kept but
 *   recolored with our brand token. RAC CalendarCell/RangeCalendarContext are replaced by plain
 *   button/table cells driven by explicit props, @untitledui/icons and cx by inline assembly, and
 *   labels by Intl in the active locale (Indonesian by default).
 */

"use client";

import { getDayOfWeek, isToday } from "@internationalized/date";
import type { CalendarDate } from "@internationalized/date";

import {
  DEFAULT_LOCALE,
  DEFAULT_TIME_ZONE,
  formatFullDateLabel,
} from "./date-utils";

import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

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

function joinClasses(...inputs: ClassValue[]): string {
  return twMerge(clsx(...inputs));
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
  const isTodayDate = isToday(date, timeZone);
  const showDot = isHighlighted || isTodayDate;
  const hiddenOutsideMonth =
    isRangeCalendar && isOutsideMonth && !showOutOfRangeDates;
  const edgeSelected = isSelected || isRangeStart || isRangeEnd;
  const dayOfWeek = getDayOfWeek(date, locale);
  const isRoundedLeft = edgeSelected || dayOfWeek === 0;
  const isRoundedRight = edgeSelected || dayOfWeek === 6;
  const isLastDayOfMonth = new Date(date.year, date.month, 0).getDate() === date.day;
  const isFirstDayOfMonth = date.day === 1;
  const markedAsSelected = isSelected || isRangeStart || isRangeEnd || isInRange;
  const cellClass = joinClasses(
    "relative z-0 size-10 focus-within:z-10 focus:outline-hidden",
    (isInRange || (isRangeCalendar && edgeSelected)) && "bg-[var(--bg-subtle)]",
    isRoundedLeft && "rounded-l-full",
    isRoundedRight && "rounded-r-full",
    isDisabled && "pointer-events-none",
    isOutsideMonth && "opacity-50",
    hiddenOutsideMonth && "hidden",
    isLastDayOfMonth &&
      (isInRange || isRangeStart) &&
      !isRangeEnd &&
      "after:absolute after:inset-0 after:translate-x-full after:bg-gradient-to-l after:from-transparent after:to-[color:var(--bg-subtle)] in-[[role=gridcell]:last-child]:after:hidden",
    isFirstDayOfMonth &&
      (isInRange || isRangeEnd) &&
      !isRangeStart &&
      "after:absolute after:inset-0 after:-translate-x-full after:bg-gradient-to-r after:from-transparent after:to-[color:var(--bg-subtle)] in-[[role=gridcell]:first-child]:after:hidden",
  );
  const buttonClass = joinClasses(
    "relative flex size-full cursor-pointer items-center justify-center rounded-full text-sm text-[color:var(--text-secondary)] hover:text-[color:var(--text-primary)]",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--brand-500)]",
    edgeSelected &&
      "bg-[var(--brand-500)] font-medium text-[color:var(--text-on-brand)] hover:bg-[color-mix(in_srgb,var(--brand-500)_90%,transparent)] hover:text-[color:var(--text-on-brand)]",
    isInRange && !edgeSelected && "font-medium",
    !edgeSelected && isTodayDate && "bg-[var(--bg-subtle)] font-medium hover:bg-[var(--bg-subtle)]",
    !edgeSelected && !isTodayDate && !isDisabled && "hover:bg-[var(--bg-subtle)] hover:font-medium!",
    isDisabled && "text-[color:var(--text-secondary)]/50",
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
              "absolute bottom-1 left-1/2 size-1.25 -translate-x-1/2 rounded-full",
              edgeSelected
                ? "bg-[var(--text-on-brand)]"
                : "bg-[var(--brand-500)]",
              isDisabled && "opacity-50",
            )}
          />
        ) : null}
      </button>
    </td>
  );
}
