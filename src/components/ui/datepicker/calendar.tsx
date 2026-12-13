/*
 * Provenance: adopted from Untitled UI React (free, MIT), components/application/date-picker/calendar.tsx
 * URL: https://github.com/untitleduico/react/blob/main/components/application/date-picker/calendar.tsx
 * License: MIT, Copyright (c) 2025 Untitled UI — https://github.com/untitleduico/react/blob/main/LICENSE
 * Adopted: 2026-11-28
 * Vanilla rule (2026-11-29): upstream sizes, spacing, radius, typography and motion stay verbatim;
 *   only colors map to our globals.css v2 tokens, with upstream's focus-ring recipe recolored.
 *   RAC Calendar/Dialog contexts and @react-stately/utils are replaced by local controlled state,
 *   @untitledui/icons by lucide-react, InputDateBase by a native ISO date field, and English
 *   labels by Indonesian labels from ./labels.
 */

"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { startOfMonth } from "@internationalized/date";
import type { CalendarDate } from "@internationalized/date";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { CalendarGrid } from "./calendar-grid";
import {
  DEFAULT_LOCALE,
  DEFAULT_TIME_ZONE,
  formatMonthTitle,
  fromIsoDate,
  isDateDisabled,
  todayInZone,
} from "./date-utils";
import { DATE_PICKER_LABELS_ID } from "./labels";
import type { DatePickerLabels } from "./labels";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(...inputs));
}

export interface CalendarProps {
  value?: CalendarDate | null;
  defaultValue?: CalendarDate | null;
  onChange?: (value: CalendarDate | null) => void;
  /** Focused date; controls which month is visible. */
  focusedDate?: CalendarDate | null;
  onFocusChange?: (date: CalendarDate) => void;
  minValue?: CalendarDate | null;
  maxValue?: CalendarDate | null;
  highlightedDates?: readonly CalendarDate[];
  isDisabled?: boolean;
  isInvalid?: boolean;
  locale?: string;
  timeZone?: string;
  /** Replaces the default date field + "Hari ini" row, as in the source component. */
  children?: ReactNode;
  labels?: Partial<DatePickerLabels>;
  className?: string;
}

const NAV_BUTTON_CLASS = [
  "group relative inline-flex size-8 cursor-pointer items-center justify-center gap-1 rounded-lg",
  "text-sm font-semibold text-[color:var(--text-muted)] transition duration-100 ease-linear",
  "hover:bg-[var(--bg-subtle)] hover:text-[color:var(--text-secondary)]",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--brand-500)]",
  "disabled:cursor-not-allowed disabled:opacity-50",
].join(" ");

const DATE_INPUT_CLASS = [
  "relative min-w-0 flex-1 rounded-lg bg-[var(--bg-surface)] px-3 py-2 text-sm",
  "text-[color:var(--text-primary)] shadow-[var(--shadow-sm)] ring-1 ring-[color:var(--border-subtle)] ring-inset",
  "transition-shadow duration-100 ease-linear",
  "focus:ring-2 focus:ring-[color:var(--brand-500)]",
  "aria-[invalid=true]:ring-[color:var(--status-danger-text)] aria-[invalid=true]:focus:ring-2 aria-[invalid=true]:focus:ring-[color:var(--status-danger-text)]",
  "disabled:cursor-not-allowed disabled:opacity-50",
].join(" ");

const TODAY_BUTTON_CLASS = [
  "inline-flex h-max cursor-pointer items-center justify-center gap-1 rounded-lg px-3 py-2",
  "bg-[var(--bg-surface)] text-sm font-semibold text-[color:var(--text-secondary)]",
  "shadow-[var(--shadow-sm)] ring-1 ring-[color:var(--border-subtle)] ring-inset",
  "transition duration-100 ease-linear hover:bg-[var(--bg-subtle)] hover:text-[color:var(--text-primary)]",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--brand-500)]",
  "disabled:cursor-not-allowed disabled:opacity-50",
].join(" ");

export function Calendar({
  value: valueProp,
  defaultValue,
  onChange,
  focusedDate: focusedDateProp,
  onFocusChange,
  minValue,
  maxValue,
  highlightedDates,
  isDisabled = false,
  isInvalid = false,
  locale = DEFAULT_LOCALE,
  timeZone = DEFAULT_TIME_ZONE,
  children,
  labels: labelOverrides,
  className,
}: CalendarProps) {
  const labels = { ...DATE_PICKER_LABELS_ID, ...labelOverrides };
  const [uncontrolledValue, setUncontrolledValue] = useState<CalendarDate | null>(
    defaultValue ?? null,
  );
  const [uncontrolledFocus, setUncontrolledFocus] = useState<CalendarDate | null>(
    null,
  );
  const value = valueProp !== undefined ? valueProp : uncontrolledValue;

  const fallbackToday = todayInZone(timeZone);
  const initialFocus =
    focusedDateProp ??
    uncontrolledFocus ??
    value ??
    (isDateDisabled(fallbackToday, minValue, maxValue)
      ? (minValue ?? maxValue ?? fallbackToday)
      : fallbackToday);
  const visibleMonth = startOfMonth(initialFocus);

  function select(next: CalendarDate | null) {
    if (valueProp === undefined) setUncontrolledValue(next);
    onChange?.(next);
  }

  function focus(next: CalendarDate) {
    if (focusedDateProp === undefined) setUncontrolledFocus(next);
    onFocusChange?.(next);
  }

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <header className="flex items-center justify-between">
        <button
          aria-label={labels.previousMonth}
          className={NAV_BUTTON_CLASS}
          disabled={isDisabled}
          type="button"
          onClick={() => focus(visibleMonth.subtract({ months: 1 }))}
        >
          <ChevronLeft aria-hidden="true" className="size-5" />
        </button>
        <h2
          className="text-sm font-semibold text-[color:var(--text-secondary)]"
          role="heading"
        >
          {formatMonthTitle(visibleMonth, locale, timeZone)}
        </h2>
        <button
          aria-label={labels.nextMonth}
          className={NAV_BUTTON_CLASS}
          disabled={isDisabled}
          type="button"
          onClick={() => focus(visibleMonth.add({ months: 1 }))}
        >
          <ChevronRight aria-hidden="true" className="size-5" />
        </button>
      </header>

      {children ?? (
        <div className="flex gap-3">
          <input
            aria-invalid={isInvalid}
            aria-label={labels.calendar}
            className={DATE_INPUT_CLASS}
            disabled={isDisabled}
            max={maxValue ? maxValue.toString() : undefined}
            min={minValue ? minValue.toString() : undefined}
            onChange={(event) => select(fromIsoDate(event.target.value))}
            placeholder={labels.selectDate}
            type="date"
            value={value?.toString() ?? ""}
          />
          <button
            className={TODAY_BUTTON_CLASS}
            disabled={isDisabled}
            type="button"
            onClick={() => {
              const date = isDateDisabled(fallbackToday, minValue, maxValue)
                ? (minValue ?? maxValue ?? fallbackToday)
                : fallbackToday;
              select(date);
              focus(date);
            }}
          >
            {labels.today}
          </button>
        </div>
      )}

      <CalendarGrid
        className="w-max"
        focusedDate={initialFocus}
        highlightedDates={highlightedDates}
        isDisabled={isDisabled}
        locale={locale}
        maxValue={maxValue}
        minValue={minValue}
        month={visibleMonth}
        onFocusChange={focus}
        onSelect={select}
        selected={value}
        timeZone={timeZone}
      />
    </div>
  );
}

