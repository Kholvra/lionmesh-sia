/*
 * Provenance: adopted from Untitled UI React (free, MIT), components/application/date-picker/date-range-picker.tsx
 * URL: https://github.com/untitleduico/react/blob/main/components/application/date-picker/date-range-picker.tsx
 * License: MIT, Copyright (c) 2025 Untitled UI — https://github.com/untitleduico/react/blob/main/LICENSE
 * Adopted: 2026-11-28
 * Vanilla rule (2026-11-29): upstream sizes, spacing, radius, typography, shadow and motion stay
 *   verbatim; only colors map to our globals.css v2 tokens, with upstream's focus-ring recipe
 *   recolored. RAC DateRangePicker/Group/Popover/Dialog, useControlledState and useBreakpoint become
 *   local state plus @base-ui/react Popover; @untitledui/icons becomes lucide-react, useDateFormatter
 *   becomes Intl, and the nine preset labels plus Cancel/Apply/"Select dates" are Indonesian.
 */

"use client";

import { useRef, useState } from "react";
import { Popover } from "@base-ui/react/popover";
import type { CalendarDate } from "@internationalized/date";
import { CalendarDays } from "lucide-react";

import {
  createRangePresets,
  RangeCalendar,
} from "./range-calendar";
import {
  DEFAULT_LOCALE,
  DEFAULT_TIME_ZONE,
  formatDateLabel,
} from "./date-utils";
import type { DateRange } from "./date-utils";
import { DATE_PICKER_LABELS_ID } from "./labels";
import type { DatePickerLabels } from "./labels";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

import type { DatePickerSize } from "./date-picker";

function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(...inputs));
}

export interface DateRangePickerProps {
  value?: DateRange | null;
  defaultValue?: DateRange | null;
  onChange?: (value: DateRange | null) => void;
  /** Called with the draft range when "Terapkan" is pressed. */
  onApply?: (value: DateRange | null) => void;
  /** Reverts the draft to the range at open time when "Batal" is pressed. */
  onCancel?: () => void;
  minValue?: CalendarDate | null;
  maxValue?: CalendarDate | null;
  highlightedDates?: readonly CalendarDate[];
  size?: DatePickerSize;
  visibleMonths?: 1 | 2;
  showPresets?: boolean;
  isDisabled?: boolean;
  isInvalid?: boolean;
  isRequired?: boolean;
  locale?: string;
  timeZone?: string;
  labels?: Partial<DatePickerLabels>;
  id?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
  className?: string;
}

const TRIGGER_SIZE_CLASS: Record<DatePickerSize, string> = {
  sm: "gap-1 rounded-lg px-3 py-2 text-sm font-semibold",
  md: "gap-1 rounded-lg px-3.5 py-2.5 text-sm font-semibold",
  lg: "gap-1.5 rounded-lg px-4 py-2.5 text-base font-semibold",
};

const TRIGGER_CLASS = [
  "group relative inline-flex h-max cursor-pointer items-center justify-center whitespace-nowrap",
  "bg-[var(--bg-surface)] text-[color:var(--text-secondary)] shadow-[var(--shadow-sm)]",
  "ring-1 ring-[color:var(--border-subtle)] ring-inset",
  "outline-[color:var(--brand-500)] transition duration-100 ease-linear",
  "hover:bg-[var(--bg-subtle)] hover:text-[color:var(--text-primary)]",
  "focus-visible:outline-2 focus-visible:outline-offset-2",
  "aria-invalid:ring-[color:var(--status-danger-text)] aria-invalid:outline-[color:var(--status-danger-text)] aria-invalid:focus:ring-2 aria-invalid:focus:ring-[color:var(--status-danger-text)]",
  "disabled:cursor-not-allowed disabled:opacity-50",
].join(" ");

const SECONDARY_BUTTON_CLASS = [
  "group relative inline-flex h-max cursor-pointer items-center justify-center gap-1 rounded-lg px-3 py-2",
  "bg-[var(--bg-surface)] text-sm font-semibold text-[color:var(--text-secondary)]",
  "shadow-[var(--shadow-sm)] ring-1 ring-[color:var(--border-subtle)] ring-inset",
  "outline-[color:var(--brand-500)] transition duration-100 ease-linear",
  "hover:bg-[var(--bg-subtle)] hover:text-[color:var(--text-primary)]",
  "focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
].join(" ");

