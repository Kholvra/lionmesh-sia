/*
 * Provenance: staging barrel for the adopted Untitled UI React date-picker family.
 * Source project: Untitled UI React (free, MIT) — https://github.com/untitleduico/react
 * Components: components/application/date-picker/{date-picker,date-range-picker,calendar,
 *   range-calendar,cell}.tsx
 * License: MIT, Copyright (c) 2025 Untitled UI — https://github.com/untitleduico/react/blob/main/LICENSE
 * Adopted: 2026-11-28
 * Changed: local barrel only; re-exports adopted components plus our ISO adapter (no visuals, no
 *   token values). The shared UI orchestrator owns the final public barrel; this file is staging.
 */

export { Calendar } from "./calendar";
export type { CalendarProps } from "./calendar";
export { CalendarCell } from "./cell";
export type { CalendarCellProps } from "./cell";
export { CalendarGrid } from "./calendar-grid";
export type { CalendarGridProps } from "./calendar-grid";
export { DatePicker } from "./date-picker";
export type { DatePickerProps, DatePickerSize } from "./date-picker";
export { DateRangePicker } from "./date-range-picker";
export type { DateRangePickerProps } from "./date-range-picker";
export { RangeCalendar, createRangePresets } from "./range-calendar";
export type { RangeCalendarProps, RangePreset } from "./range-calendar";
export {
  DatePickerField,
  DateRangePickerField,
  DATE_PICKER_LABELS_ID,
  DEFAULT_LOCALE,
  DEFAULT_TIME_ZONE,
  ISO_DATE_PATTERN,
  dateValidationMessage,
  formatDateLabel,
  formatFullDateLabel,
  fromIsoDate,
  isIsoDate,
  rangeValidationMessage,
  toIsoDate,
} from "./adapter";
export type {
  DatePickerFieldProps,
  DatePickerLabels,
  DateRangePickerFieldProps,
  IsoDate,
  IsoDateRange,
} from "./adapter";
