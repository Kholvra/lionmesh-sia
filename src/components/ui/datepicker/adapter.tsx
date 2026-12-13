/*
 * Provenance: local thin adapter over the adopted Untitled UI React date-picker family.
 * Source project: Untitled UI React (free, MIT) — https://github.com/untitleduico/react
 * FAQ pattern: ISO <-> DateValue conversion (parseDate / CalendarDate.toDate), react-aria date FAQ
 * URL: https://github.com/untitleduico/react (free components, MIT) and
 *   https://react-spectrum.adobe.com/react-aria/datepicker.html
 * License: MIT, Copyright (c) 2025 Untitled UI — https://github.com/untitleduico/react/blob/main/LICENSE
 * Adopted: 2026-11-28
 * Changed: the public boundary now accepts and emits ISO `YYYY-MM-DD` strings (or null) instead of
 *   DateValue objects; timeZone defaults to Asia/Jakarta to match src/lib/format/date.ts; all labels
 *   and validation messages are Indonesian; minValue/maxValue are ISO passthrough; id, required,
 *   invalid and aria-describedby are wired to our FormField/FieldContext contract. A visually hidden
 *   native text input carries the ISO value so our Form's existing client validation and action
 *   serialisation keep working. Vanilla rule (2026-11-29): this adapter is local, not upstream; its
 *   API and FormField plumbing are unchanged, and its only styling pass-through is `className`
 *   (plus Tailwind's `sr-only` on the hidden input), which introduces no visual values of its own.
 */

"use client";

import { useContext, useEffect, useRef } from "react";
import type { CalendarDate } from "@internationalized/date";

import { FieldContext, FormContext } from "@/components/ui/form-context";

import { DatePicker } from "./date-picker";
import type { DatePickerSize } from "./date-picker";
import { DateRangePicker } from "./date-range-picker";
import {
  DEFAULT_LOCALE,
  DEFAULT_TIME_ZONE,
  formatFullDateLabel,
  fromIsoDate,
  isIsoDate,
  toIsoDate,
} from "./date-utils";
import { DATE_PICKER_LABELS_ID } from "./labels";
import type { DatePickerLabels } from "./labels";

export type IsoDate = string;
export type IsoDateRange = {
  start: IsoDate | null;
  end: IsoDate | null;
};

export {
  DEFAULT_LOCALE,
  DEFAULT_TIME_ZONE,
  ISO_DATE_PATTERN,
  formatDateLabel,
  formatFullDateLabel,
  fromIsoDate,
  isIsoDate,
  toIsoDate,
} from "./date-utils";
export type { DateRange } from "./date-utils";
export { DATE_PICKER_LABELS_ID } from "./labels";
export type { DatePickerLabels } from "./labels";

export interface DatePickerFieldProps {
  /** ISO `YYYY-MM-DD` or null; an empty string is treated as null. */
  value?: IsoDate | null;
  defaultValue?: IsoDate | null;
  onChange?: (value: IsoDate | null) => void;
  /** ISO bounds; dates outside them are disabled in the calendar. */
  minValue?: IsoDate | null;
  maxValue?: IsoDate | null;
  timeZone?: string;
  locale?: string;
  id?: string;
  name?: string;
  required?: boolean;
  invalid?: boolean;
  "aria-describedby"?: string;
  "aria-label"?: string;
  disabled?: boolean;
  size?: DatePickerSize;
  labels?: Partial<DatePickerLabels>;
  onApply?: (value: IsoDate | null) => void;
  onCancel?: () => void;
  className?: string;
}

const warnedUncontrolled = new Set<string>();

/**
 * A picker that carries a name but no onChange always submits its first value,
 * which is how the silent wrong-date bug shipped (PR #92). Make that visible in
 * development instead of waiting for a user to notice a stale date.
 */
function warnWhenNamedWithoutHandler(
  name: string | undefined,
  onChange: ((value: IsoDate | null) => void) | undefined,
): void {
  if (process.env.NODE_ENV === "production" || !name || onChange) return;
  if (warnedUncontrolled.has(name)) return;
  warnedUncontrolled.add(name);
  console.warn(
    `DatePickerField "${name}" punya name tanpa onChange: yang dikirim selalu nilai awal. ` +
      "Pakai value + onChange, atau hapus name bila tanggal tidak perlu dikirim.",
  );
}

