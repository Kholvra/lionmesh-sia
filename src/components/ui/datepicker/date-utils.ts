/*
 * Provenance: local support module for the adopted Untitled UI React date-picker family.
 * Source project: Untitled UI React (free, MIT) — https://github.com/untitleduico/react
 * Source files: components/application/date-picker/*.tsx (date math and formatting patterns)
 * License: MIT, Copyright (c) 2025 Untitled UI — https://github.com/untitleduico/react/blob/main/LICENSE
 * Adopted: 2026-11-28
 * Changed: extracted the ISO conversion pattern (parseDate / CalendarDate.toDate) used by the
 *   Untitled UI React date FAQ into a standalone helper; replaced react-aria-components and
 *   @untitledui/icons usage with @internationalized/date only; pinned locale to id-ID and time
 *   zone to Asia/Jakarta; replaced every presentation value with our design tokens (none live
 *   in this module). No visual styles are defined here.
 */

import {
  endOfWeek,
  parseDate,
  startOfMonth,
  startOfWeek,
  today,
} from "@internationalized/date";
import type { CalendarDate } from "@internationalized/date";

/** Canonical SIA time zone; matches src/lib/format/date.ts (read-only). */
export const DEFAULT_TIME_ZONE = "Asia/Jakarta";
/** Canonical UI locale for all adopted date-picker labels and messages. */
export const DEFAULT_LOCALE = "id-ID";
/** Canonical wire format; matches the ISO dates persisted by our server actions. */
export const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export type DateRange = {
  start: CalendarDate;
  end: CalendarDate;
};

export function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !ISO_DATE_PATTERN.test(value)) return false;
  try {
    parseDate(value);
    return true;
  } catch {
    return false;
  }
}

/** ISO `YYYY-MM-DD` (or null) -> local CalendarDate; invalid input is treated as empty. */
export function fromIsoDate(
  value: string | null | undefined,
): CalendarDate | null {
  return isIsoDate(value) ? parseDate(value) : null;
}

/** CalendarDate -> ISO `YYYY-MM-DD`; null/undefined is preserved as null. */
export function toIsoDate(value: CalendarDate | null | undefined): string | null {
  if (!value) return null;
  const month = String(value.month).padStart(2, "0");
  const day = String(value.day).padStart(2, "0");
  return `${String(value.year).padStart(4, "0")}-${month}-${day}`;
}

/** Today in the SIA time zone (not the browser time zone). */
export function todayInZone(timeZone: string = DEFAULT_TIME_ZONE): CalendarDate {
  return today(timeZone);
}

export function isDateDisabled(
  date: CalendarDate,
  minValue?: CalendarDate | null,
  maxValue?: CalendarDate | null,
): boolean {
  if (minValue && date.compare(minValue) < 0) return true;
  if (maxValue && date.compare(maxValue) > 0) return true;
  return false;
}

/** Monday-first weekday abbreviations for the grid header (id-ID by default). */
export function weekdayLabels(locale: string = DEFAULT_LOCALE): string[] {
  const formatter = new Intl.DateTimeFormat(locale, {
    weekday: "short",
    timeZone: "UTC",
  });
  return Array.from({ length: 7 }, (_, index) =>
    formatter.format(new Date(Date.UTC(2024, 0, 1 + index))),
  );
}

/**
 * Six-week (or shorter) calendar grid, padded with adjacent-month dates so every
 * row contains a full week. Mirrors Untitled UI's CalendarGridBody iteration.
 */
export function getMonthGrid(
  month: CalendarDate,
  locale: string = DEFAULT_LOCALE,
): CalendarDate[] {
  const start = startOfWeek(startOfMonth(month), locale);
  const end = endOfWeek(startOfMonth(month).add({ months: 1 }).subtract({ days: 1 }), locale);
  const dates: CalendarDate[] = [];
  let cursor = start;
  while (cursor.compare(end) <= 0 && dates.length < 42) {
    dates.push(cursor);
    cursor = cursor.add({ days: 1 });
  }
  return dates;
}

export function formatMonthTitle(
  date: CalendarDate,
  locale: string = DEFAULT_LOCALE,
  timeZone: string = DEFAULT_TIME_ZONE,
): string {
  return new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
    timeZone,
  }).format(date.toDate(timeZone));
}

export function formatDateLabel(
  date: CalendarDate,
  locale: string = DEFAULT_LOCALE,
  timeZone: string = DEFAULT_TIME_ZONE,
): string {
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone,
  }).format(date.toDate(timeZone));
}

export function formatFullDateLabel(
  date: CalendarDate,
  locale: string = DEFAULT_LOCALE,
  timeZone: string = DEFAULT_TIME_ZONE,
): string {
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone,
  }).format(date.toDate(timeZone));
}
