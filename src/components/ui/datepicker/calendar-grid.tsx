/*
 * Provenance: adopted from Untitled UI React (free, MIT), components/application/date-picker/calendar.tsx
 *   (CalendarGrid, CalendarGridHeader, CalendarGridBody) and range-calendar.tsx
 * URL: https://github.com/untitleduico/react/tree/main/components/application/date-picker
 * License: MIT, Copyright (c) 2025 Untitled UI — https://github.com/untitleduico/react/blob/main/LICENSE
 * Adopted: 2026-11-28
 * Vanilla rule (2026-11-29): upstream sizes, spacing, typography and row recipe stay verbatim;
 *   only colors map to our globals.css v2 tokens. RAC grid/context are replaced by a native
 *   table grid driven by @internationalized/date, with arrow/Home/End/PageUp/PageDown roving
 *   tabindex navigation. Weekday names are Indonesian by default, and the single and range
 *   calendars share this grid instead of duplicating RAC contexts.
 */

"use client";

import { useEffect, useMemo, useRef } from "react";
import type { KeyboardEvent } from "react";
import { endOfWeek, startOfWeek } from "@internationalized/date";
import type { CalendarDate } from "@internationalized/date";

import { CalendarCell } from "./cell";
import {
  DEFAULT_LOCALE,
  DEFAULT_TIME_ZONE,
  formatMonthTitle,
  getMonthGrid,
  isDateDisabled,
  toIsoDate,
  weekdayLabels,
} from "./date-utils";
import type { DateRange } from "./date-utils";

export interface CalendarGridProps {
  /** Month rendered by this grid; adjacent-month padding cells are included. */
  month: CalendarDate;
  selected?: CalendarDate | null;
  range?: DateRange | null;
  focusedDate: CalendarDate;
  /** Disables every date (e.g. while the parent field is disabled). */
  isDisabled?: boolean;
  onFocusChange: (date: CalendarDate) => void;
  onSelect: (date: CalendarDate) => void;
  minValue?: CalendarDate | null;
  maxValue?: CalendarDate | null;
  highlightedDates?: readonly CalendarDate[];
  isRangeCalendar?: boolean;
  showOutOfRangeDates?: boolean;
  locale?: string;
  timeZone?: string;
  className?: string;
}

export function CalendarGrid({
  month,
  selected,
  range,
  focusedDate,
  onFocusChange,
  onSelect,
  isDisabled = false,
  minValue,
  maxValue,
  highlightedDates,
  isRangeCalendar = false,
  showOutOfRangeDates = false,
  locale = DEFAULT_LOCALE,
  timeZone = DEFAULT_TIME_ZONE,
  className,
}: CalendarGridProps) {
  const buttonRefs = useRef(new Map<string, HTMLButtonElement>());
  const shouldRestoreFocus = useRef(false);
  const dates = useMemo(() => getMonthGrid(month, locale), [month, locale]);
  const weekdays = useMemo(() => weekdayLabels(locale), [locale]);
  const title = formatMonthTitle(month, locale, timeZone);

  useEffect(() => {
    if (!shouldRestoreFocus.current) return;
    shouldRestoreFocus.current = false;
    const key = toIsoDate(focusedDate);
    if (key) buttonRefs.current.get(key)?.focus();
  }, [focusedDate]);

  function moveFocus(next: CalendarDate) {
    shouldRestoreFocus.current = true;
    onFocusChange(next);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTableElement>) {
    let next: CalendarDate | null = null;
    switch (event.key) {
      case "ArrowLeft":
        next = focusedDate.subtract({ days: 1 });
        break;
      case "ArrowRight":
        next = focusedDate.add({ days: 1 });
        break;
      case "ArrowUp":
        next = focusedDate.subtract({ days: 7 });
        break;
      case "ArrowDown":
        next = focusedDate.add({ days: 7 });
        break;
      case "Home":
        next = startOfWeek(focusedDate, locale);
        break;
      case "End":
        next = endOfWeek(focusedDate, locale);
        break;
      case "PageUp":
        next = focusedDate.subtract({ months: 1 });
        break;
      case "PageDown":
        next = focusedDate.add({ months: 1 });
        break;
      default:
        return;
    }
    event.preventDefault();
    moveFocus(next);
  }

  return (
    <table
      aria-label={title}
      className={className}
      role="grid"
      onKeyDown={handleKeyDown}
    >
      <thead>
        <tr>
          {weekdays.map((weekday, index) => (
            <th
              abbr={weekday}
              className="border-b-4 border-transparent p-0"
              key={`${weekday}-${index}`}
              scope="col"
            >
              <span className="flex size-10 items-center justify-center text-sm font-medium text-[color:var(--text-secondary)]">
                {weekday.slice(0, 3)}
              </span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="[&_td]:p-0 [&_tr]:border-b-4 [&_tr]:border-transparent [&_tr:last-of-type]:border-none">
        {Array.from(
          { length: Math.ceil(dates.length / 7) },
          (_, weekIndex) => weekIndex,
        ).map((weekIndex) => (
          <tr key={weekIndex}>
            {dates.slice(weekIndex * 7, weekIndex * 7 + 7).map((date) => {
              const key = toIsoDate(date) ?? "";
              const isOutsideMonth =
                date.month !== month.month || date.year !== month.year;
              const disabled = isDisabled || isDateDisabled(date, minValue, maxValue);
              const isRangeStart =
                Boolean(range) && date.compare(range!.start) === 0;
              const isRangeEnd = Boolean(range) && date.compare(range!.end) === 0;
              const isInRange =
                Boolean(range) &&
                date.compare(range!.start) > 0 &&
                date.compare(range!.end) < 0;
              const isSelected =
                !isRangeCalendar &&
                Boolean(selected) &&
                date.compare(selected!) === 0;

              return (
                <CalendarCell
                  buttonRef={(element) => {
                    if (element) buttonRefs.current.set(key, element);
                    else buttonRefs.current.delete(key);
                  }}
                  date={date}
                  isDisabled={disabled}
                  isFocused={key === toIsoDate(focusedDate)}
                  isHighlighted={highlightedDates?.some(
                    (highlighted) => date.compare(highlighted) === 0,
                  )}
                  isInRange={isInRange}
                  isOutsideMonth={isOutsideMonth}
                  isRangeCalendar={isRangeCalendar}
                  isRangeEnd={isRangeEnd}
                  isRangeStart={isRangeStart}
                  isSelected={isSelected}
                  key={key}
                  locale={locale}
                  onFocusDate={onFocusChange}
                  onSelect={onSelect}
                  showOutOfRangeDates={showOutOfRangeDates}
                  timeZone={timeZone}
                />
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
