/*
 * Provenance: adopted from Untitled UI React (free, MIT), components/application/date-picker/range-calendar.tsx
 * URL: https://github.com/untitleduico/react/blob/main/components/application/date-picker/range-calendar.tsx
 * License: MIT, Copyright (c) 2025 Untitled UI — https://github.com/untitleduico/react/blob/main/LICENSE
 * Adopted: 2026-11-28
 * Vanilla rule (2026-11-29): upstream sizes, spacing, radius, typography and motion stay verbatim;
 *   only colors map to our globals.css v2 tokens, with upstream's focus-ring recipe recolored.
 *   RAC RangeCalendar/CalendarGrid contexts, useBreakpoint and @react-stately/utils become local
 *   state, @untitledui/icons becomes lucide-react, inputs become native ISO date fields, and
 *   preset labels are Indonesian (./labels).
 */

"use client";

import { useState } from "react";
import {
  endOfMonth,
  endOfWeek,
  startOfMonth,
  startOfWeek,
} from "@internationalized/date";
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
import type { DateRange } from "./date-utils";
import { DATE_PICKER_LABELS_ID } from "./labels";
import type { DatePickerLabels } from "./labels";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(...inputs));
}

export interface RangePreset {
  label: string;
  value: DateRange;
}

export interface RangeCalendarProps {
  value?: DateRange | null;
  defaultValue?: DateRange | null;
  onChange?: (value: DateRange | null) => void;
  focusedDate?: CalendarDate | null;
  onFocusChange?: (date: CalendarDate) => void;
  minValue?: CalendarDate | null;
  maxValue?: CalendarDate | null;
  highlightedDates?: readonly CalendarDate[];
  presets?: readonly RangePreset[];
  /** Number of month grids rendered side by side (1 on narrow layouts by default). */
  visibleMonths?: 1 | 2;
  showOutOfRangeDates?: boolean;
  isDisabled?: boolean;
  locale?: string;
  timeZone?: string;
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

const PRESET_BUTTON_CLASS = [
  "cursor-pointer rounded-md px-3 py-2 text-left text-sm font-medium",
  "outline-[color:var(--brand-500)] transition duration-100 ease-linear",
  "focus-visible:outline-2 focus-visible:outline-offset-2",
  "text-[color:var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[color:var(--text-primary)]",
  "aria-[current=true]:bg-[var(--bg-subtle)] aria-[current=true]:text-[color:var(--text-primary)] aria-[current=true]:hover:bg-[var(--bg-subtle)]",
].join(" ");
const MOBILE_PRESET_BUTTON_CLASS = [
  "inline-flex h-max cursor-pointer items-center justify-center rounded p-0! text-sm font-semibold",
  "text-[color:var(--brand-500)] underline decoration-transparent underline-offset-4",
  "outline-[color:var(--brand-500)] transition duration-100 ease-linear",
  "hover:text-[color:var(--brand-700)] hover:decoration-[color:var(--brand-500)]",
  "focus-visible:outline-2 focus-visible:outline-offset-2",
  "disabled:cursor-not-allowed disabled:opacity-50",
].join(" ");

const RANGE_INPUT_CLASS = [
  "relative w-full min-w-0 rounded-lg bg-[var(--bg-surface)] px-3 py-2 text-sm",
  "text-[color:var(--text-primary)] shadow-[var(--shadow-sm)] ring-1 ring-[color:var(--border-subtle)] ring-inset",
  "transition-shadow duration-100 ease-linear",
  "focus:ring-2 focus:ring-[color:var(--brand-500)]",
  "disabled:cursor-not-allowed disabled:opacity-50",
].join(" ");

/** Indonesian preset ranges; dates stay CalendarDate objects until the adapter serialises them. */
export function createRangePresets(
  timeZone: string = DEFAULT_TIME_ZONE,
  labels: Partial<DatePickerLabels> = {},
): RangePreset[] {
  const text = { ...DATE_PICKER_LABELS_ID, ...labels };
  const now = todayInZone(timeZone);
  const previousMonth = now.subtract({ months: 1 });
  const previousYear = now.subtract({ years: 1 });
  return [
    { label: text.today, value: { start: now, end: now } },
    {
      label: text.yesterday,
      value: { start: now.subtract({ days: 1 }), end: now.subtract({ days: 1 }) },
    },
    {
      label: text.thisWeek,
      value: { start: startOfWeek(now, DEFAULT_LOCALE), end: endOfWeek(now, DEFAULT_LOCALE) },
    },
    {
      label: text.lastWeek,
      value: {
        start: startOfWeek(now, DEFAULT_LOCALE).subtract({ weeks: 1 }),
        end: endOfWeek(now, DEFAULT_LOCALE).subtract({ weeks: 1 }),
      },
    },
    {
      label: text.thisMonth,
      value: { start: startOfMonth(now), end: endOfMonth(now) },
    },
    {
      label: text.lastMonth,
      value: {
        start: startOfMonth(previousMonth),
        end: endOfMonth(previousMonth),
      },
    },
    {
      label: text.thisYear,
      value: {
        start: startOfMonth(now.set({ month: 1 })),
        end: endOfMonth(now.set({ month: 12 })),
      },
    },
    {
      label: text.lastYear,
      value: {
        start: startOfMonth(previousYear.set({ month: 1 })),
        end: endOfMonth(previousYear.set({ month: 12 })),
      },
    },
    {
      label: text.allTime,
      value: {
        start: now.set({ year: 2000, month: 1, day: 1 }),
        end: now,
      },
    },
  ];
}

export function RangeCalendar({
  value: valueProp,
  defaultValue,
  onChange,
  focusedDate: focusedDateProp,
  onFocusChange,
  minValue,
  maxValue,
  highlightedDates,
  presets,
  visibleMonths = 1,
  showOutOfRangeDates = false,
  isDisabled = false,
  locale = DEFAULT_LOCALE,
  timeZone = DEFAULT_TIME_ZONE,
  labels: labelOverrides,
  className,
}: RangeCalendarProps) {
  const labels = { ...DATE_PICKER_LABELS_ID, ...labelOverrides };
  const [uncontrolledValue, setUncontrolledValue] = useState<DateRange | null>(
    defaultValue ?? null,
  );
  const [uncontrolledFocus, setUncontrolledFocus] = useState<CalendarDate | null>(
    null,
  );
  const value = valueProp !== undefined ? valueProp : uncontrolledValue;

  function selectDate(date: CalendarDate) {
    if (!value || (value.start && value.end)) {
      selectRange({ start: date, end: date });
    } else if (date.compare(value.start) < 0) {
      selectRange({ start: date, end: value.start });
    } else {
      selectRange({ start: value.start, end: date });
    }
  }

  const fallbackToday = todayInZone(timeZone);
  const initialFocus =
    focusedDateProp ??
    uncontrolledFocus ??
    value?.start ??
    (isDateDisabled(fallbackToday, minValue, maxValue)
      ? (minValue ?? maxValue ?? fallbackToday)
      : fallbackToday);
  const firstMonth = startOfMonth(initialFocus);

  function selectRange(next: DateRange | null) {
    if (valueProp === undefined) setUncontrolledValue(next);
    onChange?.(next);
  }

  function focus(next: CalendarDate) {
    if (focusedDateProp === undefined) setUncontrolledFocus(next);
    onFocusChange?.(next);
  }

  function isPresetSelected(preset: DateRange): boolean {
    return (
      Boolean(value) &&
      value!.start.compare(preset.start) === 0 &&
      value!.end.compare(preset.end) === 0
    );
  }

  return (
    <div className={cn("flex", className)}>
      {presets && presets.length > 0 ? (
        <div className="hidden w-38 flex-col gap-0.5 border-r border-solid border-[color:var(--border-subtle)] p-3 lg:flex">
          {presets.map((preset) => (
            <button
              aria-current={isPresetSelected(preset.value)}
              className={PRESET_BUTTON_CLASS}
              disabled={isDisabled}
              key={preset.label}
              type="button"
              onClick={() => {
                selectRange(preset.value);
                focus(preset.value.start);
              }}
            >
              {preset.label}
            </button>
          ))}
        </div>
      ) : null}

      <div className="flex flex-col gap-3 px-6 py-5 md:gap-2">
        <div className="flex gap-3">
          <div className="flex flex-col gap-3">
            <header className={`relative flex items-center ${visibleMonths > 1 ? "justify-start" : "justify-between"}`}>
              <button
                aria-label={labels.previousMonth}
                className={NAV_BUTTON_CLASS}
                disabled={isDisabled}
                type="button"
                onClick={() => focus(firstMonth.subtract({ months: 1 }))}
              >
                <ChevronLeft aria-hidden="true" className="size-5" />
              </button>
              <h2 className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-sm font-semibold text-[color:var(--text-secondary)]">
                {formatMonthTitle(firstMonth, locale, timeZone)}
              </h2>
              {visibleMonths === 1 ? (
                <button
                  aria-label={labels.nextMonth}
                  className={NAV_BUTTON_CLASS}
                  disabled={isDisabled}
                  type="button"
                  onClick={() => focus(firstMonth.add({ months: 1 }))}
                >
                  <ChevronRight aria-hidden="true" className="size-5" />
                </button>
              ) : (
                <span className="size-8" />
              )}
            </header>
            <div className="flex items-center gap-2">
              <input
                aria-label={labels.rangeStart}
                className={RANGE_INPUT_CLASS}
                disabled={isDisabled}
                onChange={(event) => {
                  const date = fromIsoDate(event.target.value);
                  if (date) selectRange({ start: date, end: value?.end ?? date });
                }}
                type="date"
                value={value?.start.toString() ?? ""}
              />
              <span aria-hidden="true" className="self-center text-base text-[color:var(--text-muted)]">–</span>
              <input
                aria-label={labels.rangeEnd}
                className={RANGE_INPUT_CLASS}
                disabled={isDisabled}
                onChange={(event) => {
                  const date = fromIsoDate(event.target.value);
                  if (date) selectRange({ start: value?.start ?? date, end: date });
                }}
                type="date"
                value={value?.end.toString() ?? ""}
              />
            </div>
            {presets && presets.length > 0 ? (
              <div className="mt-1 flex justify-between gap-3 px-2 lg:hidden">
                {presets.map((preset) => (
                  <button
                    className={MOBILE_PRESET_BUTTON_CLASS}
                    disabled={isDisabled}
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      selectRange(preset.value);
                      focus(preset.value.start);
                    }}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            ) : null}
            <CalendarGrid
              className="w-max"
              focusedDate={initialFocus}
              highlightedDates={highlightedDates}
              isDisabled={isDisabled}
              isRangeCalendar
              locale={locale}
              maxValue={maxValue}
              minValue={minValue}
              month={firstMonth}
              onFocusChange={focus}
              onSelect={selectDate}
              range={value}
              showOutOfRangeDates={showOutOfRangeDates}
              timeZone={timeZone}
            />
          </div>

          {visibleMonths === 2 ? (
            <div className="hidden flex-col gap-3 border-l border-[color:var(--border-subtle)] px-6 py-5 lg:flex">
              <header className="relative flex items-center justify-end">
                <h2 className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-sm font-semibold text-[color:var(--text-secondary)]">
                  {formatMonthTitle(firstMonth.add({ months: 1 }), locale, timeZone)}
                </h2>
                <button
                  aria-label={labels.nextMonth}
                  className={NAV_BUTTON_CLASS}
                  disabled={isDisabled}
                  type="button"
                  onClick={() => focus(firstMonth.add({ months: 1 }))}
                >
                  <ChevronRight aria-hidden="true" className="size-5" />
                </button>
              </header>
              <CalendarGrid
                className="w-max"
                focusedDate={initialFocus}
                highlightedDates={highlightedDates}
                isDisabled={isDisabled}
                isRangeCalendar
                locale={locale}
                maxValue={maxValue}
                minValue={minValue}
                month={firstMonth.add({ months: 1 })}
                onFocusChange={focus}
                onSelect={selectDate}
                range={value}
                showOutOfRangeDates={showOutOfRangeDates}
                timeZone={timeZone}
              />
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