const PRIMARY_BUTTON_CLASS = [
  "group relative inline-flex h-max cursor-pointer items-center justify-center gap-1 rounded-lg px-3 py-2",
  "bg-[var(--brand-500)] text-sm font-semibold text-[color:var(--text-on-brand)]",
  "shadow-[var(--shadow-sm)] ring-1 ring-[color:var(--bg-surface)] ring-inset",
  "outline-[color:var(--brand-500)] transition duration-100 ease-linear hover:bg-[color-mix(in_srgb,var(--brand-500)_90%,transparent)]",
  "focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
].join(" ");

export function DateRangePicker({
  value: valueProp,
  defaultValue,
  onChange,
  onApply,
  onCancel,
  minValue,
  maxValue,
  highlightedDates,
  size = "sm",
  visibleMonths = 1,
  showPresets = true,
  isDisabled = false,
  isInvalid = false,
  isRequired = false,
  locale = DEFAULT_LOCALE,
  timeZone = DEFAULT_TIME_ZONE,
  labels: labelOverrides,
  id,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
  className,
}: DateRangePickerProps) {
  const labels = { ...DATE_PICKER_LABELS_ID, ...labelOverrides };
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<DateRange | null>(
    valueProp ?? defaultValue ?? null,
  );
  const committed = useRef<DateRange | null>(draft);
  const presets = createRangePresets(timeZone, labels);
  const triggerLabel = draft
    ? `${formatDateLabel(draft.start, locale, timeZone)} – ${formatDateLabel(draft.end, locale, timeZone)}`
    : labels.selectDates;

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      committed.current = valueProp ?? draft;
      setDraft(committed.current);
    }
    setOpen(nextOpen);
  }

  return (
    <Popover.Root open={open} onOpenChange={handleOpenChange}>
      <Popover.Trigger
        aria-describedby={ariaDescribedBy}
        aria-invalid={isInvalid}
        aria-label={ariaLabel ?? labels.dateRange}
        aria-labelledby={ariaLabelledBy}
        aria-required={isRequired || undefined}
        className={cn(TRIGGER_CLASS, TRIGGER_SIZE_CLASS[size], className)}
        disabled={isDisabled}
        id={id}
        type="button"
      >
        <CalendarDays aria-hidden="true" className="size-5" />
        <span>{triggerLabel}</span>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner align="start" className="z-[60]" side="bottom">
          <Popover.Popup
            aria-label={labels.dateRange}
            className="flex animate-fade-in z-[60] mt-2 origin-(--trigger-anchor-point) will-change-transform rounded-2xl bg-[var(--bg-surface)] shadow-[var(--shadow-lg)] ring-1 ring-[color:var(--border-subtle)] focus:outline-hidden"
            role="dialog"
          >
            <RangeCalendar
              highlightedDates={highlightedDates}
              isDisabled={isDisabled}
              labels={labels}
              locale={locale}
              maxValue={maxValue}
              minValue={minValue}
              onChange={(next) => {
                setDraft(next);
                onChange?.(next);
              }}
              presets={showPresets ? presets : undefined}
              timeZone={timeZone}
              value={draft}
              visibleMonths={visibleMonths}
            />
            <div className="flex justify-between gap-3 border-t border-[color:var(--border-subtle)] p-4">
              <button
                className={SECONDARY_BUTTON_CLASS}
                type="button"
                onClick={() => {
                  onChange?.(committed.current);
                  setDraft(committed.current);
                  onCancel?.();
                  setOpen(false);
                }}
              >
                {labels.cancel}
              </button>
              <button
                className={PRIMARY_BUTTON_CLASS}
                type="button"
                onClick={() => {
                  onApply?.(draft);
                  setOpen(false);
                }}
              >
                {labels.apply}
              </button>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