/** ISO-boundary adapter for a single date. Use inside `<FormField>`. */
export function DatePickerField({
  value,
  defaultValue,
  onChange,
  minValue,
  maxValue,
  timeZone = DEFAULT_TIME_ZONE,
  locale = DEFAULT_LOCALE,
  id,
  name,
  required,
  invalid,
  "aria-describedby": ariaDescribedBy,
  "aria-label": ariaLabel,
  disabled,
  size = "md",
  labels: labelOverrides,
  onApply,
  onCancel,
  className,
}: DatePickerFieldProps) {
  const labels = { ...DATE_PICKER_LABELS_ID, ...labelOverrides };
  const field = useContext(FieldContext);
  const fieldId = id ?? field?.id;
  const fieldName = name ?? field?.name;
  const isRequired = required ?? field?.required ?? false;
  const isInvalid = Boolean(field?.error) || invalid === true;
  const describedBy =
    [ariaDescribedBy, field?.error ? field.errorId : field?.helpText ? field.helpId : undefined]
      .filter(Boolean)
      .join(" ") || undefined;

  warnWhenNamedWithoutHandler(fieldName, onChange);

  const iso = value !== undefined ? value : (defaultValue ?? null);
  const normalizedIso = iso || null;
  const selected = fromIsoDate(normalizedIso);
  const min = fromIsoDate(minValue);
  const max = fromIsoDate(maxValue);
  const message = dateValidationMessage(normalizedIso, min, max, labels, timeZone, locale);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const clearError = useContext(FormContext)?.clearError;

  useEffect(() => {
    inputRef.current?.setCustomValidity(message ?? "");
  }, [message]);

  useEffect(() => {
    // Picking from the calendar updates the hidden input without user input,
    // so the form's native validation message has to be cleared explicitly.
    if (fieldName) clearError?.(fieldName);
  }, [normalizedIso, clearError, fieldName]);

  return (
    <>
      <DatePicker
        aria-describedby={describedBy}
        aria-label={ariaLabel ?? labels.selectDate}
        className={className}
        highlightedDates={selected ? [selected] : undefined}
        id={fieldId}
        isDisabled={disabled}
        isInvalid={isInvalid}
        isRequired={isRequired}
        labels={labels}
        locale={locale}
        maxValue={max}
        minValue={min}
        onChange={(date) => onChange?.(toIsoDate(date))}
        onApply={(date) => onApply?.(toIsoDate(date))}
        onCancel={onCancel}
        size={size}
        timeZone={timeZone}
        value={selected}
      />
      <input
        aria-describedby={describedBy}
        aria-invalid={isInvalid}
        aria-label={ariaLabel ?? labels.selectDate}
        className="sr-only"
        id={fieldId ? `${fieldId}-value` : undefined}
        name={fieldName}
        onChange={(event) => onChange?.(event.target.value || null)}
        pattern="\d{4}-\d{2}-\d{2}"
        ref={inputRef}
        required={isRequired}
        tabIndex={-1}
        type="text"
        value={normalizedIso ?? ""}
      />
    </>
  );
}

export interface DateRangePickerFieldProps {
  /** ISO start/end strings; null means "not selected". */
  value?: IsoDateRange | null;
  defaultValue?: IsoDateRange | null;
  onChange?: (value: IsoDateRange | null) => void;
  minValue?: IsoDate | null;
  maxValue?: IsoDate | null;
  timeZone?: string;
  locale?: string;
  id?: string;
  name?: string;
  required?: boolean;
  invalid?: boolean;
  "aria-describedby"?: string;
  "aria-label"?: string;
  disabled?: boolean;
  size?: DatePickerSize;
  visibleMonths?: 1 | 2;
  showPresets?: boolean;
  labels?: Partial<DatePickerLabels>;
  onApply?: (value: IsoDateRange | null) => void;
  onCancel?: () => void;
  className?: string;
}

