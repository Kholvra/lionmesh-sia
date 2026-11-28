/*
 * Provenance: adopted from Untitled UI React (free, MIT), components/application/date-picker/calendar.tsx
 * URL: https://github.com/untitleduico/react/blob/main/components/application/date-picker/calendar.tsx
 * License: MIT, Copyright (c) 2025 Untitled UI — https://github.com/untitleduico/react/blob/main/LICENSE
 * Adopted: 2026-11-28
 * Changed: react-aria-components Calendar/Dialog contexts and @react-stately/utils are replaced by
 *   local controlled/uncontrolled state plus @internationalized/date; @untitledui/icons -> lucide-react;
 *   cx -> inline class assembly; InputDateBase (RAC date segments) -> a native date field driven by
 *   ISO strings; every color/spacing/radius/typography/motion value is rewired to our tokens; English
 *   labels ("Today", weekday initials) are replaced by Indonesian labels from ./labels.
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
  "flex h-[var(--space-8)] w-[var(--space-8)] items-center justify-center",
  "rounded-[var(--radius-md)] text-[color:var(--text-secondary)]",
  "transition-colors duration-[var(--motion-fast)] hover:bg-[var(--bg-subtle)] hover:text-[color:var(--text-primary)]",
  "focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:outline-[var(--border-focus)] focus-visible:outline-offset-[var(--focus-ring-offset)]",
  "disabled:cursor-not-allowed disabled:opacity-50",
].join(" ");

const DATE_INPUT_CLASS = [
  "h-[var(--control-height)] w-full rounded-[var(--radius-md)] border border-[length:var(--border-width-default)] border-[var(--border-input)]",
  "bg-[var(--bg-surface)] px-[var(--space-3)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] text-[color:var(--text-primary)]",
  "focus-visible:border-[var(--border-focus)] focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:outline-[var(--border-focus)] focus-visible:outline-offset-[var(--focus-ring-offset)]",
  "aria-[invalid=true]:border-[var(--status-danger-text)]",
].join(" ");

const TODAY_BUTTON_CLASS = [
  "h-[var(--control-height)] rounded-[var(--radius-md)] border border-[length:var(--border-width-default)] border-[var(--border-input)]",
  "bg-[var(--bg-surface)] px-[var(--space-3)] text-[length:var(--font-size-body-sm)] font-medium leading-[var(--line-height-body-sm)] text-[color:var(--text-primary)]",
  "transition-colors duration-[var(--motion-fast)] hover:bg-[var(--bg-subtle)]",
  "focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:outline-[var(--border-focus)] focus-visible:outline-offset-[var(--focus-ring-offset)]",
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
    <div className={`flex flex-col gap-[var(--space-3)] ${className ?? ""}`}>
      <header className="flex items-center justify-between">
        <button
          aria-label={labels.previousMonth}
          className={NAV_BUTTON_CLASS}
          disabled={isDisabled}
          type="button"
          onClick={() => focus(visibleMonth.subtract({ months: 1 }))}
        >
          <ChevronLeft aria-hidden="true" className="h-[var(--space-4)] w-[var(--space-4)]" />
        </button>
        <h2
          className="text-[length:var(--font-size-body-sm)] font-semibold leading-[var(--line-height-body-sm)] text-[color:var(--text-primary)]"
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
          <ChevronRight aria-hidden="true" className="h-[var(--space-4)] w-[var(--space-4)]" />
        </button>
      </header>

      {children ?? (
        <div className="flex gap-[var(--space-3)]">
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