/** ISO-boundary adapter for a date range. The hidden input submits `START..END`. */
export function DateRangePickerField({
  value,
  defaultValue,
  onChange,
  minValue,
  maxValue,
  timeZone = DEFAULT_TIME_ZONE,
  locale = DEFAULT_LOCALE,
  id,
  name,
  required,
  invalid,
  "aria-describedby": ariaDescribedBy,
  "aria-label": ariaLabel,
  disabled,
  size = "md",
  visibleMonths = 1,
  showPresets = true,
  labels: labelOverrides,
  onApply,
  onCancel,
  className,
}: DateRangePickerFieldProps) {
  const labels = { ...DATE_PICKER_LABELS_ID, ...labelOverrides };
  const field = useContext(FieldContext);
  const fieldId = id ?? field?.id;
  const fieldName = name ?? field?.name;
  const isRequired = required ?? field?.required ?? false;
  const isInvalid = Boolean(field?.error) || invalid === true;
  const describedBy =
    [ariaDescribedBy, field?.error ? field.errorId : field?.helpText ? field.helpId : undefined]
      .filter(Boolean)
      .join(" ") || undefined;

  const range = value !== undefined ? value : (defaultValue ?? null);
  const startIso = range?.start || null;
  const endIso = range?.end || null;
  const start = fromIsoDate(startIso);
  const end = fromIsoDate(endIso);
  const min = fromIsoDate(minValue);
  const max = fromIsoDate(maxValue);
  const message = rangeValidationMessage(start, end, min, max, labels, timeZone, locale);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const clearError = useContext(FormContext)?.clearError;

  useEffect(() => {
    inputRef.current?.setCustomValidity(message ?? "");
  }, [message]);

  useEffect(() => {
    if (fieldName) clearError?.(fieldName);
  }, [startIso, endIso, clearError, fieldName]);

  return (
    <>
      <DateRangePicker
        aria-describedby={describedBy}
        aria-label={ariaLabel ?? labels.dateRange}
        className={className}
        id={fieldId}
        isDisabled={disabled}
        isInvalid={isInvalid}
        isRequired={isRequired}
        labels={labels}
        locale={locale}
        maxValue={max}
        minValue={min}
        onChange={(next) =>
          onChange?.(
            next ? { start: toIsoDate(next.start), end: toIsoDate(next.end) } : null,
          )
        }
        onApply={(next) =>
          onApply?.(
            next ? { start: toIsoDate(next.start), end: toIsoDate(next.end) } : null,
          )
        }
        onCancel={onCancel}
        showPresets={showPresets}
        size={size}
        timeZone={timeZone}
        value={start && end ? { start, end } : null}
        visibleMonths={visibleMonths}
      />
      <input
        aria-describedby={describedBy}
        aria-invalid={isInvalid}
        aria-label={ariaLabel ?? labels.dateRange}
        className="sr-only"
        id={fieldId ? `${fieldId}-value` : undefined}
        name={fieldName}
        onChange={(event) => {
          const [rawStart, rawEnd] = event.target.value.split("..");
          onChange?.({
            start: isIsoDate(rawStart) ? rawStart : null,
            end: isIsoDate(rawEnd) ? rawEnd : null,
          });
        }}
        pattern="\d{4}-\d{2}-\d{2}\.\.\d{4}-\d{2}-\d{2}"
        ref={inputRef}
        required={isRequired}
        tabIndex={-1}
        type="text"
        value={startIso && endIso ? `${startIso}..${endIso}` : ""}
      />
    </>
  );
}

/** Indonesian validation message for an ISO date and its bounds; null means valid. */
export function dateValidationMessage(
  iso: IsoDate | null,
  min: CalendarDate | null,
  max: CalendarDate | null,
  labels: Partial<DatePickerLabels> = {},
  timeZone: string = DEFAULT_TIME_ZONE,
  locale: string = DEFAULT_LOCALE,
): string | null {
  const text = { ...DATE_PICKER_LABELS_ID, ...labels };
  if (!iso) return null;
  const date = fromIsoDate(iso);
  if (!date) return text.invalidDate;
  if (min && date.compare(min) < 0) {
    return `Tanggal tidak boleh sebelum ${formatFullDateLabel(min, locale, timeZone)}.`;
  }
  if (max && date.compare(max) > 0) {
    return `Tanggal tidak boleh setelah ${formatFullDateLabel(max, locale, timeZone)}.`;
  }
  return null;
}

/** Indonesian validation message for an ISO range; null means valid. */
export function rangeValidationMessage(
  start: CalendarDate | null,
  end: CalendarDate | null,
  min: CalendarDate | null,
  max: CalendarDate | null,
  labels: Partial<DatePickerLabels> = {},
  timeZone: string = DEFAULT_TIME_ZONE,
  locale: string = DEFAULT_LOCALE,
): string | null {
  const text = { ...DATE_PICKER_LABELS_ID, ...labels };
  if (start && end && start.compare(end) > 0) return text.startAfterEnd;
  return (
    dateValidationMessage(toIsoDate(start), min, max, text, timeZone, locale) ??
    dateValidationMessage(toIsoDate(end), min, max, text, timeZone, locale)
  );
}
